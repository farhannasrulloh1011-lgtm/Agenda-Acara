// src/pages/EventsDirectory.jsx — Lapisan 1: daftar seluruh kegiatan
// Blueprint 2.2: tampilan Grid/Tabel, filter status/tahun, pencarian,
// duplikat, dan hapus kegiatan.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Copy,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAllAgendaItems, useEvents } from '../db/hooks';
import { deleteEvent, duplicateEvent } from '../services/eventService';
import EventCreatePanel from '../components/EventCreatePanel';
import { fmtDate } from '../helpers';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Semua status' },
  { value: 'draft', label: 'Draft' },
  { value: 'berjalan', label: 'Berjalan' },
  { value: 'selesai', label: 'Selesai' },
];

const STATUS_BADGE = {
  draft: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  berjalan: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  selesai: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
};

const STATUS_LABEL = { draft: 'Draft', berjalan: 'Berjalan', selesai: 'Selesai' };

export default function EventsDirectory() {
  const navigate = useNavigate();
  const events = useEvents();
  const allItems = useAllAgendaItems();

  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [year, setYear] = useState('all');
  const [view, setView] = useState('grid');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState(null);

  const itemCount = useMemo(() => {
    const map = {};
    for (const it of allItems) map[it.eventId] = (map[it.eventId] || 0) + 1;
    return map;
  }, [allItems]);

  const years = useMemo(
    () => [...new Set(events.map((e) => (e.tanggal || '').slice(0, 4)).filter(Boolean))].sort().reverse(),
    [events]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return events.filter((ev) => {
      if (status !== 'all' && (ev.status || 'draft') !== status) return false;
      if (year !== 'all' && !(ev.tanggal || '').startsWith(year)) return false;
      if (!query) return true;
      return (
        (ev.nama || '').toLowerCase().includes(query) ||
        (ev.lokasi || '').toLowerCase().includes(query) ||
        (ev.deskripsi || '').toLowerCase().includes(query)
      );
    });
  }, [events, q, status, year]);

  const showNotice = (text, type = 'ok') => setNotice({ text, type });

  const onDuplicate = async (ev) => {
    const copy = await duplicateEvent(ev.id);
    if (copy) showNotice(`"${ev.nama}" diduplikasi menjadi "${copy.nama}".`);
  };

  const onDelete = async (ev) => {
    if (!window.confirm(`Hapus kegiatan "${ev.nama}" beserta seluruh rundown-nya?`)) return;
    await deleteEvent(ev.id);
    showNotice(`"${ev.nama}" dihapus.`, 'err');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Direktori Kegiatan</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {events.length} kegiatan tersimpan · {allItems.length} item rundown
          </p>
        </div>
        <button type="button" onClick={() => setCreating((v) => !v)} className="btn btn-primary">
          <Plus size={15} /> Kegiatan Baru
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`card p-3 text-sm font-semibold ${
            notice.type === 'err' ? 'border-rose-300 text-rose-600 dark:border-rose-500/40 dark:text-rose-400' : 'border-emerald-300 text-emerald-700 dark:border-emerald-500/40 dark:text-emerald-400'
          }`}
        >
          {notice.type === 'err' ? '⚠️' : '✅'} {notice.text}
        </div>
      )}

      <EventCreatePanel
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(ev) => {
          setCreating(false);
          navigate(`/kegiatan/${ev.id}`);
        }}
      />

      {/* ===== Toolbar filter ===== */}
      <div className="card flex flex-wrap items-end gap-3 p-3.5">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="dirSearch" className="label">Cari kegiatan</label>
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="dirSearch"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nama, lokasi, atau deskripsi…"
              className="field pl-9"
            />
          </div>
        </div>
        <div>
          <label htmlFor="dirStatus" className="label">Status</label>
          <select id="dirStatus" value={status} onChange={(e) => setStatus(e.target.value)} className="field">
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="dirYear" className="label">Tahun</label>
          <select id="dirYear" value={year} onChange={(e) => setYear(e.target.value)} className="field">
            <option value="all">Semua tahun</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200 p-1 dark:border-slate-700" role="group" aria-label="Tampilan daftar">
          <button
            type="button"
            onClick={() => setView('grid')}
            aria-pressed={view === 'grid'}
            className={`grid h-8 w-8 place-items-center rounded-lg ${view === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Tampilan kartu"
          >
            <LayoutGrid size={15} />
          </button>
          <button
            type="button"
            onClick={() => setView('table')}
            aria-pressed={view === 'table'}
            className={`grid h-8 w-8 place-items-center rounded-lg ${view === 'table' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            title="Tampilan tabel"
          >
            <List size={15} />
          </button>
        </div>
      </div>

      {/* ===== Daftar ===== */}
      {filtered.length === 0 ? (
        <div className="card px-4 py-12 text-center">
          <div className="mb-2 text-3xl">🗂️</div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {events.length === 0 ? 'Belum ada kegiatan. Buat yang pertama!' : 'Tidak ada kegiatan yang cocok dengan filter.'}
          </p>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((ev) => (
            <article key={ev.id} className="card flex flex-col gap-3 p-4 transition hover:border-blue-300 dark:hover:border-blue-500/40">
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="min-w-0 text-left">
                  <h2 className="truncate text-base font-extrabold hover:text-blue-600 dark:hover:text-blue-400">{ev.nama || '(tanpa nama)'}</h2>
                  <p className="mt-0.5 truncate text-xs text-slate-400">{fmtDate(ev.tanggal)}</p>
                </button>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${STATUS_BADGE[ev.status] || STATUS_BADGE.draft}`}>
                  {STATUS_LABEL[ev.status] || 'Draft'}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                {ev.lokasi && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                    <MapPin size={11} /> {ev.lokasi}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                  <CalendarDays size={11} /> {itemCount[ev.id] || 0} item
                </span>
                {ev.isLocked && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">🔒 terkunci</span>
                )}
              </div>

              <div className="mt-auto flex gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="btn btn-primary flex-1 !px-3 !py-1.5 text-xs">
                  Buka
                </button>
                <button type="button" onClick={() => onDuplicate(ev)} title="Duplikat kegiatan" aria-label="Duplikat kegiatan" className="mini dup">
                  <Copy size={13} />
                </button>
                <button type="button" onClick={() => onDelete(ev)} title="Hapus kegiatan" aria-label="Hapus kegiatan" className="mini del">
                  <Trash2 size={13} />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                <th className="px-4 py-3 font-bold">Nama Kegiatan</th>
                <th className="px-4 py-3 font-bold">Tanggal</th>
                <th className="px-4 py-3 font-bold">Lokasi</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-center font-bold">Item</th>
                <th className="px-4 py-3 text-right font-bold">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ev) => (
                <tr key={ev.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-2.5">
                    <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="font-bold hover:text-blue-600 dark:hover:text-blue-400">
                      {ev.nama || '(tanpa nama)'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{ev.tanggal || '—'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{ev.lokasi || '—'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${STATUS_BADGE[ev.status] || STATUS_BADGE.draft}`}>
                      {STATUS_LABEL[ev.status] || 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-center text-xs tabular-nums">{itemCount[ev.id] || 0}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="mini edit">Buka</button>
                      <button type="button" onClick={() => onDuplicate(ev)} className="mini dup">Duplikat</button>
                      <button type="button" onClick={() => onDelete(ev)} className="mini del">Hapus</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
