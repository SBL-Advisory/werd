import { readFileSync } from 'node:fs';

import { APP_VERSION, buildAppConfig } from '../app.config';
import {
  CHANGELOG_PATH,
  nextVersion,
  readPackageVersion,
  releaseChangelog,
} from '../scripts/release/bump-version';

describe('app version', () => {
  it('comes from package.json', () => {
    expect(APP_VERSION).toBe(readPackageVersion());
    expect(buildAppConfig(undefined).version).toBe(readPackageVersion());
  });

  it('has a changelog entry', () => {
    const changelog = readFileSync(CHANGELOG_PATH, 'utf8');
    expect(changelog).toContain('## [Unreleased]');
    expect(changelog).toMatch(
      new RegExp(
        `^## \\[${readPackageVersion().replaceAll('.', '\\.')}\\] - \\d{4}-\\d{2}-\\d{2}$`,
        'm',
      ),
    );
  });
});

describe('nextVersion', () => {
  it.each([
    ['patch', '0.1.9', '0.1.10'],
    ['minor', '0.1.9', '0.2.0'],
    ['major', '0.1.9', '1.0.0'],
  ] as const)('raises the %s part', (bump, from, to) => {
    expect(nextVersion(from, bump)).toBe(to);
  });

  it('refuses a version it does not understand', () => {
    expect(() => nextVersion('1.0.0-beta.1', 'patch')).toThrow('major.minor.patch');
  });
});

describe('releaseChangelog', () => {
  const before = [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '### Added',
    '',
    '- New thing',
    '',
    '## [0.1.0] - 2026-12-12',
    '',
    '- First',
    '',
  ].join('\n');

  it('moves the Unreleased notes under the new version', () => {
    expect(releaseChangelog(before, '0.1.1', '2026-12-16')).toBe(
      [
        '# Changelog',
        '',
        '## [Unreleased]',
        '',
        '## [0.1.1] - 2026-12-16',
        '',
        '### Added',
        '',
        '- New thing',
        '',
        '## [0.1.0] - 2026-12-12',
        '',
        '- First',
        '',
      ].join('\n'),
    );
  });

  it('works when Unreleased is the last section', () => {
    const only = '# Changelog\n\n## [Unreleased]\n\n- New thing\n';
    expect(releaseChangelog(only, '0.0.1', '2026-12-16')).toBe(
      '# Changelog\n\n## [Unreleased]\n\n## [0.0.1] - 2026-12-16\n\n- New thing\n\n',
    );
  });

  it('refuses to release nothing', () => {
    const empty = before.replace('### Added\n\n- New thing\n\n', '');
    expect(() => releaseChangelog(empty, '0.1.1', '2026-12-16')).toThrow('is empty');
  });

  it('refuses a version that is already recorded', () => {
    expect(() => releaseChangelog(before, '0.1.0', '2026-12-16')).toThrow('already has');
  });

  it('needs an Unreleased section', () => {
    expect(() => releaseChangelog('# Changelog\n', '0.1.1', '2026-12-16')).toThrow('no "');
  });
});
