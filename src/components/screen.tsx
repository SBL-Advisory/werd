import type { ComponentRef, PropsWithChildren, Ref } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { contentColumn, space } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

/** Tab screens leave the bottom edge to the tab bar. */
export const TAB_EDGES: Edge[] = ['top', 'left', 'right'];
/** Screens under a stack header leave the top edge to the header. */
export const HEADER_EDGES: Edge[] = ['left', 'right', 'bottom'];
const ALL_EDGES: Edge[] = ['top', 'left', 'right', 'bottom'];

/** The column of a screen's content, for a screen that brings its own list. */
export const screenContent = {
  ...contentColumn,
  paddingHorizontal: space.xl,
  paddingVertical: space.lg,
  gap: space.lg,
} as const;

type Props = PropsWithChildren<{
  /** The children fill the screen from edge to edge, such as a list with `screenContent` of its own. */
  bare?: boolean;
  edges?: Edge[];
  /** The page itself, to scroll it from code. */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}>;

export function Screen({ children, bare = false, edges = ALL_EDGES, scrollRef }: Props) {
  const { colors } = useTheme();
  const body = bare ? (
    children
  ) : (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={screenContent}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.bg }]}>
      {body}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
