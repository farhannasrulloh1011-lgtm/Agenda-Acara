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

async function main() {
  await new Promise((r) => setTimeout(r, 150));
  // muat contoh
  document.getElementById('btnSample').click();
  await new Promise((r) => setTimeout(r, 50));
  const items = document.querySelectorAll('#itemList .item');
  check('9 item', items.length === 9);

  // cari li item pertama (s1: 08:00-08:30) dan kedua (s2: 08:30-09:00)
  const li1 = items[0];
  const li2 = items[1];
  check('li1 waktu', li1.querySelector('.item-time').textContent.includes('08:00'));
  check('li2 waktu', li2.querySelector('.item-time').textContent.includes('08:30'));

  // simulasi drop: drag item pertama, drop pada item kedua
  const dt = {
    getData: () => 's1',
    setData: () => {},
    effectAllowed: 'move',
    dropEffect: 'none',
  };
  const ev = new window.Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(ev, 'dataTransfer', { value: dt });
  li2.dispatchEvent(ev);
  await new Promise((r) => setTimeout(r, 50));

  const newItems = document.querySelectorAll('#itemList .item');
  check('jumlah tetap 9', newItems.length === 9);
  check('item pertama sekarang s2 (08:30)', newItems[0].querySelector('.item-time').textContent.includes('08:30'));
  check('item kedua sekarang s1 (08:00)', newItems[1].querySelector('.item-time').textContent.includes('08:00'));

  console.log('\nHasil: ' + pass + ' lulus, ' + fail + ' gagal');
  process.exit(fail ? 1 : 0);
}

main();
