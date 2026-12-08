---
name: prune-branches
description: Delete local git branches whose remote branch is gone (deleted on GitHub, e.g. after a merged PR). Deletes them without asking and reports each hash for restore. Use when the user says "prune branches", "clean up old branches", "delete gone branches", or /prune-branches.
model: sonnet
---

# Prune Branches

## Steps

1. Refresh remote state and drop stale remote-tracking refs:

```
git fetch --all --prune
```

2. Find local branches whose upstream is gone:

```
git for-each-ref --format="%(refname:short) %(upstream:track)" refs/heads | grep "\[gone\]"
```

Only branches that once tracked a remote qualify. Never touch local-only branches (no upstream) - they may be unpushed work.

3. Exclude:
- Current branch (`git branch --show-current`).
- `main` / `master` / default branch.
- Branches checked out in another worktree (`git worktree list`).

4. For each candidate, show last commit and its merged PR:

```
git log -1 --format="%h %cr %s" <branch>
gh pr list --state merged --head <branch> --json number --jq '.[0].number'
```

Do not use `git branch --merged main`: squash merges never put the branch's commits in main's history, so it reports every squash-merged branch as unmerged. If `gh` is unavailable, say so and label every candidate `unknown`.

5. Nothing found -> say so and stop.

6. Delete every candidate with `git branch -D` (`-d` refuses squash-merged branches). Do not ask first. Record each hash before deleting, for the report.

Deletion is recoverable: `git branch <name> <hash>` recreates the branch while git keeps the commits (unreachable objects survive at least 2 weeks before `git gc` prunes them). Merged branches are also preserved in `main` and in GitHub's `refs/pull/<pr>/head`.

## Report

Terse. One line per branch. No prose.

```
<branch> - deleted (<hash>) - merged (#<pr>) | no merged PR | unknown.
<branch> - skipped: reason.
```

List `no merged PR` and `unknown` branches last under a warning: their remote was deleted without a merge, so the local copy may have been the only one. Restore them soon if needed, before `git gc` prunes the commits.

End with restore hint: `git branch <name> <hash>` recreates any deleted branch.
