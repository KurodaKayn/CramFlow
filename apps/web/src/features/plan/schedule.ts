import { parseISO } from "date-fns";
import type { PlanDay, PlanProject } from "@/lib/queries";
import { after, dateKey } from "@/model/planning";

function priority({ remaining, completed }: PlanProject) {
  if (remaining) return completed ? 0 : 1;
  return completed ? 3 : 2;
}

export function practiceOrder(projects: PlanProject[]) {
  return [...projects].sort((a, b) => priority(a) - priority(b));
}

export function reviewWeek({ day, projects }: PlanDay) {
  const today = parseISO(day);
  return Array.from({ length: 7 }, (_, offset) => {
    const date = after(today, offset);
    const key = dateKey(date);
    const count = projects.filter((project) =>
      offset === 0
        ? project.completed + project.remaining > 0
        : project.nextDate === key || project.finalDate === key,
    ).length;
    return { date, key, count };
  });
}
