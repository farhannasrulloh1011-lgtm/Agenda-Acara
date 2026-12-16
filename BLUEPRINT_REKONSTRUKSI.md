# BLUEPRINT REKONSTRUKSI — Webapp Manajemen Kegiatan (Full Local-First Multi-Kegiatan)

> **Dokumen Spesifikasi & Pelacakan Progres untuk AI Coding Agent**  
> **Status Proyek:** Tahap Rekonstruksi Arsitektur (Migrasi dari `localStorage` Single-Event ke **Full Local-First Multi-Event** dengan IndexedDB / `Dexie.js`)  
> **Referensi Lama:** `DOKUMENTASI.md` (React 18 + Tailwind CSS v4 + Vite + `xlsx-js-style`)

---

## 1. Tujuan & Batasan Arsitektur (Agent Guardrails)

Dokumen ini mendefinisikan transformasi aplikasi **Agenda Acara** menjadi **Webapp Kegiatan Paripurna 100% Offline / Local-First** (tanpa backend/server eksternal) menggunakan **React + Tailwind CSS v4 + Dexie.js (IndexedDB) + JSZip + browser-image-compression**.

### Aturan Wajib untuk AI Agent:
1. **100% Tanpa Server (Zero-Backend):** Tidak ada fitur login, autentikasi cloud, atau pemanggilan API eksternal. Seluruh data relasional dan file biner (foto dokumentasi, bukti nota SPJ, tanda tangan digital) disimpan di **IndexedDB** melalui `Dexie.js`.
2. **Pertahankan Logika Inti Lama:** Seluruh fungsi murni di `src/helpers.js` (perhitungan waktu `toTime`, validasi *overlap*, pengurutan item, `Timeline` proporsional, konversi serial datetime Excel, dan `xlsx-js-style`) **TIDAK BOLEH dihapus** dan harus tetap menjadi mesin utama pada Tab Rundown.
3. **Migrasi & Kompatibilitas Data Lama:**
   * Saat aplikasi pertama kali dibuka, sistem otomatis memeriksa kunci `localStorage` lama (`agenda-acara:v1`). Jika ada data lama, sistem menawarkan/memigrasikannya secara otomatis menjadi satu kegiatan pertama di IndexedDB.
   * Sistem tetap mendukung tombol **Impor JSON Lama** (`{ nama, tanggal, lokasi, jamBuka, deskripsi, items }`).
4. **Kompresi Media Wajib:** Setiap gambar yang diunggah (foto dokumentasi maupun foto nota SPJ) **wajib dikompresi di sisi klien** menggunakan `browser-image-compression` (maksimal ~300 KB / lebar 1280px) sebelum disimpan sebagai `Blob` ke IndexedDB agar penyimpanan browser tetap ringan.
5. **Kunci Data Pasca-Selesai:** Jika `event.isLocked === true` (atau `status === 'selesai'`), seluruh form input, tombol tambah/edit/hapus, dan *drag & drop* pada kegiatan tersebut wajib dalam kondisi `disabled` / *read-only* sampai tombol "Buka Kunci" ditekan.

---

## 2. Peta Navigasi & Struktur Menu (2 Lapisan)

Aplikasi dirombak dari *single-page* menjadi struktur *multi-view* menggunakan `react-router-dom` dengan dua lapisan navigasi:

### Lapisan 1: Navigasi Global (Sidebar / Topbar Utama)
Rute tingkat aplikasi (langsung terbuka tanpa halaman login):

