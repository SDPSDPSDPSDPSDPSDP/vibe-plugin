// Whole-project checks are too slow per edit, so they run once per turn on Stop.
// Dual protocol: Claude Code (stderr + exit 2) and Antigravity (stdout JSON + exit 0).
const { spawnSync } = require('child_process');
const { existsSync, readFileSync } = require('fs');
const path = require('path');

const input = JSON.parse(readFileSync(0, 'utf8'));
const isAntigravity = 'hookEventName' in input || 'continuationActive' in input;
const allowStop = () => {
  if (isAntigravity) process.stdout.write(JSON.stringify({ decision: 'allow' }));
  process.exit(0);
};

// Second Stop in a row means agent already got one retry; blocking again risks an endless loop.
if (input.stop_hook_active || input.continuationActive) allowStop();
if (
  isAntigravity &&
  ((input.terminationReason && input.terminationReason !== 'NO_TOOL_CALL') || input.fullyIdle === false)
) {
  allowStop();
}

const root = input.cwd || (input.workspacePaths && input.workspacePaths[0]);
if (!root || !existsSync(root)) allowStop();

const status = spawnSync('git status --porcelain', { cwd: root, shell: true, encoding: 'utf8' });
const changed = status.stdout || '';

const run = (cmd) => spawnSync(cmd, { cwd: root, shell: true, encoding: 'utf8' });
const failures = [];

const tsc = path.join(root, 'node_modules', '.bin', 'tsc');
if (/\.tsx?$/m.test(changed) && existsSync(tsc) && existsSync(path.join(root, 'tsconfig.json'))) {
  const r = run(`"${tsc}" --noEmit`);
  if (r.status !== 0) failures.push(`tsc --noEmit fails:\n${r.stdout}${r.stderr}`);
}

const pyproject = path.join(root, 'pyproject.toml');
if (/\.py$/m.test(changed) && existsSync(pyproject) && run('uv --version').status === 0) {
  const ruff = run('uv run --frozen ruff check .');
  if (ruff.status !== 0) failures.push(`ruff check fails:\n${ruff.stdout}${ruff.stderr}`);

  // mypy only where the project configures it, on the API package (template layout).
  if (/^\[tool\.mypy\]/m.test(readFileSync(pyproject, 'utf8')) && existsSync(path.join(root, 'api'))) {
    const mypy = run('uv run --frozen mypy api');
    if (mypy.status !== 0) failures.push(`mypy api fails:\n${mypy.stdout}${mypy.stderr}`);
  }
}

if (failures.length === 0) allowStop();

const message = `Fix before finishing:\n${failures.join('\n')}`;
if (isAntigravity) {
  process.stdout.write(JSON.stringify({ decision: 'continue', reason: message }));
  process.exit(0);
}
process.stderr.write(message);
process.exit(2);
