import Dexie, { type Table } from "dexie";
import type { Bank, Question } from "@/model/mock-data";
import type { Activity } from "@/model/planning";

export interface ActivityRecord extends Activity {
  seq?: number;
  owner: string;
}

export interface LocalBank extends Bank {
  owner: string;
  order: number;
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

// 实体 ID 由服务端生成且全局唯一，owner 只作为索引隔离，不参与主键。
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

// 队列签名用于事务内校验：取数期间队列若变化，整次刷新放弃，交由下一轮
export function queueSignature(mutations: PendingMutation[]) {
  return mutations
    .map((mutation) => `${mutation.entity}:${mutation.entityId}:${mutation.op}`)
    .sort()
    .join("|");
}

async function writeSnapshot(
  database: CramFlowDatabase,
  owner: string,
  snapshot: {
    banks: Bank[];
    questions: Question[];
    activity: Activity[];
    wrongThreshold: number;
  },
  syncedAt: number,
) {
  await Promise.all([
    database.banks.where("owner").equals(owner).delete(),
    database.questions.where("owner").equals(owner).delete(),
    database.activity.where("owner").equals(owner).delete(),
  ]);
  await Promise.all([
    database.banks.bulkAdd(
      snapshot.banks.map((bank, order) => ({ ...bank, owner, order })),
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
}

export function localStore(database: CramFlowDatabase = db) {
  return {
    async read(owner: string): Promise<LocalSnapshot | null> {
      return database.transaction(
        "r",
        [
          database.banks,
          database.questions,
          database.activity,
          database.preferences,
          database.meta,
        ],
        async () => {
          const [banks, questions, activity, preferences, meta] =
            await Promise.all([
              database.banks.where("owner").equals(owner).toArray(),
              database.questions.where("owner").equals(owner).toArray(),
              database.activity.where("owner").equals(owner).toArray(),
              database.preferences.get(owner),
              database.meta.get(owner),
            ]);
          if (!meta) return null;
          return {
            banks: banks
              .sort((a, b) => a.order - b.order)
              .map(({ owner: _owner, order: _order, ...bank }) => bank as Bank),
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
      );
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
        () => writeSnapshot(database, owner, snapshot, syncedAt),
      );
    },

    // 写入前在同一个事务里比对队列签名，避免“检查完队列又冒出编辑”的窗口
    async writeIfQueueUnchanged(
      owner: string,
      snapshot: {
        banks: Bank[];
        questions: Question[];
        activity: Activity[];
        wrongThreshold: number;
      },
      expected: string,
      syncedAt = Date.now(),
    ): Promise<boolean> {
      return database.transaction(
        "rw",
        [
          database.banks,
          database.questions,
          database.activity,
          database.preferences,
          database.meta,
          database.mutations,
        ],
        async () => {
          const current = await database.mutations
            .where("owner")
            .equals(owner)
            .toArray();
          if (queueSignature(current) !== expected) return false;
          await writeSnapshot(database, owner, snapshot, syncedAt);
          return true;
        },
      );
    },

    // 活动记录不入同步队列，刷新时可以直接整表替换
    async replaceActivity(owner: string, activity: Activity[]): Promise<void> {
      await database.transaction("rw", database.activity, async () => {
        await database.activity.where("owner").equals(owner).delete();
        await database.activity.bulkAdd(
          activity.map((review) => ({ ...review, owner })),
        );
      });
    },

    // 题目按需加载，单独整表替换，不做首屏快照的一部分
    async replaceQuestions(
      owner: string,
      questions: Question[],
    ): Promise<void> {
      await database.transaction("rw", database.questions, async () => {
        await database.questions.where("owner").equals(owner).delete();
        await database.questions.bulkAdd(
          questions.map((question) => ({ ...question, owner })),
        );
      });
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
          database.mutations,
        ],
        async () => {
          await Promise.all([
            database.banks.where("owner").equals(owner).delete(),
            database.questions.where("owner").equals(owner).delete(),
            database.activity.where("owner").equals(owner).delete(),
            database.preferences.delete(owner),
            database.meta.delete(owner),
            database.mutations.where("owner").equals(owner).delete(),
          ]);
        },
      );
    },

    async pendingMutations(owner: string): Promise<PendingMutation[]> {
      return database.mutations.where("owner").equals(owner).sortBy("seq");
    },

    async pendingCount(owner: string): Promise<number> {
      return database.mutations.where("owner").equals(owner).count();
    },

    // 读改写必须在同一事务内完成，否则并发 enqueue/flush 会互相覆盖
    async mutateQueue(
      owner: string,
      reduce: (queue: PendingMutation[]) => PendingMutation[],
    ): Promise<PendingMutation[]> {
      return database.transaction("rw", database.mutations, async () => {
        const current = await database.mutations
          .where("owner")
          .equals(owner)
          .sortBy("seq");
        const next = reduce(current);
        const kept = new Map(
          next
            .filter((mutation) => mutation.seq !== undefined)
            .map((mutation) => [mutation.seq!, mutation]),
        );
        const removed = current
          .map((mutation) => mutation.seq!)
          .filter((seq) => !kept.has(seq));
        if (removed.length) await database.mutations.bulkDelete(removed);
        for (const mutation of kept.values()) {
          await database.mutations.put(mutation);
        }
        for (const mutation of next) {
          if (mutation.seq === undefined)
            await database.mutations.add(mutation);
        }
        return next;
      });
    },

    async dropMutation(seq: number): Promise<void> {
      await database.mutations.delete(seq);
    },

    // 发送期间若又产生了新编辑，保留队列行，避免丢掉尚未上传的改动
    async dropMutationIfUnchanged(
      seq: number,
      sent: PendingMutation,
    ): Promise<void> {
      await database.transaction("rw", database.mutations, async () => {
        const current = await database.mutations.get(seq);
        if (!current) return;
        const changed =
          current.op !== sent.op ||
          JSON.stringify(current.payload) !== JSON.stringify(sent.payload);
        if (!changed) await database.mutations.delete(seq);
      });
    },

    async markRetry(seq: number): Promise<void> {
      await database.mutations
        .where(":id")
        .equals(seq)
        .modify((mutation) => {
          mutation.retryCount += 1;
        });
    },

    async putBank(owner: string, bank: Bank): Promise<void> {
      const existing = await database.banks.get(bank.id);
      const order =
        existing?.order ??
        (await database.banks.where("owner").equals(owner).count());
      await database.banks.put({ ...bank, owner, order });
    },

    async putQuestion(owner: string, question: Question): Promise<void> {
      await database.questions.put({ ...question, owner });
    },

    async removeBank(owner: string, id: string): Promise<void> {
      await database.transaction(
        "rw",
        [database.banks, database.questions],
        async () => {
          await database.banks.delete(id);
          await database.questions
            .where("bankId")
            .equals(id)
            .and((question) => question.owner === owner)
            .delete();
        },
      );
    },

    async removeQuestion(owner: string, id: string): Promise<void> {
      const question = await database.questions.get(id);
      if (question?.owner === owner) await database.questions.delete(id);
    },

    async setWrongThreshold(owner: string, value: number): Promise<void> {
      await database.preferences.put({
        owner,
        wrongThreshold: value,
        updatedAt: Date.now(),
      });
    },
  };
}

export const localDb = localStore();
