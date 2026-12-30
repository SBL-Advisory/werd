// npm run hooks:enable - installs the pre-push hook for this clone and all its
// worktrees. The hook goes in git's own folder and runs the script of the branch
// that is checked out. With core.hooksPath set to .githooks instead, a branch
// from before that folder would push unchecked without a word.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const MARK = 'Installed by npm run hooks:enable in werd';

const HOOK = `#!/bin/sh
# ${MARK}. The check itself is in .githooks/pre-push.
if [ -f .githooks/pre-push ]; then
  exec sh .githooks/pre-push "$@"
fi
echo "WARNING: this push was NOT checked for private content." >&2
echo "The branch checked out here has no .githooks/pre-push: it is older than the check." >&2
`;

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// Exits with 1 when it is not set.
let hooksPath = '';
try {
  hooksPath = git('config', 'core.hooksPath');
} catch {}
if (hooksPath) {
  fail(`Git takes its hooks from core.hooksPath (${hooksPath}), so it would not run this one.`);
}

const file = path.join(
  git('rev-parse', '--path-format=absolute', '--git-common-dir'),
  'hooks',
  'pre-push',
);
if (existsSync(file) && !readFileSync(file, 'utf8').includes(MARK)) {
  fail(`${file} is another hook. Call .githooks/pre-push from it instead.`);
}
mkdirSync(path.dirname(file), { recursive: true });
writeFileSync(file, HOOK, { mode: 0o755 });
console.log(`Pushes from this clone and its worktrees are now checked (${file}).`);
