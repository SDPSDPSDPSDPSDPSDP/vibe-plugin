---
name: branch-cleanup
description: Clean up the current branch's changed files before merge - sync rules from the template, enforce project rules, simplify, readability, dedupe, then review the architecture of the touched files and the feature they add. Commits after every check. Use when the user says "clean this branch", "branch cleanup", or /branch-cleanup.
---

# Branch Cleanup

Clean this branch before merge. Orchestrator - runs the checks below against changed files.

## Scope

Get changed files vs main:

```
git diff main...HEAD --name-only
```

Scope is where to look first, not a limit. Fix issues found outside scope or pre-existing issues too.

## Commits

Starting this skill is the user's permission to commit on the working branch, nothing more. Never push, merge, or commit to the default branch.

**Before the first check:** the working tree must be clean (`git status --short`). If not, stop and ask what to do with the changes. On the default branch: stop, there is no branch to clean.

**Each check commits its own work** before the next one starts. Put these rules in every check subagent's prompt (no subagents: follow them yourself):

- Run the project's checks for the changed files first. Commit only when they pass.
- One commit per check. Split only when its changes are clearly unrelated and do not share files. No changes: no commit.
- Stage by path, never `git add -A`. Follow the repo's commit message style and name what changed, not only the check.
- Hook fails: fix the cause, never `--no-verify`. Never amend or rewrite earlier commits.
- A check that starts its own agents: those agents do not commit, the check's subagent does.
- Leave the working tree clean. Cannot get a change to pass: undo only that change and report it.
- Return the commit hash(es) with the report.

**After each check:** run `git status --short` and `git log --oneline -3`. Leftover changes or a missing commit: send it back to the same subagent before starting the next check.

## Checks

Run each skill in order, passing it the in-scope file list. Apply only justified changes - skip a check if nothing in scope qualifies.

**Strictly sequential. Never run checks in parallel.** One check at a time. Wait for it to finish fully before starting the next - each check edits files the next one reads. If your tool supports subagents, delegate each skill to one with `model: sonnet` (`architecture-review` uses `model: opus`; in Antigravity use `TypeName: self` with `Model: inherit`, or `Model: pro` for `architecture-review`) - keeps each check's file-reading out of your own context - but spawn only one subagent at a time and wait for its result (never background it, never launch two in the same turn).

1. `sync-template-rules` - repo-wide, ignores file scope. Runs first so later checks enforce the latest rules. Fixes violations of the new enforcers itself, possibly with its own parallel agents on disjoint files; wait for it to finish.
2. `project-rules`
3. `simplify-code`
4. `readability`
5. `detect-duplication`
6. `architecture-review` - branch mode, runs on the cleaned-up code. Fixes what it is confident about, returns a numbered "needs your go-ahead" list. Do not ask the user until the final report.

## After changes

1. Bump semver for this branch's changes. Find version file(s) (`package.json`, `pyproject.toml`, `.claude-plugin/plugin.json`, etc.). Pick bump from full branch diff vs main: major - breaking change (removed/renamed public API, CLI flag, config key, skill); minor - new feature, backward compatible; patch - fix, refactor, docs, cleanup only. Compare to main's version (`git show main:<file>`) - bump once per branch, not per run. If branch already bumped enough, leave it; if bumped too little, raise it. Keep all version files and lockfiles in sync. Skip if project has no version.
2. Triage the `architecture-review` go-ahead list (below).
3. Run typecheck/lint for the project (see project's own docs/AGENTS.md for exact commands).
4. Commit the triage fixes and the version bump in separate commits, by the same rules.
5. Report what changed and what was skipped, including version bump (`old -> new`, why).

## Triage open items

You own this codebase. Act like its owner, not a contractor asking for sign-off. Go through every go-ahead item in the main thread: drop it (wrong, duplicate, not worth it), do it (default: anything in this repo and its own database with a sensible answer, then re-verify), or decide it (pick the defensible answer, one-line reason; leaving it as is is a decision). Size is never a reason to defer: a migration, type regeneration, loader rewrite or refactor across several files is normal work for this branch, so do it now. Keep it for the user only when they truly must act or answer: information you cannot find, other repos or shared accounts, credentials, money, deleting content the user created, an edit a permission check or classifier blocked, or a product direction with no defensible default. Expect the kept list to be short, often empty.

## Report

Terse. One line per item, grouped by file. No prose, no praise.

```
file:line - changed: what. why. (<hash>)
file:line - skipped: what. why.

## Needs your go-ahead
1. file:line - problem. why not done. what you need from the user.
```

Put the `sync-template-rules` report first. Then `Decided` and `Dropped` items from triage, one line each with the reason. End with the go-ahead items triage kept, numbered so the user can answer by number. Omit the section if empty. Close with the branch name and that nothing was pushed.
