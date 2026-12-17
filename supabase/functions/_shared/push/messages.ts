/**
 * Push notification texts, in the recipient's language.
 * Kept free of Deno APIs so Vitest can test it.
 */

export type Locale = 'uz' | 'ru' | 'en';
export type Role = 'buyer' | 'cook';

export interface OutboxRow {
  kind: string;
  payload: Record<string, unknown>;
}

export interface PushContent {
  title: string;
  body: string;
  /** Screen the app opens when the notification is tapped. */
  url: string;
  /** Android channel: 'orders' (loud, chime) or 'chat'. */
  channelId: 'orders' | 'chat';
}

type Texts = Record<Locale, string>;

const T = {
  newOrderTitle: { uz: 'Yangi buyurtma!', ru: 'Новый заказ!', en: 'New order!' },
  newOrderBody: {
    uz: '#{code}. Qabul qilish uchun oching.',
    ru: '№{code}. Откройте, чтобы принять.',
    en: '#{code}. Open it to accept.',
  },
  orderTitle: { uz: 'Buyurtma #{code}', ru: 'Заказ №{code}', en: 'Order #{code}' },
  chatTitle: { uz: 'Yangi xabar · #{code}', ru: 'Новое сообщение · №{code}', en: 'New message · #{code}' },
  approvedTitle: { uz: 'Arizangiz tasdiqlandi!', ru: 'Заявка одобрена!', en: 'You are approved!' },
  approvedBody: {
    uz: 'Endi taomlaringizni sotuvga qo‘yishingiz mumkin.',
    ru: 'Теперь вы можете выставлять блюда на продажу.',
    en: 'You can now put your dishes on sale.',
  },
  rejectedTitle: { uz: 'Ariza qaytarildi', ru: 'Заявка возвращена', en: 'Application returned' },
  reviewTitle: { uz: 'Yangi baho: {stars}', ru: 'Новый отзыв: {stars}', en: 'New review: {stars}' },
  reviewBody: { uz: 'Buyurtma #{code}', ru: 'Заказ №{code}', en: 'Order #{code}' },
  cookAppliedTitle: { uz: 'Yangi oshpaz arizasi', ru: 'Новая заявка повара', en: 'New cook application' },
  cookAppliedBody: {
    uz: '«{name}» tekshirishni kutmoqda.',
    ru: '«{name}» ждёт проверки.',
    en: '“{name}” is waiting for your review.',
  },
} satisfies Record<string, Texts>;

/** What the BUYER reads when the cook moves the order. */
const BUYER_STATUS: Record<string, Texts> = {
  accepted: { uz: 'Oshpaz buyurtmangizni qabul qildi.', ru: 'Повар принял ваш заказ.', en: 'The cook accepted your order.' },
  cooking: { uz: 'Taomingiz tayyorlanmoqda.', ru: 'Ваше блюдо готовится.', en: 'Your food is being cooked.' },
  ready: { uz: 'Taomingiz tayyor!', ru: 'Ваш заказ готов!', en: 'Your food is ready!' },
  on_the_way: { uz: 'Buyurtmangiz yo‘lda.', ru: 'Заказ в пути.', en: 'Your order is on the way.' },
  delivered: { uz: 'Yoqimli ishtaha! Taomni baholashni unutmang.', ru: 'Приятного аппетита! Не забудьте оценить.', en: 'Enjoy your meal! Don’t forget to rate it.' },
  rejected: { uz: 'Afsuski, oshpaz buyurtmani qabul qila olmadi.', ru: 'К сожалению, повар не смог принять заказ.', en: 'Sorry, the cook couldn’t take your order.' },
  cancelled: { uz: 'Buyurtma bekor qilindi.', ru: 'Заказ отменён.', en: 'The order was cancelled.' },
  expired: { uz: 'To‘lov vaqti tugadi, buyurtma bekor qilindi.', ru: 'Время оплаты истекло, заказ отменён.', en: 'Payment time ran out; the order was cancelled.' },
};

/** What the COOK reads (only things the buyer or the system did). */
const COOK_STATUS: Record<string, Texts> = {
  cancelled: { uz: 'Buyurtma bekor qilindi.', ru: 'Заказ отменён.', en: 'The order was cancelled.' },
  placed: { uz: 'To‘lov qilindi: yangi buyurtma.', ru: 'Оплачено: новый заказ.', en: 'Paid: new order.' },
};

function fill(template: string, vars: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
}

/**
 * Builds the notification for one outbox row, or null if this kind/status
 * shouldn't notify this person.
 */
export function buildPush(row: OutboxRow, locale: Locale, role: Role | null): PushContent | null {
  const p = row.payload;
  const orderUrl = `/order/${String(p.order_id ?? '')}`;

  switch (row.kind) {
    case 'new_order':
      return {
        title: T.newOrderTitle[locale],
        body: fill(T.newOrderBody[locale], p),
        url: orderUrl,
        channelId: 'orders',
      };
    case 'order_status': {
      const texts = role === 'cook' ? COOK_STATUS : BUYER_STATUS;
      const body = texts[String(p.status)]?.[locale];
      if (!body) return null;
      return { title: fill(T.orderTitle[locale], p), body, url: orderUrl, channelId: 'orders' };
    }
    case 'chat_message':
      return {
        title: fill(T.chatTitle[locale], p),
        body: String(p.preview ?? ''),
        url: `${orderUrl}/chat`,
        channelId: 'chat',
      };
    case 'cook_reviewed':
      return p.approved
        ? { title: T.approvedTitle[locale], body: T.approvedBody[locale], url: '/cook', channelId: 'orders' }
        : { title: T.rejectedTitle[locale], body: String(p.reason ?? ''), url: '/cook', channelId: 'orders' };
    case 'cook_applied':
      return {
        title: T.cookAppliedTitle[locale],
        body: fill(T.cookAppliedBody[locale], p),
        url: `/admin/cook/${String(p.cook_id ?? '')}`,
        channelId: 'orders',
      };
    case 'new_review': {
      const rating = Math.max(1, Math.min(5, Number(p.rating) || 0));
      const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
      const preview = String(p.preview ?? '').trim();
      return {
        title: fill(T.reviewTitle[locale], { stars }),
        body: preview || fill(T.reviewBody[locale], p),
        url: `/kitchen/${String(p.cook_id ?? '')}`,
        channelId: 'chat',
      };
    }
    default:
      return null;
  }
}

export function asLocale(value: unknown): Locale {
  return value === 'ru' || value === 'en' ? value : 'uz';
}
