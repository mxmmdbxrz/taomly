import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, radius, shadow, space } from './theme';

interface Props {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  /** Small text or element on the right of the title row. */
  right?: ReactNode;
  children?: ReactNode;
}

/** White rounded block with a round icon and a title (checkout, order page). */
export function Card({ icon, title, right, children }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Ionicons name={icon} size={18} color={colors.primary} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...shadow.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: font.md, fontFamily: fonts.semibold, color: colors.text },
});