| Rute | Nama Menu | Deskripsi & Komponen Utama |
| :--- | :--- | :--- |
| `/dashboard` | **Dashboard** | Kartu KPI (Total Kegiatan, Kegiatan Bulan Ini, Total Anggaran Tercatat), Kalender Lintas Kegiatan, Indikator Kapasitas Storage IndexedDB, dan tombol aksi cepat (`+ Kegiatan Baru`, `Impor JSON Lama`). |
| `/kegiatan` | **Direktori Kegiatan** | Daftar seluruh kegiatan (tampilan Grid Kartu & Tabel), filter berdasarkan status/bulan/tahun, duplikat kegiatan, dan pencarian nama acara. |
| `/laporan` | **Arsip & Rekap** | Rekapitulasi lintas kegiatan (bulanan/tahunan) dengan ekspor Excel gabungan. |
| `/backup` | **Backup & Pengaturan** | **Ekspor Full Backup (`.zip`)** berisi seluruh database JSON + folder gambar asli, **Restore dari `.zip`**, serta pengaturan profil instansi (Kop Surat, Nama Instansi, Pejabat Penandatangan Laporan). |

### Lapisan 2: Workspace Detail Kegiatan (`/kegiatan/:id`)
Ruang kerja terpadu untuk satu kegiatan spesifik. Memiliki **Header Kegiatan** (Judul, Tanggal, Lokasi, *Status Badge*, Tombol **Kunci/Buka Kunci Final**, & Toggle Tema Gelap) serta **6 Tab Menu Fungsional**:

1. **Tab 1: `Overview` (Ringkasan & Konsep Acara)**
   * Evolusi dari `#eventForm` lama: Nama acara, tanggal mulai/selesai, lokasi, jam buka, latar belakang, tujuan, dan deskripsi.
   * **Checklist Kesiapan Otomatis:** Indikator kelengkapan data (Rundown ✓, Panitia ✓, RAB ✓, Dokumentasi ✓).
2. **Tab 2: `Rundown` (Jadwal & Timeline)** — *Inti Aplikasi Lama*
   * Mempertahankan `#itemForm`, `#itemList`, `#timeline`, validasi *anti-overlap*, *undo/redo* (`Ctrl+Z`), *drag & drop*, dan *shortcut keyboard*.
   * **Penambahan Field Item:** `picName` (Penanggung Jawab sesi, dipilih dari daftar panitia kegiatan) dan `kebutuhanLogistik` (teks opsional).
   * **Filter Multi-Hari:** Tab/filter tanggal otomatis jika `tanggalSelesai > tanggal`.
3. **Tab 3: `Tim` (Kepanitiaan & Tugas)**
   * Susunan panitia per kegiatan (`nama`, `jabatanAtauNip`, `peranPanitia` seperti Ketua/Sekretaris/Bendahara/Seksi).
   * Daftar tugas panitia (*to-do list*) beserta status selesai (`isTaskDone`).
4. **Tab 4: `Presensi` (Daftar Hadir & Mode Meja Registrasi)**
   * **Mode Meja Registrasi (Kiosk Fullscreen):** Tampilan layar penuh ramah tablet/laptop untuk diletakkan di meja registrasi acara, di mana peserta mengetik nama, asal instansi/kelas, dan membubuhkan **Tanda Tangan Digital (`<canvas>`)** secara offline.
   * Tabel daftar hadir di workspace + input manual panitia + ekspor daftar hadir.
5. **Tab 5: `Keuangan` (RAB & Realisasi SPJ)**
   * Tabel perbandingan **RAB (Rencana)** vs **Realisasi Belanja** (`volume × hargaSatuan`).
   * Unggah bukti transaksi (foto nota/kuitansi terkompresi) per baris item ke tabel `mediaFiles` IndexedDB.
   * Kalkulasi otomatis total rencana, total realisasi, dan selisih saldo.
6. **Tab 6: `Arsip & Cetak` (Dokumentasi & Pusat Ekspor)**
   * Galeri foto kegiatan (dengan *caption* & kompresi otomatis) serta arsip berkas (PDF undangan, surat tugas, notulensi).
   * **Ekspor Excel Multi-Sheet (`.xlsx`):** Menggunakan `xlsx-js-style` (Sheet 1: `Rundown`, Sheet 2: `Daftar Hadir`, Sheet 3: `RAB & SPJ`).
   * **Cetak Paket Laporan Lengkap:** Tampilan `@media print` terstruktur (Sampul ber-Kop Instansi, Ringkasan, Rundown, Rekap Keuangan, Daftar Hadir bertanda tangan, dan Lampiran Foto 2×2).
   * **Ekspor Paket Kegiatan (`.zip` / `.json`):** Unduh backup per satu kegiatan.

