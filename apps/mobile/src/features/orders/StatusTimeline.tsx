import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, space } from '../../ui/theme';
import type { OrderStatus } from './api';
import { statusLabel } from './labels';

const PICKUP: OrderStatus[] = ['placed', 'accepted', 'cooking', 'ready', 'delivered'];
const DELIVERY: OrderStatus[] = ['placed', 'accepted', 'cooking', 'ready', 'on_the_way', 'delivered'];

/** Vertical progress: done steps green, current step orange, future steps grey. */
export function StatusTimeline({ status, fulfillment }: { status: OrderStatus; fulfillment: 'pickup' | 'delivery' }) {
  const { t } = useTranslation();
  const steps = fulfillment === 'delivery' ? DELIVERY : PICKUP;
  const current = steps.indexOf(status);
  if (current < 0) return null; // cancelled/rejected/expired: shown as a banner instead

  return (
    <View style={styles.list} accessibilityRole="progressbar" accessibilityLabel={statusLabel(t, status)}>
      {steps.map((s, i) => {
        const done = i < current || status === 'delivered';
        const active = i === current && status !== 'delivered';
        const color = done ? colors.success : active ? colors.primary : colors.border;
        return (
          <View key={s} style={styles.row}>
            <View style={styles.markerCol}>
              <Ionicons name={done ? 'checkmark-circle' : active ? 'ellipse' : 'ellipse-outline'} size={22} color={color} />
              {i < steps.length - 1 ? <View style={[styles.line, { backgroundColor: done ? colors.success : colors.border }]} /> : null}
            </View>
            <Text style={[styles.label, active && styles.active, !done && !active && styles.future]}>{statusLabel(t, s)}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 0 },
  row: { flexDirection: 'row', gap: space.md, minHeight: 36 },
  markerCol: { alignItems: 'center', width: 22 },
  line: { width: 2, flex: 1, marginVertical: 2 },
  label: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, paddingTop: 1 },
  active: { fontFamily: fonts.bold, color: colors.primary },
  future: { color: colors.textMuted },
});
