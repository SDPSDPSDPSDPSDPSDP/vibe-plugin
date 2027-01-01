# shirin-vibe

Claude Code and Antigravity plugin with Shirin's skills and hooks. Public on purpose:
it holds no project code and no internal infrastructure details. Projects are
scaffolded from the private template repo with `/new-project`.

## Install

### Claude Code

Projects from the template enable it through `.claude/settings.json`. Elsewhere:

```
/plugin marketplace add SDPSDPSDPSDPSDPSDP/vibe-template
/plugin install shirin-vibe@shirin-vibe
```

### Antigravity

Point `~/.gemini/config/plugins.json` at parent directory of your local clone with full path (scans one level deep and picks up `shirin-vibe/plugin.json` live):

```json
{
  "entries": [
    { "path": "/path/to/claude-plugin" }
  ]
}
```

On Windows use forward-slash drive path (`"C:/path/to/claude-plugin"`). Or copy `shirin-vibe/` to `~/.gemini/config/plugins/shirin-vibe/`.

## Contents

| | |
|---|---|
| `/new-project` | Scaffold a project from the template: ask, prune, fill in, verify |
| `/branch-cleanup` | Template rule sync, project rules, simplify, readability, dedupe, architecture review on the branch diff. Commits per check |
| `/codebase-cleanup` | Same on every file, plus comment cleanup, UI primitives and all audits. Commits per check |
| `/sync-template-rules` | Pull newer rules, docs and root folder layout from the template into a project |
| `/deslop`, `/architecture-review`, `/db-audit` | Audits: fix what is safe, list what needs your go-ahead |
| `/agent-ready` | Research current agentic coding best practice online, then improve the codebase for it |
| `/extract-ui-primitives` | Move every generic UI piece into its own primitive component, even if used once |
| `/prune-branches` | Delete local branches whose remote is gone or whose work is merged, list doubtful ones |
| `/queue` | Work through the project's tasks in the Notion `Queue` database: group them, hand every group to an agent, commit, update the rows |
| `/session-retro` | Evaluate the conversation at its end: what went wrong, why, and which rule, template or skill change prevents it. Applies the fixes you pick |
| Stop hook | `tsc --noEmit` (TypeScript) / `ruff` + `mypy` (Python) on changed projects |