---

## 3. Skema Database Lokal (`Dexie.js` / IndexedDB)

Konfigurasi database lokal di `src/db/database.js`:

```javascript
import Dexie from 'dexie';

export const db = new Dexie('AgendaKegiatanParipurnaDB');

db.version(1).stores({
  // 1. Pengaturan Global & Kop Instansi (key-value)
  settings: 'key',

  // 2. Master Kegiatan (Evolusi objek 'acara' lama)
  events: 'id, nama, tanggal, status, isLocked, updatedAt',

  // 3. Item Rundown Agenda (Evolusi array 'items' lama)
  agendaItems: 'id, eventId, mulai, selesai, urutan',

  // 4. Kepanitiaan & Tugas
  committees: 'id, eventId, nama, peranPanitia',

  // 5. Presensi Peserta
  attendances: 'id, eventId, namaPeserta, waktuAbsen',

  // 6. Anggaran & Realisasi SPJ
  budgets: 'id, eventId, kategori',

  // 7. Penyimpanan Media Biner (Foto Kegiatan, Nota SPJ, Tanda Tangan, PDF)
  // Menyimpan 'blob' langsung di IndexedDB agar performa query tabel teks tetap cepat
  mediaFiles: 'id, eventId, refId, category, createdAt'
});
```

### Rincian Struktur Field per Tabel:
* **`events`**: `{ id, nama, tanggal, tanggalSelesai, lokasi, jamBuka, latarBelakang, tujuan, deskripsi, status ('draft' | 'berjalan' | 'selesai'), isLocked (boolean), createdAt, updatedAt }`
* **`agendaItems`**: `{ id, eventId, judul, deskripsi, mulai ('YYYY-MM-DDTHH:MM'), selesai ('YYYY-MM-DDTHH:MM'), picName, kebutuhanLogistik, urutan }`
* **`committees`**: `{ id, eventId, nama, nipOrKontak, peranPanitia, tugas, isTaskDone (boolean) }`
* **`attendances`**: `{ id, eventId, namaPeserta, instansiAtauJabatan, waktuAbsen, signatureMediaId, metode ('kiosk' | 'manual') }`
* **`budgets`**: `{ id, eventId, kategori, uraianItem, satuan, volRencana, hargaRencana, volRealisasi, hargaRealisasi, nomorKuitansi, tanggalTransaksi, receiptMediaId }`
* **`mediaFiles`**: `{ id, eventId, refId (opsional), category ('foto_kegiatan' | 'dokumen' | 'nota_spj' | 'tanda_tangan'), fileName, mimeType, blob (Blob), caption, createdAt }`
* **`settings`**: `{ key: 'instansi_config', namaInstansi, alamatInstansi, namaPimpinan, nipPimpinan, logoBlob }`

---

## 4. Mekanisme Backup & Restore ZIP (`JSZip`)

Karena data berada 100% di browser pengguna, fitur **Full Backup & Restore** di menu `/backup` adalah pengaman wajib:

1. **Proses Ekspor Backup (`exportFullBackupZip`):**
   * Membaca seluruh isi tabel `settings`, `events`, `agendaItems`, `committees`, `attendances`, `budgets`, dan metadata `mediaFiles`.
   * Menulis file `database.json` ke dalam arsip ZIP.
   * Melakukan iterasi pada `mediaFiles` dan menyimpan setiap `blob` ke folder `media/<id>_<fileName>` di dalam ZIP.
   * Mengunduh file sebagai `backup-kegiatan-YYYY-MM-DD.zip`.
