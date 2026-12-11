import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = new Hono();

// API 路由（目前空骨架）
app.get("/api/health", (c) => c.json({ ok: true }));

// 生产模式：Hono 同时托管前端静态产物
// 开发时 Vite(5173) + Hono(3000) 双进程
// TRAE 部署时 Hono 单进程监听一个端口
const isProd = process.env.NODE_ENV === "production";
if (isProd) {
  const staticRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "web-dist",
  );

  app.get("*", async (c) => {
    const url = new URL(c.req.url);
    let filePath = path.join(staticRoot, url.pathname);
    // 防路径穿越
    if (!filePath.startsWith(staticRoot)) {
      return c.notFound();
    }
    try {
      const stat = await fs.stat(filePath);
      if (stat.isDirectory()) {
        filePath = path.join(filePath, "index.html");
      }
      const body = await fs.readFile(filePath);
      const mimeType = mimeOf(filePath);
      return new Response(body, { headers: { "Content-Type": mimeType } });
    } catch {
      // SPA fallback: 404 回 index.html
      try {
        const index = await fs.readFile(path.join(staticRoot, "index.html"));
        return new Response(index, {
          headers: { "Content-Type": "text/html" },
        });
      } catch {
        return c.notFound();
      }
    }
  });
}

function mimeOf(p: string): string {
  const ext = path.extname(p).toLowerCase();
  return (
    (
      {
        ".html": "text/html",
        ".js": "application/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".ico": "image/x-icon",
        ".woff": "font/woff",
        ".woff2": "font/woff2",
        ".ttf": "font/ttf",
      } as Record<string, string>
    )[ext] ?? "application/octet-stream"
  );
}

const port = Number(process.env.PORT ?? 3000);
console.log(`CramFlow server listening on :${port}`);

serve({ fetch: app.fetch, port });
