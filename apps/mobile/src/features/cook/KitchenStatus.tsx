import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

import { handleError, tKey } from '../../lib/errors';
import { Banner } from '../../ui/Banner';
import { activeBatches, useMyDishes } from '../dishes/api';
import { useMyCook, useUpdateCook } from './api';

/**
 * "Can buyers see me right now, and if not, what do I do?" — shown at the top of the cook's
 * Orders and Menu tabs. Covers: waiting for approval, rejected, on vacation, nothing on sale, open.
 */
export function KitchenStatus({
  userId,
  showOpen = true,
  onMenu = false,
}: {
  userId: string | null;
  /** Also show the green "you're open" card (the Menu tab already lists what's on sale). */
  showOpen?: boolean;
  /** On the Menu tab itself: no "go to menu" button, each dish has its own "put on sale". */
  onMenu?: boolean;
}) {
  const { t } = useTranslation();
  const cook = useMyCook(userId).data;
  const dishes = useMyDishes(userId).data;
  const update = useUpdateCook(userId);

  if (!cook) return null;

  if (cook.status === 'pending') {
    return <Banner tone="warning" title={t('onboarding.pending_title')} body={t('onboarding.pending_body')} />;
  }
  if (cook.status === 'rejected') {
    return (
      <Banner
        tone="danger"
        title={t('onboarding.rejected_title')}
        body={t('onboarding.rejected_body', { reason: cook.rejection_reason ?? '' })}
        actionTitle={t('onboarding.fix_and_resend')}
        onAction={() => router.push({ pathname: '/cook/onboarding', params: { resubmit: '1' } })}
      />
    );
  }
  if (cook.status !== 'approved') return null;

  if (cook.is_on_vacation) {
    return (
      <Banner
        tone="warning"
        title={t('shop.vacation')}
        body={t('cook_status.vacation_body')}
        actionTitle={t('cook_status.open_cta')}
        onAction={() =>
          update.mutate(
            { is_on_vacation: false },
            { onError: (e) => Alert.alert('', tKey(t, handleError(e, 'open_kitchen'))) },
          )
        }
      />
    );
  }

  if (!dishes) return null;
  const onSale = dishes.filter((d) => !d.is_archived && activeBatches(d).length > 0).length;
  if (onSale === 0) {
    return (
      <Banner
        tone="info"
        title={t('cook_status.nothing_title')}
        body={t('cook_status.nothing_body')}
        actionTitle={onMenu ? undefined : t('cook_status.sell_cta')}
        onAction={onMenu ? undefined : () => router.navigate('/cook/menu' as Href)}
      />
    );
  }
  return showOpen ? (
    <Banner tone="success" title={t('cook_status.open_title')} body={t('cook_status.open_body', { n: onSale })} />
  ) : null;
}
