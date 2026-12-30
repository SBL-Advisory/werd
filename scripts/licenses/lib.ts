export type Notice = {
  /** The packages or libraries the text covers, in the order they were found. */
  names: string[];
  license: string;
  text: string;
};

export type LicenseFile = {
  /**
   * What the file was made from. A test compares it with package.json, the
   * lockfile and the build files of the app's own modules.
   */
  madeFrom: {
    dependencies: string[];
    /** The version of every package below, by its folder as the lockfile names it. */
    packages: Record<string, string>;
    /** The Android libraries that modules/ asks for, as group:name:version. */
    moduleLibraries: string[];
  };
  notices: Notice[];
};

/** Same words, whatever the line endings, trailing spaces and blank lines around them. */
const tidy = (text: string): string =>
  text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+|\n+$/g, '');

/** One notice for each different text, so a text shared by many packages is stored once. */
export function groupNotices(found: { name: string; license: string; text: string }[]): Notice[] {
  const byText = new Map<string, Notice>();
  for (const { name, license, text } of found) {
    const key = tidy(text);
    if (key === '') throw new Error(`The licence text of ${name} is empty`);
    const notice = byText.get(key) ?? { names: [], license, text: key };
    if (!notice.names.includes(name)) notice.names.push(name);
    byText.set(key, notice);
  }
  return [...byText.values()];
}

/** The package folders, from the repo root, whose code a bundle's source map names. */
export function packageFolders(sources: string[]): string[] {
  const folders = new Set<string>();
  for (const source of sources) {
    const match = /(?:^|\/)(node_modules\/(?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)\//.exec(
      source.replaceAll('\\', '/'),
    );
    if (match?.[1]) folders.add(match[1]);
  }
  return [...folders].sort();
}

export type Artifact = { group: string; name: string; version: string | null };

/** The libraries an Android build file asks for. A version held in a variable is null. */
export function gradleDependencies(buildFile: string): Artifact[] {
  const line =
    /^\s*(?:implementation|api|runtimeOnly|release(?:Implementation|Api|RuntimeOnly))\b[\s(]*(?:platform\()?['"]([\w.-]+):([\w.-]+)(?::([^'"@]+))?/gm;
  return [...buildFile.matchAll(line)].map(([, group, name, version]) => ({
    group: group!,
    name: name!,
    version: version && /^[\w.-]+$/.test(version) ? version : null,
  }));
}

/** What the build files of the app's own modules ask for, in the form of `moduleLibraries`. */
export function moduleLibraries(buildFiles: string[]): string[] {
  const libraries = buildFiles
    .flatMap(gradleDependencies)
    .map(({ group, name, version }) => `${group}:${name}:${version ?? '?'}`);
  return [...new Set(libraries)].sort();
}

const tag = (xml: string, name: string): string | null =>
  new RegExp(`<${name}>\\s*([^<]*?)\\s*</${name}>`).exec(xml)?.[1] ?? null;

export type Pom = {
  licenses: { name: string; url: string | null }[];
  parent: Artifact | null;
  dependencies: Artifact[];
};

/** What a Maven POM says about its licence and about the libraries that ship with it. */
export function parsePom(xml: string): Pom {
  const artifact = (block: string): Artifact => {
    const version = tag(block, 'version')?.replace(/[[\]]/g, '') ?? null;
    return {
      group: tag(block, 'groupId') ?? '',
      name: tag(block, 'artifactId') ?? '',
      version: version && /^[\w.-]+$/.test(version) ? version : null,
    };
  };
  const parent = /<parent>([\s\S]*?)<\/parent>/.exec(xml)?.[1];
  const own = xml
    .replace(/<dependencyManagement>[\s\S]*?<\/dependencyManagement>/g, '')
    .replace(/<build>[\s\S]*?<\/build>/g, '')
    .replace(/<profiles>[\s\S]*?<\/profiles>/g, '');
  return {
    licenses: [...xml.matchAll(/<license>([\s\S]*?)<\/license>/g)].map(([, block]) => ({
      name: tag(block!, 'name') ?? '',
      url: tag(block!, 'url'),
    })),
    parent: parent ? artifact(parent) : null,
    dependencies: [...own.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)]
      .map(([, block]) => block!)
      .filter((block) => !/<scope>\s*(test|provided|system)|<optional>\s*true/.test(block))
      .map(artifact),
  };
}