2. **Proses Restore Backup (`importFullBackupZip`):**
   * Membaca `database.json` dari file `.zip` yang dipilih pengguna.
   * Mengembalikan setiap file dari folder `media/` menjadi `Blob` dan menyimpannya kembali ke tabel `mediaFiles` di IndexedDB.
   * Menyediakan opsi **Gabung (Merge)** atau **Timpa Semua (Replace)**.

---

## 5. Roadmap Eksekusi & Pelacakan Progres (Checklist Agent)

> **Instruksi untuk Agent:** Tandai `[x]` setiap kali sub-tugas selesai diimplementasikan dan terverifikasi bebas error (`npm run build`). Jangan melompati fase sebelum fondasi fase sebelumnya stabil.

### Fase 1: Fondasi IndexedDB (`Dexie.js`) & Routing
- [x] **1.1** Pindahkan test suite dari `/tmp/opencode/agenda-test/` ke `./tests/` dan pastikan 57 check awal tetap berjalan. *(✅ `tests/*.cjs` + `tests/test-entry.jsx` + `tests/run-all.cjs`; perintah `npm test` → **57/57 lulus**)*
- [x] **1.2** Instal dependensi baru: `dexie`, `dexie-react-hooks`, `react-router-dom`, `lucide-react`, `jszip`, dan `browser-image-compression`. *(✅ terpasang di `package.json`; `jsdom` ditambahkan sebagai devDependency untuk test)*
- [x] **1.3** Buat skema database lokal `src/db/database.js` dan service migrasi otomatis dari `localStorage` (`agenda-acara:v1`) ke IndexedDB (`src/services/migrationService.js`). *(✅ skema 7 tabel v1; `migrateLegacyIfNeeded()` dipanggil dari `src/main.jsx`, plus `importLegacyJson()` untuk tombol Impor JSON Lama)*
- [x] **1.4** Buat layout shell aplikasi: `src/layouts/MainLayout.jsx` (Sidebar/Topbar Lapisan 1 + Toggle Dark Mode global). *(✅ sidebar desktop + drawer mobile, NavLink `/dashboard` `/kegiatan` `/laporan` `/backup`, `Outlet`, tema via `src/context/ThemeContext.jsx` — pemasangan router & halaman menunggu Fase 2)*

### Fase 2: Halaman Utama & Rekonstruksi Tab Rundown
- [x] **2.1** Bangun `src/pages/Dashboard.jsx` (Kartu KPI, Kalender Lintas Kegiatan, Indikator Storage `navigator.storage.estimate()`, dan tombol `+ Kegiatan Baru` / `Impor JSON Lama`). *(✅ 3 kartu KPI, kalender bulanan bertitik per tanggal kegiatan, bar kapasitas storage, panel cepat `EventCreatePanel`, impor JSON lama → workspace; data live via `src/db/hooks.js`)*
- [x] **2.2** Bangun `src/pages/EventsDirectory.jsx` (Daftar kegiatan Grid/Tabel, filter status/tahun, duplikat, dan hapus kegiatan). *(✅ pencarian nama/lokasi/deskripsi, filter status & tahun, toggle kartu/tabel, duplikat + hapus berkonfirmasi, badge status/terkunci, jumlah item)*
- [x] **2.3** Bangun `src/pages/EventWorkspace.jsx` dengan Header Kegiatan (termasuk tombol **Kunci/Buka Kunci Kegiatan**) dan navigasi **6 Tab**. *(✅ header gradien: nama, status badge, tanggal/lokasi/jam buka, tombol kunci/buka kunci + toggle tema; 6 tab Overview/Rundown/Tim/Presensi/Keuangan/Arsip & Cetak)*
- [x] **2.4** Migrasikan komponen lama (`ItemForm`, `ItemRow`, `Timeline`, `helpers.js`) ke dalam **Tab 2 (`Rundown`)** yang terhubung ke tabel `agendaItems` di Dexie, lengkap dengan *undo/redo* per sesi dan filter multi-hari. *(✅ `src/components/workspace/TabRundown.jsx` memakai `src/components/rundown/*` + `helpers.js`; simpan ke `agendaItems`, anti-overlap, undo/redo (cap 50), drag & drop, shortcut, field `picName` (datalist panitia) & `kebutuhanLogistik`, chip filter per hari; mode terkunci = read-only; smoke test `tests/test-workspace.cjs` 16 check via `fake-indexeddb`)*
- [x] **Verifikasi Fase 2:** `npm run build` bersih + `npm test` → **73/73 lulus** (57 regresi lama + 16 smoke test workspace).

