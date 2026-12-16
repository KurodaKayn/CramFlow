import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Target } from "lucide-react";
import { PageHeader, StatCard } from "./shared";

test("统计区保留零值和说明，并使用等宽数字", () => {
  const markup = renderToStaticMarkup(
    createElement(StatCard, {
      icon: Target,
      label: "今日待练",
      value: 0,
      note: "已完成",
    }),
  );
  expect(markup).toContain("今日待练");
  expect(markup).toMatch(/tabular-nums[^>]*>0<\/span>/);
  expect(markup).toContain("已完成");
});

test("PageHeader renders only the accessible page title", () => {
  const markup = renderToStaticMarkup(
    createElement(PageHeader, { title: "Dashboard" }),
  );

  expect(markup).toBe('<h1 class="sr-only">Dashboard</h1>');
});
