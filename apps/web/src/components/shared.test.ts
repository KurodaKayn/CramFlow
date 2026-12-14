import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PageHeader } from "./shared";

test("PageHeader renders only the accessible page title", () => {
  const markup = renderToStaticMarkup(
    createElement(PageHeader, { title: "Dashboard" }),
  );

  expect(markup).toBe('<h1 class="sr-only">Dashboard</h1>');
});
