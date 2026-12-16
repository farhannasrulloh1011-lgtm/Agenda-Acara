import { useEffect, useRef, useState } from 'react';
import {
  STORAGE_KEY,
  THEME_KEY,
  defaultState,
  loadState,
  toTime,
  toLocalInput,
  fmtDT,
  fmtDur,
  fmtDate,
  uid,
  insertItemList,
  moveItemInList,
  moveItemToList,
  totalDurationMs,
  sampleState,
  csvEscape,
} from '../helpers';
import ItemForm from '../components/ItemForm';
import ItemRow from '../components/ItemRow';
import Timeline from '../components/Timeline';

/* ---------- helper ekspor Excel ---------- */
const EXCEL_EPOCH = 25569; // 1970-01-01 pada sistem serial Excel

/** Ubah "YYYY-MM-DDTHH:MM" menjadi serial datetime Excel (jam lokal, tanpa timezone). */
function toExcelSerial(value) {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(value));
  if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (isNaN(utc)) return null;
  return utc / 86400000 + EXCEL_EPOCH;
}

const XL_BORDER = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const xlTitleStyle = () => ({
  font: { name: 'Calibri', sz: 16, bold: true, color: { rgb: '1D4ED8' } },
  alignment: { vertical: 'center', horizontal: 'left' },
});

const xlMetaStyle = () => ({
  font: { name: 'Calibri', sz: 10, color: { rgb: '475569' } },
  alignment: { vertical: 'center', horizontal: 'left' },
});

const xlHeaderStyle = () => ({
  font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '2563EB' }, bgColor: { rgb: '2563EB' } },
  border: {
    top: { style: 'thin', color: { rgb: '1D4ED8' } },
    bottom: { style: 'thin', color: { rgb: '1D4ED8' } },
    left: { style: 'thin', color: { rgb: '1D4ED8' } },
    right: { style: 'thin', color: { rgb: '1D4ED8' } },
  },
  alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
});

const xlDataStyle = (band, center) => ({
  font: { name: 'Calibri', sz: 11, color: { rgb: '0F172A' } },
  fill: band
    ? { patternType: 'solid', fgColor: { rgb: 'F1F5F9' }, bgColor: { rgb: 'F1F5F9' } }
    : { patternType: 'solid', fgColor: { rgb: 'FFFFFF' }, bgColor: { rgb: 'FFFFFF' } },
  border: XL_BORDER,
  alignment: { vertical: 'center', horizontal: center ? 'center' : 'left', wrapText: !center },
});

