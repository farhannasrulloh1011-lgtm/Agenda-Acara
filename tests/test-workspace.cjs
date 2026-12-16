'use strict';
// Smoke test Fase 2: halaman multi-kegiatan (Dashboard → Workspace → Rundown)
// memakai IndexedDB asli-in-memory (fake-indexeddb) di dalam jsdom.
const fs = require('fs');
const path = require('node:path').join(__dirname, '..') + '/';
const { JSDOM } = require('jsdom');
const { indexedDB, IDBKeyRange } = require('fake-indexeddb');

const html0 = fs.readFileSync(path + 'index.html', 'utf8');
const bundle = fs.readFileSync(path + 'tests/app.bundle.js', 'utf8');
const dom = new JSDOM(html0, { runScripts: 'outside-only', url: 'http://localhost/dashboard' });
const window = dom.window;
const document = window.document;
window.indexedDB = indexedDB;
window.IDBKeyRange = IDBKeyRange;
window.confirm = () => true;
// jsdom tidak menyediakan canvas 2D; SignaturePad sudah memiliki guard untuk null.
window.HTMLCanvasElement.prototype.getContext = () => null;
window.eval(bundle);
// JSZip (di dalam bundle) memilih polyfill setImmediate yang tidak berjalan di
// jsdom; ganti dengan shim setTimeout agar generateAsync/loadAsync tidak macet.
window.setImmediate = (fn, ...args) => window.setTimeout(fn, 0, ...args);
window.clearImmediate = (id) => window.clearTimeout(id);

let pass = 0;
let fail = 0;
function check(label, cond) {
  if (cond) {
    pass++;
    console.log('PASS:', label);
  } else {
    fail++;
    console.log('FAIL:', label);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function setVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  const proto =
    el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(proto, 'value');
  desc.set.call(el, val);
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
}
function click(id) {
  const el = document.getElementById(id);
  if (el) el.click();
}
function submitForm(id) {
  const form = document.getElementById(id);
  if (form) form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}
function submitClosest(id) {
  const el = document.getElementById(id);
  const form = el && el.closest('form');
  if (form) form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}
function key(k, opts) {
  const e = new window.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, opts));
  document.dispatchEvent(e);
}
function go(path) {
  window.history.pushState({}, '', path);
  window.dispatchEvent(new window.PopStateEvent('popstate'));
}

