import { ADDRESS_LABELS } from '@qo/shared';
import type { TFunction } from 'i18next';

import { tKey } from '../../lib/errors';

type PresetLabel = (typeof ADDRESS_LABELS)[number];

export function isPresetLabel(label: string): label is PresetLabel {
  return (ADDRESS_LABELS as readonly string[]).includes(label);
}

/** Preset labels ("home") are stored as keys and shown translated; custom text is shown as typed. */
export function addressLabel(t: TFunction, label: string): string {
  return isPresetLabel(label) ? tKey(t, `addresses.label_${label}`) : label;
}
