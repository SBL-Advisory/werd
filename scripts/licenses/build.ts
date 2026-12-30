/**
 * Collects the licence texts of what the app ships, for the licences screen:
 *
 *   npm run licenses:build
 *
 * 1. JavaScript: the packages in the bundles Metro makes for both platforms,
 *    so build tools that only happen to be dependencies stay out.
 * 2. Native code of the packages linked into the apps, and the fonts.
 * 3. Android libraries: those the linked packages ask for and what those need,
 *    with the licence each one's Maven POM names.
 * 4. C and C++ code inside React Native and other libraries (EMBEDDED below).
 *
 * It reads POMs from Google's Maven and Maven Central, and the texts npm does
 * not have from their projects on GitHub, so it needs the internet. It stops
 * when it cannot find a text. Run it after changing the app's dependencies.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import {
  gradleDependencies,
  groupNotices,
  moduleLibraries,
  packageFolders,
  parsePom,
  type Artifact,
  type LicenseFile,
  type Pom,
} from './lib';

const ROOT = path.resolve(__dirname, '..', '..');
const OUTPUT = path.join(ROOT, 'src', 'features', 'about', 'licenses.json');
const GITHUB = 'https://raw.githubusercontent.com/';
const APACHE = 'https://www.apache.org/licenses/LICENSE-2.0.txt';

/** Code compiled into the native libraries, which no package or POM names. */
const EMBEDDED: { name: string; license: string; url: string; part?: RegExp }[] = [
  { name: 'Boost', license: 'BSL-1.0', url: 'https://www.boost.org/LICENSE_1_0.txt' },
  {
    name: 'double-conversion',
    license: 'BSD-3-Clause',
    url: 'google/double-conversion/master/LICENSE',
  },
  { name: 'fast_float', license: 'MIT', url: 'fastfloat/fast_float/main/LICENSE-MIT' },
  { name: '{fmt}', license: 'MIT', url: 'fmtlib/fmt/master/LICENSE' },
  { name: 'Folly', license: 'Apache-2.0', url: APACHE },
  { name: 'glog', license: 'BSD-3-Clause', url: 'google/glog/master/LICENSE.md' },
  { name: 'Hermes', license: 'MIT', url: 'facebook/hermes/main/LICENSE' },
  { name: 'SocketRocket', license: 'BSD-3-Clause', url: 'facebook/SocketRocket/main/LICENSE' },
  { name: 'Zstandard', license: 'BSD-3-Clause', url: 'facebook/zstd/dev/LICENSE' },
  // Inside Hermes. The notice of dtoa is the comment that opens its source.
  {
    name: 'LLVM',
    license: 'Apache-2.0 WITH LLVM-exception',
    url: 'facebook/hermes/main/external/llvh/LICENSE.txt',
  },
  {
    name: 'dtoa',
    license: 'dtoa',
    url: 'facebook/hermes/main/external/dtoa/dtoa.c',
    part: /\/\*{5,}\s*\*?\s*\n([\s\S]*?)\*{5,}\//,
  },
  // expo-router carries a copy of it, which its own licence does not name.
  {
    name: 'React Navigation',
    license: 'MIT',
    url: 'react-navigation/react-navigation/main/packages/core/LICENSE',
  },
];

/**
 * C libraries inside Fresco's own native libraries, which decode images.
 * Fresco pins their versions in its gradle.properties. It also names libpng,
 * but no library in a release APK has any of its code.
 */
const IN_FRESCO = [
  {
    name: 'libjpeg-turbo',
    license: 'IJG AND BSD-3-Clause AND Zlib',
    property: 'LIBJPEG_TURBO_VERSION',
    url: (v: string) => `libjpeg-turbo/libjpeg-turbo/${v}/LICENSE.md`,
    // The licence asks for this sentence in the documentation of any app that has the library.
    statement: 'This software is based in part on the work of the Independent JPEG Group.',
  },
  {
    name: 'libwebp',
    license: 'BSD-3-Clause',
    property: 'LIBWEBP_VERSION',
    url: (v: string) => `webmproject/libwebp/v${v}/COPYING`,
  },
  {
    name: 'giflib',
    license: 'MIT',
    property: 'GIFLIB_VERSION',
    url: (v: string) => `https://sourceforge.net/p/giflib/code/ci/${v}/tree/COPYING?format=raw`,
  },
];

