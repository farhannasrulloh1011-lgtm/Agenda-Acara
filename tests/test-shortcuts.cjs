'use strict';
const fs = require('fs');
const path = require('node:path').join(__dirname, '..') + '/';
const { JSDOM } = require('jsdom');

const html0 = fs.readFileSync(path + 'index.html', 'utf8');
const bundle = fs.readFileSync(path + 'tests/app.bundle.js', 'utf8');
const dom = new JSDOM(html0, { runScripts: 'outside-only', url: 'http://localhost/legacy' });
const window = dom.window;
const document = window.document;
window.confirm = () => true;
window.eval(bundle);

let pass = 0, fail = 0;
function check(label, cond) {
  if (cond) { pass++; console.log('PASS:', label); }
  else { fail++; console.log('FAIL:', label); }
}
function click(id) {
  document.getElementById(id).click();
}
function lastMsg() {
  const m = document.querySelector('#messages .msg');
  return m ? m.textContent : '(tanpa pesan)';
}
function key(k, opts) {
  const e = new window.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts));
  document.dispatchEvent(e);
}
const tick = () => new Promise((r) => setTimeout(r, 20));

async function main() {
  await new Promise((r) => setTimeout(r, 150));
  // muat contoh
  click('btnSample');
  await tick();
  check('9 item', document.querySelectorAll('#itemList .item').length === 9);

  // a11y: aria-live pada area pesan
  check('aria-live pada #messages', document.getElementById('messages').getAttribute('aria-live') === 'polite');
  check('aria-label pada daftar item', document.getElementById('itemList').getAttribute('aria-label') === 'Daftar item agenda');

  // timeline: 9 blok
  check('timeline punya 9 blok', document.querySelectorAll('#timeline .timeline-block').length === 9);

  // shortcut ArrowDown: klik item pertama, lalu ArrowDown -> item pertama turun satu posisi
  const firstItem = document.querySelector('#itemList .item');
  firstItem.click();
  await tick();
  const before = [...document.querySelectorAll('#itemList .item')].map((li) => li.querySelector('.item-time').textContent);
  key('ArrowDown');
  await tick();
  const after = [...document.querySelectorAll('#itemList .item')].map((li) => li.querySelector('.item-time').textContent);
  check('ArrowDown mengubah urutan', JSON.stringify(before) !== JSON.stringify(after));
  check('item pertama sekarang s2', after[0].includes('08:30'));

  // Enter dengan form kosong -> error wajib diisi
  key('Enter');
  await tick();
  check('Enter -> pesan wajib diisi', lastMsg().includes('wajib diisi'));

  // 'b' batalkan edit: klik edit, lalu tekan b
  document.querySelector('#itemList .item .mini.edit').click();
  await tick();
  check('mode edit aktif', document.getElementById('itemSubmitBtn').textContent === 'Simpan Perubahan');
  key('b');
  await tick();
  check("'b' membatalkan edit", document.getElementById('itemSubmitBtn').textContent === 'Tambahkan Item' && document.getElementById('btnCancelItem').hidden);

  console.log('\nHasil: ' + pass + ' lulus, ' + fail + ' gagal');
  process.exit(fail ? 1 : 0);
}

main();
