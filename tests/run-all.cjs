'use strict';
// tests/run-all.js — menjalankan seluruh suite test jsdom berurutan
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const bundlePath = path.join(__dirname, 'app.bundle.js');
if (!fs.existsSync(bundlePath)) {
  console.error('Bundle test belum ada. Jalankan dulu: npm run test:build');
  process.exit(1);
}

const files = ['test.cjs', 'test-drag.cjs', 'test-undo.cjs', 'test-shortcuts.cjs', 'test-workspace.cjs'];
let sumPass = 0;
let sumFail = 0;
const failed = [];

for (const f of files) {
  const file = path.join(__dirname, f);
  console.log(`\n=== ${f} ===`);
  const r = spawnSync(process.execPath, [file], { encoding: 'utf8' });
  const out = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(out);

  const m = out.match(/Hasil:\s*(\d+)\s*lulus,\s*(\d+)\s*gagal/);
  const pass = m ? Number(m[1]) : 0;
  const fail = m ? Number(m[2]) : 0;
  sumPass += pass;
  sumFail += fail;
  if (r.status !== 0 || fail > 0) failed.push(f);
}

console.log('\n================ RINGKASAN ================');
console.log(`Total lulus : ${sumPass}`);
console.log(`Total gagal : ${sumFail}`);
console.log(failed.length ? `Suite gagal : ${failed.join(', ')}` : 'Semua suite lulus ✅');
process.exit(failed.length ? 1 : 0);
