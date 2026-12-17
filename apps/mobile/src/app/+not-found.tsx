import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '../ui/StateViews';

export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <EmptyState title={t('errors.generic')} actionTitle={t('common.back')} onAction={() => router.replace('/')} />
  );
}
