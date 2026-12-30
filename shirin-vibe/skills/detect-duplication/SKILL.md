---
name: detect-duplication
description: Find and consolidate genuinely duplicated logic in the current branch's changed files. Use when the user says "detect duplication", "dedupe", or /detect-duplication. Also run by branch-cleanup.
---

# Detect Duplication

## Scope

If given a file list (e.g. by branch-cleanup), use it. Otherwise get changed files vs main:

```
git diff main...HEAD --name-only
```

## Steps

Detect clones with a tool, not by reading. From the repo root, in Bash, copy the files in scope to a temp folder and scan that:

```
d=$(mktemp -d)
tar -cf - <files in scope, each quoted, no deleted files> | tar -xf - -C "$d"
(cd "$d" && npx --yes jscpd@4 --min-lines 5 --reporters console .)
rm -rf "$d"
```

Never pass the file paths to jscpd: it reads them as globs and silently skips paths with `(`, `)`, `[` or `]` (Next.js `(group)` and `[id]` folders). Check that `Files analyzed` matches the number of files copied (non-code files may be left out).

Never add `--gitignore` or scan a directory of the repo itself: jscpd then walks `node_modules` and hangs on Windows. If jscpd runs over ~2 min, kill it (and its child `node` processes) and fall back to grep + reading.

Treat the jscpd output as candidates. Then look for duplicated logic jscpd can't see (same behavior, different wording) in files in scope. Consolidate only when it makes the code simpler. Don't create generic abstractions for two superficially similar snippets - two similar-looking blocks are not automatically duplication.

Scope is where to look first, not a limit. Fix issues found outside scope or pre-existing issues too. Only justified changes.

## Report

Terse. One line per item. No prose.

```
file:line - consolidated: what, into where.
file:line - skipped: looks similar, not duplication. why.
```