async function main() {
  await sleep(300);

  // ---------- Dashboard ----------
  check('dashboard tampil', /Dashboard/.test(document.querySelector('h1')?.textContent || ''));
  check('KPI total kegiatan tampil', /Total Kegiatan/.test(document.body.textContent));
  check('kalender tampil', /Kalender Lintas Kegiatan/.test(document.body.textContent));

  click('btnNewEvent');
  await sleep(50);
  check('panel kegiatan baru terbuka', !!document.getElementById('newEventNama'));

  setVal('newEventNama', 'Smoke Kegiatan');
  setVal('newEventTanggal', '2026-12-20');
  await sleep(20);
  click('btnCreateEvent');
  await sleep(500);

  // ---------- Workspace ----------
  check('navigasi ke workspace', window.location.pathname.startsWith('/kegiatan/'));
  check('nama kegiatan di header', /Smoke Kegiatan/.test(document.querySelector('h1')?.textContent || ''));
  click('tab-rundown');
  await sleep(120);
  check('tab rundown aktif & form tampil', !!document.getElementById('itemForm'));

  // ---------- Rundown: tambah item ----------
  setVal('itemJudul', 'Registrasi');
  setVal('itemMulai', '2026-12-20T08:00');
  setVal('itemSelesai', '2026-12-20T08:30');
  await sleep(20);
  submitForm('itemForm');
  await sleep(400);
  check('item ditambahkan ke rundown', document.querySelectorAll('#itemList .item').length === 1);

  // ---------- undo / redo ----------
  key('z', { ctrlKey: true });
  await sleep(400);
  check('undo menghapus item', document.querySelectorAll('#itemList .item').length === 0);
  key('z', { ctrlKey: true, shiftKey: true });
  await sleep(400);
  check('redo mengembalikan item', document.querySelectorAll('#itemList .item').length === 1);

  // ---------- filter multi-hari ----------
  setVal('itemJudul', 'Hari Kedua');
  setVal('itemMulai', '2026-12-21T09:00');
  setVal('itemSelesai', '2026-12-21T10:00');
  await sleep(20);
  submitForm('itemForm');
  await sleep(400);
  check('dua item beda hari', document.querySelectorAll('#itemList .item').length === 2);

  const chips = [...document.querySelectorAll('[aria-label="Filter hari"] button')];
  const chipLabels = chips.map((b) => b.textContent.trim());
  check('chip hari muncul otomatis', chipLabels.includes('2026-12-20') && chipLabels.includes('2026-12-21'));

  chips.find((b) => b.textContent.trim() === '2026-12-20').click();
  await sleep(60);
  check('filter hari menyaring item', document.querySelectorAll('#itemList .item').length === 1);
  chips.find((b) => b.textContent.trim() === 'Semua').click();
  await sleep(60);
  check('reset filter hari', document.querySelectorAll('#itemList .item').length === 2);

  // ---------- kunci kegiatan ----------
  click('btnLockEvent');
  await sleep(400);
  check('kunci -> form dinonaktifkan', document.getElementById('itemSubmitBtn')?.disabled === true);
  click('btnLockEvent');
  await sleep(400);
  check('buka kunci -> form aktif lagi', document.getElementById('itemSubmitBtn')?.disabled === false);

  // ================= FASE 3 =================

  // ---------- Tab 1: Overview ----------
  click('tab-overview');
  await sleep(120);
  setVal('ovNama', 'Smoke Kegiatan Update');
  await sleep(20);
  submitClosest('ovNama');
  await sleep(400);
  check('overview menyimpan detail', /Smoke Kegiatan Update/.test(document.querySelector('h1')?.textContent || ''));
  check('checklist kesiapan tampil', /Checklist Kesiapan/.test(document.body.textContent));

  // ---------- Tab 3: Tim ----------
  click('tab-tim');
  await sleep(120);
  setVal('cmNama', 'Panitia Satu');
  setVal('cmTugas', 'Koordinator acara');
  await sleep(20);
  submitClosest('cmNama');
  await sleep(400);
  check('panitia tersimpan', document.body.textContent.includes('Panitia Satu'));
  check('tugas panitia tercatat', document.body.textContent.includes('Koordinator acara'));

  // ---------- Tab 4: Presensi ----------
  click('tab-presensi');
  await sleep(120);
  setVal('attNama', 'Peserta Manual');
  setVal('attInstansi', 'Instansi X');
  await sleep(20);
  submitClosest('attNama');
  await sleep(400);
  check('presensi manual tersimpan', document.body.textContent.includes('Peserta Manual'));

  click('btnOpenKiosk');
  await sleep(120);
  check('kiosk terbuka', !!document.getElementById('kioskNama'));
  setVal('kioskNama', 'Peserta Kiosk');
  setVal('kioskInstansi', 'Sekolah Y');
  await sleep(20);
  click('btnKioskSubmit');
  await sleep(500);
  check('kiosk mencatat kehadiran', /Terima kasih, Peserta Kiosk/.test(document.body.textContent));
  click('btnKioskClose');
  await sleep(120);
  check('kiosk tertutup', !document.getElementById('kioskNama'));
  check('peserta kiosk masuk tabel', document.body.textContent.includes('Peserta Kiosk'));

  // ---------- Tab 5: Keuangan ----------
  click('tab-keuangan');
  await sleep(120);
  setVal('bgUraian', 'Konsumsi Rapat');
  setVal('bgVolRencana', '10');
  setVal('bgHargaRencana', '5000');
  setVal('bgVolRealisasi', '8');
  setVal('bgHargaRealisasi', '6000');
  await sleep(20);
  submitClosest('bgUraian');
  await sleep(400);
  check('anggaran tersimpan', document.body.textContent.includes('Konsumsi Rapat'));
  check('total rencana benar', document.body.textContent.includes('Rp 50.000'));
  check('total realisasi benar', document.body.textContent.includes('Rp 48.000'));

  // ---------- Tab 6: Arsip & Cetak ----------
  click('tab-arsip');
  await sleep(120);
  check('pusat ekspor tampil', /Pusat Ekspor/.test(document.body.textContent));

  window.XLSX = {
    utils: { aoa_to_sheet: () => ({}), book_new: () => ({}), book_append_sheet: () => {} },
    writeFile: (wb, name) => { window.__xlsxAll = name; },
  };
  click('btnExcelAll');
  await sleep(120);
  check('excel 3 sheet diekspor', window.__xlsxAll === 'laporan-kegiatan.xlsx');
  check('pesan excel sukses', /Excel 3 sheet diekspor/.test(document.body.textContent));
  delete window.XLSX;

  click('btnPrintPackage');
  await sleep(150);
  check('pratinjau cetak terbuka', !!document.querySelector('.print-package'));
  check('kop laporan memuat nama kegiatan', /Smoke Kegiatan Update/.test(document.querySelector('.print-package')?.textContent || ''));
  click('btnClosePrint');
  await sleep(150);
  check('pratinjau cetak tertutup', !document.querySelector('.print-package'));

  // ---------- Kunci menyeluruh ----------
  click('btnLockEvent');
  await sleep(400);
  click('tab-overview');
  await sleep(120);
  check('kunci: overview read-only', document.getElementById('ovNama')?.disabled === true);
  click('tab-keuangan');
  await sleep(120);
  check('kunci: keuangan read-only', document.getElementById('bgUraian')?.disabled === true);
  click('tab-presensi');
  await sleep(120);
  check('kunci: kiosk nonaktif', document.getElementById('btnOpenKiosk')?.disabled === true);
  click('tab-rundown');
  await sleep(120);
  check(
    'kunci: rundown read-only',
    document.getElementById('itemSubmitBtn')?.disabled === true &&
      document.querySelector('#itemList .item .mini.up')?.disabled === true
  );
  click('tab-tim');
  await sleep(120);
  check('kunci: tim read-only', document.getElementById('cmNama')?.disabled === true);
  click('tab-arsip');
  await sleep(120);
  check(
    'kunci: arsip read-only',
    document.getElementById('photoUpload')?.disabled === true &&
      document.getElementById('photoCaption')?.disabled === true
  );
  click('btnLockEvent');
  await sleep(400);

  // ================= FASE 4 =================

  // ---------- 4.1 Laporan & Arsip ----------
  go('/laporan');
  await sleep(300);
  check('halaman laporan tampil', /Laporan/.test(document.querySelector('h1')?.textContent || ''));
  check('rekap per kegiatan tampil', /Rekap per Kegiatan/.test(document.body.textContent));

  window.XLSX = {
    utils: { aoa_to_sheet: () => ({}), book_new: () => ({}), book_append_sheet: () => {} },
    writeFile: (wb, name) => { window.__xlsxRecap = name; },
  };
  click('btnExportRecap');
  await sleep(150);
  check('excel rekap diekspor', window.__xlsxRecap === 'rekap-kegiatan.xlsx');
  delete window.XLSX;

  // ---------- 4.2 Backup & Pengaturan ----------
  go('/backup');
  await sleep(300);
  check('halaman backup tampil', /Backup/.test(document.querySelector('h1')?.textContent || ''));

  setVal('instNama', 'Instansi Uji');
  setVal('instAlamat', 'Jl. Uji No. 1');
  setVal('instPimpinan', 'Dr. Uji');
  setVal('instNip', '19800101');
  await sleep(20);
  submitClosest('instNama');
  await sleep(400);
  check('pengaturan instansi tersimpan', /Pengaturan kop instansi tersimpan/.test(document.body.textContent));

  go('/dashboard');
  await sleep(250);
  go('/backup');
  await sleep(300);
  check('instansi tersimpan permanen', document.getElementById('instNama')?.value === 'Instansi Uji');

  // ekspor backup penuh (download di-stub)
  window.URL.createObjectURL = () => 'blob:fake';
  const origAnchorClick = window.HTMLAnchorElement.prototype.click;
  let backupClicked = false;
  window.HTMLAnchorElement.prototype.click = function () { backupClicked = true; };
  click('btnBackupExport');
  await sleep(1200);
  check('backup penuh diekspor', backupClicked && /Backup penuh \(\.zip\) diekspor/.test(document.body.textContent));
  window.HTMLAnchorElement.prototype.click = origAnchorClick;

  // restore ZIP (dibuat dengan JSZip di sisi Node)
  const JSZip = require('jszip');
  const zip = new JSZip();
  zip.file('database.json', JSON.stringify({
    version: 1,
    database: {
      settings: [],
      events: [{ id: 'ev_restore', nama: 'Kegiatan Restore', tanggal: '2026-11-01', tanggalSelesai: '2026-11-01', lokasi: 'Lokasi Restore', status: 'draft', isLocked: false, createdAt: 1, updatedAt: 1 }],
      agendaItems: [], committees: [], attendances: [], budgets: [], mediaFiles: [],
    },
  }));
  const zipBuf = await zip.generateAsync({ type: 'nodebuffer' });
  const zipFile = new window.File([new Uint8Array(zipBuf)], 'backup.zip', { type: 'application/zip' });
  const restoreInput = document.getElementById('restoreFile');
  Object.defineProperty(restoreInput, 'files', { value: [zipFile], configurable: true });
  restoreInput.dispatchEvent(new window.Event('change', { bubbles: true }));
  await sleep(1200);
  check('restore zip berhasil', /Restore selesai/.test(document.body.textContent));

  go('/kegiatan');
  await sleep(300);
  check('kegiatan hasil restore muncul', document.body.textContent.includes('Kegiatan Restore'));

  console.log(`\nHasil: ${pass} lulus, ${fail} gagal`);
  process.exit(fail ? 1 : 0);
}

main();
