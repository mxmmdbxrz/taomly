import { Image, type ImageStyle } from 'expo-image';
import { useState } from 'react';
import type { StyleProp } from 'react-native';

import { type PublicBucket, publicImageUrl, smallPathOf } from '../lib/images';

interface Props {
  bucket: Extract<PublicBucket, 'dish-photos' | 'cook-photos'>;
  path: string;
  style: StyleProp<ImageStyle>;
  /** Keeps the right photo in place while a list scrolls. */
  recyclingKey?: string;
  accessibilityLabel?: string;
}

/**
 * A photo in a list: loads the small copy (~80 KB) instead of the full photo (~300 KB).
 * Photos uploaded before small copies existed have none; then it quietly uses the full one.
 */
export function ListPhoto({ bucket, path, style, recyclingKey, accessibilityLabel }: Props) {
  // Remembers WHICH path had no small copy, so a reused component starts small again for a new photo.
  const [noSmallFor, setNoSmallFor] = useState<string | null>(null);
  const useFull = noSmallFor === path;
  const uri = publicImageUrl(bucket, useFull ? path : smallPathOf(path)) ?? undefined;
  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="cover"
      transition={150}
      recyclingKey={recyclingKey}
      accessibilityLabel={accessibilityLabel}
      onError={() => setNoSmallFor(path)}
    />
  );
}
