import Link from 'next/link';

import { type Lang, LANGS, UI } from '@/legal/content';

import styles from './home.module.css';

const COPY: Record<Lang, { kicker: string; script: string; body: string; soon: string }> = {
  uz: {
    kicker: 'Mahalladan',
    script: 'uy taomlari',
    body: 'Qo‘shni oshpazlarning issiq, yangi taomlari. Buyurtma bering, olib keting yoki yetkazib berishni so‘rang.',
    soon: 'Ilova tez orada Google Play va App Store’da.',
  },
  ru: {
    kicker: 'Домашняя еда',
    script: 'от соседей',
    body: 'Горячие свежие блюда от поваров рядом с вами. Закажите, заберите сами или оформите доставку.',
    soon: 'Приложение скоро в Google Play и App Store.',
  },
  en: {
    kicker: 'Discover',
    script: 'home cooking',
    body: 'Fresh, hot meals from cooks next door. Order, pick up or get it delivered.',
    soon: 'The app is coming soon to Google Play and the App Store.',
  },
};

export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const raw = (await searchParams).lang;
  const lang: Lang = LANGS.includes(raw as Lang) ? (raw as Lang) : 'uz';
  const c = COPY[lang];
  const ui = UI[lang];

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <span className={styles.mark}>T</span> Taomly
        </span>
        <nav className={styles.langs} aria-label="Language">
          {LANGS.map((l) => (
            <Link key={l} href={`/?lang=${l}`} aria-current={l === lang ? 'page' : undefined}>
              {l.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>

      <section className={styles.hero}>
        <span className={styles.ring1} />
        <span className={styles.ring2} />
        <span className={styles.ring3} />
        <div className={styles.heroText}>
          <p className={styles.kicker}>{c.kicker}</p>
          <p className={`serif ${styles.script}`}>{c.script}</p>
          <p className={styles.body}>{c.body}</p>
          <p className={styles.soon}>{c.soon}</p>
        </div>
        <div className={styles.emoji} aria-hidden>
          🍛
        </div>
      </section>

      <footer className={styles.footer}>
        <Link href={`/legal/privacy?lang=${lang}`}>{ui.privacy}</Link>
        <Link href={`/legal/terms?lang=${lang}`}>{ui.terms}</Link>
        <Link href={`/legal/delete-account?lang=${lang}`}>{ui.deletion}</Link>
      </footer>
    </main>
  );
}
