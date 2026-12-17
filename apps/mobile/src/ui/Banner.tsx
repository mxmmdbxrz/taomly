import { StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, font, fonts, radius, space } from './theme';

type Tone = 'info' | 'warning' | 'danger' | 'success';

interface Props {
  tone?: Tone;
  title: string;
  body?: string;
  actionTitle?: string;
  onAction?: () => void;
}

const TONES: Record<Tone, { bg: string; fg: string }> = {
  info: { bg: colors.primarySoft, fg: colors.primary },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: '#7F1D1D' },
  success: { bg: colors.successSoft, fg: '#0B4F37' },
};

export function Banner({ tone = 'info', title, body, actionTitle, onAction }: Props) {
  const c = TONES[tone];
  return (
    <View style={[styles.box, { backgroundColor: c.bg }]} accessibilityRole="summary">
      <Text style={[styles.title, { color: c.fg }]}>{title}</Text>
      {body ? <Text style={[styles.body, { color: c.fg }]}>{body}</Text> : null}
      {actionTitle && onAction ? <Button title={actionTitle} onPress={onAction} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  title: { fontSize: font.lg, fontFamily: fonts.semibold },
  body: { fontSize: font.md, fontFamily: fonts.regular, lineHeight: 22 },
});
