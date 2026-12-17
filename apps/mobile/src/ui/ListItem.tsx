import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, space, touch } from './theme';

interface Props {
  title: string;
  subtitle?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Small text on the right, e.g. the current language. */
  value?: string;
  badge?: string;
  destructive?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}

export function ListItem({ title, subtitle, icon, value, badge, destructive, onPress, onLongPress }: Props) {
  const color = destructive ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[title, subtitle, value, badge].filter(Boolean).join(', ')}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {icon ? (
        <View style={[styles.iconWrap, destructive && styles.iconWrapDanger]}>
          <Ionicons name={icon} size={20} color={destructive ? colors.danger : colors.primary} />
        </View>
      ) : null}
      <View style={styles.texts}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color }]}>{title}</Text>
          {badge ? <Text style={styles.badge}>{badge}</Text> : null}
        </View>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {onPress && !destructive ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.big,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pressed: { backgroundColor: colors.accentSoft },
  iconWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  iconWrapDanger: { backgroundColor: colors.dangerSoft },
  texts: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { fontSize: font.md, fontFamily: fonts.medium },
  subtitle: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  value: { fontFamily: fonts.regular, fontSize: font.sm, color: colors.textMuted },
  badge: {
    fontSize: 12,
    fontFamily: fonts.semibold,
    color: colors.success,
    backgroundColor: colors.successSoft,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
