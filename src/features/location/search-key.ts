// Folding used only to match city searches. Displayed names are never changed.
// The same function runs in the build script and in the app, so stored keys
// and typed queries fold the same way.

const COMBINING_MARKS = /[̀-ًͯ-ٰٟ]/g; // Latin accents, Arabic harakat and hamza marks
const TATWEEL = /ـ/g;
const OTHER = /[^a-z0-9ء-ي]+/g;

export function searchKey(text: string): string {
  return (
    text
      // NFD splits accented Latin letters and Arabic letters carrying hamza or madda
      // into a base letter plus a mark, so dropping the marks folds them together.
      .normalize('NFD')
      .toLowerCase()
      .replace(COMBINING_MARKS, '')
      .replace(TATWEEL, '')
      .replace(/ٱ/g, 'ا') // alef wasla
      .replace(/ى/g, 'ي') // alef maksura -> ya
      .replace(/ة/g, 'ه') // ta marbuta -> ha
      .replace(/ء/g, '') // a lone hamza
      .replace(OTHER, ' ')
      .trim()
      .replace(/\s+/g, ' ')
  );
}
