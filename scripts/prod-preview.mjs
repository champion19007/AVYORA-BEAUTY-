#!/usr/bin/env node
/**
 * Production preview beside the dev server: `node scripts/prod-preview.mjs [port]`.
 * Builds into `.next-prod` (dev keeps `.next`) and serves it with `next start`,
 * so page and image speed can be judged as visitors get it. Run it through
 * `scripts/acceptance-env.mjs run` to use the local test database.
 */
import { spawnSync } from 'node:child_process';

const port = process.argv[2] ?? '9007';
const env = { ...process.env, NEXT_DIST_DIR: '.next-prod' };
const run = (args) =>
  spawnSync('npx', ['next', ...args], { stdio: 'inherit', env, shell: process.platform === 'win32' }).status ?? 1;

const built = run(['build']);
if (built !== 0) process.exit(built);
process.exit(run(['start', '-p', port]));
