---
name: atomic-async-review
description: Execute atomic tasks with tests, commits, and background read-only reviews. Use for continuous implementation with review fixes at task boundaries. Not for review-only work.
---

# Atomic Tasks with Asynchronous Read-Only Review

The main agent plans, implements, tests, commits, and fixes. Subagents independently verify committed work without editing it. A successful commit is the handoff boundary; reviewer approval is NOT a prerequisite for starting the next task.

## Supporting Workflows

Read the relevant local adaptation as each phase begins:
- [Executing plans](references/executing-plans.md): atomic task decomposition and main-agent implementation.
- [Requesting code review](references/requesting-code-review.md): background dispatch and fixed-commit handoff.
- [Subagent-driven development](references/subagent-driven-development.md): adapted roles, review perspectives, and isolation.
- [Code reviewer](references/code-reviewer.md): the read-only reviewer prompt template.

These references form one workflow, not competing entry points. They require no global Superpowers installation. Use these adaptations rather than upstream synchronous review gates.

## Required Loop

1. Decompose the approved goal into dependency-ordered tasks with explicit scope, acceptance criteria, and tests. Each task must be independently explainable and committable.
2. Implement the current task yourself. Run meaningful tests, inspect the diff, and commit only this task and its necessary tests. Commit each feature and each independent bug fix separately. Never bypass hooks.
3. Confirm the commit succeeded, record full base/head SHAs, and dispatch a read-only reviewer in the background.
4. Immediately implement the next eligible task. Do not wait, poll, or invoke the reviewer synchronously.
5. If a report arrives mid-task, record it without switching to fixes. Finish, test, and commit the current task first. Dispatch its review, then process earlier reports that have already returned.
6. Verify each finding. Fix confirmed defects yourself as separate tasks, run regression tests, make separate fix commits, and request background re-verification. Do not mix old review fixes into new feature commits or amend reviewed history.
7. If an earlier review is still running, continue to the next eligible task. When no implementation work remains, collect all reports, resolve findings, re-verify fixes, and run final regression checks.

Commit authorization does not imply push, merge, or history-rewrite authorization. Preserve unrelated existing changes. Do not commit a feature that depends on uncommitted files.

## Track Two Queues

Use the available task tracker or session record; do not require a new plan document.

Record task ID, goal, exclusions, dependencies, acceptance criteria, test commands and results, full base/head SHAs, reviewer ID, review status, finding IDs, and fix commits.

- Implementation: pending → implementing → tests passed → committed.
- Review: awaiting dispatch → running → issues / passed / blocked.

Committed does not mean review-passed. Keep blocked and undispatched reviews visible.

Use `run_in_background: true` or the tool's equivalent. If concurrency is full, queue the review, continue independent work, and dispatch at the next task boundary. Drain this queue before completion. If background agents are unavailable, report that limitation; do not claim asynchronous verification or silently replace it with synchronous waiting.

## Prevent Concurrent State Contamination

Review fixed commit objects and the fixed base..head diff, not files the main agent is actively changing. For dynamic checks, the main agent supplies an isolated snapshot or worktree at the reviewed head, outside the implementation workspace, with isolated test data and outputs.

Reviewers must not alter the main workspace, index, shared databases, external services, or real user data. Without a safe environment, perform static review and explicitly mark dynamic validation blocked. Never infer a historical commit's behavior from a moving workspace.

## Process Findings at Commit Boundaries

Prioritize confirmed high-impact findings before starting tasks that depend on the defective behavior. If a later commit already resolved a finding, record that SHA and verification evidence. Reject incorrect findings with code or test evidence, not assertion. Do not turn stylistic preferences or out-of-scope suggestions into unsolicited work.

Ordinary review feedback must not interrupt the current task. Stop dangerous operations immediately only when evidence shows continued execution would cause data loss, security exposure, or irreversible harm. Tests failing on the current task must be fixed before its commit; environment blockers are not passing tests.

## Finish the Pipeline

Wait for outstanding reviews only when no eligible implementation work remains. Resolve all confirmed in-scope findings with tested fix commits and re-verification. Run necessary integrated regression checks at the final HEAD. Report commits, actual test evidence, review outcomes, and remaining blockers. Never convert BLOCKED into PASS.

```text
Implement A → test → commit A → launch background review A
Implement B → test → commit B → launch background review B
                              → process returned review A
Fix A-1 → regression test → commit fix A-1 → launch background re-review
Implement C → ...
No remaining work → collect reports → fix and re-verify → final regression
```

If review A is still running when B is committed, start C and handle A at a later commit boundary.

## Attribution and Adaptation

Adapted from [obra/superpowers](https://github.com/obra/superpowers/tree/917e5f53b16b115b70a3a355ed5f4993b9f8b73d/skills), revision `917e5f53b16b115b70a3a355ed5f4993b9f8b73d`: executing-plans, requesting-code-review, subagent-driven-development, and the code-reviewer template. See [LICENSE](LICENSE).

Preserve requirements-based review, isolated reviewer context, explicit commit ranges, evidence-based findings, and re-verification. Replace implementer subagents and synchronous two-stage approval gates with main-agent implementation and background read-only review. This skill defines no project layout, language, framework, or team coding conventions.
