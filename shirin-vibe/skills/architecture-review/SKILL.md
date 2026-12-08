---
name: architecture-review
description: Expert review of the codebase's architecture - whole codebase, or the files a branch touches and the feature it adds. Use when the user says "review the architecture", "architecture review", "review this branch's architecture", or /architecture-review. Fixes what it can, lists what needs the user's go-ahead. Also run by branch-cleanup and codebase-cleanup.
---

# Architecture Review

Review the architecture like an expert, including the database architecture. Use the Supabase MCP when available to check the live schema.

## Scope

- Given a file list from a branch (e.g. by branch-cleanup), or the user asks about this branch -> branch mode. Otherwise -> whole codebase.
- Branch mode: get the files with `git diff main...HEAD --name-only` if none were given. Read the full branch diff (`git diff main...HEAD`) to understand the feature, then read the code it touches and calls, not just the diff. Take a critical look at both the files and the feature:
  - Does the feature fit the existing architecture (layers, module boundaries, data flow, naming, where code lives), or does it invent a parallel way?
  - Does it duplicate a responsibility an existing module already owns?
  - Coupling: new dependencies between modules, leaky abstractions, domain logic in the wrong layer.
  - Schema, API and config changes: consistent with what exists, migration-safe.
  - Would the design still hold for the next obvious change, without speculative abstractions?
- Scope is where to look first, not a limit. Fix architecture problems the branch exposes in surrounding code too.

## One owner per variant

Run in both modes. This smell only shows across files; each file looks fine alone.

Applies when the code has variants with their own data or behavior: an enum, a `kind`/`type`/`id` field, or a list of definitions (themes, plans, providers, locales, modes). Each variant's data and behavior should live in one place, its definition. Look for leaks outside it:

- Lookup tables keyed by variant id (`ICONS_BY_THEME = {...}` in TS, `PRICES = {Plan.PRO: ...}` in Python), usually read with a fallback.
- Branches on the id in consumers (`if kind == "pro"`, `switch`/`match`/`case`), especially the same branch repeated in several files.
- Constants, flags or defaults named after one variant (`isFooTheme`, `PRO_LIMIT`, a shared helper defaulting to one variant's asset). Name the capability instead.

Fix: add a field to the definition, move the data in, have consumers read it, delete the table or branches. Adding a variant must touch only its own definition. Keep a table when the data belongs to the consumer, not the variant. Definitions hold plain data, never imports from consumers (import cycles).

## Fix or ask

You own this codebase: decide like its owner. Fix every finding you are confident about. Do not ask first. Leave a finding for the user only when it needs:
- information you do not have (production domain, brand copy, artwork, real content, business rules)
- deleting data the user created (drop a table or column with real data), a breaking schema or RPC change that needs a coordinated deploy across repos, or anything else hard to undo. Masking private data and migrating the project's own rows to match is a fix.
- a product decision with no defensible default (removing a feature). Design consistency (match the existing pattern) and small visible fixes are yours to decide.
- a new dependency, a public API/route change, or a refactor so large it should be its own PR

Never invent a domain, copy or content to close a finding.

Additive schema changes (add or replace a view, function, column, index or grant) are fixes, not go-ahead items. Apply them the way the project's DB rules say (AGENTS.md / CLAUDE.md, e.g. Supabase MCP `apply_migration`) and do the follow-ups those rules list. Moving logic into the database because the project rules ask for it counts too. Project without DB rules: write the migration file and list applying it as a go-ahead item. Never change rows through MCP.

## Report

Terse. No prose, no praise.

```
## Fixed
file:line - what. why.

## Needs your go-ahead
1. file:line - problem. why not fixed. what you need from the user.
```

Number the go-ahead items so the user can answer by number. Run typecheck/lint after fixes.
