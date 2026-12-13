import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { z } from 'zod';

import { SegmentSchema } from '../../../src/features/azkar/domain/schema';
import type { Annotation } from './merge';
import { ANNOTATIONS_PATH } from './paths';

const FileSchema = z.object({
  note: z.string(),
  items: z.array(
    z.object({ id: z.string(), sha256: z.string().length(64), segments: z.array(SegmentSchema) }),
  ),
});

export function readAnnotations(path = ANNOTATIONS_PATH): Map<string, Annotation> {
  if (!existsSync(path)) return new Map();
  const file = FileSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  return new Map(file.items.map((a) => [a.id, a]));
}

export function writeAnnotations(annotations: Annotation[], path = ANNOTATIONS_PATH): void {
  const file = {
    note:
      "Character ranges over each stored zikr's source text, with the SHA-256 of the text they were made against. " +
      'No text is stored here. Regenerate with npm run content:build -- --write-annotations.',
    items: annotations,
  };
  // One item per line keeps review diffs readable.
  const lines = file.items.map((a) => `  ${JSON.stringify(a)}`).join(',\n');
  writeFileSync(path, `{\n "note": ${JSON.stringify(file.note)},\n "items": [\n${lines}\n ]\n}\n`);
}
