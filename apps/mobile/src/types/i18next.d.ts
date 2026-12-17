import 'i18next';

import type { TranslationResource } from '@qo/i18n';

// Makes t('some.key') type-checked against packages/i18n/locales/uz.json.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: TranslationResource };
  }
}
