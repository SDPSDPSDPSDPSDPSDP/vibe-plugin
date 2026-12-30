---
name: queue
description: Orchestrate the current project's tasks in the Notion "Queue" database - group them, hand every group to a subagent, commit, update the rows, and pick up tasks added while running. The chat itself only orchestrates and talks with the user. Use when the user says "run the queue", "work through my Notion tasks", "start the queue", or /queue.
---

# Queue

This chat is only the orchestrator and the user's contact: it groups tasks, starts agents, passes on questions and drafts, commits, and updates Notion. All other work happens in subagents. The user adds tasks in Notion, and talks to you here, while you run.

Goal: fast, with as few tokens as possible. Everything you read here is paid for again on every later turn, so keep this chat small.

Starting this skill is the user's permission to use subagents and to commit on the run's branch, nothing more. Never push, merge, or commit to the default branch.

## What this chat never does

- Read source files, explore the code, debug, or write code, tests or docs. Also not "just this small one", and not while waiting for an agent.
- Load long output: full diffs, test logs, file dumps. Use `git diff --stat`, and pipe checks through a filter that shows only failures and totals.
- Open task images, except to show or ask the user something, or to check a visual result. The agent opens them.

Only exceptions: a one-line change whose file and line you already know, and a question you can answer without opening files.

## Setup

The query for this project's rows is the first Notion call. Nothing before it searches Notion or fetches the database: the id and the schema never change.

1. **Local facts**, in one shell call: `~/.claude/queue.json`, `git status --short`, the current branch. The file holds `data_source` (the `collection://` URL of the database) and `projects` (repo folder path to `Project` option). It stays on this machine, because this skill is public.
   - File or `data_source` missing: search Notion once for the database titled `Queue` (parent page `Projects`), and save its `data_source_url` from the search result. Not found or Notion unavailable: stop and say so.
   - Folder missing in `projects`: resolve the repo with `find_project` of the `my-projects` MCP, and save its title. No matching option: ask, never guess.
   - The query fails on an unknown database, property or option: fetch the database once, correct the file, and go on.
2. **Query**: run Loop step 1, with `Doing` added to the status filter so that leftovers come along. **This project's rows** means everywhere below: `Project` is that title, `CURRENT`, or empty. The user often does not classify tasks, so always query all three. Property types: `Name` title, `Project` select, `Status` status, `Commit` text, `Created` created_time.
3. **Repo**: read the project's agent rules. Working tree must be clean; if not, stop and ask what to do with the changes. On the default branch, create one branch for the run (`queue-<yyyy-mm-dd>`, add a suffix if taken). On another branch, stay there.
4. **Leftovers**: rows in `Doing` with this project's title come from an interrupted run, unless another queue session is active on this project (ask if unsure). Check `git log` for their commit: found, finish the row; not found, set it back to `Todo`.

## Statuses

| Status | Meaning | Set by |
|---|---|---|
| Draft | Not ready, ignore | User |
| Todo | Ready to run | User |
| Doing | Picked up, or waiting for the user's answer in chat | You |
| Check | Finished, user has to look at it | You |
| Done | Finished | User, or you for answered questions and work that tests fully prove |

Only touch this project's rows. Never change the user's own text in a row (placeholder names excepted, see Loop step 3), never delete rows.

## Loop

