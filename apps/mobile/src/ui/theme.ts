/**
 * Taomly design tokens (plum & pink palette, Onest + Playfair Display italic).
 * Text colors meet WCAG AA (4.5:1) on `bg`/`surface`. Pink (`accent`) is too light for
 * white text: use it for backgrounds with plum or ink text only.
 * Cook screens use `touch.big` buttons: many cooks are older or new to smartphones.
 */
export const colors = {
  primary: '#762157', // plum
  primaryPressed: '#5A1842',
  primarySoft: '#F1D7E8', // blush
  accent: '#D983B6', // pink
  accentSoft: '#FBEFF6',
  ink: '#231F20',
  bg: '#FBF8FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F4EFF2',
  text: '#231F20',
  textMuted: '#6B6468',
  border: '#EAE3E7',
  danger: '#B42318',
  dangerSoft: '#FDE7E9',
  success: '#067954', // matcha
  successSoft: '#DDF1E2',
  mint: '#56BFA4',
  pistachio: '#C2E1C0',
  warning: '#8A4B00',
  warningSoft: '#FDF1DC',
  /** Rating stars in lists (amber reads as "rating" everywhere). */
  star: '#D97706',
  white: '#FFFFFF',
} as const;

/** Soft card colors, used in turn for dish cards and category circles. */
export const cardTints = ['#F1D7E8', '#D9EFE0', '#F4EFF2', '#FBE3D3'] as const;

/**
 * Font family names, as registered by useFonts in the root layout.
 * Both fonts include Cyrillic (Russian) and Uzbek Latin letters.
 */
export const fonts = {
  regular: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semibold: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
  /** Italic serif for brand moments ("uy taomlari"), never for body text. */
  serif: 'PlayfairDisplay_400Regular_Italic',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;
export const font = { sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
export const touch = { min: 48, big: 56 } as const;

/** Soft drop shadow for cards and sticky bars. */
export const shadow = {
  card: {
    shadowColor: '#3B1230',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  bar: {
    shadowColor: '#3B1230',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -2 },
    elevation: 8,
  },
} as const;
