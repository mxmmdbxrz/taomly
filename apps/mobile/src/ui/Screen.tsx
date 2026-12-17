import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { type Edge, SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, shadow, space } from './theme';

interface Props {
  children: ReactNode;
  /** Scrollable content (forms, long pages). */
  scroll?: boolean;
  /** Pinned to the bottom, above the keyboard: usually the main action button. */
  footer?: ReactNode;
  /** Which screen edges need safe-area padding. Screens with a header only need the bottom. */
  edges?: Edge[];
  padded?: boolean;
}

export function Screen({ children, scroll = false, footer, edges = ['bottom'], padded = true }: Props) {
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, padded && styles.padded]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, padded && styles.padded]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {content}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
  padded: { padding: space.lg },
  scrollContent: { flexGrow: 1, gap: space.lg },
  // Sticky white bar, like the "Total price | Checkout" bar of the design.
  footer: {
    padding: space.lg,
    gap: space.sm,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    ...shadow.bar,
  },
});
