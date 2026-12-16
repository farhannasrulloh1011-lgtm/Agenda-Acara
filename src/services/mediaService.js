// src/services/mediaService.js — kompresi gambar & penyimpanan Blob di IndexedDB
// Guardrail blueprint #4: setiap gambar dikompresi di sisi klien (maks ~300 KB,
// lebar/tinggi maks 1280px) sebelum disimpan ke tabel mediaFiles.
import imageCompression from 'browser-image-compression';
import { db, hasIndexedDB, newId } from '../db/database';

export const MAX_IMAGE_MB = 0.3;
export const MAX_IMAGE_DIMENSION = 1280;

/**
 * Kompres file gambar. Bila kompresi gagal (format aneh / browser lama),
 * file asli dikembalikan agar unggahan tidak hilang.
 */
export async function compressImage(file, options = {}) {
  const opts = {
    maxSizeMB: MAX_IMAGE_MB,
    maxWidthOrHeight: MAX_IMAGE_DIMENSION,
    useWebWorker: true,
    initialQuality: 0.8,
    ...options,
  };
  try {
    return await imageCompression(file, opts);
  } catch (e) {
    return file;
  }
}

/** Simpan satu Blob/File ke tabel mediaFiles. Mengembalikan baris yang tersimpan. */
export async function saveMediaBlob({
  eventId,
  refId = '',
  category,
  fileName,
  mimeType,
  blob,
  caption = '',
}) {
  if (!hasIndexedDB() || !eventId || !blob) return null;
  const row = {
    id: newId('md'),
    eventId,
    refId,
    category,
    fileName: fileName || 'file',
    mimeType: mimeType || blob.type || 'application/octet-stream',
    blob,
    caption,
    createdAt: Date.now(),
  };
  await db.mediaFiles.put(row);
  return row;
}

/** Kompres lalu simpan file gambar (foto kegiatan, nota SPJ, tanda tangan). */
export async function saveImageFile({ eventId, refId = '', category, file, caption = '' }) {
  const compressed = await compressImage(file);
  return saveMediaBlob({
    eventId,
    refId,
    category,
    fileName: file.name || 'gambar.jpg',
    mimeType: compressed.type || file.type || 'image/jpeg',
    blob: compressed,
    caption,
  });
}

/** Simpan tanda tangan dari canvas (dataURL) sebagai Blob di mediaFiles. */
export async function saveSignature({ eventId, refId = '', dataUrl, caption = '' }) {
  if (!dataUrl) return null;
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return saveMediaBlob({
    eventId,
    refId,
    category: 'tanda_tangan',
    fileName: 'tanda-tangan.png',
    mimeType: blob.type || 'image/png',
    blob,
    caption,
  });
}

/** Ambil satu media berdasarkan id. */
export async function getMedia(id) {
  if (!hasIndexedDB() || !id) return null;
  return (await db.mediaFiles.get(id)) || null;
}

/** Hapus satu media. */
export async function deleteMedia(id) {
  if (!hasIndexedDB() || !id) return;
  await db.mediaFiles.delete(id);
}
