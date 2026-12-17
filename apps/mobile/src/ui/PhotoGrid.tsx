import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, fonts, radius, space } from './theme';

export interface GridPhoto {
  key: string;
  uri: string | null;
}

interface Props {
  photos: GridPhoto[];
  onAdd?: () => void;
  onRemove?: (key: string) => void;
  max?: number;
  adding?: boolean;
  addLabel: string;
  removeLabel?: string;
}

/** Square thumbnails with a big "+" tile. Long-press a photo to remove it. */
export function PhotoGrid({ photos, onAdd, onRemove, max = 6, adding, addLabel, removeLabel }: Props) {
  return (
    <View style={styles.grid}>
      {photos.map((p) => (
        <Pressable
          key={p.key}
          style={styles.tile}
          onLongPress={onRemove ? () => onRemove(p.key) : undefined}
          accessibilityRole="image"
          accessibilityHint={removeLabel}
        >
          {p.uri ? <Image source={{ uri: p.uri }} style={styles.image} contentFit="cover" /> : null}
          {onRemove ? (
            <Pressable
              style={styles.remove}
              onPress={() => onRemove(p.key)}
              accessibilityRole="button"
              accessibilityLabel={removeLabel}
              hitSlop={8}
            >
              <Ionicons name="close" size={18} color={colors.white} />
            </Pressable>
          ) : null}
        </Pressable>
      ))}
      {onAdd && photos.length < max ? (
        <Pressable
          style={[styles.tile, styles.add]}
          onPress={onAdd}
          disabled={adding}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
        >
          {adding ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <Ionicons name="camera-outline" size={32} color={colors.primary} />
              <Text style={styles.addText}>{addLabel}</Text>
            </>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: 104, height: 104, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.border },
  image: { width: '100%', height: '100%' },
  add: {
    backgroundColor: colors.primarySoft,
    borderWidth: 2,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    padding: space.xs,
  },
  addText: { fontSize: 12, color: colors.primary, fontFamily: fonts.semibold, textAlign: 'center' },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
