// src/services/backupService.js — paket kegiatan (.json / .zip) via JSZip
// Fase 3.5: ekspor satu kegiatan. Fase 4.2 akan menambah backup/restore
// seluruh database dari menu Backup & Pengaturan.
import JSZip from 'jszip';
import { db, hasIndexedDB } from '../db/database';
import { downloadBlob } from '../helpers';

/** Seluruh tabel database lokal (untuk backup/restore penuh). */
export const ALL_TABLES = ['settings', 'events', 'agendaItems', 'committees', 'attendances', 'budgets', 'mediaFiles'];

/** Cap tanggal untuk nama file: 2026-12-15. */
export function todayStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function slug(text) {
  return (
    String(text || 'kegiatan')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'kegiatan'
  );
}

function safeFileName(name) {
  return String(name || 'file').replace(/[\\/:*?"<>|]+/g, '_');
}

/**
 * Kumpulkan seluruh data satu kegiatan.
 * `database` = data siap-JSON (tanpa Blob) untuk database.json;
 * `media` = baris media lengkap (dengan Blob) untuk folder media/.
 */
export async function collectEventPackage(eventId) {
  const [event, items, committees, attendances, budgets, media] = await Promise.all([
    db.events.get(eventId),
    db.agendaItems.where('eventId').equals(eventId).toArray(),
    db.committees.where('eventId').equals(eventId).toArray(),
    db.attendances.where('eventId').equals(eventId).toArray(),
    db.budgets.where('eventId').equals(eventId).toArray(),
    db.mediaFiles.where('eventId').equals(eventId).toArray(),
  ]);

  const mediaMeta = media.map(({ blob, ...meta }) => meta);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    database: {
      events: event ? [event] : [],
      agendaItems: items,
      committees,
      attendances,
      budgets,
      mediaFiles: mediaMeta,
    },
    media,
  };
}

/** Ekspor paket kegiatan sebagai satu file JSON (tanpa file media). */
export async function exportEventPackageJson(eventId) {
  if (!hasIndexedDB()) return false;
  const pack = await collectEventPackage(eventId);
  const data = { ...pack.database, version: pack.version, exportedAt: pack.exportedAt };
  const name = pack.database.events[0]?.nama;
  downloadBlob(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    `kegiatan-${slug(name)}-${todayStamp()}.json`
  );
  return true;
}

/** Ekspor paket kegiatan sebagai ZIP: database.json + folder media/. */
export async function exportEventPackageZip(eventId) {
  if (!hasIndexedDB()) return false;
  const pack = await collectEventPackage(eventId);
  const name = pack.database.events[0]?.nama;

  const zip = new JSZip();
  zip.file(
    'database.json',
    JSON.stringify({ version: pack.version, exportedAt: pack.exportedAt, ...pack.database }, null, 2)
  );

  if (pack.media.length) {
    const folder = zip.folder('media');
    pack.media.forEach((m) => {
      if (!m.blob) return;
      folder.file(`${m.id}_${safeFileName(m.fileName)}`, m.blob);
    });
  }

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  downloadBlob(new Blob([bytes], { type: 'application/zip' }), `kegiatan-${slug(name)}-${todayStamp()}.zip`);
  return true;
}

/* ================= Backup & Restore penuh (Fase 4.2) ================= */

/**
 * Ekspor SELURUH database (7 tabel) + seluruh file media ke satu ZIP:
 * `database.json` + folder `media/<id>_<nama file>`.
 */
export async function exportFullBackupZip() {
  if (!hasIndexedDB()) return false;

  const data = {};
  for (const t of ALL_TABLES) {
    data[t] = await db.table(t).toArray();
  }
  const media = data.mediaFiles || [];
  data.mediaFiles = media.map(({ blob, ...meta }) => meta);

  const zip = new JSZip();
  zip.file(
    'database.json',
    JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), database: data }, null, 2)
  );
  if (media.length) {
    const folder = zip.folder('media');
    media.forEach((m) => {
      if (m.blob) folder.file(`${m.id}_${safeFileName(m.fileName)}`, m.blob);
    });
  }

  const bytes = await zip.generateAsync({ type: 'uint8array' });
  downloadBlob(new Blob([bytes], { type: 'application/zip' }), `backup-kegiatan-${todayStamp()}.zip`);
  return true;
}

/**
 * Restore dari ZIP backup penuh.
 * @param {File|Blob} file
 * @param {'merge'|'replace'} mode
 * @returns {Promise<{events:number, items:number, media:number, mode:string}|null>}
 */
export async function importFullBackupZip(file, mode = 'merge') {
  if (!hasIndexedDB() || !file) return null;

  const buffer = typeof file.arrayBuffer === 'function' ? await file.arrayBuffer() : file;
  const zip = await JSZip.loadAsync(buffer);
  const entry = zip.file('database.json');
  if (!entry) throw new Error('database.json tidak ditemukan di dalam ZIP.');
  const parsed = JSON.parse(await entry.async('string'));
  const data = parsed.database || parsed; // toleran terhadap format lama
  if (!data || typeof data !== 'object' || !Array.isArray(data.events)) {
    throw new Error('Isi database.json tidak valid.');
  }

  // kembalikan file media dari folder media/ menjadi Blob
  const mediaMeta = Array.isArray(data.mediaFiles) ? data.mediaFiles : [];
  const mediaRows = [];
  for (const meta of mediaMeta) {
    const f = zip.file(`media/${meta.id}_${safeFileName(meta.fileName)}`);
    if (!f) continue;
    const raw = await f.async('uint8array');
    mediaRows.push({
      ...meta,
      blob: new Blob([raw], { type: meta.mimeType || 'application/octet-stream' }),
    });
  }

  const payload = { ...data, mediaFiles: mediaRows };

  await db.transaction(
    'rw',
    ALL_TABLES.map((t) => db.table(t)),
    async () => {
      for (const t of ALL_TABLES) {
        if (mode === 'replace') await db.table(t).clear();
        const rows = Array.isArray(payload[t]) ? payload[t] : [];
        if (rows.length) await db.table(t).bulkPut(rows);
      }
    }
  );

  return {
    events: (payload.events || []).length,
    items: (payload.agendaItems || []).length,
    media: mediaRows.length,
    mode,
  };
}
