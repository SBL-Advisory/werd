/** One licence text and everything it covers. Built by `npm run licenses:build`. */
export type LicenseNotice = { names: string[]; license: string; text: string };

/** A row of the licences screen: what a text covers, or one paragraph of the text. */
export type LicenseRow =
  | { key: string; kind: 'heading'; title: string; license: string; names: string | null }
  | { key: string; kind: 'text'; text: string };

/** The start of a list entry, such as "1.", "(a)" or "*". */
const LIST_ENTRY = /\n(?=[ \t]*(?:[*-]|\d+[.)]|\([a-z\d]\))[ \t])/;

/**
 * The paragraphs of a licence text. The texts are wrapped for a wide screen,
 * so the lines of a paragraph are joined; the words are left as they are.
 */
export function licenseParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .flatMap((block) => block.split(LIST_ENTRY))
    .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 0);
}

/** A heading short enough to be read out: the first name, and how many more there are. */
export function noticeTitle([first = '', ...others]: string[]): string {
  return others.length > 0 ? `${first} +${others.length}` : first;
}

export function licenseRows(notices: LicenseNotice[]): LicenseRow[] {
  return notices.flatMap((notice, i): LicenseRow[] => [
    {
      key: `${i}`,
      kind: 'heading',
      title: noticeTitle(notice.names),
      license: notice.license,
      names: notice.names.length > 1 ? notice.names.join(', ') : null,
    },
    ...licenseParagraphs(notice.text).map((text, j): LicenseRow => ({
      key: `${i}-${j}`,
      kind: 'text',
      text,
    })),
  ]);
}

let rows: LicenseRow[] | null = null;

/** The rows for every library in the app, read when the screen first asks for them. */
export function allLicenseRows(): LicenseRow[] {
  rows ??= licenseRows((require('./licenses.json') as { notices: LicenseNotice[] }).notices);
  return rows;
}