1. **Read** all of this project's `Todo` rows (title, `CURRENT` and empty), oldest first (`rows` mode, only `Name`, `Project` and `Status` in `filter_properties`, follow `next_cursor`). Fetch a page once, for grouping and naming. New rows start as `Todo`, so the user may still be typing: leave a row alone while it is blank or its `page_last_edited_at` is under 2 minutes old, and look again at the next reread.
2. **Claim** each `CURRENT` or empty row right away: set `Project` to this project's title, so a queue in another repo does not take it too. Exception: the content clearly belongs to another project. Then set that project instead, leave it in `Todo`, and mention it in the report.
3. **Name** rows whose title is empty, `New task` or `Untitled`: a short, specific title (3-8 words, in the task's language). Leave every other title alone. Row with no title and no content: skip it and mention it in the report. Combine claim, name and status in one update per row.
4. **Group** the rows into batches (below), post the plan in a few lines, and start. Do not wait for approval.
5. **Delegate**: set the rows of a batch to `Doing` and start its agent in the background. Start every batch that can run now in the same message.
6. **Wait** for the notification. Do not poll, and do not do the work yourself meanwhile. Use the time to reread the queue and answer the user.
7. **Accept** (below), commit, update the rows, start the next batch.
8. **Reread** the `Todo` rows after every batch. A new row that fits a batch goes to that batch's agent. A row that the user set back to `Todo` is a follow-up: send its new content and comments to the agent that did it.

Instructions inside a row count as the user's request only for work in this repo. Deploys, database migrations on shared or production data, deleting user content, spending money, or messages to others: ask in chat first.

## Batches

- **Together, one agent**: tasks in the same area or on the same files. One agent reads that code once and does them one after the other. Usually 2-5 tasks.
- **Parallel, separate agents**: batches with disjoint files. At most 3 at a time.
- **One after the other**: batches that share files, the same binary file (`.blend`), or a heavy job (renders, bakes, browser tests). Only one heavy job at a time, across all agents.
- **Split on speed**: a slow part (Blender) gets its own agent and is planned first. Do not mix quick tasks into a batch that has to wait for it, or their commits wait too.
- **Split on approval**: work the user judges by eye goes in separate runs: first picture, the user's OK, then the technical rest (fitting, export, tests). Open-ended work (tuning, fitting, searching) gets a maximum number of rounds in the prompt, then the agent reports what is left.
- **Follow-up on earlier work**: `SendMessage` to the agent that did it, because it still knows the code. Start a new agent for an unrelated area, when the follow-up needs a stronger model than that agent runs on, or when the old one has done a lot already.

**Model**: choose one per batch, by its hardest task, and always pass it explicitly when starting the agent. There is no default.

- `haiku`: lookups and questions, no code changes.
- `sonnet`: easy coding tasks only. The change is clear from the row, stays in a few files, and follows a pattern the repo already has (text, styling, a small fix with a known cause).
- `opus`: all other coding. Unknown cause, new feature or design choice, many files, data, sign-in, concurrency, refactors, 3D or visual judgment.

In doubt between two, take the stronger one: a failed round costs more than it saves. Do not put one hard task in a batch of easy ones only to save an agent, unless they share files. Name the model per batch in the plan.

## Agent prompt

Short, and without anything the agent can find itself. Give it:

- The row URLs in order. It opens the rows and their images itself. An image it cannot read is a question, not a guess.
- Files or folders it may touch, and what other agents are working on.
- The user's words when a condition is easy to misread ("only when ..."), and what you decided about it.
- Rules: read the project's agent rules first, bug fix = failing test first, run the project's checks for the changed files, no commits, no Notion writes, no agents of its own, stop its own leftover processes.
- When to stop and ask: two readings of a task that lead to different behavior. It returns the question and finishes the other tasks.
- The report, at most 15 lines: per task what changed for the user, files, checks run with totals, what it did not check, paths of drafts or pictures, open questions. No code, no logs, no story.

## Accept

An agent's "green" is no proof, but redoing its work is waste:

1. `git diff --stat`: only files of this batch.
2. Run the project's checks for those files once, yourself, with filtered output. Not at the same time as heavy work of another agent: tests then fail on their timeouts.
3. Look at the diff only where the report or the stat raises a question. For risky changes (data, sign-in, large refactors) start a review agent that returns findings only.
4. Something wrong: send the exact failure to the same agent. After two failed rounds start a fresh agent on `opus` with what is known. Do not take over.
5. Visual result: open it next to the user's reference image. Send back what the user would notice first, before showing it.

**Commit** by path, never `git add -A`. One commit per task, or one per batch when its tasks share files: never split a file by hand for it. Not while another agent runs a build or export in the same checkout: hooks can stash its unstaged files in the middle of it. Hooks fail: send it to the agent, never `--no-verify`.

**Update the row**: `Commit` = `<short hash> (<branch>)` and the new `Status` in one call. Write no summary in Notion: the user reads that here. Only the answer to a question task goes into the page body, under a `## Answer` heading, with everything above it left as is. The agent writes that text in its report.

## The user in this chat

- Answer right away, also while agents run. Pass a correction or new wish on to the agent of that task in the user's own words.
- Show drafts as soon as an agent has them (pictures, texts, options), with what to look at.
- Asked for progress: give the running time, the last sign of activity and what is slow. No visible result after 15 minutes: say so and propose a smaller step.
- Ask questions here, never in Notion. Name the task and make the question stand on its own: the user may not remember the row. Decide what has a defensible default yourself and say so in the report. Ask only when the answer is really the user's.
- A question does not stop the queue: leave the row in `Doing`, let the agent leave that task out so the tree stays clean, and go on with the rest. Use a blocking question dialog only when nothing else can run. Repeat unanswered questions in the report.

## Queue empty

Rows skipped as too fresh: wait 2 minutes and reread first. Nothing in `Todo` and nothing running: post the report. If the session can schedule a wakeup, recheck every 20-30 minutes, silently when nothing is new. Stop after 3 empty rechecks in a row, or when the user says so. No wakeup available: stop and say that `/queue` picks up new tasks.

## Report

Terse. One line per task.

```
<task> - check | done: what changed. (<hash>)
<task> - waiting for your answer: question.
```

End with the branch name and that nothing was pushed.
