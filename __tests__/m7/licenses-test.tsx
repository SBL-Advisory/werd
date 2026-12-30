import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react-native';

import LicensesScreen from '@/app/licenses';
import { allLicenseRows, licenseParagraphs, noticeTitle } from '@/features/about/licenses';
import { readyI18n } from '@/i18n';
import { ar } from '@/i18n/ar';
import { en } from '@/i18n/en';

import {
  gradleDependencies,
  groupNotices,
  moduleLibraries,
  packageFolders,
  parsePom,
  type LicenseFile,
} from '../../scripts/licenses/lib';

// The first drawing loads the list component, which takes long on a busy computer.
jest.setTimeout(30_000);

const ROOT = path.join(__dirname, '..', '..');
const read = (file: string): unknown => JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));
const file = read('src/features/about/licenses.json') as LicenseFile;

describe('the committed licence texts', () => {
  // When one of these fails, run npm run licenses:build and commit the file.
  it('were made for the dependencies the app has now', () => {
    const { dependencies } = read('package.json') as { dependencies: Record<string, string> };
    expect(file.madeFrom.dependencies).toEqual(Object.keys(dependencies).sort());
  });

  it('were made from the versions in the lockfile', () => {
    const { packages } = read('package-lock.json') as {
      packages: Record<string, { version: string }>;
    };
    const locked = Object.keys(file.madeFrom.packages).map((p) => [p, packages[p]?.version]);
    expect(file.madeFrom.packages).toEqual(Object.fromEntries(locked));
    expect(locked.length).toBeGreaterThan(50);
  });

  it("were made with the Android libraries the app's own modules ask for", () => {
    const buildFiles = readdirSync(path.join(ROOT, 'modules'))
      .flatMap((m) => ['build.gradle', 'build.gradle.kts'].map((f) => `modules/${m}/android/${f}`))
      .map((f) => path.join(ROOT, f))
      .filter(existsSync)
      .map((f) => readFileSync(f, 'utf8'));
    expect(buildFiles.length).toBeGreaterThan(0);
    expect(file.madeFrom.moduleLibraries).toEqual(moduleLibraries(buildFiles));
  });

  it('give each library its text', () => {
    const textOf = (name: string) =>
      file.notices
        .filter((n) => n.names.includes(name))
        .map((n) => n.text)
        .join('\n');
    for (const name of ['adhan', 'expo', 'react', 'react-native', 'zustand', 'i18next']) {
      expect(textOf(name)).toContain('Permission is hereby granted, free of charge');
    }
    expect(textOf('androidx.core')).toContain('Apache License');
    expect(textOf('@expo-google-fonts/amiri')).toContain('SIL OPEN FONT LICENSE');
    for (const name of ['libwebp', 'giflib', 'React Navigation', 'dtoa', 'LLVM']) {
      expect(textOf(name)).toMatch(/copyright/i);
    }
    expect(textOf('libjpeg-turbo')).toMatch(
      /^This software is based in part on the work of the Independent JPEG Group\./,
    );
    for (const notice of file.notices) expect(notice.text.trim()).not.toBe('');
  });

  it('keep every word when their lines are joined for a phone', () => {
    const words = (text: string) => text.split(/\s+/).filter(Boolean);
    for (const { text } of file.notices) {
      expect(words(licenseParagraphs(text).join(' '))).toEqual(words(text));
    }
  });
});

it('starts a new paragraph at a blank line and at a list entry', () => {
  expect(licenseParagraphs('One\ntwo\n\n  1. three\n  four\n  2. five\n')).toEqual([
    'One two',
    '1. three four',
    '2. five',
  ]);
});

describe.each([
  ['ar', ar],
  ['en', en],
] as const)('the licences screen in %s', (language, strings) => {
  it('opens on the first texts without drawing them all', async () => {
    await readyI18n(language);
    await render(<LicensesScreen />);
    expect(screen.getByText(strings.about.licenses.body)).toBeTruthy();
    expect(screen.getByText(noticeTitle(file.notices[0]!.names))).toBeTruthy();
    expect(screen.queryByText(noticeTitle(file.notices.at(-1)!.names))).toBeNull();
    expect(allLicenseRows().length).toBeGreaterThan(200);
  });
});

it('keeps headings short and gives the names of a shared text below', () => {
  const headings = allLicenseRows().filter((r) => r.kind === 'heading');
  for (const { title } of headings) expect(title.length).toBeLessThan(60);
  const all = headings.flatMap((h) => (h.names ?? h.title).split(', '));
  expect(all).toEqual(file.notices.flatMap((n) => n.names));
});

describe('collecting licences', () => {
  it('stores a shared text once', () => {
    expect(
      groupNotices([
        { name: 'a', license: 'MIT', text: 'Text one\r\n' },
        { name: 'b', license: 'MIT', text: 'Text one' },
        { name: 'c', license: 'MIT', text: 'Text two' },
      ]).map((n) => n.names),
    ).toEqual([['a', 'b'], ['c']]);
    expect(() => groupNotices([{ name: 'a', license: 'MIT', text: ' \n' }])).toThrow('a is empty');
  });

  it('finds the packages in a source map, nested ones too', () => {
    expect(
      packageFolders([
        '/node_modules/@scope/one/index.js',
        'C:\\app\\node_modules\\two\\node_modules\\three\\lib\\a.js',
        '/src/app/index.tsx',
      ]),
    ).toEqual(['node_modules/@scope/one', 'node_modules/two/node_modules/three']);
  });

  it('reads the libraries of a build file, leaving out versions held in variables', () => {
    const gradle = `
      implementation 'org.example:one:1.2.3'
      api("org.example:two:\${version}")
      implementation "org.example:three:4.5@aar"
      testImplementation 'org.example:four:1.0'
      debugImplementation 'org.example:four:1.0'
      implementation project(':five')`;
    expect(gradleDependencies(gradle)).toEqual([
      { group: 'org.example', name: 'one', version: '1.2.3' },
      { group: 'org.example', name: 'two', version: null },
      { group: 'org.example', name: 'three', version: '4.5' },
    ]);
  });

  it('reads the licence of a POM and the libraries that ship with it', () => {
    const dependency = (name: string, rest = '') =>
      `<dependency><groupId>org.example</groupId><artifactId>${name}</artifactId><version>[1.0]</version>${rest}</dependency>`;
    const pom = parsePom(`<project>
      <licenses><license><name>Some License</name><url>https://example.org</url></license></licenses>
      <dependencyManagement><dependencies>${dependency('managed')}</dependencies></dependencyManagement>
      <dependencies>${dependency('kept')}${dependency('tests', '<scope>test</scope>')}</dependencies>
    </project>`);
    expect(pom.licenses).toEqual([{ name: 'Some License', url: 'https://example.org' }]);
    expect(pom.dependencies).toEqual([{ group: 'org.example', name: 'kept', version: '1.0' }]);
  });
});
