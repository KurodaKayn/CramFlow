import type { Hono } from "hono";
import type { QuestionRepository } from "../repositories/mysql/questions";
import type { WorkspaceRepository } from "../repositories/mysql/workspace";
import { InputError } from "../services/workspace";
import { questionService } from "../services/questions";
import type { PracticeRepository } from "../repositories/mysql/practice";
import { memoryStats, mistakeProgress } from "../services/practice";

type Env = { Variables: { user: { id: string; email: string; name: string } } };
export function mountQuestions(
  api: Hono<Env>,
  repo: QuestionRepository,
  workspace: WorkspaceRepository,
  practice: PracticeRepository,
) {
  const service = questionService(repo, workspace);
  api.get("/questions", async (c) => {
    const userId = c.get("user").id;
    const [questions, sessions] = await Promise.all([
      repo.list(userId),
      practice.list(userId),
    ]);
    const now = new Date();
    return c.json(
      questions.map((q) => {
        const memory = memoryStats([q.id], sessions, now);
        let status = "borderline";
        if (!memory.studied) status = "unseen";
        else if (memory.mastered) status = "stable";
        else if (memory.highRisk) status = "high_risk";
        return {
          ...q,
          ...mistakeProgress(q.id, sessions),
          mastery: memory.currentRetention,
          status,
        };
      }),
    );
  });
  api.post("/projects/:id/questions", async (c) =>
    c.json(
      await service.import(
        c.get("user").id,
        c.req.param("id"),
        await c.req.json(),
      ),
    ),
  );
  api.patch("/questions/:id", async (c) =>
    c.json(
      await service.update(
        c.get("user").id,
        c.req.param("id"),
        await c.req.json(),
      ),
    ),
  );
  api.delete("/questions/:id", async (c) => {
    const userId = c.get("user").id;
    if (!(await repo.get(userId, c.req.param("id"))))
      throw new InputError("error.question_not_found", 404);
    await repo.remove(userId, c.req.param("id"));
    return c.json({ ok: true });
  });
}
