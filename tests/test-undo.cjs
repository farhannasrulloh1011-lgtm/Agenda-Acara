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
function submitForm(id) {
  const form = document.getElementById(id);
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}
function setVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, 'value');
  desc.set.call(el, val);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
  if (el.type === 'date' || el.type === 'time') {
    el.dispatchEvent(new window.Event('change', { bubbles: true }));
  }
}
function click(id) {
  document.getElementById(id).click();
}
function countItems() {
  return document.querySelectorAll('#itemList .item').length;
}
function key(k, opts) {
  const e = new window.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts));
  document.dispatchEvent(e);
}
const tick = () => new Promise((r) => setTimeout(r, 20));

async function main() {
  await new Promise((r) => setTimeout(r, 150));
  // muat contoh (tanpa history)
  click('btnSample');
  await tick();
  check('9 item', countItems() === 9);

  // tambahkan item -> history berisi snapshot (9 item)
  setVal('itemJudul', 'Item U');
  setVal('itemMulai', '2026-12-20T18:00');
  setVal('itemSelesai', '2026-12-20T19:00');
  await tick();
  submitForm('itemForm');
  await tick();
  check('item ditambahkan (10)', countItems() === 10);

  // Ctrl+Z -> undo, kembali 9
  key('z', { ctrlKey: true });
  await tick();
  check('undo -> 9 item', countItems() === 9);

  // Ctrl+Shift+Z -> redo, kembali 10
  key('Z', { ctrlKey: true, shiftKey: true });
  await tick();
  check('redo -> 10 item', countItems() === 10);

  // hapus item pertama -> undo -> kembali
  const del = document.querySelector('#itemList .item .mini.del');
  del.click();
  await tick();
  check('hapus -> 9 item', countItems() === 9);
  key('z', { ctrlKey: true });
  await tick();
  check('undo hapus -> 10 item', countItems() === 10);

  // Ctrl+Y -> redo (undo lagi) -> 9
  key('y', { ctrlKey: true });
  await tick();
  check('redo setelah undo hapus -> 9 item', countItems() === 9);

  console.log('\nHasil: ' + pass + ' lulus, ' + fail + ' gagal');
  process.exit(fail ? 1 : 0);
}

main();
