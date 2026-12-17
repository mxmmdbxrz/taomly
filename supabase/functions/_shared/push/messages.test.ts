import { describe, expect, it } from 'vitest';

import { asLocale, buildPush, type Locale } from './messages.ts';

const LOCALES: Locale[] = ['uz', 'ru', 'en'];
const order = { order_id: 'abc', code: 'K7M3QD' };

describe('buildPush', () => {
  it('new order: loud channel, opens the order, shows the code', () => {
    for (const l of LOCALES) {
      const p = buildPush({ kind: 'new_order', payload: order }, l, 'cook');
      expect(p?.channelId).toBe('orders');
      expect(p?.url).toBe('/order/abc');
      expect(p?.body).toContain('K7M3QD');
    }
  });

  it('every buyer-facing status has a text in every language', () => {
    for (const status of ['accepted', 'cooking', 'ready', 'on_the_way', 'delivered', 'rejected', 'cancelled', 'expired']) {
      for (const l of LOCALES) {
        const p = buildPush({ kind: 'order_status', payload: { ...order, status } }, l, 'buyer');
        expect(p?.body, `${status}/${l}`).toBeTruthy();
        expect(p?.title).toContain('K7M3QD');
      }
    }
  });

  it('cooks are only told about what the buyer/system did', () => {
    expect(buildPush({ kind: 'order_status', payload: { ...order, status: 'cancelled' } }, 'uz', 'cook')).not.toBeNull();
    expect(buildPush({ kind: 'order_status', payload: { ...order, status: 'cooking' } }, 'uz', 'cook')).toBeNull();
  });

  it('chat opens the chat screen on the chat channel with the preview', () => {
    const p = buildPush({ kind: 'chat_message', payload: { ...order, preview: 'Salom!' } }, 'ru', 'buyer');
    expect(p).toMatchObject({ url: '/order/abc/chat', channelId: 'chat', body: 'Salom!' });
  });

  it('cook review results', () => {
    expect(buildPush({ kind: 'cook_reviewed', payload: { approved: true } }, 'en', 'cook')?.title).toBe('You are approved!');
    expect(buildPush({ kind: 'cook_reviewed', payload: { approved: false, reason: 'Blurry ID' } }, 'en', 'cook')?.body).toBe(
      'Blurry ID',
    );
  });

  it('new review: stars in the title, the comment as the body, opens the kitchen page', () => {
    const p = buildPush({ kind: 'new_review', payload: { ...order, cook_id: 'c1', rating: 4, preview: 'Zo‘r!' } }, 'uz', 'cook');
    expect(p).toMatchObject({ title: 'Yangi baho: ★★★★☆', body: 'Zo‘r!', url: '/kitchen/c1' });
    const noText = buildPush({ kind: 'new_review', payload: { ...order, cook_id: 'c1', rating: 5, preview: '' } }, 'en', 'cook');
    expect(noText?.body).toBe('Order #K7M3QD');
  });

  it('new cook application: admins get the kitchen name and open the application', () => {
    for (const l of LOCALES) {
      const p = buildPush({ kind: 'cook_applied', payload: { cook_id: 'c9', name: 'Malika oshxonasi' } }, l, null);
      expect(p?.body).toContain('Malika oshxonasi');
      expect(p?.url).toBe('/admin/cook/c9');
    }
  });

  it('unknown kinds are ignored', () => {
    expect(buildPush({ kind: 'mystery', payload: {} }, 'uz', null)).toBeNull();
  });

  it('falls back to Uzbek for unknown languages', () => {
    expect(asLocale('ru')).toBe('ru');
    expect(asLocale('de')).toBe('uz');
    expect(asLocale(null)).toBe('uz');
  });
});
