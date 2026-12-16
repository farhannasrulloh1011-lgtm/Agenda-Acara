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
  // ---------- tema ----------
  check('theme awal light', document.documentElement.getAttribute('data-theme') === 'light');
  click('btnTheme');
  await tick();
  check('tombol tema -> dark', document.documentElement.getAttribute('data-theme') === 'dark');
  check('tema tersimpan di localStorage', window.localStorage.getItem('agenda-acara-theme') === 'dark');
  click('btnTheme');
  await tick();
  check('tombol tema -> light', document.documentElement.getAttribute('data-theme') === 'light');

  // ---------- muat contoh ----------
  click('btnSample');
  await tick();
  let items = document.querySelectorAll('#itemList .item');
  check('contoh dimuat 9 item', items.length === 9);
  check('tampilan waktu datetime', items[0].querySelector('.item-time').textContent.includes('2026-12-20 08:00'));

  // validasi overlap (09:00-09:30 bertabrakan s3)
  setVal('itemJudul', 'Overlaps');
  setVal('itemMulai', '2026-12-20T09:00');
  setVal('itemSelesai', '2026-12-20T09:30');
  await tick();
  submitForm('itemForm');
  await tick();
  check('overlap ditolak', lastMsg().includes('bertabrakan'));

  // item baru valid: 07:30-08:00 (sebelum semua)
  setVal('itemJudul', 'Pembukaan Cadangan');
  setVal('itemMulai', '2026-12-20T07:30');
  setVal('itemSelesai', '2026-12-20T08:00');
  await tick();
  submitForm('itemForm');
  await tick();
  check('item baru ditambahkan', lastMsg().includes('ditambahkan'));
  items = document.querySelectorAll('#itemList .item');
  check('total item 10', items.length === 10);
  check('item 07:30 muncul dulu', items[0].querySelector('.item-time').textContent.includes('2026-12-20 07:30'));

  // edit dengan overlap harus ditolak, mode edit tetap aktif
  const firstItem = document.querySelector('#itemList .item');
  firstItem.querySelector('.mini.edit').click();
  await tick();
  check('tombol submit "Simpan Perubahan"', document.getElementById('itemSubmitBtn').textContent === 'Simpan Perubahan');
  check('tombol batal tampil', !document.getElementById('btnCancelItem').hidden);
  setVal('itemMulai', '2026-12-20T07:45');
  setVal('itemSelesai', '2026-12-20T08:15');
  await tick();
  submitForm('itemForm');
  await tick();
  check('edit dengan overlap ditolak', lastMsg().includes('bertabrakan'));
  check('mode edit tetap aktif', document.getElementById('itemSubmitBtn').textContent === 'Simpan Perubahan');
  click('btnCancelItem');
  await tick();
  check('batalkan edit -> tombol "Tambahkan Item"', document.getElementById('itemSubmitBtn').textContent === 'Tambahkan Item');
  check('batalkan edit -> batal disembunyikan', document.getElementById('btnCancelItem').hidden);

  // pindah item (▼)
  const downBtn = firstItem.querySelector('.mini.down');
  downBtn.click();
  await tick();
  items = document.querySelectorAll('#itemList .item');
  check('item 07:30 kini di posisi kedua', items[1].querySelector('.item-time').textContent.includes('2026-12-20 07:30'));

  // hapus item pertama (07:30-08:00)
  const delBtn = items[1].querySelector('.mini.del');
  delBtn.click();
  await tick();
  items = document.querySelectorAll('#itemList .item');
  check('item terhapus, kembali 9', items.length === 9);

  // form acara
  setVal('eventNama', 'Pesta Budaya');
  setVal('eventTanggal', '2026-12-20');
  await tick();
  submitForm('eventForm');
  await tick();
  check('acara tersimpan pesan', lastMsg().includes('Detail acara tersimpan'));
  check('ringkasan tampil', document.querySelectorAll('#eventSummary .summary-card').length === 1);

  // ---------- duplikat item (duplikat item terakhir: 16:30-17:00 -> 17:00-17:30) ----------
  const lastItem = document.querySelectorAll('#itemList .item')[8];
  lastItem.querySelector('.mini.dup').click();
  await tick();
  items = document.querySelectorAll('#itemList .item');
  check('duplikat menambah 1 item (10)', items.length === 10);
  check('duplikat waktu benar', items[9].querySelector('.item-time').textContent.includes('2026-12-20 17:00'));

  // ---------- filter ----------
  setVal('itemFilter', 'Wawancara');
  await tick();
  items = document.querySelectorAll('#itemList .item');
  check('filter menampilkan 1 item', items.length === 1);
  check('filter itemCount benar', document.getElementById('itemCount').textContent === 'Menampilkan 1 dari 10 item');
  setVal('itemFilter', '');
  await tick();
  check('filter kosong -> 10 item', document.querySelectorAll('#itemList .item').length === 10);

  // ---------- export JSON ----------
  const origCreate = window.URL.createObjectURL;
  window.URL.createObjectURL = () => 'blob:fake';
  let anchorClicked = false;
  const origAnchorClick = window.HTMLAnchorElement.prototype.click;
  window.HTMLAnchorElement.prototype.click = function () { anchorClicked = true; };
  click('btnExport');
  await tick();
  check('export menampilkan pesan', lastMsg().includes('diekspor'));
  check('anchor diklik', anchorClicked);
  window.URL.createObjectURL = origCreate;
  window.HTMLAnchorElement.prototype.click = origAnchorClick;

  // ---------- export CSV ----------
  window.URL.createObjectURL = () => 'blob:fake';
  let csvAnchorClicked = false;
  window.HTMLAnchorElement.prototype.click = function () { csvAnchorClicked = true; };
  click('btnExportCsv');
  await tick();
  check('csv export menampilkan pesan', lastMsg().includes('agenda-acara.csv'));
  check('csv anchor diklik', csvAnchorClicked);
  window.URL.createObjectURL = origCreate;
  window.HTMLAnchorElement.prototype.click = origAnchorClick;

  // ---------- export Excel (stub XLSX) ----------
  window.XLSX = {
    utils: {
      json_to_sheet: (rows) => ({ rows }),
      book_new: () => ({}),
      book_append_sheet: () => {},
    },
    writeFile: (wb, name) => { window.__xlsxWritten = name; },
  };
  click('btnExportExcel');
  await tick();
  check('excel export menampilkan pesan', lastMsg().includes('agenda-acara.xlsx'));
  check('xlsx ditulis', window.__xlsxWritten === 'agenda-acara.xlsx');
  delete window.XLSX;

  // ---------- import JSON ----------
  const sampleJson = JSON.stringify({
    nama: 'Impor',
    tanggal: '2026-01-01',
    items: [{ id: 'i1', judul: 'A', mulai: '2026-01-01T08:00', selesai: '2026-01-01T09:00', deskripsi: '' }],
  });
  const file = new window.File([sampleJson], 'a.json', { type: 'application/json' });
  const fileInput = document.getElementById('fileImport');
  Object.defineProperty(fileInput, 'files', { value: [file], configurable: true });
  fileInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 100));
  check('import berhasil', lastMsg().includes('Data impor berhasil'));
  check('item impor tampil', document.querySelectorAll('#itemList .item').length === 1);
  check('nama acara dari impor', document.getElementById('eventNama').value === 'Impor');

  // import invalid
  const badFile = new window.File(['{bukan json}'], 'b.json', { type: 'application/json' });
  Object.defineProperty(fileInput, 'files', { value: [badFile], configurable: true });
  fileInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 100));
  check('import invalid ditolak', lastMsg().includes('tidak valid'));

  console.log('\nHasil: ' + pass + ' lulus, ' + fail + ' gagal');
  process.exit(fail ? 1 : 0);
}

main();
