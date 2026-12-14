---
name: simplify-code
description: Simplify the current branch's changed files - remove unrequested abstractions, over-engineering, unneeded nesting. Use when the user says "simplify code" or /simplify-code. Also run by branch-cleanup.
---

# Simplify Code

## Scope

If given a file list (e.g. by branch-cleanup), use it. Otherwise get changed files vs main:

```
git diff main...HEAD --name-only
```

## Steps

Find dead code with a tool first - unused files, exports, dependencies. Run knip in the folder whose `package.json` lists the framework (`web/` in template projects), never from a repo root that only forwards scripts: knip turns on its Next, Vitest and other plugins from that file's dependencies, and without them every page and route looks unused.

```
npm run knip -- --reporter compact           # project has a knip script (root forwards it to web/)
cd web && npx --yes knip --reporter compact  # no script yet
```

Grep each finding inside scope before deleting. Knip misreads entry points it has no plugin for (hook scripts, separate workers, scaffold helpers with no caller yet) as unused: list those in `knip.config.ts` (`entry`, `ignoreDependencies`) with a one-line why, never delete them. Then:

Simplify, no duplication, SOLID, clean code. Nested folder structure and small files. Limited nesting in code itself. Be careful of over-engineering.

No unrequested abstractions: no interface with one implementation, no factory for one product, no config for a value that never changes. No speculative flexibility for hypothetical future requirements.

Scope is where to look first, not a limit. Fix issues found outside scope or pre-existing issues too. Only justified changes.

## Report

Terse. One line per item. No prose.

```
file:line - changed: what. why.
file:line - skipped: what. why.
```
