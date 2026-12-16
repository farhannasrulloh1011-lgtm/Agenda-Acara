// src/components/workspace/TabOverview.jsx — Tab 1: Ringkasan & Konsep Acara
// Blueprint 3.1: form detail acara lengkap + Checklist Kesiapan Otomatis.
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Save } from 'lucide-react';
import { useAgendaItems, useBudgets, useCommittees, useMediaFiles } from '../../db/hooks';
import { updateEvent } from '../../services/eventService';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'berjalan', label: 'Berjalan' },
  { value: 'selesai', label: 'Selesai (mengunci kegiatan)' },
];

function formFrom(event) {
  return {
    nama: event.nama || '',
    tanggal: event.tanggal || '',
    tanggalSelesai: event.tanggalSelesai || '',
    lokasi: event.lokasi || '',
    jamBuka: event.jamBuka || '',
    latarBelakang: event.latarBelakang || '',
    tujuan: event.tujuan || '',
    deskripsi: event.deskripsi || '',
    status: event.status || 'draft',
  };
}

export default function TabOverview({ event, locked = false }) {
  const [form, setForm] = useState(() => formFrom(event));
  const [msg, setMsg] = useState(null);

  const { items } = useAgendaItems(event.id);
  const committees = useCommittees(event.id);
  const budgets = useBudgets(event.id);
  const media = useMediaFiles(event.id);

  useEffect(() => {
    setForm(formFrom(event));
    // reset hanya saat pindah kegiatan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  const checklist = useMemo(() => {
    const foto = media.filter((m) => m.category === 'foto_kegiatan').length;
    return [
      { key: 'detail', label: 'Detail acara', hint: 'nama, tanggal, lokasi', ok: !!(event.nama && event.tanggal && event.lokasi) },
      { key: 'rundown', label: 'Rundown agenda', hint: `${items.length} item`, ok: items.length > 0 },
      { key: 'panitia', label: 'Susunan panitia', hint: `${committees.length} orang`, ok: committees.length > 0 },
      { key: 'rab', label: 'RAB anggaran', hint: `${budgets.length} baris`, ok: budgets.length > 0 },
      { key: 'dokumentasi', label: 'Dokumentasi', hint: `${foto} foto`, ok: foto > 0 },
    ];
  }, [event, items, committees, budgets, media]);

  const done = checklist.filter((c) => c.ok).length;
  const pct = Math.round((done / checklist.length) * 100);

  const save = async (e) => {
    e.preventDefault();
    if (locked) return;
    if (!form.nama.trim() || !form.tanggal) {
      setMsg({ type: 'err', text: 'Nama kegiatan dan tanggal wajib diisi.' });
      return;
    }
    await updateEvent(event.id, {
      nama: form.nama.trim(),
      tanggal: form.tanggal,
      tanggalSelesai: form.tanggalSelesai || form.tanggal,
      lokasi: form.lokasi.trim(),
      jamBuka: form.jamBuka,
      latarBelakang: form.latarBelakang.trim(),
      tujuan: form.tujuan.trim(),
      deskripsi: form.deskripsi.trim(),
      status: form.status,
    });
    setMsg({ type: 'ok', text: 'Detail kegiatan tersimpan.' });
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      {/* ===== Form detail ===== */}
      <section className="card p-5 xl:col-span-2">
        <h2 className="card-title mb-1">Detail Kegiatan</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Informasi ini tampil di header workspace, laporan cetak, dan kop kegiatan.
        </p>

        <form onSubmit={save} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="ovNama" className="label">Nama Kegiatan *</label>
            <input id="ovNama" type="text" value={form.nama} onChange={set('nama')} disabled={locked} className="field" placeholder="Seminar Nasional…" />
          </div>
          <div>
            <label htmlFor="ovTanggal" className="label">Tanggal Mulai *</label>
            <input id="ovTanggal" type="date" value={form.tanggal} onChange={set('tanggal')} disabled={locked} className="field" />
          </div>
          <div>
            <label htmlFor="ovTanggalSelesai" className="label">Tanggal Selesai</label>
            <input id="ovTanggalSelesai" type="date" min={form.tanggal || undefined} value={form.tanggalSelesai} onChange={set('tanggalSelesai')} disabled={locked} className="field" />
          </div>
          <div>
            <label htmlFor="ovLokasi" className="label">Lokasi</label>
            <input id="ovLokasi" type="text" value={form.lokasi} onChange={set('lokasi')} disabled={locked} className="field" placeholder="Gedung Serbaguna…" />
          </div>
          <div>
            <label htmlFor="ovJamBuka" className="label">Jam Buka</label>
            <input id="ovJamBuka" type="time" value={form.jamBuka} onChange={set('jamBuka')} disabled={locked} className="field" />
          </div>
          <div>
            <label htmlFor="ovStatus" className="label">Status Kegiatan</label>
            <select id="ovStatus" value={form.status} onChange={set('status')} disabled={locked} className="field">
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div className="hidden sm:block" />
          <div className="sm:col-span-2">
            <label htmlFor="ovLatar" className="label">Latar Belakang</label>
            <textarea id="ovLatar" rows={2} value={form.latarBelakang} onChange={set('latarBelakang')} disabled={locked} className="field resize-none" placeholder="Dasar / alasan kegiatan…" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ovTujuan" className="label">Tujuan</label>
            <textarea id="ovTujuan" rows={2} value={form.tujuan} onChange={set('tujuan')} disabled={locked} className="field resize-none" placeholder="Tujuan yang ingin dicapai…" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ovDeskripsi" className="label">Deskripsi</label>
            <textarea id="ovDeskripsi" rows={3} value={form.deskripsi} onChange={set('deskripsi')} disabled={locked} className="field resize-none" placeholder="Catatan singkat tentang acara…" />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button type="submit" className="btn btn-primary" disabled={locked}>
              <Save size={14} /> Simpan Detail
            </button>
            {msg && (
              <span role="status" className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
              </span>
            )}
            {locked && <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">🔒 Kegiatan terkunci</span>}
          </div>
        </form>
      </section>

      {/* ===== Checklist kesiapan ===== */}
      <aside className="card h-fit p-5">
        <h2 className="card-title mb-1">Checklist Kesiapan</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">{done} dari {checklist.length} komponen siap</p>

        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${pct === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-blue-500 to-violet-500'}`}
            style={{ width: `${Math.max(pct, 2)}%` }}
          />
        </div>
        <p className="mt-1 text-right text-[11px] font-bold text-slate-400">{pct}%</p>

        <ul className="mt-3 space-y-2">
          {checklist.map((c) => (
            <li key={c.key} className="flex items-center gap-2 rounded-xl border border-slate-100 px-3 py-2 text-sm dark:border-slate-800">
              {c.ok ? (
                <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
              ) : (
                <Circle size={16} className="shrink-0 text-slate-300 dark:text-slate-600" />
              )}
              <span className={`min-w-0 flex-1 truncate font-semibold ${c.ok ? '' : 'text-slate-500 dark:text-slate-400'}`}>{c.label}</span>
              <span className="shrink-0 text-[11px] text-slate-400">{c.hint}</span>
            </li>
          ))}
        </ul>

        <p className="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
          Checklist terhitung otomatis dari isi database lokal kegiatan ini.
        </p>
      </aside>
    </div>
  );
}
