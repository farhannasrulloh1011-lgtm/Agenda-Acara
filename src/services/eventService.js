// src/services/eventService.js — CRUD kegiatan & item rundown di IndexedDB (Dexie)
// Menjadi pengganti localStorage pada versi single-event.
// Semua fungsi aman dipanggil walau IndexedDB tidak tersedia (fallback diam).
import { db, hasIndexedDB, newId } from '../db/database';

/** Objek kegiatan kosong dengan seluruh field bawaan. */
export function blankEvent(patch = {}) {
  const now = Date.now();
  return {
    id: newId('ev'),
    nama: '',
    tanggal: '',
    tanggalSelesai: '',
    lokasi: '',
    jamBuka: '',
    latarBelakang: '',
    tujuan: '',
    deskripsi: '',
    status: 'draft',
    isLocked: false,
    createdAt: now,
    updatedAt: now,
    ...patch,
  };
}

/* ---------- Events ---------- */

export async function getEvent(id) {
  if (!hasIndexedDB() || !id) return null;
  try {
    return (await db.events.get(id)) || null;
  } catch (e) {
    return null;
  }
}

export async function listEvents() {
  if (!hasIndexedDB()) return [];
  try {
    return await db.events.orderBy('tanggal').reverse().toArray();
  } catch (e) {
    return [];
  }
}

export async function createEvent(patch = {}) {
  const event = blankEvent(patch);
  if (!hasIndexedDB()) return event;
  await db.events.put(event);
  return event;
}

export async function updateEvent(id, patch) {
  if (!hasIndexedDB() || !id) return;
  await db.events.update(id, { ...patch, updatedAt: Date.now() });
}

export async function deleteEvent(id) {
  if (!hasIndexedDB() || !id) return;
  await db.transaction('rw', db.events, db.agendaItems, async () => {
    await db.agendaItems.where('eventId').equals(id).delete();
    await db.events.delete(id);
  });
}

/** Duplikat kegiatan beserta seluruh item rundownnya. */
export async function duplicateEvent(id) {
  const source = await getEvent(id);
  if (!source) return null;
  const items = await getItems(id);
  const copy = blankEvent({
    ...source,
    id: newId('ev'),
    nama: `${source.nama || 'Kegiatan'} (Salinan)`,
    status: 'draft',
    isLocked: false,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  await db.transaction('rw', db.events, db.agendaItems, async () => {
    await db.events.put(copy);
    await db.agendaItems.bulkPut(
      items.map((it, i) => ({ ...it, id: newId('it'), eventId: copy.id, urutan: i }))
    );
  });
  return copy;
}

/* ---------- Agenda items ---------- */

export async function getItems(eventId) {
  if (!hasIndexedDB() || !eventId) return [];
  try {
    const rows = await db.agendaItems.where('eventId').equals(eventId).toArray();
    return rows.sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  } catch (e) {
    return [];
  }
}

/** Timpa seluruh item satu kegiatan dengan daftar `items` (urutan = indeks). */
export async function saveItems(eventId, items) {
  if (!hasIndexedDB() || !eventId) return;
  await db.transaction('rw', db.agendaItems, async () => {
    await db.agendaItems.where('eventId').equals(eventId).delete();
    if (items.length) {
      await db.agendaItems.bulkPut(
        items.map((it, i) => ({ ...it, id: it.id || newId('it'), eventId, urutan: i }))
      );
    }
  });
}

/* ---------- Kegiatan lain ---------- */

export async function countItems(eventId) {
  if (!hasIndexedDB() || !eventId) return 0;
  return db.agendaItems.where('eventId').equals(eventId).count();
}

export async function listBudgets(eventId) {
  if (!hasIndexedDB() || !eventId) return [];
  try {
    return await db.budgets.where('eventId').equals(eventId).toArray();
  } catch (e) {
    return [];
  }
}

export async function listAllBudgets() {
  if (!hasIndexedDB()) return [];
  try {
    return await db.budgets.toArray();
  } catch (e) {
    return [];
  }
}

/* ---------- CRUD generik untuk tabel pendukung ---------- */
// Dipakai komponen Tab Tim/Presensi/Keuangan dan pengaturan.
export async function putRecord(table, record) {
  if (!hasIndexedDB()) return null;
  await db.table(table).put(record);
  return record;
}

export async function removeRecord(table, id) {
  if (!hasIndexedDB() || !id) return;
  await db.table(table).delete(id);
}
