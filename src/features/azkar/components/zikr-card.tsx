import { memo, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, StyleSheet, View, type HostInstance } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon, type IconName } from '@/components/icons';
import { i18n } from '@/i18n';
import { useSettings } from '@/state/settings-store';
import { radius, space, touchTarget } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import type { Zikr } from '../domain/schema';
import { displayParts, sourceName } from '../domain/text';
import { BeadCounter } from './bead-counter';
import { SourceText } from './source-text';

/** The Azkar text size scale; the setting is a step on it. */
export const AZKAR_TEXT_SIZES = [20, 24, 28, 33, 39] as const;

export function azkarFontSize(step: number): number {
  const index = Math.max(0, Math.min(AZKAR_TEXT_SIZES.length - 1, Math.round(step)));
  return AZKAR_TEXT_SIZES[index] ?? AZKAR_TEXT_SIZES[1];
}

/** Which parts of what the sources say are open. */
export type OpenParts = { evidence: boolean; references: boolean };

const CLOSED: OpenParts = { evidence: false, references: false };

type Props = {
  zikr: Zikr;
  /** The place in the list, such as "Zikr 3 of 27": the card's heading for screen readers. */
  heading: string;
  count: number;
  target: number;
  fontSize: number;
  favorite: boolean;
  inWerd: boolean;
  /** The parts open at first, and what to call when that changes. */
  open?: OpenParts;
  onOpen?(open: OpenParts): void;
  /** The counter, to know where it is on the screen. */
  counterRef?: Ref<HostInstance>;
  /** Every tap on the counter, those after the last count too. */
  onCount(): void;
  onFavorite(): void;
  onWerd(): void;
  onCopy(): void;
  onShare(): void;
};

/** One zikr: its text as supplied, a counter, and what the sources say about it. */
export const ZikrCard = memo(function ZikrCard({
  zikr,
  heading,
  count,
  target,
  fontSize,
  favorite,
  inWerd,
  open = CLOSED,
  onOpen,
  counterRef,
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
  const [shown, setShown] = useState(open);
  const toggle = (part: keyof OpenParts) => {
    const next = { ...shown, [part]: !shown[part] };
    setShown(next);
    onOpen?.(next);
  };
  const hasReferences = zikr.references.length > 0;
  const done = count >= target;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: done ? colors.bead : colors.line },
      ]}
    >
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={heading}
        style={styles.heading}
      />
      {displayParts(zikr).map((part, i) =>
        part.kind === 'wording' ? (
          <SourceText key={i} variant="zikr" size={fontSize} selectable>
            {part.text}
          </SourceText>
        ) : (
          <SourceText
            key={i}
            variant="small"
            color={part.kind === 'count' ? 'accent' : 'muted'}
            selectable
          >
            {part.text}
          </SourceText>
        ),
      )}

      {zikr.verses.length > 0 ? (
        <View style={[styles.verses, { backgroundColor: colors.surface2 }]}>
          <SourceText variant="label" color="muted">
            {t('azkar.verses')}
          </SourceText>
          {zikr.verses.map((v) => (
            <SourceText key={`${v.surah}:${v.ayah}`} variant="zikr" size={fontSize} selectable>
              {v.text} ({t('azkar.verse', { surah: v.surah, ayah: v.ayah })})
            </SourceText>
          ))}
          <SourceText variant="label" color="muted">
            {t('azkar.versesSource')}
          </SourceText>
        </View>
      ) : null}

      <BeadCounter ref={counterRef} count={count} target={target} onCount={onCount} />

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
                expanded={shown.evidence}
                onPress={() => toggle('evidence')}
              />
            ) : null}
            {hasReferences ? (
              <Toggle
                label={t('azkar.references')}
                expanded={shown.references}
                onPress={() => toggle('references')}
              />
            ) : null}
          </View>
          {shown.evidence && zikr.evidence ? (
            <SourceText variant="body" selectable>
              {zikr.evidence}
            </SourceText>
          ) : null}
          {shown.references
            ? zikr.references.map((r) => (
                <SourceText key={r.sourceId} variant="small" color="muted" selectable>
                  {sourceName(r.source, language)}: {r.text}
                </SourceText>
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
});

/**
 * TalkBack offers to expand or collapse whatever has an expanded state, and only marks it as done
 * unless the app does it. iOS has no such offer, and would read the name out as an action.
 */
const toggleActions = (expanded: boolean) =>
  Platform.OS === 'android'
    ? [
        expanded
          ? { name: 'collapse', label: i18n.t('azkar.close') }
          : { name: 'expand', label: i18n.t('azkar.open') },
      ]
    : undefined;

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
      accessibilityActions={toggleActions(expanded)}
      onAccessibilityAction={onPress}
      onPress={onPress}
      style={styles.toggle}
    >
      <AppText variant="small" color="accent">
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
  // In the card's own padding, so it is there for screen readers and takes no room.
  heading: { position: 'absolute', top: 0, start: 0, end: 0, height: space.lg },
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
  // Above the texts they open, whose views on iOS reach up over them.
  toggles: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, zIndex: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touchTarget },
});
