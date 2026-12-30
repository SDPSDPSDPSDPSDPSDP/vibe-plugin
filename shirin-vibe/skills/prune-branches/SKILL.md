---
name: prune-branches
description: Delete local git branches whose remote branch is gone (deleted on GitHub, e.g. after a merged PR), then review every branch left and delete those whose work is provably merged. Deletes without asking, reports each hash for restore, and lists doubtful branches for the user to decide. Use when the user says "prune branches", "clean up old branches", "delete gone branches", or /prune-branches.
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

Only branches that once tracked a remote qualify here. Local-only branches (no upstream) and branches with a live remote are judged in step 7.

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

5. Nothing found -> continue with step 7.

6. Delete every candidate with `git branch -D` (`-d` refuses squash-merged branches). Do not ask first. Record each hash before deleting, for the report.

7. Review every local branch still left, except those excluded in step 3. "No upstream" is not a reason to keep a branch, and not proof that it is safe to delete. Collect evidence:

```
git for-each-ref --format="%(refname:short) %(objectname:short) %(committerdate:relative) %(upstream:short) %(upstream:track)" refs/heads
gh pr list --state merged --limit 200 --json number,headRefName,headRefOid
gh pr list --state open --limit 200 --json number,headRefName
git merge-base --is-ancestor <branch> origin/<default>
git merge-base --is-ancestor <branch> <headRefOid>
git cherry origin/<default> <branch>
```

Test each branch against the head of every merged PR, not only a PR with its own name: a branch merged into another branch lands through that branch's PR. If a `headRefOid` is missing locally, run `git fetch origin refs/pull/<pr>/head` first. An error from `merge-base` (exit code above 1) is not proof.

8. Sort each remaining branch into one group:
- **Merged**: tip is an ancestor of `origin/<default>` or of a merged PR's head, or `git cherry` prints no `+` line. No open PR. Delete with `git branch -D`, without asking.
- **Doubtful**: has commits that are not proven merged, but looks abandoned: closed PR, no commits for over a month, or work superseded on the default branch. Read `git log origin/<default>..<branch>` and `git diff origin/<default>...<branch> --stat` before judging. Do not delete. Recommend delete or keep, with the reason, and ask.
- **Active**: open PR or recent unmerged commits. Keep.

Never delete remote branches in this skill. If a branch in the Merged group still has a live remote, delete only the local copy and mention the remote.

Deletion is recoverable: `git branch <name> <hash>` recreates the branch while git keeps the commits (unreachable objects survive at least 2 weeks before `git gc` prunes them). Merged branches are also preserved in `main` and in GitHub's `refs/pull/<pr>/head`.

## Report

Terse. One line per branch. No prose.

```
<branch> - deleted (<hash>) - merged (#<pr>) | no merged PR | unknown.
<branch> - deleted (<hash>) - contained in <default> | #<pr>.
<branch> - kept: reason.
<branch> - doubtful (<n> unmerged commits, <age>): recommend delete | keep, reason.
```

List `no merged PR` and `unknown` branches last under a warning: their remote was deleted without a merge, so the local copy may have been the only one. Restore them soon if needed, before `git gc` prunes the commits.

Account for every local branch: none may go unmentioned. If any are doubtful, ask which to delete.

End with restore hint: `git branch <name> <hash>` recreates any deleted branch.
