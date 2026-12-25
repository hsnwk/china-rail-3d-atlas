#!/usr/bin/env node
import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const viteArgs = process.argv.slice(2);

const intel = spawn(process.execPath, ['server/intel-server.mjs'], {
  stdio: 'inherit',
  env: process.env,
});

const vite = spawn(
  isWin ? 'npx.cmd' : 'npx',
  ['vite', ...viteArgs],
  {
    stdio: 'inherit',
    env: process.env,
    shell: isWin,
  }
);

function shutdown() {
  intel.kill();
  vite.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
vite.on('exit', (code) => {
  intel.kill();
  process.exit(code ?? 0);
});
