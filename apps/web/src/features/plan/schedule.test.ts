import { expect, test } from "vitest";
import { practiceOrder, reviewWeek } from "./schedule";
import type { PlanProject } from "@/lib/queries";

const project: PlanProject = {
  id: "a",
  phase: "review",
  score: 70,
  completed: 0,
  remaining: 0,
  nextDate: "2027-01-01",
  finalDate: "2027-01-01",
  targetDate: "2027-01-03",
};

test("prioritizes unfinished practice without changing server order", () => {
  const projects = [
    { ...project, id: "done", completed: 1 },
    { ...project, id: "idle" },
    { ...project, id: "new", remaining: 1 },
    { ...project, id: "started", remaining: 1, completed: 1 },
  ];
  expect(practiceOrder(projects).map((p) => p.id)).toEqual([
    "started",
    "new",
    "idle",
    "done",
  ]);
  expect(projects[0].id).toBe("done");
});

test("counts known practice dates once per project, excluding exams", () => {
  const week = reviewWeek({
    day: "2026-12-31",
    queue: [],
    completed: 1,
    projects: [
      project,
      {
        ...project,
        id: "b",
        completed: 1,
        nextDate: null,
        finalDate: "2027-01-02",
        targetDate: "2027-01-04",
      },
    ],
  });
  expect(week.map((day) => day.count)).toEqual([1, 1, 1, 0, 0, 0, 0]);
  expect(week[6].key).toBe("2027-01-06");
});
