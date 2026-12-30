// npm run check:no-content - fails when files that hold private religious
// content are tracked by git, by their name or by what is in them. The sources
// live in the private werd-content repo, see docs/CONTENT_SOURCES.md.
//   --pre-push [remote]  check the commits a push would send, read from git's
//               pre-push input (.githooks/pre-push): their files, their
//               messages and the messages of tags. A text removed again in a
//               later commit still becomes public with the earlier one.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { readAnnotations } from './lib/annotations';
import {
  bundlePhrases,
  findLeaks,
  forbiddenName,
  isPublicText,
  textOfFile,
  type KnownSources,
} from './lib/leaks';
import { BUNDLE_PATH, QURAN_DIR, REPO_ROOT } from './lib/paths';
import { parseSums } from './lib/sources';

type RepoFile = { path: string; content: Buffer };
type GitObject = { type: string; content: Buffer };

const git = (args: string[], input?: string): Buffer =>
  execFileSync('git', args, { cwd: REPO_ROOT, input, maxBuffer: 2 ** 31 - 1 });

function trackedFiles(): RepoFile[] {
  return git(['ls-files', '-z'])
    .toString('utf8')
    .split('\0')
    .filter((file) => file && existsSync(path.join(REPO_ROOT, file)))
    .map((file) => ({ path: file, content: readFileSync(path.join(REPO_ROOT, file)) }));
}

/** Objects of the repo by their hashes, in the same order. */
function readObjects(hashes: string[]): GitObject[] {
  if (hashes.length === 0) return [];
  // Answers "<hash> <type> <size>\n<content>\n" for each.
  const batch = git(['cat-file', '--batch'], hashes.map((hash) => `${hash}\n`).join(''));
  let at = 0;
  return hashes.map((hash) => {
    const headerEnd = batch.indexOf('\n', at);
    const [, type, size] = batch.toString('utf8', at, headerEnd).split(' ');
    if (!type || !size) throw new Error(`git cannot read ${hash}`);
    at = headerEnd + 1 + Number(size) + 1;
    return { type, content: batch.subarray(headerEnd + 1, at - 1) };
  });
}

/** The message of a commit or an annotated tag, as a file to check. */
function messageOf(hash: string, { type, content }: GitObject): RepoFile {
  // Header lines, an empty line, the message.
  return {
    path: `message of ${type} ${hash.slice(0, 10)}`,
    content: content.subarray(content.indexOf('\n\n') + 2),
  };
}

/** The annotated tags among the refs, and the tags those point to. */
function tagMessages(heads: string[]): RepoFile[] {
  return readObjects(heads).flatMap((object, i) => {
    if (object.type !== 'tag') return [];
    const target = /^object ([0-9a-f]+)/.exec(object.content.toString('utf8'))?.[1];
    return [messageOf(heads[i] ?? '', object), ...(target ? tagMessages([target]) : [])];
  });
}

/** Every file that a commit adds or changes, under each of its paths, once per version. */
function changedFiles(commits: string[]): RepoFile[] {
  // For each: ":<old mode> <mode> <old hash> <hash> <status>", then the path.
  const fields = git(
    ['diff-tree', '--stdin', '--no-commit-id', '-r', '-m', '--root', '--no-renames', '-z'],
    commits.map((hash) => `${hash}\n`).join(''),
  )
    .toString('utf8')
    .split('\0');
  const versions = new Map<string, { path: string; hash: string }>();
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const [, mode, , hash = ''] = (fields[i] ?? '').split(' ');
    const file = fields[i + 1] ?? '';
    // Mode 000000 is a deleted file, 160000 a submodule: neither has content here.
    if (mode === '000000' || mode === '160000') continue;
    versions.set(`${hash} ${file}`, { path: file, hash });
  }
  const files = [...versions.values()];
  const objects = readObjects(files.map((file) => file.hash));
  return files.map((file, i) => ({
    path: file.path,
    content: objects[i]?.content ?? Buffer.alloc(0),
  }));
}

/** What a push makes public: what is in the refs pushed and not yet on that remote. */
function filesToPush(prePushInput: string, remote: string | undefined): RepoFile[] {
  // One line per ref: local ref, local hash, remote ref, remote hash. A deleted ref has no hash.
  const heads = prePushInput
    .split('\n')
    .map((line) => line.split(' ')[1] ?? '')
    .filter((hash) => /[1-9a-f]/.test(hash));
  if (heads.length === 0) return [];
  // Git gives the address in place of a name when the remote has none: then all is checked.
  const known = remote ? ['--not', `--remotes=${remote}`] : [];
  const commits = git(['rev-list', ...heads, ...known])
    .toString('utf8')
    .split('\n')
    .filter(Boolean);
  const messages = readObjects(commits).map((commit, i) => messageOf(commits[i] ?? '', commit));
  return [...changedFiles(commits), ...messages, ...tagMessages(heads)];
}

function knownSources(): KnownSources {
  const bundle = existsSync(BUNDLE_PATH)
    ? (JSON.parse(readFileSync(BUNDLE_PATH, 'utf8')) as { placeholder?: boolean })
    : null;
  return {
    hashes: new Set([...readAnnotations().values()].map((a) => a.sha256)),
    phrases: bundle && !bundle.placeholder ? bundlePhrases(bundle) : new Set(),
  };
}

const prePush = process.argv.indexOf('--pre-push');
const files =
  prePush === -1
    ? trackedFiles()
    : filesToPush(readFileSync(0, 'utf8'), process.argv[prePush + 1] || undefined);
const known = knownSources();
const tanzil = parseSums(readFileSync(path.join(QURAN_DIR, 'SHA256SUMS'), 'utf8'));

const problems = files.flatMap(({ path: file, content }) => {
  const reason = forbiddenName(file);
  if (reason) return [`${file} (${reason})`];
  if (isPublicText(file, content, tanzil)) return [];
  const text = textOfFile(content);
  if (text === null) return [];
  return findLeaks(text, known).map((leak) => `${file}:${leak.line} (${leak.reason})`);
});

if (problems.length > 0) {
  console.error('Private content must not be committed to this repo:');
  for (const problem of new Set(problems)) console.error(`  ${problem}`);
  if (prePush !== -1) {
    console.error('Nothing was pushed. Take it out of the commits themselves: a later one that');
    console.error('removes it would not help.');
  }
  process.exit(1);
}

console.log(
  `No private content found (${files.length} files${prePush === -1 ? '' : ' and messages'} checked).`,
);
