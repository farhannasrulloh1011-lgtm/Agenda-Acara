// src/pages/Dashboard.jsx — Lapisan 1: ringkasan lintas kegiatan
// Blueprint 2.1: Kartu KPI, Kalender Lintas Kegiatan, Indikator Storage,
// tombol "+ Kegiatan Baru" dan "Impor JSON Lama".
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  HardDrive,
  Plus,
  Upload,
  Wallet,
} from 'lucide-react';
import { useAllAgendaItems, useAllBudgets, useEvents } from '../db/hooks';
import { hasIndexedDB } from '../db/database';
import { importLegacyJson } from '../services/migrationService';
import EventCreatePanel from '../components/EventCreatePanel';
import { fmtDate } from '../helpers';

const STATUS_LABEL = { draft: 'Draft', berjalan: 'Berjalan', selesai: 'Selesai' };

function formatBytes(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

function isoDay(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function KpiCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="card flex items-start gap-3 p-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white shadow-md ${tone}`}>
        <Icon size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-extrabold tabular-nums">{value}</p>
        {sub && <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const events = useEvents();
  const allItems = useAllAgendaItems();
  const budgets = useAllBudgets();

  const [creating, setCreating] = useState(false);
  const [importMsg, setImportMsg] = useState(null);
  const [storage, setStorage] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const fileRef = useRef(null);

  /* ---------- kapasitas penyimpanan ---------- */
  useEffect(() => {
    let alive = true;
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (alive) setStorage(est);
        })
        .catch(() => {});
    }
    return () => {
      alive = false;
    };
  }, []);

  const usagePct = storage && storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : null;

  /* ---------- KPI ---------- */
  const kpi = useMemo(() => {
    const now = new Date();
    const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const thisMonth = events.filter((e) => (e.tanggal || '').startsWith(prefix)).length;
    const itemCountByEvent = {};
    for (const it of allItems) itemCountByEvent[it.eventId] = (itemCountByEvent[it.eventId] || 0) + 1;
    const totalItems = allItems.length;
    let rencana = 0;
    let realisasi = 0;
    for (const b of budgets) {
      rencana += (Number(b.volRencana) || 0) * (Number(b.hargaRencana) || 0);
      realisasi += (Number(b.volRealisasi) || 0) * (Number(b.hargaRealisasi) || 0);
    }
    return { thisMonth, itemCountByEvent, totalItems, rencana, realisasi };
  }, [events, allItems, budgets]);

  /* ---------- kalender lintas kegiatan ---------- */
  const eventsByDay = useMemo(() => {
    const map = {};
    const add = (iso, ev) => {
      if (!iso) return;
      (map[iso] || (map[iso] = [])).push(ev);
    };
    for (const ev of events) {
      if (!ev.tanggal) continue;
      const start = ev.tanggal;
      const end = ev.tanggalSelesai && ev.tanggalSelesai > start ? ev.tanggalSelesai : start;
      let d = new Date(`${start}T00:00:00`);
      const last = new Date(`${end}T00:00:00`);
      let guard = 0;
      while (d <= last && guard < 370) {
        add(isoDay(d), ev);
        d = new Date(d.getTime() + 86400000);
        guard += 1;
      }
    }
    return map;
  }, [events]);

  const calendarCells = useMemo(() => {
    const year = month.getFullYear();
    const mon = month.getMonth();
    const first = new Date(year, mon, 1);
    const daysInMonth = new Date(year, mon + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // minggu dimulai Senin
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, mon, d));
    return cells;
  }, [month]);

  const upcoming = useMemo(() => {
    const today = isoDay(new Date());
    return events
      .filter((e) => e.tanggal && e.tanggal >= today)
      .sort((a, b) => (a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : 0))
      .slice(0, 5);
  }, [events]);

  /* ---------- aksi ---------- */
  const onImportFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setImportMsg(null);
    try {
      const data = JSON.parse(await file.text());
      const res = await importLegacyJson(data);
      if (!res) {
        setImportMsg({ type: 'err', text: 'File JSON tidak valid atau tidak memiliki daftar item.' });
        return;
      }
      navigate(`/kegiatan/${res.eventId}`);
    } catch (err) {
      setImportMsg({ type: 'err', text: 'File JSON tidak valid.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Ringkasan seluruh kegiatan, jadwal, dan kapasitas penyimpanan lokal.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            id="btnNewEvent"
            onClick={() => setCreating((v) => !v)}
            className="btn btn-primary"
            disabled={!hasIndexedDB()}
          >
            <Plus size={15} /> Kegiatan Baru
          </button>
          <button
            type="button"
            onClick={() => fileRef.current && fileRef.current.click()}
            className="btn btn-soft"
            disabled={!hasIndexedDB()}
          >
            <Upload size={15} /> Impor JSON Lama
          </button>
          <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={onImportFile} />
        </div>
      </div>

      {!hasIndexedDB() && (
        <div role="alert" className="card border-amber-300 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          <strong>IndexedDB tidak tersedia</strong> di browser/lingkungan ini, jadi data multi-kegiatan tidak bisa disimpan.
          Anda tetap bisa memakai mode klasik. {' '}
          <button type="button" onClick={() => navigate('/legacy')} className="font-bold underline">
            Buka Mode Klasik →
          </button>
        </div>
      )}

      {importMsg && (
        <div role="alert" className="card border-rose-300 p-3 text-sm font-semibold text-rose-600 dark:border-rose-500/40 dark:text-rose-400">
          ⚠️ {importMsg.text}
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

      {/* ===== KPI ===== */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard
          icon={FolderKanban}
          label="Total Kegiatan"
          value={events.length}
          sub={`${kpi.totalItems} item rundown tercatat`}
          tone="bg-gradient-to-br from-blue-600 to-indigo-600"
        />
        <KpiCard
          icon={CalendarDays}
          label="Kegiatan Bulan Ini"
          value={kpi.thisMonth}
          sub={new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
          tone="bg-gradient-to-br from-violet-600 to-fuchsia-600"
        />
        <KpiCard
          icon={Wallet}
          label="Total Anggaran Tercatat"
          value={`Rp ${kpi.rencana.toLocaleString('id-ID')}`}
          sub={`Realisasi: Rp ${kpi.realisasi.toLocaleString('id-ID')}`}
          tone="bg-gradient-to-br from-emerald-600 to-teal-600"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* ===== Kalender ===== */}
        <section className="card p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="card-title">Kalender Lintas Kegiatan</h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ChevronLeft size={15} />
              </button>
              <span className="min-w-[120px] text-center text-sm font-bold">
                {month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wide text-slate-400">
            {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => (
              <span key={d} className="py-1">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />;
              const iso = isoDay(d);
              const dayEvents = eventsByDay[iso] || [];
              const isToday = iso === isoDay(new Date());
              const isSelected = selectedDay === iso;
              return (
                <button
                  type="button"
                  key={iso}
                  onClick={() => setSelectedDay(isSelected ? null : iso)}
                  title={dayEvents.map((e) => e.nama).join(', ') || undefined}
                  className={`relative flex h-11 flex-col items-center justify-center rounded-lg text-xs font-semibold transition ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : isToday
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {d.getDate()}
                  {dayEvents.length > 0 && (
                    <span className={`mt-0.5 h-1.5 w-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-violet-500'}`} />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 border-t border-dashed border-slate-200 pt-3 dark:border-slate-700">
            {selectedDay ? (
              (eventsByDay[selectedDay] || []).length ? (
                <ul className="space-y-1.5">
                  {eventsByDay[selectedDay].map((ev) => (
                    <li key={ev.id}>
                      <button
                        type="button"
                        onClick={() => navigate(`/kegiatan/${ev.id}`)}
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <span className="h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                        <span className="truncate font-semibold">{ev.nama}</span>
                        <span className="ml-auto shrink-0 text-xs text-slate-400">{STATUS_LABEL[ev.status] || ev.status}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">Tidak ada kegiatan pada {fmtDate(selectedDay)}.</p>
              )
            ) : (
              <p className="text-xs text-slate-400">Klik tanggal bertanda titik untuk melihat kegiatannya.</p>
            )}
          </div>
        </section>

        {/* ===== Storage + mendatang ===== */}
        <div className="space-y-4">
          <section className="card p-4">
            <h2 className="card-title mb-2 flex items-center gap-2"><HardDrive size={15} /> Kapasitas Penyimpanan</h2>
            {storage && storage.quota ? (
              <>
                <p className="text-sm font-semibold">
                  {formatBytes(storage.usage)} <span className="font-normal text-slate-400">terpakai dari</span> {formatBytes(storage.quota)}
                </p>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                    style={{ width: `${Math.max(usagePct, 1)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-400">{usagePct.toFixed(1)}% dari kuota browser</p>
              </>
            ) : (
              <p className="text-xs text-slate-400">Browser ini tidak melaporkan kapasitas storage.</p>
            )}
            <p className="mt-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
              💾 Semua data tersimpan <strong>offline</strong> di IndexedDB browser ini. Lakukan backup rutin dari menu Backup.
            </p>
          </section>

          <section className="card p-4">
            <h2 className="card-title mb-2 flex items-center gap-2"><CalendarPlus size={15} /> Kegiatan Mendatang</h2>
            {upcoming.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada kegiatan terjadwal.</p>
            ) : (
              <ul className="space-y-1.5">
                {upcoming.map((ev) => (
                  <li key={ev.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`/kegiatan/${ev.id}`)}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold">{ev.nama}</span>
                      <span className="shrink-0 text-[11px] text-slate-400">{ev.tanggal}</span>
                      <ArrowRight size={13} className="shrink-0 text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* ===== Kegiatan terbaru ===== */}
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="card-title">Kegiatan Terbaru</h2>
          <button type="button" onClick={() => navigate('/kegiatan')} className="text-xs font-bold text-blue-600 hover:underline dark:text-blue-400">
            Lihat semua →
          </button>
        </div>
        {events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700">
            🗓️ Belum ada kegiatan. Buat kegiatan baru atau impor JSON lama.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {events.slice(0, 6).map((ev) => (
              <button
                type="button"
                key={ev.id}
                onClick={() => navigate(`/kegiatan/${ev.id}`)}
                className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-left transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:hover:border-blue-500/40 dark:hover:bg-blue-500/5"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
                  <CalendarDays size={16} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold">{ev.nama}</span>
                  <span className="block truncate text-[11px] text-slate-400">
                    {ev.tanggal || 'tanpa tanggal'} · {kpi.itemCountByEvent[ev.id] || 0} item
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
