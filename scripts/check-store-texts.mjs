// Checks docs/store/listing.json against the store length limits.
//   node scripts/check-store-texts.mjs
import fs from 'node:fs';
import path from 'node:path';

const LIMITS = { title: 30, subtitle: 30, short: 80, promo: 170, keywords: 100, full: 4000, whatsNew: 4000 };
const file = path.resolve(import.meta.dirname, '..', 'docs', 'store', 'listing.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
let bad = 0;
for (const [lang, texts] of Object.entries(data)) {
  if (lang.startsWith('_')) continue;
  for (const [key, limit] of Object.entries(LIMITS)) {
    const len = [...(texts[key] ?? '')].length; // count characters, not bytes
    const ok = len > 0 && len <= limit;
    if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${lang}.${key.padEnd(8)} ${String(len).padStart(4)} / ${limit}`);
  }
}
process.exit(bad ? 1 : 0);
