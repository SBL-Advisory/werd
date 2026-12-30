import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icons';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';
import { fonts } from '@/theme/typography';

import type { Zikr } from '../domain/schema';
import { displayParts, sourceName } from '../domain/text';
import { BeadCounter } from './bead-counter';

/** The Azkar text size scale; the setting is a step on it. */
export const AZKAR_TEXT_SIZES = [20, 24, 28, 33, 39] as const;

export function azkarFontSize(step: number): number {
  const index = Math.max(0, Math.min(AZKAR_TEXT_SIZES.length - 1, Math.round(step)));
  return AZKAR_TEXT_SIZES[index] ?? AZKAR_TEXT_SIZES[1];
}

type Props = {
  zikr: Zikr;
  count: number;
  target: number;
  fontSize: number;
  favorite: boolean;
  inWerd: boolean;
  onCount(): void;
  onFavorite(): void;
  onWerd(): void;
  onCopy(): void;
  onShare(): void;
};

/** One zikr: its text as supplied, a counter, and what the sources say about it. */
export const ZikrCard = memo(function ZikrCard({
  zikr,
  count,
  target,
  fontSize,
  favorite,
  inWerd,
  onCount,
  onFavorite,
  onWerd,
  onCopy,
  onShare,
}: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const language = useSettings((s) => s.language);
  // Both start closed, so a list reads as its azkar and their counters.
  const [showEvidence, setShowEvidence] = useState(false);
  const [showReferences, setShowReferences] = useState(false);
  const hasReferences = zikr.references.length > 0;
  const done = count >= target;
  const zikrStyle = { fontFamily: fonts.text, fontSize, lineHeight: Math.round(fontSize * 1.9) };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: done ? colors.bead : colors.line },
      ]}
    >
      {displayParts(zikr).map((part, i) =>
        part.kind === 'wording' ? (
          <AppText key={i} style={zikrStyle} selectable>
            {part.text}
          </AppText>
        ) : (
          <AppText
            key={i}
            variant="small"
            color={part.kind === 'count' ? 'accent' : 'muted'}
            selectable
          >
            {part.text}
          </AppText>
        ),
      )}

      {zikr.verses.length > 0 ? (
        <View style={[styles.verses, { backgroundColor: colors.surface2 }]}>
          <AppText variant="label" color="muted">
            {t('azkar.verses')}
          </AppText>
          {zikr.verses.map((v) => (
            <AppText key={`${v.surah}:${v.ayah}`} style={zikrStyle} selectable>
              {v.text} ({t('azkar.verse', { surah: v.surah, ayah: v.ayah })})
            </AppText>
          ))}
          <AppText variant="label" color="muted">
            {t('azkar.versesSource')}
          </AppText>
        </View>
      ) : null}

      <BeadCounter count={count} target={target} onCount={onCount} />

      <View style={styles.actions}>
        <Action
          icon="star"
          filled={favorite}
          label={favorite ? t('azkar.unfavorite') : t('azkar.favorite')}
          onPress={onFavorite}
        />
        <Action
          icon={inWerd ? 'check' : 'plus'}
          label={inWerd ? t('azkar.removeFromWerd') : t('azkar.addToWerd')}
          text={inWerd ? t('azkar.inWerd') : t('azkar.lists.my-werd')}
          onPress={onWerd}
        />
        <Action icon="copy" label={t('azkar.copy')} onPress={onCopy} />
        <Action icon="share" label={t('azkar.share')} onPress={onShare} />
      </View>

      {hasReferences || zikr.evidence ? (
        <View style={[styles.sources, { borderTopColor: colors.line }]}>
          <View style={styles.toggles}>
            {zikr.evidence ? (
              <Toggle
                label={t('azkar.evidence')}
                expanded={showEvidence}
                onPress={() => setShowEvidence((v) => !v)}
              />
            ) : null}
            {hasReferences ? (
              <Toggle
                label={t('azkar.references')}
                expanded={showReferences}
                onPress={() => setShowReferences((v) => !v)}
              />
            ) : null}
          </View>
          {showEvidence && zikr.evidence ? (
            <AppText variant="body" selectable>
              {zikr.evidence}
            </AppText>
          ) : null}
          {showReferences
            ? zikr.references.map((r) => (
                <AppText key={r.sourceId} variant="small" color="muted" selectable>
                  {sourceName(r.source, language)}: {r.text}
                </AppText>
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
});

/** Opens and closes one part of what the sources say. */
function Toggle({
  label,
  expanded,
  onPress,
}: {
  label: string;
  expanded: boolean;
  onPress(): void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={styles.toggle}
    >
      <AppText variant="small" color="accent" style={styles.toggleLabel}>
        {label}
      </AppText>
      <Icon name={expanded ? 'chevronUp' : 'chevronDown'} color={colors.accent} size={18} />
    </Pressable>
  );
}

function Action({
  icon,
  label,
  text,
  filled = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  text?: string;
  filled?: boolean;
  onPress(): void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.action,
        { backgroundColor: colors.surface2, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Icon name={icon} color={filled ? colors.accent : colors.ink} filled={filled} size={20} />
      {text ? <AppText variant="label">{text}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.md, padding: space.lg, gap: space.md },
  verses: { borderRadius: radius.sm, padding: space.md, gap: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  action: {
    minHeight: touchTarget,
    minWidth: touchTarget,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
  },
  sources: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.xs, gap: space.sm },
  toggles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touchTarget },
  // Taller than the variant's own line, which cuts the tail of the last letter of المراجع.
  toggleLabel: { lineHeight: 28 },
});
