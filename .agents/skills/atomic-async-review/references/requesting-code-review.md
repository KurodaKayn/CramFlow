# Requesting Code Review — Background Handoff

Adapted from Superpowers requesting-code-review. Revision and license are recorded in the parent skill.

## After Each Successful Commit

1. Use the full base SHA recorded before the task and the full head SHA confirmed after its commit. Do not substitute moving branch names, the live workspace, or an unchecked HEAD~1.
2. Fill the code-reviewer template linked from the parent skill. Include requirements, acceptance criteria, exclusions, change summary, executed checks, and verification gaps. Do not provide only a plan path or assume access to the main conversation.
3. Dispatch a read-only reviewer with `run_in_background: true` or equivalent. Explicitly request verification, not implementation. Confirm dispatch and record the reviewer ID and commit range.
4. Immediately continue the next eligible task. Do not wait, repeatedly query progress, or duplicate an active review for the same scope.
5. Record reports as they arrive. Process them only after the current task has been tested and committed. Supply missing context if needed, without turning ordinary review into a blocking conversation.

## Findings and Re-verification

- Check findings against their evidence and current HEAD. The main agent fixes confirmed bugs, each with tests and its own commit, then launches background re-verification.
- A re-verification handoff includes original finding IDs, original reviewed head, fix base/head, intended correction, and regression evidence. Inspect the fixed head, not just the patch, to establish that the original defect is gone.
- Record static conclusions separately from missing dynamic checks. BLOCKED is not PASS.
- If dispatch fails or concurrency is full, retain an awaiting-dispatch entry. Continue independent work and retry at a later commit boundary. If background execution is unavailable, explicitly report the limitation.
- If a reviewer fails or stops, record why and restore context or dispatch a replacement at a boundary. No report is not approval.

Do not inherit the upstream requirement to wait for review and fix every important finding before proceeding with the next task. Reviews run concurrently; ordinary fixes are scheduled at commit boundaries. Only demonstrated immediate harm warrants interrupting the current task.
