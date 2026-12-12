# Subagent-Driven Development — Read-Only Asynchronous Adaptation

Adapted from Superpowers subagent-driven-development. Revision and license are recorded in the parent skill. This intentionally changes upstream role assignment; it is not an unmodified installation.

## Roles

- Main agent: understand requirements, decompose tasks, implement, test, commit, assess findings, and fix defects while advancing the queue.
- Reviewer subagent: independently verify a fixed commit and report evidence. Never implement, fix, or commit.

## Preserve Review Perspectives, Remove Serial Gates

Normally use one reviewer per handoff to assess both:
1. Specification compliance: acceptance criteria, missing behavior, scope expansion, and inconsistent results.
2. Quality and regression: concrete defects, edge cases, security and data impact, and whether tests establish the claimed behavior.

Do not wait for a spec reviewer to pass before launching a quality reviewer. If scope justifies separate reviewers, launch both in parallel and track both reports. The main agent still continues implementation, and both reports must be resolved before completion.

## Context and Execution Isolation

Provide complete task requirements, necessary background, fixed base/head SHAs, executed tests, and the permitted isolated test environment. Reviewers must not infer an old commit's behavior from files being changed by the main agent.

Read static evidence from fixed Git objects. For dynamic validation, the main agent supplies an isolated snapshot or worktree at the fixed head, with isolated caches and test data. Reviewers must not switch branches, reset the implementation workspace, modify the index, install dependencies, or automatically format source.

## Report and Continue

- PASS: agreed checks completed without confirmed defects. State the actual scope; do not generalize beyond evidence.
- ISSUES: concrete findings with evidence. The main agent assesses and fixes them at a commit boundary.
- BLOCKED: missing context, environment, or safe verification conditions. State the gap and retain all completed static checks and discovered findings.

List dynamic verification status separately from the overall result. Blocked checks do not erase confirmed findings.

A reviewer's self-reported success does not replace inspection of its evidence. A pending report must not be forgotten, and ordinary pending review must not stop useful independent implementation.
