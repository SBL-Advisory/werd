// Fails when files that may hold private religious content are tracked by git.
// The sources live in the private werd-content repo, see docs/CONTENT_SOURCES.md.
import { execFileSync } from 'node:child_process';

const FORBIDDEN = [
  { pattern: /\.(csv|tsv|xlsx?)$/i, reason: 'spreadsheet or CSV source file' },
  { pattern: /^content-source\//, reason: 'private content checkout' },
  { pattern: /^src\/content\/generated\//, reason: 'generated content bundle' },
  { pattern: /^\.content-cache\//, reason: 'content pipeline cache' },
];

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const problems = [];
for (const file of tracked) {
  const hit = FORBIDDEN.find(({ pattern }) => pattern.test(file));
  if (hit) problems.push(`${file} (${hit.reason})`);
}

if (problems.length > 0) {
  console.error('Private content must not be committed to this repo:');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log(`No private content tracked (${tracked.length} files checked).`);
