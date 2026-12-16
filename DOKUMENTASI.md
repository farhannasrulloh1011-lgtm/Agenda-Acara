# Dokumentasi Proyek — Agenda Acara (Paripurna Local-First)

Dokumen teknis lengkap untuk aplikasi **Agenda Acara**: webapp manajemen kegiatan
**multi-kegiatan** yang berjalan **100% offline/local-first** di browser
(React 18 + Tailwind CSS v4 + Vite + Dexie.js/IndexedDB), tanpa backend, login, atau API eksternal.

> Ringkasan: setiap **kegiatan** memiliki 6 tab (Overview, Rundown, Tim, Presensi, Keuangan,
> Arsip & Cetak), tersimpan di IndexedDB beserta seluruh media biner (foto, nota, tanda tangan,
> berkas). Data bisa dicadangkan sebagai satu file ZIP dan dipulihkan kapan saja.
> Mode klasik single-event (`localStorage`) tetap tersedia di `/legacy` untuk kompatibilitas.

---

## 1. Daftar isi

1. [Tech stack](#1-tech-stack)
2. [Struktur file](#2-struktur-file)
3. [Routing & navigasi](#3-routing--navigasi)
4. [Model data (IndexedDB)](#4-model-data-indexeddb)
5. [Arsitektur komponen & state](#5-arsitektur-komponen--state)
6. [Aturan bisnis & validasi](#6-aturan-bisnis--validasi)
7. [Tab workspace](#7-tab-workspace)
8. [Backup & restore ZIP](#8-backup--restore-zip)
9. [Ekspor Excel](#9-ekspor-excel)
10. [Cetak](#10-cetak)
11. [Migrasi data lama](#11-migrasi-data-lama)
12. [Shortcut keyboard](#12-shortcut-keyboard)
13. [Aksesibilitas](#13-aksesibilitas)
14. [Kontrak DOM mode klasik](#14-kontrak-dom-mode-klasik)
15. [Testing](#15-testing)
16. [Perintah dev / build / preview](#16-perintah-dev--build--preview)
17. [Keterbatasan dan rencana pengembangan](#17-keterbatasan-dan-rencana-pengembangan)
18. [Riwayat perubahan](#18-riwayat-perubahan)

---

## 1. Tech stack

| Komponen | Versi | Kegunaan |
| --- | --- | --- |
| React + React DOM | ^18.3.1 | UI, state, rendering |
| Vite | ^5.4.0 | dev server & bundler produksi |
| Tailwind CSS + `@tailwindcss/vite` | ^4.1.0 | utilitas styling (tanpa `tailwind.config.js`) |
| `react-router-dom` | ^7 | routing 2 lapisan (global + workspace) |
| `dexie` / `dexie-react-hooks` | ^4.4 | akses IndexedDB & query live |
| `jszip` | ^3.10 | paket backup/restore & ekspor kegiatan |
| `browser-image-compression` | ^2.0 | kompresi gambar klien (maks ~300 KB / 1280 px) |
| `lucide-react` | ^1.92 | ikon SVG |
| xlsx-js-style | 1.2.0 (CDN) | pembuatan `.xlsx` bergaya multi-sheet |
| esbuild | (via Vite) | bundling entry test untuk jsdom |
| jsdom + fake-indexeddb | dev | test suite di Node |

**Catatan Tailwind v4:** konfigurasi di `src/index.css` via `@import "tailwindcss";`,
`@custom-variant dark (&:where(.dark, .dark *));`, `@theme { … }`, dan `@apply …` untuk kelas
komponen (`.card`, `.field`, `.btn`, `.label`, `.chip`, `.mini`, `.msg`).

---

## 2. Struktur file

```
Agenda Acara/
├── index.html                     # entry HTML (font Plus Jakarta Sans, CDN xlsx-js-style)
├── package.json                   # skrip dev/build/preview/test:build/test
├── vite.config.js                 # plugin react + tailwind + manualChunks vendor
├── README.md                      # ringkasan fitur & cara jalan
├── DOKUMENTASI.md                 # dokumen ini
├── BLUEPRINT_REKONSTRUKSI.md      # spesifikasi & roadmap rekonstruksi (dengan tanda [x])
├── tests/                         # suite test jsdom
│   ├── test-entry.jsx             # entry esbuild → tests/app.bundle.js
│   ├── test.cjs / test-drag.cjs / test-undo.cjs / test-shortcuts.cjs   # mode klasik (57)
│   ├── test-workspace.cjs         # multi-kegiatan dengan fake-indexeddb (49)
│   └── run-all.cjs                # menjalankan kelima suite + ringkasan
└── src/
    ├── main.jsx                   # createRoot(<App/>) + migrasi localStorage awal
    ├── App.jsx                    # shell Router: rute global + workspace + /legacy
    ├── helpers.js                 # fungsi murni: waktu, urutan, format, CSV, unduh
    ├── index.css                  # Tailwind v4, kelas komponen, @media print
    ├── legacy/
    │   └── LegacyWorkspace.jsx    # mode klasik single-event (localStorage) di /legacy
    ├── db/
    │   ├── database.js            # skema Dexie (7 tabel) + hasIndexedDB + newId
    │   └── hooks.js               # hook live: useEvents, useEvent, useAgendaItems, …
    ├── services/
    │   ├── eventService.js        # CRUD kegiatan/rundown + CRUD generik tabel lain
    │   ├── migrationService.js    # migrasi localStorage lama + impor JSON lama
    │   ├── mediaService.js        # kompresi gambar & simpan/ambil Blob
    │   ├── exportService.js       # Excel 3 sheet per kegiatan + Excel rekap
    │   └── backupService.js       # paket kegiatan & backup/restore penuh (.zip)
    ├── context/
    │   └── ThemeContext.jsx       # tema light/dark global
    ├── layouts/
    │   └── MainLayout.jsx         # sidebar desktop + drawer mobile + topbar
    ├── pages/
    │   ├── Dashboard.jsx          # KPI, kalender, storage, aksi cepat
    │   ├── EventsDirectory.jsx    # daftar kegiatan (kartu/tabel, filter, hapus/duplikat)
    │   ├── EventWorkspace.jsx     # header kegiatan + 6 tab
    │   ├── ReportsArchive.jsx     # rekap lintas kegiatan + Excel rekap
    │   └── BackupSettings.jsx     # backup/restore ZIP + kop instansi
    └── components/
        ├── EventCreatePanel.jsx   # panel cepat "+ Kegiatan Baru"
        ├── rundown/               # ItemForm, ItemRow, Timeline (versi multi-kegiatan)
        └── workspace/
            ├── TabOverview.jsx    # Tab 1
            ├── TabRundown.jsx     # Tab 2
            ├── TabCommittee.jsx   # Tab 3
            ├── TabAttendance.jsx / SignaturePad.jsx / MediaThumb.jsx   # Tab 4
            ├── TabFinance.jsx     # Tab 5
            ├── TabArchivePrint.jsx / PrintPreview.jsx                   # Tab 6
            └── ComingSoon.jsx     # (placeholder lama, tidak dipakai tab final)
```

---

## 3. Routing & navigasi

Aplikasi memakai `react-router-dom` (`BrowserRouter`) dengan **dua lapisan navigasi**.

### Lapisan 1 — `MainLayout` (sidebar/topbar)

| Rute | Halaman | Isi |
| --- | --- | --- |
| `/dashboard` | `Dashboard` | KPI (kegiatan, bulan ini, anggaran), kalender bulanan lintas kegiatan, indikator storage, tombol `+ Kegiatan Baru` / `Impor JSON Lama` |
| `/kegiatan` | `EventsDirectory` | daftar kegiatan (kartu/tabel), pencarian, filter status/tahun, duplikat, hapus |
| `/laporan` | `ReportsArchive` | rekap per kegiatan & bulanan, filter tahun/bulan, ekspor Excel rekap |
| `/backup` | `BackupSettings` | backup/restore penuh `.zip`, profil instansi (kop laporan) |

### Lapisan 2 — `/kegiatan/:id` (`EventWorkspace`)

Header kegiatan + 6 tab (lihat §7). Navigasi ke workspace dilakukan dari Dashboard,
Direktori, kalender, atau rekap laporan.

### Rute khusus

- `/` → redirect ke `/dashboard`; rute tak dikenal juga diarahkan ke `/dashboard`.
- `/legacy` → `LegacyWorkspace`, yaitu aplikasi klasik single-event berbasis `localStorage`
  (dipakai suite regresi lama & cadangan bila IndexedDB tidak tersedia).

---

## 4. Model data (IndexedDB)

Database: **`AgendaKegiatanParipurnaDB`** (Dexie `version(1)`), 7 tabel:

```js
settings:     'key',
events:       'id, nama, tanggal, status, isLocked, updatedAt',
agendaItems:  'id, eventId, mulai, selesai, urutan',
committees:   'id, eventId, nama, peranPanitia',
attendances:  'id, eventId, namaPeserta, waktuAbsen',
budgets:      'id, eventId, kategori',
mediaFiles:   'id, eventId, refId, category, createdAt',
```

### Struktur field

| Tabel | Field |
| --- | --- |
| `events` | `{ id, nama, tanggal, tanggalSelesai, lokasi, jamBuka, latarBelakang, tujuan, deskripsi, status: 'draft'\|'berjalan'\|'selesai', isLocked, createdAt, updatedAt }` |
| `agendaItems` | `{ id, eventId, judul, deskripsi, mulai: 'YYYY-MM-DDTHH:MM', selesai, picName, kebutuhanLogistik, urutan }` |
| `committees` | `{ id, eventId, nama, nipOrKontak, peranPanitia, tugas, isTaskDone }` |
| `attendances` | `{ id, eventId, namaPeserta, instansiAtauJabatan, waktuAbsen (ISO), signatureMediaId, metode: 'kiosk'\|'manual' }` |
| `budgets` | `{ id, eventId, kategori, uraianItem, satuan, volRencana, hargaRencana, volRealisasi, hargaRealisasi, nomorKuitansi, tanggalTransaksi, receiptMediaId }` |
| `mediaFiles` | `{ id, eventId, refId?, category: 'foto_kegiatan'\|'dokumen'\|'nota_spj'\|'tanda_tangan', fileName, mimeType, blob, caption, createdAt }` |
| `settings` | `{ key: 'instansi_config', namaInstansi, alamatInstansi, namaPimpinan, nipPimpinan, logoBlob }` |

- `mulai`/`selesai` item **tetap** format `datetime-local` agar kompatibel dengan `helpers.js`
  (`toTime`, overlap, `Timeline`, serial Excel).
- ID dibuat oleh `newId(prefix)` (`crypto.randomUUID` bila ada, dengan fallback acak).
- Item rundown selalu ditulis ulang dengan `urutan = indeks` saat disimpan (`saveItems`).

---

## 5. Arsitektur komponen & state

### 5.1 Data live

`src/db/hooks.js` membungkus `liveQuery` Dexie menjadi hook React (`useEvents`, `useEvent`,
`useAgendaItems`, `useCommittees`, `useAttendances`, `useBudgets`, `useMediaFiles`,
`useSetting`, serta varian lintas kegiatan untuk rekap). Semua hook **aman di lingkungan tanpa
IndexedDB** (jsdom/mode privat): langsung mengembalikan nilai default tanpa error.

### 5.2 Tab Rundown (inti mode lama)

- Sumber data: tabel `agendaItems` (hidrasi **sekali** per kegiatan dari IndexedDB, lalu state
  lokal menjadi sumber kebenaran selama sesi; setiap mutasi disimpan kembali).
- History undo/redo per sesi (snapshot item, kapasitas **50**, redo dibersihkan saat commit).
- State lokal: `items`, `itemForm`, `editingId`, `filter`, `day`, `msg`, `activeId` + `useRef` history.
- Komponen bersarang: `ItemForm` (#itemForm), `ItemRow` (#itemList .item), `Timeline` (#timeline).

### 5.3 State halaman lain

| Halaman | State utama |
| --- | --- |
| Dashboard | panel buat kegiatan, pesan impor, storage estimate, bulan kalender, hari terpilih |
| EventsDirectory | pencarian, status, tahun, mode tampilan, panel buat, notice |
| EventWorkspace | tab aktif (default `rundown` di Fase 2; `overview` setelah Fase 3), drawer tema |
| ReportsArchive | filter tahun/bulan, pesan ekspor |
| BackupSettings | form instansi, logo, mode restore, status sibuk, pesan |
| TabOverview | form detail kegiatan, pesan simpan |
| TabCommittee | form panitia, id yang diedit, pesan |
| TabAttendance | form manual, mode kiosk, tanda tangan, pesan |
| TabFinance | form anggaran, id yang diedit, pesan, id nota yang diunggah |
| TabArchivePrint | caption foto, pesan, modal cetak |

### 5.4 Tema

`ThemeContext` menyimpan tema ke kunci lama `agenda-acara-theme`, menerapkan class `.dark`
**dan** atribut `data-theme` pada `<html>`. Tersedia dari topbar `MainLayout` dan header workspace.

---

## 6. Aturan bisnis & validasi

### 6.1 Form item rundown

1. `judul`, `mulai`, `selesai` wajib → *"Judul, waktu mulai, dan waktu selesai wajib diisi."*
2. Format waktu harus valid → *"Format waktu tidak valid."*
3. `mulai < selesai` → *"Waktu selesai harus lebih besar dari waktu mulai."*
4. **Anti-overlap** terhadap semua item lain (kecuali yang sedang diedit):

   ```js
   s < toTime(other.selesai) && toTime(other.mulai) < e
   ```

   → *"Waktu tidak boleh bertabrakan dengan: …"*
5. Lolos → item diperbarui (mode edit) atau disisipkan terurut waktu (`insertItemList`).

### 6.2 Duplikat item

Durasi sama, mulai = waktu selesai item asal; ditolak bila menabrak item lain.

### 6.3 Urutan item

- Tambah baru: disisipkan pada posisi waktu yang benar.
- Drag & drop: `to = (from < targetIndex) ? targetIndex : targetIndex + 1`.
- Tombol ↑/↓: tukar posisi dengan tetangga.

### 6.4 Filter

- Teks: substring case-insensitive pada judul, deskripsi, atau PIC.
- Hari: chip tanggal otomatis muncul bila item mencakup lebih dari satu tanggal.
- Hitungan: `Menampilkan X dari Y item`.

### 6.5 Kunci kegiatan (`isLocked` / status `selesai`)

Bila `event.isLocked === true` **atau** `event.status === 'selesai'`:

- semua form (Overview, Rundown, Tim, Presensi, Keuangan, Arsip) nonaktif;
- tombol tambah/edit/hapus/duplikat dan drag & drop nonaktif;
- kiosk registrasi nonaktif;
- filter, baca data, ekspor, dan cetak tetap boleh.

Tombol **Buka Kunci** melepas `isLocked` dan (bila terkunci karena status) mengembalikan
status `selesai` → `berjalan`.

### 6.6 Kompresi media

Setiap gambar yang diunggah (foto kegiatan, nota SPJ, logo, tanda tangan) diproses
`browser-image-compression` (`maxSizeMB: 0.3`, `maxWidthOrHeight: 1280`; logo 0.15 MB/512 px)
sebelum disimpan sebagai `Blob` ke IndexedDB. Bila kompresi gagal, file asli dipakai agar
unggahan tidak hilang.

### 6.7 Keuangan

`jumlah = volume × harga satuan`. Total rencana, total realisasi, dan selisih
(realisasi − rencana) dihitung ulang otomatis dari seluruh baris.

### 6.8 Checklist kesiapan (Overview)

Lima komponen dihitung otomatis dari database kegiatan: detail acara (nama+tanggal+lokasi),
rundown (≥1 item), panitia (≥1 orang), RAB (≥1 baris), dokumentasi (≥1 foto). Progress bar
menampilkan persentase.

---

## 7. Tab workspace

| Tab | Komponen | Fitur |
| --- | --- | --- |
| 1. Overview | `TabOverview` | form detail lengkap + status, checklist kesiapan otomatis |
| 2. Rundown | `TabRundown` | #itemForm, #itemList, #timeline, anti-overlap, undo/redo, drag & drop, shortcut, PIC dari panitia, logistik, filter multi-hari |
| 3. Tim | `TabCommittee` | CRUD panitia (peran, NIP/kontak, tugas, status tugas), progres to-do |
| 4. Presensi | `TabAttendance` | tabel hadir, input manual, kiosk fullscreen + tanda tangan canvas, ekspor CSV |
| 5. Keuangan | `TabFinance` | RAB vs realisasi, total otomatis, unggah nota terkompresi |
| 6. Arsip & Cetak | `TabArchivePrint` | galeri foto, arsip berkas, Excel 3 sheet, cetak paket laporan, ekspor .json/.zip |

**Kiosk registrasi:** peserta mengisi nama, instansi/jabatan, lalu tanda tangan di
`<canvas>`. Tanda tangan disimpan sebagai PNG Blob di `mediaFiles` (kategori `tanda_tangan`)
dan id-nya dirujuk baris `attendances`. Mode fullscreen dicoba via `requestFullscreen()`
(dengan fallback overlay penuh).

---

## 8. Backup & restore ZIP

### 8.1 Ekspor penuh (`exportFullBackupZip`)

1. Baca ketujuh tabel Dexie.
2. Tulis `database.json` (metadata media tanpa Blob) ke ZIP.
3. Iterasi `mediaFiles` → simpan Blob asli ke `media/<id>_<nama file>`.
4. Unduh sebagai `backup-kegiatan-YYYY-MM-DD.zip`.

### 8.2 Restore (`importFullBackupZip(file, mode)`)

1. `JSZip.loadAsync` membaca ZIP → wajib ada `database.json` dengan array `events`.
2. Setiap file di `media/` dikembalikan menjadi `Blob` (mime dari metadata) dan digabung ke baris media.
3. Dalam satu transaksi Dexie:
   - mode **`merge`** (default): `bulkPut` (id sama ditimpa, sisanya ditambahkan);
   - mode **`replace`**: semua tabel `clear()` dulu (berkonfirmasi di UI).
4. Mengembalikan `{ events, items, media, mode }` untuk pesan sukses.

### 8.3 Paket per kegiatan (Tab 6)

- `.json` — data kegiatan (event, item, panitia, presensi, anggaran, metadata media).
- `.zip` — data yang sama + folder `media/` berisi seluruh berkas biner kegiatan.

> Catatan implementasi: JSZip dioperasikan dengan `uint8array`/`arrayBuffer` eksplisit
> (bukan `type: 'blob'`), lalu Blob dibentuk sendiri. Lebih portabel di browser maupun jsdom.

---

## 9. Ekspor Excel

Library **xlsx-js-style** dimuat dari CDN (`index.html`, global `XLSX`). Bila belum termuat,
UI menampilkan pesan error dan tidak crash.

### 9.1 Per kegiatan (`exportEventWorkbook`, Tab 6) → `laporan-kegiatan.xlsx`

Tiga sheet, masing-masing dengan blok judul 3 baris (merge), header tabel di baris 5,
data mulai baris 6, zebra, border, autofilter, lebar kolom:

- **Rundown** — No, Judul, Mulai, Selesai, Durasi (menit), PIC, Logistik, Deskripsi;
  kolom waktu berupa **serial datetime Excel** dengan format `yyyy-mm-dd hh:mm`.
- **Presensi** — No, Nama, Instansi/Jabatan, Waktu Absen, Metode, Tanda Tangan.
- **Keuangan** — RAB vs realisasi per baris + baris **TOTAL** (tebal, fill biru muda);
  kolom rupiah berformat `"Rp"#,##0`.

### 9.2 Rekap (`exportRecapWorkbook`, `/laporan`) → `rekap-kegiatan.xlsx`

- **Rekap Kegiatan** — per kegiatan: item, hadir, panitia, RAB, realisasi, selisih + baris TOTAL.
- **Rekap Bulanan** — per bulan: jumlah kegiatan, RAB, realisasi, selisih.

Serial Excel dihitung dari string mentah (bukan `Date` lokal) agar bebas timezone:

```js
serial = Date.UTC(y, m - 1, d, hh, mm) / 86400000 + 25569;
```

---

## 10. Cetak

Terdapat dua jalur cetak:

1. **Mode klasik** (`/legacy`): tombol 🖨 memanggil `window.print()`; `@media print` global
   menyembunyikan kontrol interaktif dan hanya menyisakan judul, ringkasan, item, timeline.
2. **Paket laporan** (Tab 6): tombol *Cetak Paket Laporan* membuka `PrintPreview` (portal ke
   `<body>`) berisi Sampul **Kop Instansi** (logo, nama, alamat), identitas kegiatan, ringkasan,
   rundown, rekap keuangan, daftar hadir bertanda tangan, lampiran foto 2 kolom, dan blok
   tanda tangan pejabat. Saat pratinjau aktif, `document.body` diberi class `print-mode`;
   `@media print` di `index.css` menyembunyikan `#root` dan hanya mencetak `.print-portal`
   (A4, margin 14 mm). Tombol *Cetak / Simpan PDF* memanggil `window.print()`.

---

## 11. Migrasi data lama

1. Saat aplikasi dibuka, `migrateLegacyIfNeeded()` memeriksa `localStorage['agenda-acara:v1']`.
2. Bila ada dan belum pernah dimigrasikan, data menjadi **satu kegiatan pertama** di
   IndexedDB (item diberi `urutan`, status `draft`), lalu flag
   `agenda-acara:migrated-to-indexeddb` diset.
3. Data lama **tidak dihapus** dari localStorage.
4. Tombol **Impor JSON Lama** (Dashboard) memakai `importLegacyJson(data)` untuk format
   `{ nama, tanggal, lokasi, jamBuka, deskripsi, items }` → kegiatan baru.
5. Di lingkungan tanpa IndexedDB (jsdom), migrasi langsung dilewati dengan aman.

---

## 12. Shortcut keyboard

Berlaku di Tab Rundown (dan mode klasik):

| Tombol | Aksi |
| --- | --- |
| `Ctrl+Z` / `Cmd+Z` | Undo (diabaikan saat mengetik di input/textarea) |
| `Ctrl+Shift+Z` / `Ctrl+Y` | Redo |
| `↑` / `↓` | Geser item aktif ke atas/bawah |
| `Enter` | Submit form item (saat fokus bukan di input) |
| `B` | Batalkan mode edit |

Item "aktif" ditetapkan saat pointer masuk atau baris diklik. Di mode klasik, kombinasi
`Ctrl+Z`/`Ctrl+Y` diproses **sebelum** guard input (lihat test regresi); di Tab Rundown baru
undo/redo diabaikan saat fokus berada di input agar undo ketikan tetap native.

---

## 13. Aksesibilitas

- `#messages` memakai `aria-live="polite"`; `#itemList` punya `aria-label`.
- Semua `<label htmlFor>` terhubung ke input; tombol ikon punya `title` + `aria-label`.
- Tab workspace memakai `aria-current="page"`; grup filter hari punya `aria-label`.
- Fokus terlihat (`:focus-visible`), dan `prefers-reduced-motion` dihormati.
- Kiosk memakai input besar yang ramah layar sentuh.

---

## 14. Kontrak DOM mode klasik

Suite regresi menguji `/legacy`, sehingga `LegacyWorkspace` wajib menyediakan:

| Selektor | Kehadiran |
| --- | --- |
| `#itemList .item` + `data-id` | tiap baris item |
| `.item-time` | teks waktu baris |
| `#messages[aria-live="polite"] .msg` | pesan |
| `#timeline .timeline-block` | blok timeline |
| `#btnTheme` `#btnSample` `#btnReset` `#btnPrint` `#btnExport` `#btnExportCsv` `#btnExportExcel` `#btnImport` `#fileImport` | tombol aksi |
| `#itemForm` `#itemSubmitBtn` `#btnCancelItem` | form item |
| `#itemSubmitBtn` text | **persis** `Tambahkan Item` / `Simpan Perubahan` (tanpa emoji) |
| `#eventForm` `#eventNama` `#eventTanggal` `#eventLokasi` `#eventJamBuka` `#eventDeskripsi` | form acara |
| `#eventSummary .summary-card` | ringkasan |
| `#itemFilter` `#itemCount` | filter & `Menampilkan X dari Y item` |
| `.mini.up` `.mini.down` `.mini.dup` `.mini.edit` `.mini.del` | aksi baris |

Tab Rundown baru juga memakai id yang sama (`#itemForm`, `#itemList`, `#timeline`,
`#messages`, `#itemFilter`, `#itemCount`, `.mini.*`) demi konsistensi, tetapi suite regresi
tetap menguji mode klasik di `/legacy`.

---

## 15. Testing

Test berjalan di **jsdom**. Bundle esbuild dari `tests/test-entry.jsx` (merender `<App/>`)
dieksekusi di dalam `index.html` via `window.eval(bundle)`.

- Suite mode klasik memuat URL `http://localhost/legacy`.
- Suite workspace memuat `http://localhost/dashboard` dengan **`fake-indexeddb`** disuntikkan
  ke `window` (IndexedDB sungguhan di memori), dan stub `HTMLCanvasElement.getContext = () => null`
  (jsdom tanpa paket canvas).
- `setVal` memakai *native value setter* + event `input` (React controlled input).
- Aksi diikuti `await sleep(...)` karena update state React async.
- `window.confirm` di-stub `true`; `URL.createObjectURL` & `HTMLAnchorElement.click`
  di-stub untuk ekspor.
- File import/restore didefinisikan lewat `Object.defineProperty(input, 'files', …)`.
- JSZip di dalam bundle memilih polyfill `setImmediate` yang tidak berjalan di jsdom, jadi
  test memasang shim `setImmediate = setTimeout(fn, 0)` setelah bundle dievaluasi.

| File | Check | Cakupan |
| --- | --- | --- |
| `tests/test.cjs` | 35 | mode klasik: tema, contoh, overlap, tambah/edit/hapus, form acara, duplikat, filter, ekspor JSON/CSV/Excel, impor |
| `tests/test-drag.cjs` | 6 | drag & drop |
| `tests/test-undo.cjs` | 7 | undo/redo `Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+Y` |
| `tests/test-shortcuts.cjs` | 9 | aria, timeline, `ArrowDown`, `Enter`, `b` |
| `tests/test-workspace.cjs` | 49 | Dashboard, buat kegiatan, rundown Dexie, undo/redo, filter hari, 6 tab (Overview, Rundown, Tim, Presensi/Kiosk, Keuangan, Arsip/Cetak), kunci menyeluruh, rekap laporan, pengaturan instansi, backup ZIP, restore ZIP |
| **Total** | **106** | **semua lulus** |

```bash
cd "/home/nycto_code/Documents/Project/Agenda Acara"
npm test    # = npm run test:build && node tests/run-all.cjs
```

> Bundle test **harus dibangun ulang** setiap `src/` berubah — selalu pakai `npm test`,
> bukan `node tests/*.cjs` langsung.

---

## 16. Perintah dev / build / preview

```bash
cd "/home/nycto_code/Documents/Project/Agenda Acara"
npm install        # sekali saja
npm run dev        # dev server → http://localhost:5173
npm run build      # hasil produksi di dist/
npm run preview    # sajikan dist/ secara lokal
npm test           # bundle test + jalankan 106 check jsdom
```

Build produksi dipecah per vendor (`manualChunks`): `vendor-react` ±180 kB,
`vendor-media` (JSZip + kompresi gambar) ±150 kB, `vendor-db` (Dexie) ±100 kB,
`vendor-icons` ±15 kB, plus kode aplikasi ±166 kB (sebelum gzip). Tidak ada peringatan
ukuran chunk.

---

## 17. Keterbatasan dan rencana pengembangan

**Keterbatasan saat ini**

1. Ekspor Excel bergantung pada CDN `xlsx-js-style` (butuh internet saat pertama memuat).
2. **Freeze pane** Excel tidak didukung library; diganti autofilter pada header.
3. Data hanya pada browser/perangkat ini (IndexedDB) — wajib backup ZIP rutin; tidak ada sinkronisasi antar perangkat.
4. Cetak paket laporan bergantung pada implementasi print browser (disarankan Chrome/Edge, simpan sebagai PDF).
5. Tanda tangan kiosk memerlukan canvas browser sungguhan (test jsdom melewati bagian gambar).
6. Mode klasik masih menyimpan single-event di `localStorage` (terbatas ±5 MB).
7. Undo/redo rundown bersifat per sesi tab (tidak tersimpan permanen).

**Rencana pengembangan**

- Ekspor PDF langsung (tanpa dialog cetak browser).
- Sinkronisasi antar perangkat via file backup/SDK opsional (tetap zero-backend default).
- Penomoran surat & templat laporan instansi.
- Lampiran foto dengan penataan/urut kustom di paket cetak.

---

## 18. Riwayat perubahan

| Versi | Perubahan |
| --- | --- |
| 0.1.0 | Versi awal aplikasi (single-event, vanilla). |
| — | Rebuild ke **React 18 + Tailwind v4 + Vite**, mempertahankan kontrak DOM lama. |
| — | Perbaikan typo `jamBupa` → `jamBuka`; undo/redo via `commit()`; UI dirapikan; Excel bergaya (xlsx-js-style). |
| 2.0.0 | Rekonstruksi arsitektur ke **multi-kegiatan local-first**: Router 2 lapisan, Dashboard/Direktori/Workspace, Tab Overview, Tim, Presensi + Kiosk tanda tangan, Keuangan RAB/SPJ, Arsip & Cetak, Laporan rekap, Backup/Restore ZIP penuh + Kop Instansi. Penyimpanan pindah ke **IndexedDB (Dexie)** dengan migrasi otomatis dari `localStorage`. Mode klasik dipertahankan di `/legacy`. Suite test: **106/106 lulus**. |
