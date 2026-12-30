---
name: session-retro
description: Evaluate the current conversation at its end - what went wrong, why, and which change to the agent instructions, Shirin's data science template or the skills used prevents it next time. Proposes concrete edits, applies only the ones the user picks. Use when the user says "evaluate this session", "session retro", "what went wrong this session", "what can we learn from this session", or /session-retro.
---

# Session Retro

Turn this session's mistakes into rule, template or skill changes, so they do not happen again. Text after the command (`/session-retro the failed deploy`) narrows the scope to that topic.

Do the analysis in this chat, not in a subagent: only this chat saw the session. Change nothing before the user has picked (step 5).

## 1. Collect what went wrong

Go through the whole conversation, first message to last. Look for:

- User corrections, repeated requests, rejected or reverted work, visible annoyance. Strongest signal.
- Wrong assumptions: a guess where a check or question was needed.
- Work claimed done that was not, or not verified.
- Failed commands, retries, dead ends, wrong tool or path.
- Instructions, rules or skill steps that were ignored, unclear, contradictory, outdated or missing.
- Scope: did more or less than asked. Needless questions.
- Waste: long detours, repeated reads, information that a rule could have given up front.

Every finding needs evidence from the session: a quote, command or error. No evidence, no finding. Judge your own work as strictly as anything else, and never blame the user's prompt when a rule or skill could have caught it.

Start of the conversation summarized away: read the missing part from the session transcript if the tool keeps one (Claude Code: `~/.claude/projects/<project>/<session-id>.jsonl`). Filter for user messages and errors, never load the whole file. Not available: say which part was not reviewed.

## 2. Find the root cause

Read the instructions that applied, as they are now: the repo's `AGENTS.md` / `CLAUDE.md` and linked docs, the user's global instructions, and the `SKILL.md` of every skill used. Then pick one cause per finding:

- **Missing**: no instruction covers it.
- **Unclear**: instruction exists, but allows the wrong reading, or contradicts another one.
- **Ignored**: instruction is clear and was in context, but was not followed. More or louder text rarely helps. Prefer an enforcer (hook, lint rule, test, deny entry, CI step), or shorten and move the rule.
- **Not loaded**: instruction exists, but not where the agent reads it, or the skill did not trigger.
- **One-off**: typo, outage, model slip without a pattern. No change needed.

Findings with the same cause become one finding.

## 3. Pick the place for the fix

One fix, one place: the narrowest one that covers every case.

| Problem applies to | Fix goes in |
|---|---|
| Only this repo | This repo's `AGENTS.md`, docs, or enforcer |
| Every project built from the template | Template repo: rule plus its enforcer. Projects receive it through `/sync-template-rules`, so do not also add it here |
| Scaffolding (`/new-project`) | Template repo: `template/MODULES.md` or `template/prune.sh` |
| How one skill works or triggers | That skill's `SKILL.md`, in its source repo |
| How the agent works with this user, in any project | User's global instructions (`~/.claude/CLAUDE.md`) |

Third-party skill or plugin: its source is not the user's to edit. Fix it through the instructions above, or list it as an upstream issue.

Test each fix before you propose it:

- Would it have prevented this exact problem? If not, drop it.
- Is it likely to come up again? If not, call it one-off.
- Does an existing rule already say it? Then edit that rule, do not add a second one.
- Does it cost more than it saves? Instructions are read every session. Removing or shortening a rule is a valid fix.

Few strong fixes beat a long list. Nothing worth changing is a valid result: say so.

## 4. Report

Terse. Most costly problem first.

```
## What went wrong
1. problem. evidence: "quote" / command / error. cause: missing | unclear | ignored | not loaded.

## Proposed fixes
1. (fixes #1) repo - file: exact new or changed text, or the enforcer to add.

## One-offs, no change
- problem. why no change.

## Keep
- what worked well and must not be broken by the fixes. Only if a fix touches it.
```

Then ask which fixes to apply, by number.

## 5. Apply the picked fixes

- **Find the source repo**: `find_project` of the `my-projects` MCP (`local_dirs`), for the template (`data-science-template`) and for this plugin (`shirin-vibe`, repo `vibe-template`). No local checkout: clone it next to the user's other repos, after asking. Never edit an installed plugin copy (`~/.claude/plugins/**`): the next update overwrites it.
- **Other repo than the current one**: read its `AGENTS.md` first and follow it (version bump, checks). Uncommitted changes there: stop and ask. On its default branch: create a branch from the updated default branch first.
- **Public repos** (this plugin is one): describe the general rule only. No project names, internal hostnames, code, data or quotes from the session.
- Match the style of the file you edit. Rewrite or merge existing lines before adding new ones.
- Run the repo's checks. New enforcer: prove that it fails on the original mistake and passes on the fix.
- Commit, push or open a PR only when the user asks.

End with one line per fix:

```
<repo> - <file> - applied: what. branch. checks: ok | failed (why).
```

Mention what is still needed before a fix works: merge, plugin update, or `/sync-template-rules` in the projects.
