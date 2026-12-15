import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { WorkspaceRepository } from "../repositories/mysql/workspace";
import { InputError, tokenHash, workspaceService } from "../services/workspace";

import type { QuestionRepository } from "../repositories/mysql/questions";
import { mountQuestions } from "./questions";
import type { PracticeRepository } from "../repositories/mysql/practice";
import { activityFrom, mountPractice } from "./practice";
import { memoryStats } from "../services/practice";
import { planDays, planRequest } from "../services/plan";
import { aiService } from "../services/ai";

type Env = { Variables: { user: { id: string; email: string; name: string } } };
export function createApi(
  repo: WorkspaceRepository,
  questions: QuestionRepository,
  practice: PracticeRepository,
) {
  const api = new Hono<Env>();
  const service = workspaceService(repo);
  const ai = aiService(repo);
  api.onError((error, c) => {
    if (error instanceof InputError)
      return c.json({ error: error.message }, error.status);
    if (error instanceof SyntaxError)
      return c.json({ error: "error.invalid_json" }, 400);
    console.error(error);
    return c.json({ error: "error.server_unavailable" }, 500);
  });
  api.use("*", async (c, next) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
      const origin = c.req.header("origin");
      const host = c.req.header("host");
      if (
        origin &&
        host &&
        new URL(origin).host !== host &&
        process.env.NODE_ENV === "production"
      )
        return c.json({ error: "error.cross_site_forbidden" }, 403);
      if (!c.req.header("content-type")?.startsWith("application/json"))
        return c.json({ error: "error.json_required" }, 400);
    }
    await next();
  });
  api.get("/health", (c) => c.json({ ok: true }));
  for (const action of ["register", "login"] as const) {
    api.post(`/auth/${action}`, async (c) => {
      const input = await c.req.json();
      if (!input || typeof input !== "object" || Array.isArray(input))
        throw new InputError("error.json_object_required");
      const { token, user } = await service.authenticate(
        input,
        action === "register",
      );
      setCookie(c, "session", token, {
        httpOnly: true,
        sameSite: "Lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 30 * 86400,
      });
      return c.json({ user });
    });
  }
  api.use("*", async (c, next) => {
    const token = getCookie(c, "session");
    const user = token ? await repo.session(tokenHash(token)) : undefined;
    if (!user) return c.json({ error: "error.unauthorized" }, 401);
    c.set("user", user);
    await next();
  });
  api.get("/auth/me", (c) => c.json({ user: c.get("user") }));
  api.post("/auth/logout", async (c) => {
    await repo.deleteSession(tokenHash(getCookie(c, "session")!));
    deleteCookie(c, "session", { path: "/" });
    return c.json({ ok: true });
  });
  api.get("/preferences", async (c) =>
    c.json(await repo.preferences(c.get("user").id)),
  );
  api.get("/ai/configs", async (c) =>
    c.json(await ai.configs(c.get("user").id)),
  );
  api.post("/ai/configs", async (c) =>
    c.json(await ai.saveConfig(c.get("user").id, await c.req.json()), 201),
  );
  api.delete("/ai/configs/:id", async (c) => {
    await ai.deleteConfig(c.get("user").id, c.req.param("id"));
    return c.json({ ok: true });
  });
  api.post("/ai/chat", async (c) => {
    const input = await c.req.json();
    return c.json(
      await ai.chat(c.get("user").id, input?.configId, input?.messages),
    );
  });
  api.post("/ai/convert", async (c) => {
    const input = await c.req.json();
    return c.json(
      await ai.convert(c.get("user").id, input?.configId, input?.text),
    );
  });
  api.patch("/preferences", async (c) => {
    const input = await c.req.json();
    const threshold = input?.wrongThreshold;
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 4)
      throw new InputError("error.threshold_invalid");
    return c.json(await repo.setPreferences(c.get("user").id, threshold));
  });
  mountQuestions(api, questions, repo, practice);
  mountPractice(api, practice, questions, repo);
  api.get("/today", async (c) => {
    const userId = c.get("user").id;
    const [items, projects, sessions] = await Promise.all([
      questions.list(userId),
      repo.projects(userId),
      practice.list(userId),
    ]);
    const request = planRequest({ offset: Number(c.req.query("offset") ?? 0) });
    return c.json(planDays(items, projects, sessions, request)[0]);
  });
  api.post("/plan", async (c) => {
    const userId = c.get("user").id;
    const request = planRequest(await c.req.json().catch(() => ({})));
    const [items, sessions, projects] = await Promise.all([
      questions.list(userId),
      practice.list(userId),
      repo.projects(userId),
    ]);
    return c.json(planDays(items, projects, sessions, request));
  });
  async function projectData(userId: string) {
    const [items, sessions, projects] = await Promise.all([
      questions.list(userId),
      practice.list(userId),
      repo.projects(userId),
    ]);
    const now = new Date();
    const banks = projects.map((project) => {
      const bankQuestions = items.filter((q) => q.bankId === project.id);
      const stats = memoryStats(
        bankQuestions.map((q) => q.id),
        sessions,
        now,
        typeof project.examDate === "string" ? project.examDate : undefined,
      );
      return {
        ...project,
        questionCount: bankQuestions.length,
        predictedScore: stats.examRetention,
        accuracy: stats.accuracy,
        mastered: stats.mastered,
        highRisk: stats.highRisk,
      };
    });
    return { banks, sessions };
  }
  api.get("/projects", async (c) =>
    c.json((await projectData(c.get("user").id)).banks),
  );
  api.get("/workspace", async (c) => {
    const userId = c.get("user").id;
    const [{ banks, sessions }, preferences] = await Promise.all([
      projectData(userId),
      repo.preferences(userId),
    ]);
    return c.json({ banks, activity: activityFrom(sessions), preferences });
  });
  api.get("/projects/:id/memory", async (c) => {
    const userId = c.get("user").id;
    const project = await repo.project(userId, c.req.param("id"));
    if (!project) throw new InputError("error.project_not_found", 404);
    const items = (await questions.list(userId)).filter(
      (question) => question.bankId === c.req.param("id"),
    );
    const requestedAt = c.req.query("at");
    const at = new Date(
      requestedAt && /^\d{4}-\d{2}-\d{2}$/.test(requestedAt)
        ? `${requestedAt}T23:59:59.999Z`
        : (requestedAt ?? new Date().toISOString()),
    );
    if (Number.isNaN(at.getTime())) throw new InputError("error.invalid_date");
    return c.json(
      memoryStats(
        items.map((question) => question.id),
        await practice.list(userId),
        at,
        typeof project.examDate === "string" ? project.examDate : undefined,
      ),
    );
  });
  api.post("/projects", async (c) =>
    c.json(
      await service.createProject(c.get("user").id, await c.req.json()),
      201,
    ),
  );
  api.patch("/projects/:id", async (c) =>
    c.json(
      await service.updateProject(
        c.get("user").id,
        c.req.param("id"),
        await c.req.json(),
      ),
    ),
  );
  api.delete("/projects/:id", async (c) => {
    const userId = c.get("user").id;
    if (!(await repo.project(userId, c.req.param("id"))))
      throw new InputError("error.project_not_found", 404);
    await questions.removeBank(userId, c.req.param("id"));
    await repo.deleteProject(userId, c.req.param("id"));
    return c.json({ ok: true });
  });
  api.notFound((c) => c.json({ error: "error.not_found" }, 404));
  return api;
}
