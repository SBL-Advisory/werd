// npm run version:bump -- patch|minor|major - raises the version name in
// package.json and package-lock.json and moves the changelog's Unreleased notes
// under the new version. The Play version code is not touched: EAS raises it on
// each production build.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export type Bump = 'patch' | 'minor' | 'major';

const ROOT = path.join(__dirname, '..', '..');
export const CHANGELOG_PATH = path.join(ROOT, 'CHANGELOG.md');
const PACKAGE_PATH = path.join(ROOT, 'package.json');
const LOCK_PATH = path.join(ROOT, 'package-lock.json');

const UNRELEASED = '## [Unreleased]';

/** The next version after `version` (plain major.minor.patch, no pre-release tags). */
export function nextVersion(version: string, bump: Bump): string {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Not a plain major.minor.patch version: ${version}`);
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number];
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * Moves the notes under `## [Unreleased]` into a new `## [version] - date`
 * section and leaves an empty Unreleased section above it. Fails when there is
 * nothing to release, so a version never ships without a record of what changed.
 */
export function releaseChangelog(changelog: string, version: string, date: string): string {
  const start = changelog.indexOf(UNRELEASED);
  if (start === -1) throw new Error(`CHANGELOG.md has no "${UNRELEASED}" section.`);
  if (changelog.includes(`## [${version}]`)) {
    throw new Error(`CHANGELOG.md already has a section for ${version}.`);
  }
  const bodyStart = start + UNRELEASED.length;
  const next = changelog.indexOf('\n## ', bodyStart);
  const bodyEnd = next === -1 ? changelog.length : next + 1;
  const body = changelog.slice(bodyStart, bodyEnd).trim();
  if (!body) throw new Error('The Unreleased section of CHANGELOG.md is empty.');
  return (
    changelog.slice(0, start) +
    `${UNRELEASED}\n\n## [${version}] - ${date}\n\n${body}\n\n` +
    changelog.slice(bodyEnd)
  );
}

export function readPackageVersion(): string {
  return (JSON.parse(readFileSync(PACKAGE_PATH, 'utf8')) as { version: string }).version;
}

/** Rewrites a JSON file in npm's own format (two spaces, final newline). */
function writeJson(file: string, change: (json: Record<string, unknown>) => void): void {
  const json = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  change(json);
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
}

if (require.main === module) {
  const bump = process.argv[2];
  if (bump !== 'patch' && bump !== 'minor' && bump !== 'major') {
    console.error('Usage: npm run version:bump -- patch|minor|major');
    process.exit(1);
  }
  const current = readPackageVersion();
  const version = nextVersion(current, bump);
  const date = new Date().toISOString().slice(0, 10);
  // Check the changelog before anything is written, so a failure changes nothing.
  const changelog = releaseChangelog(readFileSync(CHANGELOG_PATH, 'utf8'), version, date);
  // Written here rather than with `npm version`, which needs a shell on Windows.
  // No commit or tag: the change ships through a pull request like any other.
  writeJson(PACKAGE_PATH, (pkg) => {
    pkg.version = version;
  });
  writeJson(LOCK_PATH, (lock) => {
    lock.version = version;
    const root = (lock.packages as Record<string, Record<string, unknown>> | undefined)?.[''];
    if (root) root.version = version;
  });
  writeFileSync(CHANGELOG_PATH, changelog);
  console.log(`Version ${current} -> ${version}. CHANGELOG.md updated.`);
}