### Fase 3: Pembangunan Modul Paripurna (Tab 1, 3, 4, 5, 6)
- [x] **3.1** Implementasi **Tab 1 (`Overview`)**: Form detail acara lengkap + komponen *Checklist Kesiapan Otomatis*. *(✅ `TabOverview.jsx`: form nama, tanggal mulai/selesai, lokasi, jam buka, latar belakang, tujuan, deskripsi, status → tabel `events`; checklist 5 komponen (detail, rundown, panitia, RAB, dokumentasi) dengan progress bar otomatis)*
- [x] **3.2** Implementasi **Tab 3 (`Tim`)**: Manajemen anggota panitia & daftar tugas (*to-do*). *(✅ `TabCommittee.jsx`: CRUD panitia (nama, NIP/kontak, peran, tugas, `isTaskDone`), ringkasan progres tugas; nama panitia otomatis menjadi datalist PIC di Tab Rundown)*
- [x] **3.3** Implementasi **Tab 4 (`Presensi`)**: Komponen tanda tangan digital (`<canvas>`), tabel daftar hadir, dan **Mode Meja Registrasi (Kiosk Fullscreen)**. *(✅ `TabAttendance.jsx` + `SignaturePad.jsx` + `MediaThumb.jsx`: tabel hadir, input manual panitia, kiosk fullscreen dengan canvas tanda tangan → `mediaFiles` (`tanda_tangan`), ekspor CSV)*
- [x] **3.4** Implementasi **Tab 5 (`Keuangan`)**: Tabel kalkulasi RAB vs Realisasi otomatis + unggah foto nota terkompresi ke `mediaFiles`. *(✅ `TabFinance.jsx`: volume × harga satuan otomatis, total rencana/realisasi/selisih, CRUD anggaran, unggah nota via `mediaService.saveImageFile` (kompresi ~300 KB / 1280px) ke `mediaFiles` kategori `nota_spj`)*
- [x] **3.5** Implementasi **Tab 6 (`Arsip & Cetak`)**: Galeri foto terkompresi + upgrade fungsi ekspor Excel menjadi 3 sheet (`Rundown`, `Presensi`, `Keuangan`) + pembaruan `@media print` dengan Kop Instansi. *(✅ `TabArchivePrint.jsx` + `PrintPreview.jsx` + `exportService.js` + `backupService.js`: galeri foto & arsip berkas, Excel 3 sheet via `xlsx-js-style`, cetak paket laporan ber-Kop Instansi (portal + `@media print` blueprint), ekspor paket kegiatan `.json`/`.zip`. Catatan: kode Excel multi-sheet berada di `exportService.js` karena fungsi Excel lama memang berada di komponen `App`, sementara `helpers.js` tetap menjadi mesin waktu/format.)*
- [x] **Verifikasi Fase 3:** `npm test` → **94/94 lulus** (57 regresi lama + 37 smoke test workspace: Overview, Tim, Presensi/Kiosk, Keuangan, Arsip/Cetak, kunci menyeluruh). `npm run build` sukses; peringatan ukuran chunk (>500 kB) dicatat untuk dipecah pada Fase 4.4.