/** Packages published without their licence file, by where the text is. */
const PACKAGE_TEXTS: Record<string, string> = {
  'standard-navigation': 'react-navigation/standard-navigation/main/LICENSE',
};

/** Android libraries that are not under Apache 2.0, whose text has to name their owner. */
const MAVEN_TEXTS: { library: RegExp; license: string; url?: string; package?: string }[] = [
  { library: /^com\.facebook\.(react|yoga):/, license: 'MIT', package: 'react-native' },
  { library: /^com\.facebook\.hermes:/, license: 'MIT', url: 'facebook/hermes/main/LICENSE' },
  { library: /^com\.facebook\.fresco:/, license: 'MIT', url: 'facebook/fresco/main/LICENSE' },
  { library: /^com\.facebook\.infer\./, license: 'MIT', url: 'facebook/infer/main/LICENSE' },
  { library: /^org\.brotli:/, license: 'MIT', url: 'google/brotli/master/LICENSE' },
  { library: /^io\.github\.expo[.:]/, license: 'MIT', package: 'expo' },
  {
    library: /^androidx\.datastore:.*protobuf$/,
    license: 'BSD-3-Clause',
    url: 'protocolbuffers/protobuf/main/LICENSE',
  },
];

type Found = { name: string; license: string; text: string };

const read = (file: string): string => readFileSync(file, 'utf8');
const manifest = (folder: string) =>
  JSON.parse(read(path.join(folder, 'package.json'))) as {
    name: string;
    version: string;
    license?: string;
    repository?: string | { url?: string };
  };

const fetched = new Map<string, Promise<string | null>>();
/** A file from the internet, or null when it is not there. */
function download(url: string): Promise<string | null> {
  const full = url.startsWith('https://') ? url : `${GITHUB}${url}`;
  let text = fetched.get(full);
  if (!text) {
    text = fetch(full).then((response) => {
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`${full} answered ${response.status}`);
      return response.text();
    });
    fetched.set(full, text);
  }
  return text;
}

async function textAt(url: string): Promise<string> {
  const text = await download(url);
  if (text === null) throw new Error(`No licence text at ${url}`);
  return text;
}

async function embeddedNotices(): Promise<Found[]> {
  const found: Found[] = [];
  for (const { name, license, url, part } of EMBEDDED) {
    const file = await textAt(url);
    const text = part ? part.exec(file)?.[1]?.replace(/^ \* ?/gm, '') : file;
    if (!text) throw new Error(`The notice of ${name} is not where it was in ${url}`);
    found.push({ name, license, text });
  }

  const versions = read(path.join(ROOT, 'node_modules/react-native/gradle/libs.versions.toml'));
  const fresco = /^fresco\s*=\s*"([^"]+)"/m.exec(versions)?.[1];
  const properties = await textAt(`facebook/fresco/v${fresco}/gradle.properties`);
  for (const { name, license, property, url, statement } of IN_FRESCO) {
    const version = new RegExp(`^${property}=(\\S+)`, 'm').exec(properties)?.[1];
    if (!version) throw new Error(`Fresco ${fresco} does not name ${property}`);
    const text = await textAt(url(version));
    if (statement && !text.replace(/\s+/g, ' ').includes(statement)) {
      throw new Error(`The licence of ${name} no longer asks for its statement`);
    }
    found.push({ name, license, text: statement ? `${statement}\n\n${text}` : text });
  }
  return found;
}

const node = (script: string, args: string[]): string =>
  execFileSync(process.execPath, [path.join(ROOT, 'node_modules', script), ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  });

