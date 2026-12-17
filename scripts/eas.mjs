// Runs the EAS (Expo build service) command line for the mobile app, set up for this repository:
//  - runs it from apps/mobile (where eas.json and app.config.ts live)
//  - without Git installed, switches EAS to its "no VCS" mode and uploads from the repo root,
//    so the shared packages (packages/*) are included; .easignore decides what is left out.
// Usage:  npm.cmd run eas -- <eas command>
//   npm.cmd run eas -- login
//   npm.cmd run eas -- init
//   npm.cmd run eas -- build --profile preview --platform android
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Pinned: a known-good EAS CLI (27.10.0 was broken on npm when this was written). Bump when needed.
const EAS_CLI = 'eas-cli@27.9.0';

const root = path.resolve(import.meta.dirname, '..');
const env = { ...process.env };
if (!fs.existsSync(path.join(root, '.git'))) {
  env.EAS_NO_VCS = '1';
  env.EAS_PROJECT_ROOT = root;
}

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const result = spawnSync(npx, ['--yes', EAS_CLI, ...process.argv.slice(2)], {
  cwd: path.join(root, 'apps', 'mobile'),
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
process.exit(result.status ?? 1);
