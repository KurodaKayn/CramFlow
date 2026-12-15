import type { Hono } from "hono";
import type { PracticeRepository } from "../repositories/mysql/practice";
import type { QuestionRepository } from "../repositories/mysql/questions";
import { practiceService } from "../services/practice";
import type { WorkspaceRepository } from "../repositories/interfaces";

type Env = { Variables: { user: { id: string; email: string; name: string } } };
export function activityFrom(
  sessions: Awaited<ReturnType<PracticeRepository["list"]>>,
) {
  return sessions.flatMap((s) =>
    Object.entries(s.results).map(([id, { at, rating, correct }]) => ({
      id,
      at,
      rating,
      correct,
    })),
  );
}

export function mountPractice(
  api: Hono<Env>,
  repo: PracticeRepository,
  questions: QuestionRepository,
  workspace: WorkspaceRepository,
) {
  const service = practiceService(repo, questions, workspace);
  api.get("/activity", async (c) =>
    c.json(activityFrom(await repo.list(c.get("user").id))),
  );
  api.get("/practice", async (c) => c.json(await repo.list(c.get("user").id)));
  api.post("/practice", async (c) =>
    c.json(await service.start(c.get("user").id, await c.req.json()), 201),
  );
  api.post("/practice/:id/answer", async (c) =>
    c.json(
      await service.submit(
        c.get("user").id,
        c.req.param("id"),
        await c.req.json(),
      ),
    ),
  );
  api.post("/practice/:id/next", async (c) =>
    c.json(
      await service.next(
        c.get("user").id,
        c.req.param("id"),
        (await c.req.json()).questionId,
      ),
    ),
  );
}
