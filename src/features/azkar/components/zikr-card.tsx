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
  const [showEvidence, setShowEvidence] = useState(false);
  const done = count >= target;
  const zikrStyle = { fontFamily: fonts.text, fontSize, lineHeight: Math.round(fontSize * 1.9) };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: done ? colors.accent : colors.line },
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

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={done ? t('azkar.done') : t('azkar.countA11y', { count, target })}
        accessibilityState={{ disabled: done }}
        disabled={done}
        onPress={onCount}
        style={({ pressed }) => [
          styles.counter,
          {
            backgroundColor: done ? colors.surface2 : colors.accent,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        {done ? <Icon name="check" color={colors.accent} size={22} /> : null}
        <AppText variant="heading" color={done ? 'accent' : 'onAccent'}>
          {done ? t('azkar.done') : target > 1 ? `${count} / ${target}` : t('azkar.count')}
        </AppText>
      </Pressable>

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

      {zikr.evidence ? (
        <View style={styles.block}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showEvidence }}
            onPress={() => setShowEvidence((v) => !v)}
            style={styles.toggle}
          >
            <AppText variant="small" color="accent">
              {showEvidence ? t('azkar.hideEvidence') : t('azkar.evidence')}
            </AppText>
            <Icon
              name={showEvidence ? 'chevronUp' : 'chevronDown'}
              color={colors.accent}
              size={18}
            />
          </Pressable>
          {showEvidence ? (
            <AppText variant="body" selectable>
              {zikr.evidence}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {zikr.references.length > 0 ? (
        <View style={[styles.block, styles.references, { borderTopColor: colors.line }]}>
          <AppText variant="label" color="muted">
            {t('azkar.references')}
          </AppText>
          {zikr.references.map((r) => (
            <AppText key={r.sourceId} variant="small" color="muted" selectable>
              {sourceName(r.source, language)}: {r.text}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );
});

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
  counter: {
    minHeight: touchTarget + 4,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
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
  block: { gap: space.xs },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: touchTarget },
  references: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
});
