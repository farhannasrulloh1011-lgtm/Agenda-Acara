// src/pages/EventWorkspace.jsx — Lapisan 2: ruang kerja satu kegiatan
// Blueprint 2.3: Header Kegiatan (judul, tanggal, lokasi, status badge,
// tombol Kunci/Buka Kunci, toggle tema) + navigasi 6 tab fungsional.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Info,
  ListChecks,
  Lock,
  LockOpen,
  Moon,
  PenLine,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import { useEvent } from '../db/hooks';
import { updateEvent } from '../services/eventService';
import { useTheme } from '../context/ThemeContext';
import { fmtDate } from '../helpers';
import TabOverview from '../components/workspace/TabOverview';
import TabRundown from '../components/workspace/TabRundown';
import TabCommittee from '../components/workspace/TabCommittee';
import TabAttendance from '../components/workspace/TabAttendance';
import TabFinance from '../components/workspace/TabFinance';
import TabArchivePrint from '../components/workspace/TabArchivePrint';

const TABS = [
  { id: 'overview', label: 'Overview', icon: Info },
  { id: 'rundown', label: 'Rundown', icon: ListChecks },
  { id: 'tim', label: 'Tim', icon: Users },
  { id: 'presensi', label: 'Presensi', icon: PenLine },
  { id: 'keuangan', label: 'Keuangan', icon: Wallet },
  { id: 'arsip', label: 'Arsip & Cetak', icon: Archive },
];

const STATUS_BADGE = {
  draft: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  berjalan: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  selesai: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
};

const STATUS_LABEL = { draft: 'Draft', berjalan: 'Berjalan', selesai: 'Selesai' };

export default function EventWorkspace() {
  const { id } = useParams();
  const { ready, event } = useEvent(id);
  // Overview menjadi tab pembuka; seluruh tab kini fungsional.
  const [tab, setTab] = useState('overview');
  const { theme, toggleTheme } = useTheme();

  if (!ready) {
    return (
      <div className="card p-10 text-center text-sm text-slate-400">
        <span className="mx-auto mb-3 block h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
        Memuat kegiatan…
      </div>
    );
  }

  if (!event) {
    return (
      <div className="card p-10 text-center">
        <div className="mb-2 text-3xl">🔍</div>
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">Kegiatan tidak ditemukan.</p>
        <p className="mt-1 text-xs text-slate-400">Mungkin sudah dihapus atau id tidak valid.</p>
        <Link to="/kegiatan" className="btn btn-primary mt-4 inline-flex">
          <ArrowLeft size={14} /> Kembali ke Direktori
        </Link>
      </div>
    );
  }

  const locked = !!event.isLocked || event.status === 'selesai';

  const toggleLock = async () => {
    if (locked) {
      // Buka kunci: lepas isLocked; status 'selesai' dikembalikan ke 'berjalan'
      // agar kegiatan bisa diedit lagi (guardrail: selesai = terkunci).
      await updateEvent(event.id, {
        isLocked: false,
        ...(event.status === 'selesai' ? { status: 'berjalan' } : {}),
      });
      return;
    }
    if (!window.confirm('Kunci kegiatan ini? Semua tab menjadi read-only sampai dibuka kembali.')) return;
    await updateEvent(event.id, { isLocked: true });
  };

  return (
    <div className="space-y-4">
      {/* ===== Header Kegiatan ===== */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-600 to-violet-600 px-5 py-5 text-white shadow-[0_24px_60px_-32px_rgba(37,99,235,0.9)] sm:px-6">
        <div className="deco pointer-events-none absolute inset-0 opacity-[0.16] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="deco pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/25 blur-2xl" />

        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <Link
                to="/kegiatan"
                className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-white/70 hover:text-white"
              >
                <ArrowLeft size={12} /> Direktori Kegiatan
              </Link>
              <h1 className="mt-1.5 flex flex-wrap items-center gap-2 text-xl font-extrabold tracking-tight sm:text-2xl">
                <span className="min-w-0 truncate">{event.nama || '(tanpa nama)'}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${STATUS_BADGE[event.status] || STATUS_BADGE.draft}`}>
                  {STATUS_LABEL[event.status] || 'Draft'}
                </span>
                {locked && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold ring-1 ring-white/25">
                    🔒 terkunci
                  </span>
                )}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-white/85">
                <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/20">🗓️ {fmtDate(event.tanggal)}</span>
                {event.lokasi && <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/20">📍 {event.lokasi}</span>}
                {event.jamBuka && <span className="rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-white/20">🕐 Buka {event.jamBuka}</span>}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="btnLockEvent"
                onClick={toggleLock}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ring-1 transition ${
                  locked
                    ? 'bg-amber-400 text-amber-950 ring-amber-300 hover:bg-amber-300'
                    : 'bg-white/15 text-white ring-white/30 hover:bg-white/25'
                }`}
              >
                {locked ? <LockOpen size={14} /> : <Lock size={14} />}
                {locked ? 'Buka Kunci' : 'Kunci Kegiatan'}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Ganti tema"
                title="Ganti tema"
                className="grid h-9 w-9 place-items-center rounded-xl bg-white/15 ring-1 ring-white/30 transition hover:bg-white/25"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ===== Navigasi 6 Tab ===== */}
      <nav aria-label="Tab workspace kegiatan" className="card no-print flex gap-1 overflow-x-auto p-1.5">
        {TABS.map(({ id: tabId, label, icon: Icon }) => (
          <button
            key={tabId}
            type="button"
            id={`tab-${tabId}`}
            onClick={() => setTab(tabId)}
            aria-current={tab === tabId ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
              tab === tabId
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Icon size={14} />
            {label}
          </button>
        ))}
      </nav>

      {/* ===== Isi Tab ===== */}
      <div>
        {tab === 'overview' && <TabOverview event={event} locked={locked} />}
        {tab === 'rundown' && <TabRundown event={event} locked={locked} />}
        {tab === 'tim' && <TabCommittee event={event} locked={locked} />}
        {tab === 'presensi' && <TabAttendance event={event} locked={locked} />}
        {tab === 'keuangan' && <TabFinance event={event} locked={locked} />}
        {tab === 'arsip' && <TabArchivePrint event={event} locked={locked} />}
      </div>
    </div>
  );
}
