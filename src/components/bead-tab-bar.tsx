import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { useEffect } from 'react';
import {
  Animated,
  I18nManager,
  Platform,
  Pressable,
  StyleSheet,
  useAnimatedValue,
  View,
} from 'react-native';

import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { contentMaxWidth, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

import { AppText } from './app-text';
import { TabIcon, type TabIconName } from './tab-icons';

/** The icon of each tab, by the name of its route file. */
const ICONS: Record<string, TabIconName> = {
  index: 'home',
  prayer: 'prayer',
  azkar: 'azkar',
  qibla: 'qibla',
  settings: 'settings',
};

// VoiceOver does not announce the tab role as expected, so iOS gets a button
// with its selected state, as Expo Router's own tab bar does.
const TAB_ROLE = Platform.select({ ios: 'button', default: 'tab' } as const);
/**
 * Five labels share the width of the screen, so they grow with the system text
 * size only this far. On iOS a long press shows the label large.
 */
const MAX_LABEL_SCALE = 1.4;

const BEAD = 40;
const THREAD = 1.5;
const PADDING_TOP = space.sm;

const FILL_MS = 200;

type Position = MaterialTopTabBarProps['position'];

/**
 * Where the fill is between the beads: with the pager, so that it follows a swipe.
 *
 * On an iPhone the pager counts the pages of a right-to-left layout from the
 * wrong end (react-native-pager-view #1275), and its place would fill the bead
 * of another tab. There the fill moves by itself, once a tab is reached. The
 * place is not turned around instead: that would break when the pager is fixed.
 */
function useFillPosition(pager: Position, selected: number): Position {
  const reduce = useReduceMotion();
  const own = useAnimatedValue(selected);
  const apart = Platform.OS === 'ios' && I18nManager.isRTL;
  useEffect(() => {
    if (!apart) return;
    const move = Animated.timing(own, {
      toValue: selected,
      duration: reduce ? 0 : FILL_MS,
      useNativeDriver: true,
    });
    move.start();
    return () => move.stop();
  }, [apart, own, selected, reduce]);
  return apart ? own : pager;
}

/**
 * The tab bar: one bead for each tab on a thread across the screen. The
 * selected tab is the filled bead. The fill follows the swipe between tabs,
 * so a bead empties as the next one fills (see useFillPosition for the exception).
 */
export function BeadTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  position,
  insets,
}: MaterialTopTabBarProps) {
  const { colors } = useTheme();
  const fillPosition = useFillPosition(position, state.index);

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { backgroundColor: colors.bg, paddingBottom: insets.bottom + space.xs }]}
    >
      <View style={[styles.thread, { backgroundColor: colors.thread }]} />
      <View style={styles.tabs}>
        {state.routes.map((route, index) => {
          const icon = ICONS[route.name];
          if (!icon) return null;
          const title = descriptors[route.key]?.options.title ?? route.name;
          const selected = state.index === index;
          // 1 on this tab, 0 one tab away, and in between during a swipe.
          const fill = fillPosition.interpolate({
            inputRange: [index - 1, index, index + 1],
            outputRange: [0, 1, 0],
            extrapolate: 'clamp',
          });
          const rest = fillPosition.interpolate({
            inputRange: [index - 1, index, index + 1],
            outputRange: [1, 0, 1],
            extrapolate: 'clamp',
          });
          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!selected && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole={TAB_ROLE}
              accessibilityLabel={title}
              accessibilityShowsLargeContentViewer
              accessibilityLargeContentTitle={title}
              accessibilityState={{ selected }}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.7 : 1 }]}
            >
              <View
                style={[
                  styles.bead,
                  { backgroundColor: colors.surface, borderColor: colors.thread },
                ]}
              >
                <Animated.View
                  style={[styles.fill, { backgroundColor: colors.accent, opacity: fill }]}
                />
                <Animated.View style={[styles.icon, { opacity: rest }]}>
                  <TabIcon name={icon} focused={false} color={colors.ink} size={20} />
                </Animated.View>
                <Animated.View style={[styles.icon, { opacity: fill }]}>
                  <TabIcon name={icon} focused color={colors.onAccent} size={20} />
                </Animated.View>
              </View>
              <AppText
                variant="label"
                color={selected ? 'ink' : 'muted'}
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_LABEL_SCALE}
                style={[styles.label, selected && styles.labelSelected]}
              >
                {title}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingTop: PADDING_TOP },
  // Runs through the middle of the beads, from one edge of the screen to the other.
  thread: {
    position: 'absolute',
    top: PADDING_TOP + BEAD / 2 - THREAD / 2,
    start: 0,
    end: 0,
    height: THREAD,
  },
  tabs: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: space.sm,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  bead: {
    width: BEAD,
    height: BEAD,
    borderRadius: BEAD / 2,
    borderWidth: THREAD,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 },
  icon: { position: 'absolute' },
  label: { fontSize: 11, lineHeight: 16, textAlign: 'center' },
  labelSelected: { fontWeight: '600' },
});
