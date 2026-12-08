---
name: db-audit
description: Audit every database query and its related code for inefficiency. Use when the user says "audit the queries", "db audit", or /db-audit. Fixes what it can, lists what needs the user's go-ahead.
---

# DB Audit

Look at all the database queries and the related code, and do a complete audit of what is not as efficient as it could be. Use the Supabase MCP when available to check the live schema and indexes.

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
