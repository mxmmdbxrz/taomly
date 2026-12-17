import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DOCS, type Lang, LANGS, type LegalPage, PAGES, UI } from '@/legal/content';
import { OPERATOR } from '@/legal/operator';

import styles from '../legal.module.css';

type Props = { params: Promise<{ page: string }>; searchParams: Promise<{ lang?: string }> };

const asLang = (v: string | undefined): Lang => (LANGS.includes(v as Lang) ? (v as Lang) : 'uz');
const isPage = (v: string): v is LegalPage => (PAGES as string[]).includes(v);

export function generateStaticParams() {
  return PAGES.map((page) => ({ page }));
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { page } = await params;
  const lang = asLang((await searchParams).lang);
  return isPage(page) ? { title: DOCS[page][lang].title } : {};
}

/** /legal/privacy?lang=ru  — linked from the app (Profile) and from the store listings. */
export default async function LegalPageView({ params, searchParams }: Props) {
  const { page } = await params;
  if (!isPage(page)) notFound();
  const lang = asLang((await searchParams).lang);
  const doc = DOCS[page][lang];
  const ui = UI[lang];

  return (
    <main className={styles.page} lang={lang}>
      <header className={styles.header}>
        <Link href={`/?lang=${lang}`} className={styles.brand}>
          <span className={styles.mark}>T</span> Taomly
        </Link>
        <nav className={styles.langs} aria-label="Language">
          {LANGS.map((l) => (
            <Link key={l} href={`/legal/${page}?lang=${l}`} aria-current={l === lang ? 'page' : undefined}>
              {l.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>

      <article className={styles.doc}>
        <h1>{doc.title}</h1>
        <p className="muted">
          {ui.updated}: {OPERATOR.updated}
        </p>
        {doc.sections.map((s) => (
          <section key={s.h}>
            <h2>{s.h}</h2>
            {s.p.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        ))}
      </article>

      <footer className={styles.footer}>
        <Link href={`/legal/privacy?lang=${lang}`}>{ui.privacy}</Link>
        <Link href={`/legal/terms?lang=${lang}`}>{ui.terms}</Link>
        <Link href={`/legal/delete-account?lang=${lang}`}>{ui.deletion}</Link>
      </footer>
    </main>
  );
}
