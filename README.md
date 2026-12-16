# Agenda Acara

Webapp manajemen kegiatan **multi-acara, 100% offline/local-first** (React + Tailwind CSS + Vite + Dexie.js/IndexedDB) — tanpa server, login, atau API eksternal.

> Dokumentasi teknis lengkap (model data, arsitektur, aturan bisnis, format ekspor, testing):
> lihat **[DOKUMENTASI.md](DOKUMENTASI.md)**. Roadmap rekonstruksi: **[BLUEPRINT_REKONSTRUKSI.md](BLUEPRINT_REKONSTRUKSI.md)**.

## Fitur

### Mode Paripurna (multi-kegiatan, IndexedDB)
- **Dashboard** — KPI kegiatan/anggaran, kalender lintas kegiatan, indikator storage, tombol `+ Kegiatan Baru` & `Impor JSON Lama`.
- **Direktori Kegiatan** — tampilan kartu/tabel, pencarian, filter status/tahun, duplikat, hapus.
- **Workspace 6 tab per kegiatan**:
  1. **Overview** — detail acara lengkap + checklist kesiapan otomatis.
  2. **Rundown** — form/timeline item, anti-overlap, undo/redo, drag & drop, shortcut, PIC panitia, logistik, filter multi-hari.
  3. **Tim** — panitia, peran, kontak, tugas & status tugas.
  4. **Presensi** — daftar hadir, input manual, **kiosk meja registrasi** dengan tanda tangan canvas, ekspor CSV.
  5. **Keuangan** — RAB vs realisasi otomatis, total & selisih, unggah foto nota terkompresi.
  6. **Arsip & Cetak** — galeri foto, arsip berkas, **Excel 3 sheet**, cetak laporan ber-Kop Instansi, ekspor paket `.json`/`.zip`.
- **Laporan & Arsip** — rekap bulanan/tahunan lintas kegiatan + Excel rekap.
- **Backup & Pengaturan** — backup/restore penuh `.zip` (database + media), profil instansi (kop, pejabat).
- **Kunci kegiatan** — seluruh tab menjadi read-only saat `isLocked`/status `selesai`.
- **Kompresi media otomatis** (maks ~300 KB / 1280 px) sebelum disimpan ke IndexedDB.
- **Migrasi otomatis** data lama `localStorage` → satu kegiatan di IndexedDB.

### Mode Klasik (`/legacy`, single-event, localStorage)
- Form **Detail Acara** + **Item Agenda** (`datetime-local`, bisa lintas hari).
- Validasi waktu selesai > mulai dan **anti-overlap**.
- Reorder ↑/↓, **drag & drop**, edit, hapus, **duplikat**, **undo/redo** (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`).
- Shortcut `↑`/`↓`, `Enter`, `b`; **filter** judul/deskripsi; **timeline visual** proporsional.
- **Unduh JSON / CSV / Excel** bergaya + **Impor JSON**; **Muat Contoh**, **Reset**, **Cetak**.
- Mode gelap dan penyimpanan otomatis `localStorage`.

## Cara menjalankan

```bash
npm install
npm run dev
```

Lalu buka http://localhost:5173

Untuk build produksi:

```bash
npm run build
```

## Testing

Test jsdom berada di **`./tests/`** (dibundle dari `tests/test-entry.jsx` dengan esbuild, lalu dievaluasi di dalam `index.html`):

- `tests/test.cjs` — 35 check (tema, contoh, validasi, edit, hapus, form acara, duplikat, filter, export JSON/CSV/Excel, import)
- `tests/test-drag.cjs` — 6 check (drag & drop item)
- `tests/test-undo.cjs` — 7 check (undo/redo Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y)
- `tests/test-shortcuts.cjs` — 9 check (aria, timeline, ArrowDown, Enter, 'b')
- `tests/test-workspace.cjs` — 49 check (Dashboard, rundown Dexie, 6 tab, kunci menyeluruh, rekap laporan, backup/restore ZIP) memakai `fake-indexeddb`
- `tests/run-all.cjs` — menjalankan kelima suite & mencetak ringkasan

Cara menjalankan (setelah `npm install`):

```bash
cd "/home/nycto_code/Documents/Project/Agenda Acara"
npm test          # = npm run test:build && node tests/run-all.cjs
```

Hasil terakhir: **106/106 check lulus** (35 + 6 + 7 + 9 + 49).

> `npm test` membangun ulang `tests/app.bundle.js` dari sumber terkini — jalankan selalu
> `npm test` (bukan `node tests/*.cjs` langsung) setelah mengubah `src/`.

## Struktur file

- `index.html` — entry HTML (memuat CDN [xlsx-js-style](https://gitbrent.github.io/xlsx-js-style/) untuk export Excel bergaya)
- `src/main.jsx` — entry React (+ pemanggil migrasi otomatis localStorage → IndexedDB)
- `src/App.jsx` — shell router: `/dashboard` `/kegiatan` `/kegiatan/:id` `/laporan` `/backup` (+ `/legacy` mode klasik)
- `src/legacy/LegacyWorkspace.jsx` — mode klasik single-event (localStorage) yang tetap diuji suite lama
- `src/pages/` — `Dashboard`, `EventsDirectory`, `EventWorkspace` (6 tab), `ReportsArchive`, `BackupSettings`
- `src/components/workspace/` — 6 tab workspace (`TabOverview`, `TabRundown`, `TabCommittee`, `TabAttendance` + `SignaturePad`, `TabFinance`, `TabArchivePrint` + `PrintPreview`)
- `src/components/rundown/` — `ItemForm`, `ItemRow`, `Timeline` versi multi-kegiatan
- `src/components/ItemForm.jsx` dkk. — komponen lama untuk mode klasik
- `src/helpers.js` — logika (waktu, reorder, unduh/import, dll.)
- `src/db/database.js` — skema Dexie.js / IndexedDB (multi-kegiatan)
- `src/db/hooks.js` — hook data live (kegiatan, item, panitia, anggaran, …)
- `src/services/eventService.js` — CRUD kegiatan & item rundown di IndexedDB
- `src/services/migrationService.js` — migrasi data lama & impor JSON skema lama
- `src/services/mediaService.js` — kompresi gambar & simpan/ambil Blob media
- `src/services/exportService.js` — ekspor Excel multi-sheet (Rundown/Presensi/Keuangan)
- `src/services/backupService.js` — paket kegiatan `.json`/`.zip` + backup/restore penuh (JSZip)
- `src/context/ThemeContext.jsx` — tema light/dark global
- `src/layouts/MainLayout.jsx` — shell sidebar/topbar (Lapisan 1)
- `tests/` — suite test jsdom (`npm test`)
- `vite.config.js` — konfigurasi Vite + React + Tailwind
- `src/index.css` — import Tailwind CSS dan varian dark
- `README.md` — readme singkat · `DOKUMENTASI.md` — dokumentasi teknis · `BLUEPRINT_REKONSTRUKSI.md` — rencana besar multi-kegiatan local-first