### Fase 4: Rekap Lintas Kegiatan, Backup ZIP, & Finalisasi
- [x] **4.1** Bangun `src/pages/ReportsArchive.jsx` untuk rekapitulasi kegiatan bulanan/tahunan dan ekspor Excel rekap. *(✅ filter tahun/bulan, KPI periode, rekap per kegiatan + grafik bulanan, `exportRecapWorkbook` → `rekap-kegiatan.xlsx` 2 sheet)*
- [x] **4.2** Bangun `src/pages/BackupSettings.jsx` dengan fitur **Ekspor/Restore Full ZIP (`JSZip`)** dan form pengaturan Kop Instansi. *(✅ `exportFullBackupZip` (7 tabel + folder media/ + database.json) dan `importFullBackupZip` mode Gabung/Timpa; form instansi (nama, alamat, pejabat, NIP, logo terkompresi) + pratinjau kop)*
- [x] **4.3** Pastikan seluruh status `isLocked = true` mengunci semua interaksi edit di seluruh tab. *(✅ audit 6 tab: form & tombol tambah/edit/hapus/duplikat, drag & drop, kiosk, unggah media nonaktif; filter/ekspor/cetak tetap boleh. Diuji otomatis untuk Overview, Rundown, Tim, Presensi, Keuangan, Arsip)*
- [x] **4.4** Jalankan pengujian menyeluruh, pastikan `npm run build` bersih tanpa *warning*, dan perbarui `DOKUMENTASI.md`. *(✅ `npm test` → **106/106 lulus**; `npm run build` bersih tanpa warning berkat `manualChunks` vendor; `DOKUMENTASI.md` ditulis ulang untuk arsitektur paripurna)*

---

## 6. Struktur Folder Target (`src/`)

```text
src/
├── db/
│   └── database.js             # Konfigurasi Dexie.js & tabel IndexedDB
├── context/
│   └── ThemeContext.jsx        # State tema light/dark global
├── services/
│   ├── migrationService.js     # Migrasi otomatis localStorage lama & impor JSON
│   ├── mediaService.js         # Kompresi gambar & simpan/ambil Blob IndexedDB
│   ├── backupService.js        # Ekspor & Restore Full Database + Media ke .ZIP
│   └── exportService.js        # Generator Excel multi-sheet (xlsx-js-style)
├── layouts/
│   └── MainLayout.jsx          # Navigasi Lapisan 1 (Sidebar/Header)
├── pages/
│   ├── Dashboard.jsx
│   ├── EventsDirectory.jsx
│   ├── EventWorkspace.jsx      # Container Lapisan 2 (Header Acara + 6 Tab)
│   ├── ReportsArchive.jsx
│   └── BackupSettings.jsx      # Backup/Restore ZIP & Pengaturan Kop Instansi
├── components/
│   ├── rundown/                # Komponen inti dari versi lama
│   │   ├── ItemForm.jsx
│   │   ├── ItemRow.jsx
│   │   └── Timeline.jsx
│   └── workspace/              # Komponen tab baru
│       ├── TabOverview.jsx
│       ├── TabCommittee.jsx
│       ├── TabAttendance.jsx   # Termasuk modal/mode Kiosk Tanda Tangan
│       ├── TabFinance.jsx
│       └── TabArchivePrint.jsx
├── helpers.js                  # Fungsi murni waktu, validasi, format, & Excel
├── index.css                   # Tailwind v4 + aturan @media print paripurna
└── main.jsx                    # Router & Provider utama
```

---

## 7. Panduan Perintah untuk AI Agent

1. Simpan file ini di root direktori proyek sejajar dengan `DOKUMENTASI.md` (menimpa versi cloud sebelumnya).
2. Instruksikan AI coding agent Anda:
   > *"Baca `DOKUMENTASI.md` dan `BLUEPRINT_REKONSTRUKSI.md` (versi Full Local-First dengan Dexie.js). Mulai kerjakan **Fase 1 (item 1.1 – 1.4)** secara bertahap dan perbarui tanda `[x]` di `BLUEPRINT_REKONSTRUKSI.md` setiap kali sub-tugas selesai."*
