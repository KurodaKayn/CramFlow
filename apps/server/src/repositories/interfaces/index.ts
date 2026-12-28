import type { Practice, Snapshot } from "../../types/practice";

export interface PracticeRepository {
  list(userId: string): Promise<Practice[]>;
  create(userId: string, session: Practice): Promise<void>;
  removeBank(userId: string, bankId: string): Promise<void>;
  removeUser(userId: string): Promise<void>;
  change(
    userId: string,
    id: string,
    change: (session: Practice) => void,
  ): Promise<Practice | undefined>;
}
export interface QuestionRepository {
  list(userId: string): Promise<Snapshot[]>;
  get(userId: string, id: string): Promise<Snapshot | undefined>;
  insert(
    userId: string,
    bankId: string,
    id: string,
    fingerprint: string,
    data: unknown,
  ): Promise<boolean>;
  insertMany(
    userId: string,
    items: Array<{
      id: string;
      bankId: string;
      fingerprint: string;
      data: unknown;
    }>,
  ): Promise<void>;
  update(
    userId: string,
    id: string,
    fingerprint: string,
    data: unknown,
  ): Promise<void>;
  remove(userId: string, id: string): Promise<void>;
  removeBank(userId: string, bankId: string): Promise<void>;
  removeUser(userId: string): Promise<void>;
}
export interface WorkspaceRepository {
  preferences(userId: string): Promise<{ wrongThreshold: number }>;
  userByEmail(
    email: string,
  ): Promise<
    | { id: string; email: string; name: string; password_hash: string }
    | undefined
  >;
  createUser(
    id: string,
    email: string,
    name: string,
    hash: string,
  ): Promise<void>;
  userExists(userId: string): Promise<boolean>;
  deleteAccount(userId: string): Promise<void>;
  projects(userId: string): Promise<Record<string, unknown>[]>;
  project(
    userId: string,
    id: string,
  ): Promise<Record<string, unknown> | undefined>;
  createProject(userId: string, data: { id: string }): Promise<void>;
  createProjects(userId: string, data: Array<{ id: string }>): Promise<void>;
  updateProject(userId: string, id: string, data: unknown): Promise<void>;
  deleteProject(userId: string, id: string): Promise<void>;
  modelConfigs(
    userId: string,
  ): Promise<
    Array<{ id: string; provider: string; model: string; baseUrl: string }>
  >;
  saveModelConfig(
    userId: string,
    config: {
      id: string;
      provider: string;
      model: string;
      baseUrl: string;
      apiKey: string;
    },
  ): Promise<void>;
  deleteModelConfig(userId: string, id: string): Promise<void>;
  modelConfig(
    userId: string,
    id: string,
  ): Promise<
    | { provider: string; model: string; baseUrl: string; apiKey: string }
    | undefined
  >;
}
