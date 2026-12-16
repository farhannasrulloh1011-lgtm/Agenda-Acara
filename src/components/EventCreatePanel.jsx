// src/components/EventCreatePanel.jsx — panel cepat "+ Kegiatan Baru"
// Dipakai di Dashboard dan Direktori Kegiatan.
import { useState } from 'react';
import { createEvent } from '../services/eventService';
import { hasIndexedDB } from '../db/database';

function todayIso() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const emptyForm = () => ({ nama: '', tanggal: todayIso(), tanggalSelesai: '', lokasi: '' });

export default function EventCreatePanel({ open, onClose, onCreated }) {
  const [form, setForm] = useState(emptyForm);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (!form.nama.trim()) {
      setErr('Nama kegiatan wajib diisi.');
      return;
    }
    if (!hasIndexedDB()) {
      setErr('IndexedDB tidak tersedia di browser ini.');
      return;
    }
    setBusy(true);
    try {
      const event = await createEvent({
        nama: form.nama.trim(),
        tanggal: form.tanggal,
        tanggalSelesai: form.tanggalSelesai || form.tanggal,
        lokasi: form.lokasi.trim(),
        status: 'draft',
        isLocked: false,
      });
      setForm(emptyForm());
      setErr('');
      onCreated?.(event);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="card mb-5 grid grid-cols-1 gap-3 border-blue-200 p-4 dark:border-blue-500/30 md:grid-cols-4"
    >
      <div className="md:col-span-2">
        <label htmlFor="newEventNama" className="label">Nama Kegiatan *</label>
        <input
          id="newEventNama"
          autoFocus
          type="text"
          placeholder="Contoh: Seminar Nasional 2027"
          value={form.nama}
          onChange={(e) => setForm({ ...form, nama: e.target.value })}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="newEventTanggal" className="label">Tanggal Mulai</label>
        <input
          id="newEventTanggal"
          type="date"
          value={form.tanggal}
          onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="newEventTanggalSelesai" className="label">Tanggal Selesai</label>
        <input
          id="newEventTanggalSelesai"
          type="date"
          min={form.tanggal || undefined}
          value={form.tanggalSelesai}
          onChange={(e) => setForm({ ...form, tanggalSelesai: e.target.value })}
          className="field"
        />
      </div>
      <div className="md:col-span-2">
        <label htmlFor="newEventLokasi" className="label">Lokasi</label>
        <input
          id="newEventLokasi"
          type="text"
          placeholder="Gedung Serbaguna…"
          value={form.lokasi}
          onChange={(e) => setForm({ ...form, lokasi: e.target.value })}
          className="field"
        />
      </div>
      <div className="flex items-end gap-2 md:col-span-2 md:justify-end">
        <button type="button" onClick={onClose} className="btn btn-soft">Batal</button>
        <button type="submit" id="btnCreateEvent" className="btn btn-primary" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Buat Kegiatan'}
        </button>
      </div>
      {err && (
        <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400 md:col-span-4">
          ⚠️ {err}
        </p>
      )}
    </form>
  );
}
