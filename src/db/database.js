// src/db/database.js — konfigurasi database lokal Dexie.js (IndexedDB)
// Blueprint: BLUEPRINT_REKONSTRUKSI.md bagian 3 (Skema Database Lokal)
import Dexie from 'dexie';

export const db = new Dexie('AgendaKegiatanParipurnaDB');

db.version(1).stores({
  // 1. Pengaturan global & kop instansi (key-value)
  settings: 'key',

  // 2. Master kegiatan (evolusi objek 'acara' lama)
  events: 'id, nama, tanggal, status, isLocked, updatedAt',

  // 3. Item rundown agenda (evolusi array 'items' lama)
  agendaItems: 'id, eventId, mulai, selesai, urutan',

  // 4. Kepanitiaan & tugas
  committees: 'id, eventId, nama, peranPanitia',

  // 5. Presensi peserta
  attendances: 'id, eventId, namaPeserta, waktuAbsen',

  // 6. Anggaran & realisasi SPJ
  budgets: 'id, eventId, kategori',

  // 7. Media biner (foto kegiatan, nota SPJ, tanda tangan, PDF)
  mediaFiles: 'id, eventId, refId, category, createdAt',
});

/** IndexedDB tidak tersedia (jsdom / browser lama / mode privat ketat). */
export function hasIndexedDB() {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch (e) {
    return false;
  }
}

/** ID unik dengan prefix, aman untuk lingkungan tanpa crypto.randomUUID. */
export function newId(prefix = 'id') {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}_${crypto.randomUUID()}`;
    }
  } catch (e) {
    /* jatuh ke fallback di bawah */
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}
