---
name: sync-template-rules
description: Update the current repo's rule and docs markdown (AGENTS.md, CLAUDE.md, docs/**, module READMEs), its root folder layout and the tooling that enforces those hard rules (pre-commit hooks, ruff/mypy/pytest config, rule tests, ESLint/Stylelint/husky, Claude deny list, CI gates) to match the latest version in Shirin's data science template repo. Keeps project-specific additions, then fixes the violations the new enforcers flag. Use when the user says "sync template rules", "update rules from template", "is this repo up to date with the template", or /sync-template-rules. Also run by branch-cleanup and codebase-cleanup.
---

# Sync Template Rules

Projects are scaffolded from the template (`/new-project`), then the template keeps evolving. This skill pulls the template's newer rules into the current repo, moves folders that break the template's layout rules, and syncs the tooling that enforces them. A hard rule without its enforcer is only half synced; a layout rule the repo's folders break is not synced at all.

Template: `https://github.com/SDPSDPSDPSDPSDPSDP/data-science-template.git` (private; git credentials from this machine).

## 1. Get the template

Local checkout first: find it via the `my-projects` MCP (`find_project` `data-science-template`, `local_dirs`), usually `~/Code/Common/Data Science Template`. Use its committed `HEAD`, never its uncommitted changes:

```
git -C <checkout> archive HEAD | tar -x -C <tmp>/template
```

No local checkout: shallow clone into a temp dir outside the repo (`git clone --depth 1 <template-url> <tmp>/template`). Delete the temp copy when done. Both fail: report and stop.

## 2. Pick files

Compare `git ls-files '*.md'` in the template against the repo, same relative path.

- Path exists in both: compare.
- Path only in template, under a folder the repo has (e.g. `docs/python/`, `api/`): candidate new file. Add it.
- Path only in template, folder missing in repo: module or track the project did not pick. Skip silently.
- Always skip: `template/`, `todo.md`, root `README.md`, `*.example/`. Template-only or project-specific.
- Repo file at a pre-template path (e.g. `docs/CODING-STANDARDS.md` for template `docs/web/CODING-STANDARDS.md`): `git mv` it to the template path, then compare.

Repo is the template itself (has `template/MODULES.md`): report that and stop.

## 3. Compare and update

Template is source of truth for generic rules. Repo is source of truth for project-specific content.

Per file pair:
- Rule/section in template, missing or outdated in repo -> update repo to template wording.
- Rule removed or reversed in template, still in repo -> remove/update in repo.
- Content only in repo that is project-specific (names, filled placeholders, extra rules, project notes) -> keep.
- Template placeholders (`my-service`, `<Display Name>` etc.): never copy over filled-in repo values.
- Repo text that contradicts a template hard rule (allows what the template bans, e.g. "Next app lives at root", `src` or `public` in the root-folder allowlist) -> never a project override. Replace with template wording; fix the repo to match (section 4).
- Unclear whether repo text is a project override or stale template text -> leave it, report as skipped.

Edit in place. Keep the repo file's structure where the template's matches; otherwise follow the template's structure.

## 4. Folder layout

Rules synced as text while folders still break them = sync failed. Check the repo tree, not only the docs.

Source of truth: template AGENTS.md **Root folders** rule and its allowlist (`tests/test_root_folders.py`, `web/src/folderStructure.test.ts`).

- List repo root dirs (`git ls-files | cut -d/ -f1 | sort -u`, dirs only).
- Each root dir not in the template allowlist:
  - Template names it as a banned synonym (`src`, `public`, `ml`, `notebooks`, `dashboard`, `workers`, ...) or app code at root (Next app: `src/`, `public/`, root `package.json` depending on `next`, `next.config.*`) -> violation. Move it.
  - Genuinely new kind (e.g. `mcp/`, own deployable): ask user once: rename to template name (`api`, `worker`, ...) or keep and add to allowlist (both allowlist tests + AGENTS.md).
