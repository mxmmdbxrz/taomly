// Uploads the demo photos in supabase/seeds/demo-photos/<bucket>/<path> to the LINKED (hosted dev)
// project's storage, then links them to the demo dishes/kitchens. Development only.
//   npm run demo:photos
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const base = path.join(root, 'supabase', 'seeds', 'demo-photos');
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const run = (args) => execFileSync(npx, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' }).toString();

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.jpg')) files.push(path.relative(base, p).split(path.sep).join('/'));
  }
})(base);

for (const rel of files) {
  run(['supabase', 'storage', 'cp', '--experimental', '--remote', '--yes', `supabase/seeds/demo-photos/${rel}`, `ss:///${rel}`]);
  console.log('uploaded', rel);
}
run(['supabase', 'db', 'query', '--remote', '--yes', '--file', 'supabase/seeds/demo_photos.sql']);
console.log(`done: ${files.length} photos uploaded and linked`);
