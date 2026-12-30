import { z } from 'zod';

/** A character range over a source string. Joined in order, ranges rebuild the source exactly. */
export const SegmentSchema = z.object({
  kind: z.enum(['label', 'wording', 'count', 'footnote']),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});

export const SourceNameSchema = z.enum(['dorar', 'hisn']);

export const ReferenceSchema = z.object({
  source: SourceNameSchema,
  /** Source row the reference belongs to, such as dorar-621 or hisn-27-3. */
  sourceId: z.string(),
  text: z.string(),
});

export const VerseSchema = z.object({
  surah: z.number().int().min(1).max(114),
  ayah: z.number().int().min(1),
  /** Verbatim Tanzil Uthmani text of the verse. */
  text: z.string().min(1),
});

export const ZikrSchema = z.object({
  id: z.string().regex(/^(dorar-\d+|hisn-\d+-\d+)$/),
  /** The source string shown to the reader, exactly as supplied. */
  arabic: z.string().min(1),
  arabicSource: z.string(),
  segments: z.array(SegmentSchema).min(1),
  /** Repetitions read from the count note, when one can be read with certainty. */
  count: z.number().int().positive().nullable(),
  /** Null in every bundle that ships: the translation's rights holder is not known. */
  english: z
    .object({ text: z.string().min(1), sourceId: z.string(), complete: z.boolean() })
    .nullable(),
  /** Dorar's hadith evidence for the zikr, shown in an expandable section. */
  evidence: z.string().nullable(),
  references: z.array(ReferenceSchema),
  /** Every source row this stored zikr stands for, its own ID first. */
  sourceIds: z.array(z.string()).min(1),
  verses: z.array(VerseSchema),
  sourceUrl: z.string().nullable(),
});

export const CollectionSchema = z.object({
  id: z.enum(['morning-evening', 'sleep', 'waking', 'after-prayer']),
  itemIds: z.array(z.string()),
});

export type LibraryNode = {
  id: string;
  title: string;
  itemIds: string[];
  children: LibraryNode[];
};

export const LibraryNodeSchema: z.ZodType<LibraryNode> = z.lazy(() =>
  z.object({
    id: z.string(),
    title: z.string(),
    itemIds: z.array(z.string()),
    children: z.array(LibraryNodeSchema),
  }),
);

export const AzkarBundleSchema = z.object({
  schemaVersion: z.literal(1),
  /** True only for the placeholder used by CI and tests: it holds no religious text. */
  placeholder: z.boolean(),
  /** False until the content review report is signed off. Release builds require true. */
  signedOff: z.boolean(),
  /**
   * The hash of the decisions, scripts and Quran text the bundle was built from
   * (contentInputsHash in app.config.ts), or null for the placeholder. A
   * production build refuses a bundle whose hash is not the current one.
   */
  inputsSha256: z.string().length(64).nullable(),
  /** The hash of the rest of the bundle (bundleHash in app.config.ts), or null for the placeholder. */
  bundleSha256: z.string().length(64).nullable(),
  sources: z.array(z.object({ name: SourceNameSchema, file: z.string(), sha256: z.string() })),
  quran: z.object({ file: z.string(), sha256: z.string() }).nullable(),
  items: z.array(ZikrSchema),
  collections: z.array(CollectionSchema),
  library: z.array(LibraryNodeSchema),
});

export type Segment = z.infer<typeof SegmentSchema>;
export type Zikr = z.infer<typeof ZikrSchema>;
export type Collection = z.infer<typeof CollectionSchema>;
export type AzkarBundle = z.infer<typeof AzkarBundleSchema>;
export type CollectionId = Collection['id'];
