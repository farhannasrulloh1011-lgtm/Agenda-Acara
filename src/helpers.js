// src/helpers.js

export const STORAGE_KEY = 'agenda-acara:v1';
export const THEME_KEY = 'agenda-acara-theme';

export function defaultState() {
  return { nama: '', tanggal: '', lokasi: '', jamBuka: '', deskripsi: '', items: [] };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...defaultState(), ...JSON.parse(raw) };
  } catch (e) {}
  return defaultState();
}

export function toTime(t) {
  if (!t) return null;
  if (t.includes('T')) {
    const d = new Date(t);
    if (isNaN(d.getTime())) return null;
    return d.getTime();
  }
  const p = t.split(':');
  if (p.length < 2) return null;
  const h = parseInt(p[0], 10);
  const m = parseInt(p[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

export function toLocalInput(ms) {
  if (ms === null || ms === undefined || isNaN(ms)) return '';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtDT(ms) {
  if (ms === null || ms === undefined || isNaN(ms)) return '--:--';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtDur(minutes) {
  if (!minutes || minutes <= 0) return '0 menit';
  const jam = Math.floor(minutes / 60);
  const menit = minutes % 60;
  if (jam === 0) return menit + ' menit';
  return (jam + ' jam') + (menit ? ' ' + menit + ' menit' : '');
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function uid() {
  return 'it_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}

export function compareItems(a, b) {
  const sa = toTime(a.mulai);
  const sb = toTime(b.mulai);
  if (sa !== sb) return sa - sb;
  return toTime(a.selesai) - toTime(b.selesai);
}

export function insertItemList(items, item) {
  const copy = [...items];
  let idx = copy.length;
  for (let i = 0; i < copy.length; i++) {
    if (compareItems(item, copy[i]) < 0) {
      idx = i;
      break;
    }
  }
  copy.splice(idx, 0, item);
  return copy;
}

export function moveItemInList(items, id, dir) {
  const idx = items.findIndex((i) => i.id === id);
  const j = idx + dir;
  if (idx < 0 || j < 0 || j >= items.length) return items;
  const copy = [...items];
  const tmp = copy[idx];
  copy[idx] = copy[j];
  copy[j] = tmp;
  return copy;
}

export function moveItemToList(items, id, targetIndex) {
  const from = items.findIndex((i) => i.id === id);
  if (from < 0 || from === targetIndex) return items;
  let to = targetIndex + 1;
  if (from < targetIndex) to = targetIndex;
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  const idx = Math.max(0, Math.min(to, copy.length));
  copy.splice(idx, 0, item);
  return copy;
}

export function totalDurationMs(items) {
  let total = 0;
  for (const it of items) {
    const s = toTime(it.mulai);
    const e = toTime(it.selesai);
    if (s !== null && e !== null && e > s) total += e - s;
  }
  return total;
}

export function sampleState() {
  return {
    nama: 'Pesta Budaya Daerah',
    tanggal: '2026-12-20',
    lokasi: 'Balai Rakyat',
    jamBuka: '08:00',
    deskripsi: 'Acara perayaan akhir tahun untuk mempromosikan budaya lokal.',
    items: [
      { id: 's1', judul: 'Pembukaan', deskripsi: 'Sambutan perwakilan pemerintah dan panitia.', mulai: '2026-12-20T08:00', selesai: '2026-12-20T08:30' },
      { id: 's2', judul: 'Upacara Ikrar', deskripsi: 'Upacara penyerahan ikrar.', mulai: '2026-12-20T08:30', selesai: '2026-12-20T09:00' },
      { id: 's3', judul: 'Beranda Ikrar', deskripsi: 'Tanda buka pintu acara.', mulai: '2026-12-20T09:00', selesai: '2026-12-20T09:30' },
      { id: 's4', judul: 'Upacara Sosial', deskripsi: 'Upacara sosial dan singkat.', mulai: '2026-12-20T09:30', selesai: '2026-12-20T10:30' },
      { id: 's5', judul: 'Wawancara', deskripsi: 'Wawancara dengan tokoh tamu.', mulai: '2026-12-20T10:30', selesai: '2026-12-20T11:30' },
      { id: 's6', judul: 'Istirahat', deskripsi: 'Istirahat.', mulai: '2026-12-20T11:30', selesai: '2026-12-20T13:00' },
      { id: 's7', judul: 'Upacara Seni', deskripsi: 'Pertunjukan seni budaya.', mulai: '2026-12-20T13:00', selesai: '2026-12-20T15:00' },
      { id: 's8', judul: 'Upacara Makanan', deskripsi: 'Nelayan dan penyajian makanan.', mulai: '2026-12-20T15:00', selesai: '2026-12-20T16:30' },
      { id: 's9', judul: 'Upacara Penutup', deskripsi: 'Penutup dan sesi foto.', mulai: '2026-12-20T16:30', selesai: '2026-12-20T17:00' },
    ],
  };
}

export function csvEscape(v) {
  const s = String(v === null || v === undefined ? '' : v);
  if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/** Unduh Blob sebagai file lewat anchor sementara. */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => {
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
  }, 1000);
}
