// Finds every `.from('table').select('…')` in the app + website and asks the hosted database whether
// it is valid. Catches "ambiguous relationship" (HTTP 300, PGRST201) and typos BEFORE a screen breaks:
// e.g. adding favorite_cooks made `cooks → profiles(...)` ambiguous and broke the admin screens.
//   npm run check:api
// Uses only the public key: rows hidden by security rules just come back empty, which is fine here.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const env = Object.fromEntries(
  fs.readFileSync(path.join(root, 'apps/mobile/.env'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^\w+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_KEY;

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.next', '.expo'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
})(path.join(root, 'apps'));

const found = [];
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  // String constants in the same file, e.g. const SELECT = '…' or const COOK_FIELDS = '…'.
  const consts = Object.fromEntries([...src.matchAll(/const (\w+)\s*=\s*['`]([^'`]*)['`]/g)].map((m) => [m[1], m[2]]));
  const resolve = (s) => s.replace(/\$\{(\w+)\}/g, (_, n) => consts[n] ?? '');
  for (const m of src.matchAll(/\.from\('(\w+)'\)\s*\.select\(\s*(?:(['`])([\s\S]*?)\2|(\w+))/g)) {
    const select = m[3] !== undefined ? resolve(m[3]) : consts[m[4]];
    if (select === undefined || !select.includes('(')) continue; // plain column lists can't be ambiguous
    found.push({ file: path.relative(root, file), table: m[1], select: select.replace(/\s+/g, '') });
  }
}

let bad = 0;
for (const f of found) {
  const res = await fetch(`${url}/rest/v1/${f.table}?select=${encodeURIComponent(f.select)}&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (res.ok) continue;
  bad++;
  const body = await res.json().catch(() => ({}));
  console.log(`✖ ${f.file}: ${f.table}?select=${f.select}\n    ${res.status} ${body.code ?? ''} ${body.message ?? ''}\n    ${body.hint ?? ''}`);
}
console.log(bad ? `\n${bad} broken request(s) of ${found.length}` : `all ${found.length} requests with joins are valid`);
process.exit(bad ? 1 : 0);
