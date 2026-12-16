// src/pages/ReportsArchive.jsx — Lapisan 1: Arsip & Rekap lintas kegiatan
// Blueprint 4.1: rekapitulasi kegiatan bulanan/tahunan + ekspor Excel rekap.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, FolderOpen } from 'lucide-react';
import {
  useAllAgendaItems,
  useAllAttendances,
  useAllBudgets,
  useAllCommittees,
  useEvents,
} from '../db/hooks';
import { exportRecapWorkbook } from '../services/exportService';

const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const rupiah = (n) => `Rp ${(Number(n) || 0).toLocaleString('id-ID')}`;
const jumlah = (vol, harga) => (Number(vol) || 0) * (Number(harga) || 0);

const STATUS_LABEL = { draft: 'Draft', berjalan: 'Berjalan', selesai: 'Selesai' };

export default function ReportsArchive() {
  const navigate = useNavigate();
  const events = useEvents();
  const allItems = useAllAgendaItems();
  const allBudgets = useAllBudgets();
  const allAttendances = useAllAttendances();
  const allCommittees = useAllCommittees();

  const [year, setYear] = useState('all');
  const [month, setMonth] = useState('all');
  const [msg, setMsg] = useState(null);

  const years = useMemo(
    () => [...new Set(events.map((e) => (e.tanggal || '').slice(0, 4)).filter(Boolean))].sort().reverse(),
    [events]
  );

  const filteredEvents = useMemo(
    () =>
      events.filter((ev) => {
        const t = ev.tanggal || '';
        if (year !== 'all' && !t.startsWith(year)) return false;
        if (month !== 'all' && t.slice(5, 7) !== month) return false;
        return true;
      }),
    [events, year, month]
  );

  const scoped = useMemo(() => {
    const ids = new Set(filteredEvents.map((e) => e.id));
    const items = allItems.filter((r) => ids.has(r.eventId));
    const budgets = allBudgets.filter((r) => ids.has(r.eventId));
    const attendances = allAttendances.filter((r) => ids.has(r.eventId));
    const committees = allCommittees.filter((r) => ids.has(r.eventId));

    const moneyBy = {};
    for (const b of budgets) {
      const m = moneyBy[b.eventId] || (moneyBy[b.eventId] = { rencana: 0, realisasi: 0 });
      m.rencana += jumlah(b.volRencana, b.hargaRencana);
      m.realisasi += jumlah(b.volRealisasi, b.hargaRealisasi);
    }
    const itemBy = {};
    for (const it of items) itemBy[it.eventId] = (itemBy[it.eventId] || 0) + 1;
    const attBy = {};
    for (const a of attendances) attBy[a.eventId] = (attBy[a.eventId] || 0) + 1;

    const totals = budgets.reduce(
      (acc, b) => {
        acc.rencana += jumlah(b.volRencana, b.hargaRencana);
        acc.realisasi += jumlah(b.volRealisasi, b.hargaRealisasi);
        return acc;
      },
      { rencana: 0, realisasi: 0 }
    );

    return { items, budgets, attendances, committees, moneyBy, itemBy, attBy, totals };
  }, [filteredEvents, allItems, allBudgets, allAttendances, allCommittees]);

  const monthly = useMemo(() => {
    const map = {};
    for (const ev of filteredEvents) {
      const key = (ev.tanggal || '').slice(0, 7) || 'Tanpa tanggal';
      const m = map[key] || (map[key] = { key, count: 0, rencana: 0, realisasi: 0 });
      m.count += 1;
      const money = scoped.moneyBy[ev.id] || { rencana: 0, realisasi: 0 };
      m.rencana += money.rencana;
      m.realisasi += money.realisasi;
    }
    const rows = Object.values(map).sort((a, b) => a.key.localeCompare(b.key));
    const max = Math.max(1, ...rows.map((r) => r.count));
    return { rows, max };
  }, [filteredEvents, scoped.moneyBy]);

  const periodLabel =
    month !== 'all' || year !== 'all'
      ? `${month !== 'all' ? MONTHS[Number(month) - 1] + ' ' : ''}${year !== 'all' ? year : ''}`.trim()
      : 'Semua periode';

  const exportExcel = () => {
    const ok = exportRecapWorkbook({
      events: filteredEvents,
      items: scoped.items,
      attendances: scoped.attendances,
      budgets: scoped.budgets,
      committees: scoped.committees,
      periodLabel,
    });
    setMsg(
      ok
        ? { type: 'ok', text: 'Rekap diekspor sebagai rekap-kegiatan.xlsx (2 sheet).' }
        : { type: 'err', text: 'Library Excel belum termuat (CDN xlsx-js-style).' }
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Laporan &amp; Arsip</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Rekapitulasi lintas kegiatan · periode <span className="font-bold">{periodLabel}</span>
          </p>
        </div>
        <button type="button" id="btnExportRecap" onClick={exportExcel} className="btn btn-primary">
          <Download size={15} /> Ekspor Excel Rekap
        </button>
      </div>

      {msg && (
        <p role="status" className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
        </p>
      )}

      {/* ===== Filter periode ===== */}
      <div className="card flex flex-wrap items-end gap-3 p-3.5">
        <div>
          <label htmlFor="repYear" className="label">Tahun</label>
          <select id="repYear" value={year} onChange={(e) => setYear(e.target.value)} className="field">
            <option value="all">Semua tahun</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="repMonth" className="label">Bulan</label>
          <select id="repMonth" value={month} onChange={(e) => setMonth(e.target.value)} className="field">
            <option value="all">Semua bulan</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
            ))}
          </select>
        </div>
        <p className="ml-auto pb-2 text-xs text-slate-400">
          {filteredEvents.length} kegiatan · {scoped.attendances.length} peserta hadir · {scoped.budgets.length} baris anggaran
        </p>
      </div>

      {/* ===== KPI ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Kegiatan</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">{filteredEvents.length}</p>
          <p className="text-[11px] text-slate-400">{scoped.items.length} item rundown</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Peserta Hadir</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums">{scoped.attendances.length}</p>
          <p className="text-[11px] text-slate-400">{scoped.committees.length} panitia</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Total RAB</p>
          <p className="mt-1 truncate text-xl font-extrabold tabular-nums text-blue-700 dark:text-blue-400">{rupiah(scoped.totals.rencana)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Realisasi</p>
          <p className="mt-1 truncate text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">{rupiah(scoped.totals.realisasi)}</p>
          <p className={`text-[11px] font-semibold ${scoped.totals.realisasi - scoped.totals.rencana > 0 ? 'text-rose-500' : 'text-slate-400'}`}>
            selisih {rupiah(scoped.totals.realisasi - scoped.totals.rencana)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* ===== Tabel per kegiatan ===== */}
        <section className="card overflow-x-auto p-0 xl:col-span-2">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <FolderOpen size={15} className="text-slate-400" />
            <h2 className="card-title">Rekap per Kegiatan</h2>
          </div>
          {filteredEvents.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-slate-400">Tidak ada kegiatan pada periode ini.</p>
          ) : (
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
                  <th className="px-4 py-2.5 font-bold">Kegiatan</th>
                  <th className="px-3 py-2.5 text-center font-bold">Item</th>
                  <th className="px-3 py-2.5 text-center font-bold">Hadir</th>
                  <th className="px-3 py-2.5 text-right font-bold">RAB</th>
                  <th className="px-3 py-2.5 text-right font-bold">Realisasi</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((ev) => {
                  const money = scoped.moneyBy[ev.id] || { rencana: 0, realisasi: 0 };
                  return (
                    <tr key={ev.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="text-left font-bold hover:text-blue-600 dark:hover:text-blue-400">
                          {ev.nama}
                        </button>
                        <div className="text-[11px] text-slate-400">
                          {ev.tanggal || 'tanpa tanggal'} · {STATUS_LABEL[ev.status] || ev.status}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs tabular-nums">{scoped.itemBy[ev.id] || 0}</td>
                      <td className="px-3 py-2.5 text-center text-xs tabular-nums">{scoped.attBy[ev.id] || 0}</td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">{rupiah(money.rencana)}</td>
                      <td className="px-3 py-2.5 text-right text-xs tabular-nums">{rupiah(money.realisasi)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button type="button" onClick={() => navigate(`/kegiatan/${ev.id}`)} className="mini edit">Buka</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* ===== Rekap bulanan ===== */}
        <section className="card p-4">
          <h2 className="card-title mb-3 flex items-center gap-2"><BarChart3 size={15} /> Rekap Bulanan</h2>
          {monthly.rows.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada data.</p>
          ) : (
            <ul className="space-y-2.5">
              {monthly.rows.map((r) => (
                <li key={r.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{r.key}</span>
                    <span className="text-slate-400">{r.count} kegiatan</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                      style={{ width: `${Math.max(4, (r.count / monthly.max) * 100)}%` }}
                    />
                  </div>
                  <div className="mt-0.5 flex justify-between text-[10px] text-slate-400">
                    <span>RAB {rupiah(r.rencana)}</span>
                    <span>Realisasi {rupiah(r.realisasi)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
