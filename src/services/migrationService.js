// src/services/migrationService.js — migrasi data localStorage lama → IndexedDB (Dexie)
// Skema lama : { nama, tanggal, lokasi, jamBuka, deskripsi, items[] }
// Skema baru : tabel `events` + `agendaItems` (lihat src/db/database.js)
import { db, hasIndexedDB, newId } from '../db/database';

export const LEGACY_STORAGE_KEY = 'agenda-acara:v1';
export const MIGRATED_FLAG_KEY = 'agenda-acara:migrated-to-indexeddb';

/** Baca data lama dari localStorage. Null bila tidak ada / rusak. */
export function readLegacyData() {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) return null;
    return data;
  } catch (e) {
    return null;
  }
}

/**
 * Konversi objek skema lama menjadi satu kegiatan + daftar item rundown.
 * Dipakai oleh: migrasi otomatis & tombol "Impor JSON Lama".
 */
export function legacyToEvent(data, eventId = newId('ev')) {
  const now = Date.now();
  const event = {
    id: eventId,
    nama: (data.nama || 'Kegiatan Tanpa Nama').trim(),
    tanggal: data.tanggal || '',
    tanggalSelesai: data.tanggalSelesai || data.tanggal || '',
    lokasi: data.lokasi || '',
    jamBuka: data.jamBuka || '',
    latarBelakang: data.latarBelakang || '',
    tujuan: data.tujuan || '',
    deskripsi: data.deskripsi || '',
    status: 'draft',
    isLocked: false,
    createdAt: now,
    updatedAt: now,
  };

  const items = data.items.map((it, i) => ({
    id: (it && it.id) || newId('it'),
    eventId,
    judul: (it && it.judul) || '',
    deskripsi: (it && it.deskripsi) || '',
    // format konsisten 'YYYY-MM-DDTHH:MM' agar kompatibel helpers.js
    mulai: (it && it.mulai) || '',
    selesai: (it && it.selesai) || '',
    picName: '',
    kebutuhanLogistik: '',
    urutan: i,
  }));

  return { event, items };
}

/**
 * Impor satu file JSON skema lama menjadi kegiatan baru.
 * @returns {Promise<{eventId: string, itemCount: number}|null>}
 */
export async function importLegacyJson(data) {
  if (!hasIndexedDB() || !data || typeof data !== 'object' || !Array.isArray(data.items)) {
    return null;
  }
  const { event, items } = legacyToEvent(data);
  await db.transaction('rw', db.events, db.agendaItems, async () => {
    await db.events.put(event);
    await db.agendaItems.bulkPut(items);
  });
  return { eventId: event.id, itemCount: items.length };
}

/**
 * Migrasi otomatis saat aplikasi pertama dibuka:
 * bila ada data di kunci `agenda-acara:v1` dan belum pernah dimigrasikan,
 * salin menjadi satu kegiatan pertama di IndexedDB.
 *
 * Aman dipanggil di lingkungan tanpa IndexedDB (jsdom) — langsung `false`.
 *
 * @returns {Promise<string|null>} id kegiatan hasil migrasi, atau null
 */
export async function migrateLegacyIfNeeded() {
  if (!hasIndexedDB()) return null;
  try {
    if (localStorage.getItem(MIGRATED_FLAG_KEY) === '1') return null;
    const legacy = readLegacyData();
    if (!legacy) {
      localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      return null;
    }

    const { event, items } = legacyToEvent(legacy);
    const already = await db.events.where('nama').equals(event.nama).count();
    if (already > 0) {
      // sudah pernah masuk (mis. lewat impor manual) — cukup tandai
      localStorage.setItem(MIGRATED_FLAG_KEY, '1');
      return null;
    }

    await db.transaction('rw', db.events, db.agendaItems, async () => {
      await db.events.put(event);
      await db.agendaItems.bulkPut(items);
    });
    localStorage.setItem(MIGRATED_FLAG_KEY, '1');
    return event.id;
  } catch (e) {
    console.warn('[migration] gagal memigrasikan data lama:', e);
    return null;
  }
}
