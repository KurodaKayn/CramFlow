import Dexie, { type Table } from "dexie";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

export interface ActivityRecord extends Activity {
  seq?: number;
  owner: string;
}

export interface LocalBank extends Bank {
  owner: string;
}

export interface LocalQuestion extends Question {
  owner: string;
}

export interface LocalPreferences {
  owner: string;
  wrongThreshold: number;
  updatedAt: number;
}

export interface LocalMeta {
  owner: string;
  syncedAt: number;
}

export interface LocalSnapshot {
  banks: Bank[];
  questions: Question[];
  activity: Activity[];
  wrongThreshold: number;
  syncedAt: number;
}

export interface PendingMutation {
  seq?: number;
  owner: string;
  entity: "bank" | "question" | "preference";
  entityId: string;
  op: "create" | "update" | "delete";
  payload: Record<string, unknown>;
  createdAt: number;
  retryCount: number;
}

export class CramFlowDatabase extends Dexie {
  banks!: Table<LocalBank, string>;
  questions!: Table<LocalQuestion, string>;
  activity!: Table<ActivityRecord, number>;
  preferences!: Table<LocalPreferences, string>;
  meta!: Table<LocalMeta, string>;
  mutations!: Table<PendingMutation, number>;

  constructor(name = "cramflow") {
    super(name);
    this.version(1).stores({
      banks: "id, owner",
      questions: "id, bankId, owner",
      activity: "++seq, id, at, owner",
      preferences: "owner",
      meta: "owner",
    });
    this.version(2).stores({
      banks: "id, owner",
      questions: "id, bankId, owner",
      activity: "++seq, id, at, owner",
      preferences: "owner",
      meta: "owner",
      mutations: "++seq, owner, [entity+entityId]",
    });
  }
}

export const db = new CramFlowDatabase();

export function localStore(database: CramFlowDatabase = db) {
  return {
    async read(owner: string): Promise<LocalSnapshot | null> {
      const [banks, questions, activity, preferences, meta] = await Promise.all(
        [
          database.banks.where("owner").equals(owner).toArray(),
          database.questions.where("owner").equals(owner).toArray(),
          database.activity.where("owner").equals(owner).toArray(),
          database.preferences.get(owner),
          database.meta.get(owner),
        ],
      );
      if (!meta) return null;
      return {
        banks: banks.map(({ owner: _owner, ...bank }) => bank as Bank),
        questions: questions.map(
          ({ owner: _owner, ...question }) => question as Question,
        ),
        activity: activity.map(
          ({ owner: _owner, seq: _seq, ...review }) => review,
        ),
        wrongThreshold: preferences?.wrongThreshold ?? 2,
        syncedAt: meta.syncedAt,
      };
    },

    async write(
      owner: string,
      snapshot: {
        banks: Bank[];
        questions: Question[];
        activity: Activity[];
        wrongThreshold: number;
      },
      syncedAt = Date.now(),
    ): Promise<void> {
      await database.transaction(
        "rw",
        [
          database.banks,
          database.questions,
          database.activity,
          database.preferences,
          database.meta,
        ],
        async () => {
          await Promise.all([
            database.banks.where("owner").equals(owner).delete(),
            database.questions.where("owner").equals(owner).delete(),
            database.activity.where("owner").equals(owner).delete(),
          ]);
          await Promise.all([
            database.banks.bulkAdd(
              snapshot.banks.map((bank) => ({ ...bank, owner })),
            ),
            database.questions.bulkAdd(
              snapshot.questions.map((question) => ({ ...question, owner })),
            ),
            database.activity.bulkAdd(
              snapshot.activity.map((review) => ({ ...review, owner })),
            ),
          ]);
          await database.preferences.put({
            owner,
            wrongThreshold: snapshot.wrongThreshold,
            updatedAt: syncedAt,
          });
          await database.meta.put({ owner, syncedAt });
        },
      );
    },

    async clear(owner: string): Promise<void> {
      await database.transaction(
        "rw",
        [
          database.banks,
          database.questions,
          database.activity,
          database.preferences,
          database.meta,
        ],
        async () => {
          await Promise.all([
            database.banks.where("owner").equals(owner).delete(),
            database.questions.where("owner").equals(owner).delete(),
            database.activity.where("owner").equals(owner).delete(),
            database.preferences.delete(owner),
            database.meta.delete(owner),
          ]);
        },
      );
    },
  };
}

export const localDb = localStore();