- Repo allowlist entries the template bans: remove.

Move (Next app at root -> `web/`, as template `web` module):
- `git mv` app code and its config: `src/`, `public/`, app `scripts/`, `.husky/`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.*`, `eslint*.mjs`, `stylelint.config.*`, `.prettierignore`, `vercel.json`, app `.env.example`. Delete regenerable output at root (`.next/`, `node_modules/`, `*.tsbuildinfo`, `next-env.d.ts`); `npm install` in `web/`.
- `.env.local` / `.env`: never read or move (deny rule). Tell user to move it into `web/`.
- Fix every path that crossed the move: relative imports leaving the app folder (`../`), tests that resolve the repo root (`ROOT = ../..`), scripts writing outside the app, husky `prepare` (`cd .. && husky web/.husky`) and hook (`cd web && ...`), CI `working-directory` + `cache-dependency-path`, root `.gitignore`, docs and AGENTS.md paths (`src/...` -> `web/src/...`). Template enforcer files (section 5) show the target form.
- Imports from outside the app folder (e.g. `../mcp/*.json`): Next needs `turbopack.root` + `outputFileTracingRoot` at repo root.
- Deploy settings outside the repo (Vercel Root Directory, "include files outside root directory", CI variables): ask user before changing. Changing Vercel Root Directory breaks `main` deploys until the branch merges; say so.
- Run `npm run build` once after a move (module resolution breaks only show there), plus the checks in section 5.
- Branch check before and after: user may switch branches mid-run. On `main`: `git switch -c <kebab-name>` (carries uncommitted changes).

## 5. Enforcers

Template hard rules name their enforcer (pre-commit hook id, test file, ruff ban, Stylelint rule, deny entry, CI step). For each hard rule the repo now has, check its enforcer exists in the repo and matches the template.

Modules the repo has (only these count):
Detect by what the repo holds, never by folder name: a module applies to whatever folder holds its code.
- `api` (Python): root `pyproject.toml` exists. Template `api/` maps to the repo's Python source dirs (`[tool.setuptools.packages]`, `[tool.hatch...] packages`, or top-level dirs with `.py` files). Use them wherever the template names `api` (`SOURCE_DIRS`, mypy `files`, `--cov`, ruff `per-file-ignores`). API-only rules (FastAPI, `get_settings()` / `tests/test_settings.py`, `os.getenv` ban pointing at settings) apply only when the repo has that layer; else skip and report.
- `ml`: `shared/` or a `train`/`ml` extra exists.
- `web`: `web/` exists, or Next.js app at repo root (root `package.json` depends on `next`). App at root = layout violation: move it to `web/` first (section 4), then compare enforcers against template `web/` paths as-is.
- `personal`: `.github/workflows/ci.yml` or `database/schema.sql`. `work`: `.gitlab-ci.yml`.

Enforcer files, per module:

| Module | Files |
|---|---|
| core | `.claude/settings.json` (`permissions.deny`), `.gitattributes` |
| `api` | `.pre-commit-config.yaml`, `pyproject.toml` (`[tool.ruff*]`, `[tool.mypy*]`, `[tool.pytest*]`, `[tool.coverage*]`, `[dependency-groups] dev`), `tests/test_text_chars.py`, `tests/test_file_size.py`, `tests/test_settings.py`, `tests/conftest.py` |
| `web` | `web/eslint.config.mjs`, `web/stylelint.config.mjs`, `web/.prettierignore`, `web/vitest.config.mts`, `web/src/fileSize.test.ts`, `web/.husky/pre-commit`, `web/package.json` (`scripts` lint/typecheck/test/format/prepare, `lint-staged`, `prettier`, lint/test `devDependencies`) |
| `personal` | `.github/workflows/ci.yml` (gate steps) |
| `work` | `pipeline/ci/python.yml`, `pipeline/ci/web.yml` (gate jobs) |

Template files hold module marker blocks (`# >>> module: <name>` ... `# <<< module: <name>`, `//` in JS/TS). Before comparing: drop blocks of modules the repo lacks, keep lines of modules it has, strip marker lines. Never copy markers into the repo.

Merge per file:
- Hook, lint rule, ban, deny entry, script, CI gate step in template, missing or older in repo -> add/update to template.
- Removed in template, still in repo, clearly template-origin -> remove.
- Project additions (extra hooks, bans, per-file-ignores, deny entries, CI steps, runtime deps) -> keep.
- Never touch `[project]` runtime dependencies, app code, or filled placeholders.
- Rule test file missing (`test_text_chars.py`, `test_file_size.py`, `fileSize.test.ts`, ...) -> copy from template. Repo test runner differs (e.g. `node --test` instead of Vitest) -> port the test to the repo's runner, keep the runner. `SOURCE_DIRS`-style lists: keep only dirs the repo has.
- Never relax a repo limit that is stricter than the template.

Then wire it up:
- Dev tools added: `uv lock` (api), `npm install` in `web/` or root (web). Edit JSON with a tool that writes UTF-8 without BOM.
- Git hook installed? With `web`: `git config --local core.hooksPath` ends in `.husky/_`; else `api`: `.git/hooks/pre-commit` exists. Missing -> run `npm install` in `web/` (husky `prepare`) or `uv run pre-commit install`.
- Husky newly installed: tell user next commit runs lint-staged, which hides unstaged changes during the run and keeps a backup in `git stash list` (`lint-staged automatic backup`). Uncommitted sync changes: tell user to commit them first.
- Run the checks AGENTS.md lists (`api`: `uv run ruff format .`, `uv run ruff check .`, `uv run mypy`, `uv run pytest`, `uv run pre-commit run --all-files`; `web`: `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm test`). `next build` only after a folder move (section 4).
- Autofix first (`ruff format`, `ruff check --fix`, `prettier --write`, `eslint --fix`, `stylelint --fix`). Never silence with `# noqa`, `eslint-disable`, `--no-verify`, or by loosening the new config.
- Fix remaining violations, repo-wide (new enforcers flag files outside any branch scope, so `project-rules` would miss them). Parallel agents:
  - Group violations by folder/feature into disjoint file sets (e.g. `generator/`, `model/`, `stats/`). Small mechanical fixes (dashes, emojis, one-liners): do inline.
  - Spawn one background `general-purpose` (Claude) or `self` (Antigravity) agent per group, all in one message. Groups touch disjoint files, so this fan-out is allowed inside the sequential `branch-cleanup` / `codebase-cleanup` step; this step still finishes before the next check starts. No subagent tool: fix groups one by one inline. Each prompt: repo path, branch, read AGENTS.md first and obey its hard rules, the new limits, its exact files with `file:line` + rule, "only edit your files; minimal call-site edits elsewhere, re-Read first", pure refactor (behavior identical), keep public exports stable, update tests that call changed signatures, verify with the linter on its own files only, terse report (changed, new files, edits outside group, unfixed + why).
  - Fix patterns to state: split files along responsibility into sibling files; >4 params -> options object; fallbacks -> `??` only when optional by contract, else throw.
  - All agents done: rerun every check from the step above. New failures from cross-group interaction: fix inline or send to the owning agent. Still unfixable: list.

## 6. Report

Terse. One line per item. No prose.

```
file - updated: what rule. from template.
file - added: new file from template.
file - skipped: what. why.
layout - moved: old path -> new path. rule.
layout - kept: folder. why (user choice / allowlisted new kind).
deploy - updated / manual: setting. project.
enforcer - added/updated: rule -> hook/test/ban/CI step. file.
hook - installed: pre-commit / husky.
violation - fixed: file. rule. how.
violation - unfixed: file:line. rule. why.
```

Nothing differs: `Rules and enforcers up to date with template.`
