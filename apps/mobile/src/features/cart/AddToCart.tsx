import type { Tables } from '@qo/shared';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { track } from '../../lib/analytics';
import { formatWhen } from '../../lib/format';
import { Chip, ChipRow } from '../../ui/Chip';
import { Section } from '../../ui/Section';
import { Stepper } from '../../ui/Stepper';
import { space } from '../../ui/theme';
import { type CartItem, useCart } from './store';

type Batch = Tables<'batches'>;

interface Input {
  dish: { id: string; name: string; photoPath: string | null };
  cook: { id: string; name: string };
  /** Orderable batches, soonest first. */
  batches: Batch[];
}

/**
 * State for "pick a time + quantity, then add to the cart". The dish page shows the
 * picker in the page and the add button in the sticky bottom bar.
 */
export function useAddToCart({ dish, cook, batches }: Input) {
  const { t } = useTranslation();
  const add = useCart((s) => s.add);
  const replaceWith = useCart((s) => s.replaceWith);
  const [batchId, setBatchId] = useState(batches[0]?.id ?? null);
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const batch = batches.find((b) => b.id === batchId) ?? batches[0] ?? null;

  // "Added ✓" shows for a moment after adding.
  useEffect(() => {
    if (!justAdded) return;
    const timer = setTimeout(() => setJustAdded(false), 1800);
    return () => clearTimeout(timer);
  }, [justAdded]);

  const chooseBatch = (b: Batch) => {
    setBatchId(b.id);
    setQty((q) => Math.min(q, b.portions_left));
  };

  const onAdd = () => {
    if (!batch) return;
    const item: CartItem = {
      batchId: batch.id,
      dishId: dish.id,
      name: dish.name,
      price: batch.price,
      qty,
      readyAt: batch.ready_at,
      photoPath: dish.photoPath,
      maxQty: batch.portions_left,
    };
    if (add(cook, item)) {
      track('added_to_cart', { qty });
      setJustAdded(true);
      return;
    }
    Alert.alert(t('cart.other_cook_title'), t('cart.other_cook_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('cart.replace'),
        onPress: () => {
          replaceWith(cook, item);
          track('added_to_cart', { qty, replaced: true });
          setJustAdded(true);
        },
      },
    ]);
  };

  return { batch, chooseBatch, qty, setQty, onAdd, justAdded, total: batch ? batch.price * qty : 0 };
}

type AddState = ReturnType<typeof useAddToCart>;

/** Time chips (when there are several batches) and the quantity stepper. */
export function BatchPicker({ state, batches }: { state: AddState; batches: Batch[] }) {
  const { t } = useTranslation();
  const { batch, chooseBatch, qty, setQty } = state;
  if (!batch) return null;
  return (
    <View style={styles.box}>
      {batches.length > 1 ? (
        <Section title={t('cart.choose_batch')}>
          <ChipRow>
            {batches.map((b) => (
              <Chip key={b.id} label={formatWhen(t, b.ready_at)} selected={b.id === batch.id} onPress={() => chooseBatch(b)} />
            ))}
          </ChipRow>
        </Section>
      ) : null}
      <Section title={t('cart.quantity')}>
        <Stepper
          value={qty}
          onChange={setQty}
          min={1}
          max={Math.min(50, batch.portions_left)}
          decreaseLabel={t('menu.remove_portion')}
          increaseLabel={t('menu.add_portion')}
        />
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: space.lg },
});
