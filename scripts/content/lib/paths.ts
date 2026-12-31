import path from 'node:path';

export const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');

/** Folder of the private werd-content checkout. Override with WERD_CONTENT_DIR. */
export function contentDir(): string {
  const fromEnv = process.env.WERD_CONTENT_DIR;
  return fromEnv ? path.resolve(fromEnv) : path.resolve(REPO_ROOT, '..', 'werd-content');
}

export const SOURCE_FILES = {
  hisn: 'sources/hisn-al-muslim.csv',
  dorar: 'sources/dorar-azkar.csv',
} as const;

export const GENERATED_DIR = path.join(REPO_ROOT, 'src', 'content', 'generated');
export const BUNDLE_PATH = path.join(GENERATED_DIR, 'azkar-bundle.json');
export const ANNOTATIONS_PATH = path.join(REPO_ROOT, 'src', 'content', 'annotations.json');
export const HISN_IDS_PATH = path.join(REPO_ROOT, 'src', 'content', 'hisn-ids.json');
export const QURAN_DIR = path.join(REPO_ROOT, 'content-public', 'quran');

/** The review report holds source text, so it is written to the private repo only. */
export function reportPath(): string {
  return path.join(contentDir(), 'reports', 'review-report.md');
}
