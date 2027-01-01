---
name: codebase-cleanup
description: Clean up the entire codebase - sync rules from the template, enforce project rules, simplify, readability, strip stale comments, extract UI primitives, dedupe across all tracked source files, then run deslop, architecture review, DB, security and performance audits, then agent-ready (researches agentic coding best practice online) (each fixes what it can), then prune gone and merged local branches. Commits after every check. Scope defaults to the whole codebase, or a folder/path the user names. Use when the user says "clean the codebase", "codebase cleanup", "clean everything", "run codebase cleanup on <folder>", or /codebase-cleanup.
---

# Codebase Cleanup

Clean the codebase. Orchestrator - same checks as branch-cleanup plus `clean-comments` and `extract-ui-primitives`, but scope is every tracked source file (or the paths the user names), not just the branch diff.

## Scope

Scope comes from the user. Always follow what they ask for:
- User names folders/paths (e.g. "run codebase cleanup on src/components") -> scope is only those paths: `git ls-files <path>...`
- No scope given -> entire codebase: `git ls-files`

Scope is where to look first, not a limit. Fix issues found outside scope or pre-existing issues too.

Drop non-source files: lockfiles, generated code, build output, vendored deps, binaries, images, fonts, migrations. Pass the remaining list to each check.

## Commits

Starting this skill is the user's permission to commit on the working branch, nothing more. Never push, merge, or commit to the default branch.

**Before the first check:** the working tree must be clean (`git status --short`). If not, stop and ask what to do with the changes. On the default branch: create one branch for the run (`codebase-cleanup-<yyyy-mm-dd>`, add a suffix if taken). On another branch, stay there.

**Each check commits its own work** before the next one starts. Put these rules in every check subagent's prompt (no subagents: follow them yourself):

- Run the project's checks for the changed files first. Commit only when they pass.
- One commit per check. Split only when its changes are clearly unrelated and do not share files. No changes: no commit.
- Stage by path, never `git add -A`. Follow the repo's commit message style and name what changed, not only the check.
- Hook fails: fix the cause, never `--no-verify`. Never amend or rewrite earlier commits.
- A check that starts its own agents: those agents do not commit, the check's subagent does.
- Leave the working tree clean. Cannot get a change to pass: undo only that change and report it.
- Return the commit hash(es) with the report.

**After each check:** run `git status --short` and `git log --oneline -3`. Leftover changes or a missing commit: send it back to the same subagent before starting the next check. `prune-branches` changes no files, so it has nothing to commit.

## Checks

Run each skill in order, passing it the in-scope file list. Apply only justified changes - skip a check if nothing in scope qualifies.

**All steps strictly sequential. Never run them in parallel.** One check at a time. Wait for it to finish fully before starting the next - each check edits files the next one reads. If your tool supports subagents, delegate each skill to one, but spawn only one subagent at a time and wait for its result (never background it, never launch two in the same turn).

Each check fixes what it is confident about and returns a numbered "needs your go-ahead" list instead of stopping to ask. Collect those lists. Do not ask the user anything until the final report.

**Models:** every check subagent (steps 1-13) uses `model: sonnet`, except `architecture-review` and the security audit, which use `model: opus` (in Antigravity use `TypeName: self` with `Model: inherit`, and `Model: pro` for those two) - they reason across the whole codebase and run rarely.

1. `sync-template-rules` - repo-wide, ignores file scope. Syncs rules plus their enforcers (hooks, lint, rule tests, CI) and moves root folders that break the template layout. Runs first so later checks enforce the latest rules. Fixes violations of the new enforcers itself, possibly with its own parallel agents on disjoint files; wait for it to finish.
2. `project-rules`
3. `simplify-code`
4. `readability`
5. `clean-comments`
6. `extract-ui-primitives` - skip if no UI code. Runs before dedupe so `detect-duplication` sees the extracted primitives.
7. `detect-duplication` - look for duplication across all files in scope, not just within one file
8. `deslop`
9. `architecture-review` - runs on the cleaned-up code.
10. `db-audit`
11. Security audit - no skill. Subagent prompt: "Do a complete security audit of this codebase like an expert. Follow the Fix or ask rules in the `db-audit` skill."
12. Performance audit - no skill. Subagent prompt: "Do a complete performance audit of this codebase like an expert. Follow the Fix or ask rules in the `db-audit` skill."
13. `agent-ready` - repo-wide, ignores file scope. Last check, so it sees the final code and rules.
14. `prune-branches` - repo-wide, ignores file scope. Runs last; deletes gone and provably merged branches without asking, lists doubtful ones.

Steps 8-13 cover the whole codebase by default. If the user named a scope, tell them to limit the work to those paths.

## After changes

1. Triage the open items (below).
2. Run typecheck/lint for the project (see project's own docs/AGENTS.md for exact commands).
3. Commit the triage fixes by the same rules, one commit per group of related items.
4. Report what changed and what was skipped.

## Triage open items

You own this codebase. Act like its owner and lead engineer, not a contractor asking for sign-off. The user wants decisions made and work done, not a menu. The collected "needs your go-ahead" lists are usually long because checks over-ask. Before reporting, go through every item, one by one, in the main thread, and put each in exactly one bucket:

- **Drop:** wrong, already fixed by a later check, a duplicate, or not worth doing.
- **Do it:** the default. Anything inside this repo and its own database that has a sensible answer. Includes: masking or removing private data and migrating the project's own rows to match (via the project's migration flow), auth hardening, design-consistency calls (match the existing pattern), config entries for verified tool false positives, docs and agent-file edits, moving files, small user-visible fixes. Re-run the affected check's verification after.
- **Decide:** a "keep or change?" question with a defensible answer. Pick it, give the reason in one line. Leaving something as is counts as a decision, not a question.

Size is never a reason to defer. A migration, refactor or rewrite across many files is "Do it" work for this run, not work for later.
- **Keep for user:** only when the user truly must act or answer: information you cannot find (in the repo, its docs, project registry or MCP tools), changes in other repos or shared accounts, credentials, money (new paid service), deleting content the user created, an edit a permission check or classifier blocked, or a product direction with no defensible default.

Before keeping an item, ask: "Would a senior owner of this repo need to ask anyone about this?" If no, do or decide it. Expect the kept list to be short, often empty.

In the report, add fixes under `Changed` with a `Triage` heading, then `Decided` (item - decision. reason.) and `Dropped` (one line each with the reason). Only kept items go in `Needs your go-ahead`.

## Report

Terse. No prose, no praise.

```
## Changed
file:line - what. why. (<hash>)

## Needs your go-ahead
1. file:line - problem. why not done. what you need from the user.
```

Start with the branch name and that nothing was pushed. Put the `sync-template-rules` report next. Then one `Changed` section grouped by check. Then the deslop and `extract-ui-primitives` manual browser checklists and the `prune-branches` result.

Then the `Decided` and `Dropped` items from triage. End with one merged `Needs your go-ahead` list of the items triage kept, numbered across the whole run so the user can answer by number. Drop duplicates. This list is the last thing in the reply.
