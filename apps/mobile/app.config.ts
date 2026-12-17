/// <reference types="node" />
// (This file runs in Node at build time, not in the app.)
import fs from 'node:fs';
import path from 'node:path';

import type { ConfigContext, ExpoConfig } from 'expo/config';

// Firebase config for Android push (downloaded from the Firebase console, never committed).
// EAS cloud builds get it from the GOOGLE_SERVICES_JSON file variable instead.
const GOOGLE_SERVICES =
  process.env.GOOGLE_SERVICES_JSON ??
  (fs.existsSync(path.join(__dirname, 'google-services.json')) ? './google-services.json' : undefined);

/**
 * App config. APP_VARIANT is set per build profile in eas.json:
 *   development -> uz.taomly.app.dev      (dev client, "Taomly (dev)")
 *   preview     -> uz.taomly.app.preview  (test builds for friends/testers)
 *   production  -> uz.taomly.app          (the store app)
 * Different IDs let all three live on one phone side by side.
 */
const VARIANT = (process.env.APP_VARIANT ?? 'development') as 'development' | 'preview' | 'production';
const IS_PROD = VARIANT === 'production';

const BASE_ID = 'uz.taomly.app';
const APP_ID = IS_PROD ? BASE_ID : `${BASE_ID}.${VARIANT === 'preview' ? 'preview' : 'dev'}`;
const APP_NAME = IS_PROD ? 'Taomly' : VARIANT === 'preview' ? 'Taomly (preview)' : 'Taomly (dev)';
const SCHEME = IS_PROD ? 'taomly' : `taomly-${VARIANT}`;

// Paste the ID printed by `npx eas-cli init` (see PROGRESS.md "Setup"). Not a secret.
const EAS_PROJECT_ID: string = '9c991dcb-748b-4a9b-ac3c-21f5f962685e'; // Expo account "taomly"

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: APP_NAME,
  slug: 'taomly',
  scheme: SCHEME,
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  ios: {
    bundleIdentifier: APP_ID,
    // Phone-only for launch: supporting iPad would require iPad screenshots and layouts.
    supportsTablet: false,
    infoPlist: {
      // We only use standard HTTPS, which is exempt from export-compliance paperwork.
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: APP_ID,
    adaptiveIcon: {
      backgroundColor: '#762157',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    ...(GOOGLE_SERVICES ? { googleServicesFile: GOOGLE_SERVICES } : {}),
    // We never record audio; make sure no library adds the permission.
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
  },
  // Permission texts and app name shown by iOS in the user's language.
  locales: {
    uz: './native-locales/uz.json',
    ru: './native-locales/ru.json',
    en: './native-locales/en.json',
  },
  plugins: [
    'expo-router',
    ['expo-localization', { supportedLocales: { ios: ['uz', 'ru', 'en'], android: ['uz', 'ru', 'en'] } }],
    'expo-secure-store',
    'expo-image',
    'expo-font',
    // Plum launch screen with the white "T" (stays up until fonts + sign-in check are ready).
    ['expo-splash-screen', { image: './assets/splash-icon.png', backgroundColor: '#762157', imageWidth: 160, resizeMode: 'contain' }],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Taomly uses your location to show home cooks near you and to fill in your delivery address.',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Taomly needs access to your photos so you can add a profile picture and photos of dishes and reviews.',
        cameraPermission:
          'Taomly uses the camera so you can take photos of your dishes, your kitchen and the food you received.',
        microphonePermission: false,
      },
    ],
    // Android status-bar icon (white "T" on transparent), brand color, and the new-order chime.
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#762157',
        sounds: ['./assets/sounds/new_order.wav'],
        defaultChannel: 'orders',
      },
    ],
    // Release builds shrink code with R8. It removed WorkManager's Room database class (created by
    // reflection), so the app crashed on launch (2026-11-16, Galaxy A55). Keep those classes.
    [
      'expo-build-properties',
      {
        android: {
          extraProguardRules: [
            '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
            '-keep class androidx.work.** { *; }',
            '-keep class androidx.room.** { *; }',
            '-keepnames class * extends androidx.room.RoomDatabase',
          ].join('\n'),
        },
      },
    ],
    // Expo Go needs no key. Our own Android builds need a Google Maps key (set in EAS env, phase 5).
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? '' }],
    [
      '@sentry/react-native',
      {
        organization: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        url: 'https://sentry.io/',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    appVariant: VARIANT,
    // The Map tab shows a list instead of the Google map when this is false (no key = crash).
    androidMapsKeySet: Boolean(process.env.GOOGLE_MAPS_API_KEY),
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
  ...(EAS_PROJECT_ID
    ? { updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` }, runtimeVersion: { policy: 'appVersion' as const } }
    : {}),
});
