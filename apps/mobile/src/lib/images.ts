import { decode } from 'base64-arraybuffer';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import { supabase } from './supabase';

export type PublicBucket = 'avatars' | 'cook-photos' | 'dish-photos' | 'review-photos';
/** ID documents: never public, read only through short-lived signed links. */
export type PrivateBucket = 'cook-documents';

export type PhotoSource = 'camera' | 'library';

interface PickOptions {
  /** Crop to this shape, e.g. [1, 1] for avatars, [4, 3] for dishes. */
  aspect?: [number, number];
  source?: PhotoSource;
}

/** Lets the user take or pick one photo. Returns its local URI, or null if they cancelled. */
export async function pickImage({ aspect, source = 'library' }: PickOptions = {}): Promise<string | null> {
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: 'images',
    allowsEditing: !!aspect,
    aspect,
    quality: 1, // we compress ourselves in uploadImage
  };

  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('errors.camera_denied');
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error('errors.photo_denied');
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled) return null;
  return result.assets[0]?.uri ?? null;
}

/** Asks "Camera or gallery?". Resolves null if the user cancels. */
export function askPhotoSource(t: TFunction): Promise<PhotoSource | null> {
  return new Promise((resolve) => {
    Alert.alert(
      t('onboarding.add_photo'),
      undefined,
      [
        { text: t('onboarding.take_photo'), onPress: () => resolve('camera') },
        { text: t('onboarding.choose_photo'), onPress: () => resolve('library') },
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve(null) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}

/** Camera-or-gallery question followed by the picker. */
export async function choosePhoto(t: TFunction, aspect?: [number, number]): Promise<string | null> {
  const source = await askPhotoSource(t);
  if (!source) return null;
  return pickImage({ aspect, source });
}

/**
 * Shrinks a photo and uploads it. Phones take 4000 px, 5 MB photos; on mobile
 * data that's slow and costly, so we resize to `maxWidth` and save as JPEG at
 * 80% quality (usually 100–300 KB).
 */
export async function uploadImage(
  bucket: PublicBucket | PrivateBucket,
  path: string,
  localUri: string,
  maxWidth = 1600,
  /** Also save a small copy this wide at smallPathOf(path), for lists (saves mobile data). */
  smallWidth?: number,
): Promise<string> {
  await uploadResized(bucket, path, localUri, maxWidth, 0.8);
  if (smallWidth) {
    // Lists fall back to the full photo when the small copy is missing, so a failure here is fine.
    await uploadResized(bucket, smallPathOf(path), localUri, smallWidth, 0.72).catch(() => {});
  }
  return path;
}

async function uploadResized(bucket: PublicBucket | PrivateBucket, path: string, localUri: string, width: number, quality: number) {
  const context = ImageManipulator.manipulate(localUri);
  context.resize({ width, height: null });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
  if (!saved.base64) throw new Error('errors.upload_failed');

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, decode(saved.base64), { contentType: 'image/jpeg', upsert: false });
  if (error) throw error;
}

/**
 * Width of the list copies of dish and kitchen photos: sharp enough for a full-width feed
 * card, about a quarter of the full photo's size.
 */
export const SMALL_PHOTO_WIDTH = 720;

/** "cook/dish/123.jpg" -> "cook/dish/123.small.jpg" */
export function smallPathOf(path: string): string {
  return path.replace(/\.jpe?g$/i, '.small.jpg');
}

export function publicImageUrl(bucket: PublicBucket, path: string | null | undefined): string | null {
  if (!path) return null;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** A link to a private file that stops working after `seconds`. */
export async function signedImageUrl(bucket: PrivateBucket, path: string, seconds = 300): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  if (error) throw error;
  return data.signedUrl;
}
