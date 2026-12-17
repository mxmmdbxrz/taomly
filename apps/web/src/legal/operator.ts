/**
 * Who runs Taomly, shown in the privacy policy and terms (the stores check that the policy
 * names a real operator and a working contact). Copied from the live site on 2026-11-16.
 */
export const OPERATOR = {
  /** Legal name of the company or sole proprietor (YaTT) that runs Taomly. */
  name: 'Mukhtarov Mukhamed Bekhruz',
  /** Registered address. */
  address: 'Beruni Street, Samarkand, Uzbekistan',
  /** Support e-mail that people can write to (also for deletion requests). */
  email: 'kitaybay8@gmail.com',
  /** Support phone or Telegram (optional, shown if not empty). */
  phone: '',
  /** Where the database physically is. Change this if you move to servers in Uzbekistan. */
  dataLocation: {
    uz: 'Supabase bulut serverlari (Frankfurt, Germaniya)',
    ru: 'облачные серверы Supabase (Франкфурт, Германия)',
    en: 'Supabase cloud servers (Frankfurt, Germany)',
  },
  /** Date shown as "last updated". */
  updated: '2026-11-16',
} as const;