/** The packages whose JavaScript is in the app, on either platform. */
function bundledPackages(): string[] {
  const output = mkdtempSync(path.join(tmpdir(), 'werd-licenses-'));
  try {
    const platforms = ['android', 'ios'];
    node('expo/bin/cli', [
      'export',
      ...platforms.flatMap((p) => ['--platform', p]),
      '--source-maps',
      '--output-dir',
      output,
    ]);
    const sources = platforms.flatMap((platform) => {
      const folder = path.join(output, '_expo', 'static', 'js', platform);
      const maps = readdirSync(folder).filter((f) => f.endsWith('.map'));
      if (maps.length === 0) throw new Error(`The ${platform} export has no source map`);
      return maps.flatMap(
        (f) => (JSON.parse(read(path.join(folder, f))) as { sources: string[] }).sources,
      );
    });
    return packageFolders(sources).map((folder) => path.join(ROOT, folder));
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}

/** The packages whose native code is linked into the apps, on either platform. */
function linkedPackages(): string[] {
  const autolinking = (...args: string[]): unknown =>
    JSON.parse(
      node('expo-modules-autolinking/bin/expo-modules-autolinking.js', [...args, '--json']),
    );
  const folders = new Set<string>();
  const packageRoot = (start: string): string => {
    let folder = start;
    while (!existsSync(path.join(folder, 'package.json'))) folder = path.dirname(folder);
    return folder;
  };
  for (const [expo, reactNative] of [
    ['android', 'android'],
    ['apple', 'ios'],
  ] as const) {
    const { modules } = autolinking('resolve', '--platform', expo) as {
      modules: { projects?: { sourceDir: string }[]; pods?: { podspecDir: string }[] }[];
    };
    for (const m of modules) {
      for (const p of m.projects ?? []) folders.add(packageRoot(p.sourceDir));
      for (const p of m.pods ?? []) folders.add(packageRoot(p.podspecDir));
    }
    const { dependencies } = autolinking('react-native-config', '--platform', reactNative) as {
      dependencies: Record<string, { root: string }>;
    };
    for (const d of Object.values(dependencies)) folders.add(packageRoot(d.root));
  }
  // The app's own modules resolve to the repo itself.
  folders.delete(ROOT);
  return [...folders];
}

const LICENSE_FILES = /^(licen[cs]e|copying|notice|license_font)(\.(md|txt))?$/i;

const repository = (folder: string): string | undefined => {
  const field = manifest(folder).repository;
  const url = typeof field === 'string' ? field : field?.url;
  return url?.replace(/^git\+/, '').replace(/\.git$/, '');
};

async function packageNotices(folders: string[]): Promise<Found[]> {
  const filesOf = (folder: string) => readdirSync(folder).filter((f) => LICENSE_FILES.test(f));
  const found: Found[] = [];
  for (const folder of folders) {
    const { name, license = '' } = manifest(folder);
    let texts = filesOf(folder).map((f) => read(path.join(folder, f)));
    if (texts.length === 0 && PACKAGE_TEXTS[name]) texts = [await textAt(PACKAGE_TEXTS[name])];
    if (texts.length === 0) {
      // Packages of one repository share its licence, and often only one of them carries the file.
      const from = repository(folder);
      const sibling = folders.find(
        (f) => from && repository(f) === from && manifest(f).license === license && filesOf(f)[0],
      );
      if (sibling) texts = [read(path.join(sibling, filesOf(sibling)[0]!))];
    }
    if (texts.length === 0) throw new Error(`No licence text for the package ${name}`);
    for (const text of texts) found.push({ name, license, text });
  }
  return found;
}

const MAVEN = ['https://dl.google.com/dl/android/maven2', 'https://repo1.maven.org/maven2'];

async function pomOf({ group, name, version }: Artifact): Promise<Pom> {
  const folder = `${group.replaceAll('.', '/')}/${name}`;
  for (const base of MAVEN) {
    // Without a version of its own, the newest release names the same licence.
    const at =
      version ??
      /<release>([^<]+)</.exec((await download(`${base}/${folder}/maven-metadata.xml`)) ?? '')?.[1];
    const xml = at ? await download(`${base}/${folder}/${at}/${name}-${at}.pom`) : null;
    if (xml) return parsePom(xml);
  }
  throw new Error(`No POM for ${group}:${name}:${version ?? 'newest'}`);
}

async function licenseOf(pom: Pom): Promise<Pom['licenses']> {
  if (pom.licenses.length > 0 || !pom.parent) return pom.licenses;
  return licenseOf(await pomOf(pom.parent));
}

/** The Android build files in these folders. */
const buildFiles = (folders: string[]): string[] =>
  folders.flatMap((folder) =>
    ['build.gradle', 'build.gradle.kts']
      .map((f) => path.join(folder, 'android', f))
      .filter(existsSync)
      .map(read),
  );

/** The Android libraries that these build files bring with them, named by their Maven group. */
async function mavenNotices(files: string[]): Promise<Found[]> {
  const queue = files.flatMap(gradleDependencies);
  const { version } = JSON.parse(
    read(path.join(ROOT, 'node_modules', 'react-native', 'package.json')),
  ) as { version: string };
  queue.push({ group: 'com.facebook.react', name: 'react-android', version });

  const found: Found[] = [];
  const missing: string[] = [];
  const seen = new Set<string>();
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { group, name } = next;
    // react-native is the old name of react-android, replaced during the build.
    if (seen.has(`${group}:${name}`) || name === 'react-native') continue;
    seen.add(`${group}:${name}`);
    const pom = await pomOf(
      group === 'com.facebook.react' && name === 'react-android' ? { ...next, version } : next,
    );
    queue.push(...pom.dependencies);

    const known = MAVEN_TEXTS.find((t) => t.library.test(`${group}:${name}`));
    if (known) {
      const text = known.package
        ? read(path.join(ROOT, 'node_modules', known.package, 'LICENSE'))
        : await textAt(known.url!);
      found.push({ name: group, license: known.license, text });
      continue;
    }
    const licenses = await licenseOf(pom);
    if (licenses.length === 0) missing.push(`${group}:${name}, which names no licence`);
    for (const license of licenses) {
      if (/apache/i.test(license.name)) {
        found.push({ name: group, license: 'Apache-2.0', text: await textAt(APACHE) });
      } else if (/software development kit/i.test(license.name) && license.url) {
        // Google's own terms, which ask for no notice and are only published as a page.
        found.push({ name: group, license: license.name, text: license.url });
      } else {
        // The POM may name the project's own licence file.
        const file = /github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)$/.exec(license.url ?? '');
        const text = file ? await download(`${file[1]}/${file[2]}`) : null;
        if (text) found.push({ name: group, license: license.name, text });
        else missing.push(`${group}:${name}, under ${license.name} (${license.url})`);
      }
    }
  }
  if (missing.length > 0) {
    throw new Error(`Add to MAVEN_TEXTS, no licence text for:\n  ${missing.join('\n  ')}`);
  }
  return found;
}

