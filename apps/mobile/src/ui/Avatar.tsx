import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from './theme';

interface Props {
  uri: string | null;
  name: string | null;
  size?: number;
}

/** Profile photo, or the first letter of the name on a colored circle. */
export function Avatar({ uri, name, size = 72 }: Props) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) {
    return <Image source={{ uri }} style={shape} contentFit="cover" accessibilityIgnoresInvertColors transition={150} />;
  }
  const initial = (name?.trim()[0] ?? '?').toUpperCase();
  return (
    <View style={[styles.fallback, shape]}>
      <Text style={[styles.initial, { fontSize: size * 0.4 }]}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  initial: { color: colors.primary, fontFamily: fonts.bold },
});
