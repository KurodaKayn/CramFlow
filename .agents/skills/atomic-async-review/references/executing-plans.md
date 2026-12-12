# Executing Plans — Asynchronous Adaptation

Adapted from Superpowers executing-plans. Revision and license are recorded in the parent skill.

1. Read the approved goal or plan. Check dependencies, acceptance criteria, and unresolved decisions. Clarify material gaps instead of guessing.
2. Split work into independently testable and committable vertical tasks. Include implementation and necessary tests in the same task; do not split mechanically by file.
3. Inspect the workspace, distinguish existing changes, and record the full base SHA before starting.
4. Implement the current task yourself. Run acceptance tests; prefer a regression test for each bug fix. Fix failures and rerun. Report environmental blockers rather than counting them as passes.
5. Inspect the complete diff and index. Stage only this task. Commit immediately after its tests pass. Respect hooks; if hooks modify files, inspect and revalidate the changes before committing.
6. Confirm the commit exists, record its full head SHA, and launch background review. Mark the task committed, not review-passed.
7. At this boundary, handle previously returned reports. After the first commit there may be no older reports; start the next task immediately. Reports arriving during implementation are recorded, not acted upon mid-task.
8. Fix each confirmed independent defect separately, test, commit, and request background re-verification. Repair a known broken dependency before starting work that relies on it.
9. When no eligible implementation tasks remain, collect outstanding reviews, resolve findings, re-verify, and run final regression checks before delivery. List blockers separately.

Do not impose upstream branch-finalization, automatic merging, or mandatory implementation worktree workflows. Git operations remain subject to user authorization. An isolated review snapshot is required only when needed to safely validate a fixed commit concurrently.