export default function LegacyWorkspace() {
  const [acara, setAcara] = useState(loadState);
  const [editingId, setEditingId] = useState(null);
  const [itemForm, setItemForm] = useState({ judul: '', mulai: '', selesai: '', deskripsi: '' });
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState(null);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || 'light';
    } catch (e) {
      return 'light';
    }
  });
  const [activeId, setActiveId] = useState(null);
  const [eventForm, setEventForm] = useState(() => {
    const s = loadState();
    return {
      nama: s.nama || '',
      tanggal: s.tanggal || '',
      lokasi: s.lokasi || '',
      jamBuka: s.jamBuka || '',
      deskripsi: s.deskripsi || '',
    };
  });

  /* ---------- persistence & theme ---------- */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(acara));
    } catch (e) {}
  }, [acara]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (e) {}
  }, [theme]);

  /* ---------- undo/redo history ---------- */
  const historyRef = useRef([]);
  const redoRef = useRef([]);

  const pushHistory = () => {
    historyRef.current.push(JSON.parse(JSON.stringify(acara)));
    if (historyRef.current.length > 50) historyRef.current.shift();
    redoRef.current = [];
  };

  const undo = () => {
    if (!historyRef.current.length) return;
    redoRef.current.push(JSON.parse(JSON.stringify(acara)));
    setAcara(historyRef.current.pop());
  };

  const redo = () => {
    if (!redoRef.current.length) return;
    historyRef.current.push(JSON.parse(JSON.stringify(acara)));
    setAcara(redoRef.current.pop());
  };

  /* ---------- message helper ---------- */
  const showMsg = (text, type = 'info') => setMsg({ text, type });

  /* pesan otomatis menghilang agar tidak menumpuk */
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  /* ---------- commit pattern: push history lalu set state ---------- */
  const commit = (next) => {
    pushHistory();
    setAcara(next);
  };

  /* ---------- item operations ---------- */
  const addItem = (item) => {
    commit({ ...acara, items: insertItemList(acara.items, item) });
  };

  const updateItem = (id, patch) => {
    commit({
      ...acara,
      items: acara.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    });
  };

  const removeItem = (id) => {
    commit({ ...acara, items: acara.items.filter((it) => it.id !== id) });
  };

  const duplicateItem = (item) => {
    const s = toTime(item.mulai);
    const e = toTime(item.selesai);
    if (s === null || e === null || e <= s) return;
    const dur = e - s;
    const newMulai = e;
    const newSelesai = newMulai + dur;
    for (const o of acara.items) {
      if (o.id === item.id) continue;
      if (newMulai < toTime(o.selesai) && toTime(o.mulai) < newSelesai) {
        showMsg(`Duplikat gagal: waktu overlaps dengan "${o.judul || 'item lain'}".`, 'err');
        return;
      }
    }
    const copy = { id: uid(), judul: item.judul, deskripsi: item.deskripsi, mulai: toLocalInput(newMulai), selesai: toLocalInput(newSelesai) };
    commit({ ...acara, items: insertItemList(acara.items, copy) });
    showMsg('Item duplikat ditambahkan.', 'ok');
  };

  const moveItem = (id, dir) => {
    commit({ ...acara, items: moveItemInList(acara.items, id, dir) });
  };

  const moveItemTo = (id, targetIndex) => {
    commit({ ...acara, items: moveItemToList(acara.items, id, targetIndex) });
  };

  /* ---------- save event (detail acara) ---------- */
  const saveEvent = (e) => {
    e.preventDefault();
    const { nama, tanggal, lokasi, jamBuka, deskripsi } = eventForm;
    if (!nama.trim() || !tanggal) {
      showMsg('Nama acara dan tanggal wajib diisi.', 'err');
      return;
    }
    const next = {
      ...acara,
      nama: nama.trim(),
      tanggal,
      lokasi: lokasi.trim(),
      jamBuka: jamBuka,
      deskripsi: deskripsi.trim(),
    };
    setAcara(next);
    setEventForm({ nama: next.nama, tanggal: next.tanggal, lokasi: next.lokasi, jamBuka: next.jamBuka, deskripsi: next.deskripsi });
    showMsg('Detail acara tersimpan.', 'ok');
  };

  /* ---------- submit item form ---------- */
  const submitItemForm = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const judul = itemForm.judul.trim();
    const mulai = itemForm.mulai;
    const selesai = itemForm.selesai;
    const deskripsi = itemForm.deskripsi.trim();
    if (!judul || !mulai || !selesai) {
      showMsg('Judul, waktu mulai, dan waktu selesai wajib diisi.', 'err');
      return;
    }
    const s = toTime(mulai);
    const en = toTime(selesai);
    if (s === null || en === null) {
      showMsg('Format waktu tidak valid.', 'err');
      return;
    }
    if (s >= en) {
      showMsg('Waktu selesai harus lebih besar dari waktu mulai.', 'err');
      return;
    }
    const others = acara.items.filter((i) => i.id !== editingId);
    const overlap = others.filter((o) => s < toTime(o.selesai) && toTime(o.mulai) < en);
    if (overlap.length) {
      const names = overlap.map((o) => o.judul || 'item lain').join(', ');
      showMsg('Waktu tidak boleh bertabrakan dengan: ' + names + '.', 'err');
      return;
    }
    if (editingId) {
      updateItem(editingId, { judul, mulai, selesai, deskripsi });
      showMsg('Item diperbarui.', 'ok');
    } else {
      addItem({ id: uid(), judul, mulai, selesai, deskripsi });
      showMsg('Item ditambahkan.', 'ok');
    }
    setItemForm({ judul: '', mulai: '', selesai: '', deskripsi: '' });
    setEditingId(null);
  };

  /* ---------- sample / reset ---------- */
  const loadSample = () => {
    if (!confirm('Muat contoh acara? Data saat ini akan ditimpa.')) return;
    setAcara(sampleState());
    setEditingId(null);
    showMsg('Contoh dimuat.', 'ok');
  };
  const resetAll = () => {
    if (!confirm('Reset semua data?')) return;
    setAcara(defaultState());
    setEditingId(null);
    showMsg('Data direset.', 'ok');
  };

  /* ---------- export CSV / Excel / JSON & import ---------- */
  const exportCsv = () => {
    const rows = [['Judul', 'Mulai', 'Selesai', 'Deskripsi']];
    for (const it of acara.items) {
      rows.push([it.judul || '', fmtDT(toTime(it.mulai)) || '--:--', fmtDT(toTime(it.selesai)) || '--:--', it.deskripsi || '']);
    }
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agenda-acara.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    showMsg('Data diekspor sebagai agenda-acara.csv', 'ok');
  };

  const exportExcel = () => {
    if (typeof XLSX === 'undefined') {
      showMsg('Library Excel belum tersedia. Pastikan internet untuk memuat CDN SheetJS.', 'err');
      return;
    }
    const HEAD = ['Judul', 'Mulai', 'Selesai', 'Deskripsi'];
    const rows = acara.items.map((it) => ({
      Judul: it.judul || '',
      Mulai: fmtDT(toTime(it.mulai)) || '--:--',
      Selesai: fmtDT(toTime(it.selesai)) || '--:--',
      Deskripsi: it.deskripsi || '',
    }));

    const SHIFT = 4; // 3 baris judul + 1 baris kosong di atas tabel
    const HEADER_ROW = SHIFT + 1; // baris 5
    const FIRST_DATA_ROW = HEADER_ROW + 1; // baris 6
    const LAST_ROW = HEADER_ROW + rows.length;

    // 1) bangun tabel datar lalu geser ke bawah blok judul
    const base = XLSX.utils.json_to_sheet(rows, { header: HEAD });
    const ws = {};
    Object.keys(base).forEach((addr) => {
      if (addr[0] === '!') return; // !ref disusun ulang di bawah
      const m = /^([A-Z]+)(\d+)$/.exec(addr);
      if (!m) return;
      ws[m[1] + (parseInt(m[2], 10) + SHIFT)] = base[addr];
    });

    // 2) rentang, lebar kolom, tinggi baris, merge blok judul, filter otomatis
    ws['!ref'] = `A1:D${Math.max(LAST_ROW, HEADER_ROW)}`;
    ws['!cols'] = [{ wch: 32 }, { wch: 19 }, { wch: 19 }, { wch: 46 }];
    ws['!rows'] = [{ hpx: 30 }, { hpx: 17 }, { hpx: 17 }, { hpx: 9 }, { hpx: 24 }];
    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
      { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
      { s: { r: 2, c: 0 }, e: { r: 2, c: 3 } },
    ];
    if (rows.length) ws['!autofilter'] = { ref: `A${HEADER_ROW}:D${LAST_ROW}` };

    // 3) blok judul: nama acara, tanggal/lokasi/jam buka, ringkasan
    const totalMin = Math.round(totalDurationMs(acara.items) / 60000);
    ws.A1 = {
      t: 's',
      v: `AGENDA ACARA — ${(acara.nama || 'Tanpa Nama').trim()}`,
      s: xlTitleStyle(),
    };
    ws.A2 = {
      t: 's',
      v: `Tanggal: ${fmtDate(acara.tanggal)}   ·   Lokasi: ${acara.lokasi || '—'}   ·   Jam buka: ${acara.jamBuka || '—'}`,
      s: xlMetaStyle(),
    };
    ws.A3 = {
      t: 's',
      v: `${acara.items.length} item  ·  total durasi ${fmtDur(totalMin)}  ·  disusun otomatis oleh Agenda Acara`,
      s: xlMetaStyle(),
    };

    // 4) gaya baris header tabel
    HEAD.forEach((h, i) => {
      const col = String.fromCharCode(65 + i); // A..D
      const cell = ws[col + HEADER_ROW];
      if (cell) cell.s = xlHeaderStyle();
    });

    // 5) gaya baris data + ubah kolom waktu jadi nilai datetime Excel asli
    rows.forEach((r, i) => {
      const rowNo = FIRST_DATA_ROW + i;
      const band = i % 2 === 1;
      ['A', 'B', 'C', 'D'].forEach((col) => {
        const cell = ws[col + rowNo];
        if (cell) cell.s = xlDataStyle(band, col === 'B' || col === 'C');
      });
      const it = acara.items[i];
      const mulai = toExcelSerial(it.mulai);
      const selesai = toExcelSerial(it.selesai);
      if (mulai !== null) {
        ws['B' + rowNo] = { t: 'n', v: mulai, z: 'yyyy-mm-dd hh:mm', s: xlDataStyle(band, true) };
      }
      if (selesai !== null) {
        ws['C' + rowNo] = { t: 'n', v: selesai, z: 'yyyy-mm-dd hh:mm', s: xlDataStyle(band, true) };
      }
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Agenda');
    XLSX.writeFile(wb, 'agenda-acara.xlsx', { cellStyles: true });
    showMsg('Data diekspor sebagai agenda-acara.xlsx', 'ok');
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(acara, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agenda-acara.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    showMsg('Data diekspor sebagai agenda-acara.json', 'ok');
  };

  const importJson = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data || typeof data !== 'object' || !Array.isArray(data.items)) throw new Error('bad');
        const merged = { ...defaultState(), ...data };
        setAcara(merged);
        setEventForm({
          nama: merged.nama || '',
          tanggal: merged.tanggal || '',
          lokasi: merged.lokasi || '',
          jamBuka: merged.jamBuka || '',
          deskripsi: merged.deskripsi || '',
        });
        setEditingId(null);
        showMsg('Data impor berhasil.', 'ok');
      } catch (err) {
        showMsg('File JSON tidak valid atau format tidak benar.', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  /* ---------- drag & drop ---------- */
  const handleDropTo = (id, targetId) => {
    const targetIndex = acara.items.findIndex((i) => i.id === targetId);
    if (targetIndex >= 0) moveItemTo(id, targetIndex);
  };

  /* ---------- edit mode helpers ---------- */
  const startEdit = (item) => {
    setEditingId(item.id);
    setItemForm({ judul: item.judul || '', mulai: item.mulai || '', selesai: item.selesai || '', deskripsi: item.deskripsi || '' });
    showMsg('Mode edit — ubah data item lalu simpan.', 'info');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setItemForm({ judul: '', mulai: '', selesai: '', deskripsi: '' });
  };

  /* ---------- keyboard shortcuts ---------- */
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.key === 'ArrowDown') {
        if (activeId) moveItem(activeId, 1);
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowUp') {
        if (activeId) moveItem(activeId, -1);
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter') {
        submitItemForm({ preventDefault: () => {} });
        return;
      }
      if (e.key === 'b' || e.key === 'B') {
        cancelEdit();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  });

  /* ---------- derived ---------- */
  const filteredItems = acara.items.filter((it) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (it.judul || '').toLowerCase().includes(q) || (it.deskripsi || '').toLowerCase().includes(q);
  });

  const totalMin = Math.round(totalDurationMs(acara.items) / 60000);

  /* ---------- render item row ---------- */
  const renderItemRow = (item) => (
    <ItemRow
      key={item.id}
      item={item}
      onMoveUp={(id) => moveItem(id, -1)}
      onMoveDown={(id) => moveItem(id, 1)}
      onDuplicate={duplicateItem}
      onEdit={startEdit}
      onRemove={removeItem}
      onActivate={(id) => setActiveId(id)}
      onDropTo={handleDropTo}
    />
  );

  return (
    <div className="min-h-screen text-slate-800 dark:text-slate-100 font-sans">
      {/* ===== Header ===== */}
      <div className="mx-auto max-w-6xl px-4 pt-5">
        <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-600 to-violet-600 px-5 py-6 text-white shadow-[0_24px_60px_-32px_rgba(37,99,235,0.9)] sm:px-8 sm:py-7">
          <div className="deco pointer-events-none absolute inset-0 opacity-[0.18] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
          <div className="deco pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/25 blur-2xl" />
          <div className="deco pointer-events-none absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-cyan-300/30 blur-2xl" />

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-4xl">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-white/20 text-lg shadow-inner backdrop-blur sm:h-11 sm:w-11 sm:text-xl">📋</span>
                Agenda Acara
              </h1>
              <p className="mt-2 max-w-xl text-sm text-white/85 sm:text-base">
                Susun program acara yang lengkap, teratur, dan tanpa bentrok.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="chip">🗓️ {acara.tanggal ? fmtDate(acara.tanggal) : 'Tanggal belum diisi'}</span>
                {acara.lokasi && <span className="chip">📍 {acara.lokasi}</span>}
                {acara.jamBuka && <span className="chip">🕐 Buka {acara.jamBuka}</span>}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white/85 ring-1 ring-white/25 sm:inline">
                {acara.items.length} item
              </span>
              <button
                id="btnTheme"
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-lg ring-1 ring-white/30 transition hover:bg-white/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                title="Ganti tema"
                aria-label="Ganti tema"
              >
                {theme === 'dark' ? '☀️' : '🌙'}
              </button>
            </div>
          </div>
        </header>
      </div>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-5 px-4 py-6 lg:grid-cols-4">
        {/* Panel kiri: Detail Acara */}
        <section className="card p-5 lg:col-span-1 lg:sticky lg:top-5 lg:max-h-[calc(100vh-2.5rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
          <h2 className="card-title mb-4">Detail Acara</h2>
          <form id="eventForm" onSubmit={saveEvent} className="space-y-3.5">
            <div>
              <label htmlFor="eventNama" className="label">Nama Acara *</label>
              <input
                id="eventNama"
                type="text"
                placeholder="Contoh: Seminar Nasional"
                value={eventForm.nama}
                onChange={(e) => setEventForm({ ...eventForm, nama: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="eventTanggal" className="label">Tanggal *</label>
              <input
                id="eventTanggal"
                type="date"
                value={eventForm.tanggal}
                onChange={(e) => setEventForm({ ...eventForm, tanggal: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="eventLokasi" className="label">Lokasi</label>
              <input
                id="eventLokasi"
                type="text"
                placeholder="Gedung Serbaguna…"
                value={eventForm.lokasi}
                onChange={(e) => setEventForm({ ...eventForm, lokasi: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="eventJamBuka" className="label">Jam Buka</label>
              <input
                id="eventJamBuka"
                type="time"
                value={eventForm.jamBuka}
                onChange={(e) => setEventForm({ ...eventForm, jamBuka: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label htmlFor="eventDeskripsi" className="label">Deskripsi</label>
              <textarea
                id="eventDeskripsi"
                rows={3}
                placeholder="Catatan singkat tentang acara…"
                value={eventForm.deskripsi}
                onChange={(e) => setEventForm({ ...eventForm, deskripsi: e.target.value })}
                className="field resize-none"
              />
            </div>
            <button type="submit" className="btn btn-primary w-full">Simpan Acara</button>
          </form>
          {acara.nama && acara.tanggal && (
            <div id="eventSummary" className="mt-5">
              <div className="summary-card overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-indigo-50 dark:border-slate-700 dark:from-slate-800/80 dark:to-slate-900/80">
                <div className="border-b border-blue-100/80 bg-white/60 px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-blue-700 dark:text-blue-400">Ringkasan Acara</h3>
                </div>
                <div className="p-4">
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Nama</dt>
                      <dd className="text-right font-semibold">{acara.nama}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Tanggal</dt>
                      <dd className="text-right font-semibold">{fmtDate(acara.tanggal)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Lokasi</dt>
                      <dd className="text-right font-semibold">{acara.lokasi || '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Jam Buka</dt>
                      <dd className="text-right font-semibold">{acara.jamBuka || '—'}</dd>
                    </div>
                  </dl>
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white">
                    {acara.items.length} item · total {fmtDur(totalMin)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Panel kanan: Item Agenda */}
        <section className="card p-5 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="card-title">Item Agenda</h2>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30">
              {acara.items.length} item
            </span>
          </div>

          <ItemForm itemForm={itemForm} setItemForm={setItemForm} onSubmit={submitItemForm} editing={!!editingId} onCancelEdit={cancelEdit} />

          <div id="messages" aria-live="polite" className="mt-4">
            {msg && (
              <div className={`msg ${msg.type}`}>
                <span className="mr-1.5">{msg.type === 'ok' ? '✅' : msg.type === 'err' ? '⚠️' : 'ℹ️'}</span>
                {msg.text}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="itemFilter" className="label">Filter Item</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">🔎</span>
                <input
                  id="itemFilter"
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Cari judul atau deskripsi..."
                  className="field pl-9"
                />
              </div>
            </div>
            <p id="itemCount" className="pb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">{`Menampilkan ${filteredItems.length} dari ${acara.items.length} item`}</p>
          </div>

          <ul id="itemList" aria-label="Daftar item agenda" className="mt-4 space-y-2.5">
            {filteredItems.length === 0 && (
              <li className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                <div className="mb-1 text-2xl">🗓️</div>
                {acara.items.length === 0 ? 'Belum ada item. Tambahkan lewat form di atas.' : 'Tidak ada item yang cocok dengan filter.'}
              </li>
            )}
            {filteredItems.map((item) => renderItemRow(item))}
          </ul>

          <div className="mt-6 border-t border-dashed border-slate-200 pt-4 dark:border-slate-700">
            <h3 className="card-title mb-3">Timeline</h3>
            <Timeline items={filteredItems} />
          </div>

          {/* Aksi data & berkas */}
          <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
            <div>
              <span className="group-label">Kelola Data</span>
              <div className="flex flex-wrap gap-2">
                <button id="btnSample" onClick={loadSample} className="btn btn-soft">✨ Muat Contoh</button>
                <button id="btnReset" onClick={resetAll} className="btn btn-soft">↺ Reset</button>
                <button id="btnPrint" onClick={() => window.print()} className="btn btn-soft">🖨 Cetak</button>
              </div>
            </div>
            <div>
              <span className="group-label">Ekspor / Impor</span>
              <div className="flex flex-wrap gap-2">
                <button id="btnExport" onClick={exportJson} className="btn btn-soft">JSON</button>
                <button id="btnExportCsv" onClick={exportCsv} className="btn btn-soft">CSV</button>
                <button id="btnExportExcel" onClick={exportExcel} className="btn btn-soft">Excel (.xlsx)</button>
                <button id="btnImport" onClick={() => document.getElementById('fileImport').click()} className="btn btn-soft">⬆ Impor JSON</button>
                <input type="file" id="fileImport" accept=".json" className="hidden" onChange={importJson} />
              </div>
            </div>
          </div>

          <p className="kbd-hint mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Pintasan:</span>{' '}
            <kbd className="font-mono">Ctrl+Z</kbd> undo · <kbd className="font-mono">Ctrl+Shift+Z</kbd> redo ·{' '}
            <kbd className="font-mono">↑</kbd>/<kbd className="font-mono">↓</kbd> geser item ·{' '}
            <kbd className="font-mono">Enter</kbd> simpan item · <kbd className="font-mono">B</kbd> batal edit
          </p>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 pb-8 text-center text-xs text-slate-400 dark:text-slate-500">
        💾 Data tersimpan otomatis di browser (localStorage) · Dibuat dengan React + Tailwind CSS
      </footer>
    </div>
  );
}