async function main() {
  const { dependencies } = JSON.parse(read(path.join(ROOT, 'package.json'))) as {
    dependencies: Record<string, string>;
  };
  const linked = linkedPackages();
  const fonts = Object.keys(dependencies)
    .filter((d) => d.startsWith('@expo-google-fonts/'))
    .map((d) => path.join(ROOT, 'node_modules', d));
  const packages = [...new Set([...bundledPackages(), ...linked, ...fonts])].sort((a, b) =>
    manifest(a).name.localeCompare(manifest(b).name, 'en'),
  );

  const modules = buildFiles(
    readdirSync(path.join(ROOT, 'modules')).map((m) => path.join(ROOT, 'modules', m)),
  );

  const file: LicenseFile = {
    madeFrom: {
      dependencies: Object.keys(dependencies).sort(),
      packages: Object.fromEntries(
        packages
          .map((p) => [path.relative(ROOT, p).replaceAll('\\', '/'), manifest(p).version] as const)
          .sort(([a], [b]) => (a < b ? -1 : 1)),
      ),
      moduleLibraries: moduleLibraries(modules),
    },
    notices: groupNotices([
      ...(await packageNotices(packages)),
      ...(await embeddedNotices()),
      ...(await mavenNotices([...buildFiles(linked), ...modules])),
    ]),
  };
  writeFileSync(OUTPUT, `${JSON.stringify(file, null, 1)}\n`);
  console.log(
    `${packages.length} packages, ${file.notices.length} different texts, ` +
      `${(JSON.stringify(file).length / 1024).toFixed(0)} KB -> ${path.relative(ROOT, OUTPUT)}`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
