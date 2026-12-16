// src/components/workspace/PrintPreview.jsx — pratinjau & paket cetak laporan
// Blueprint 3.5: Sampul ber-Kop Instansi, Ringkasan, Rundown, Rekap Keuangan,
// Daftar Hadir bertanda tangan, dan Lampiran Foto 2×2.
// Dirender lewat portal ke <body>; saat aktif, body diberi class `print-mode`
// sehingga aturan @media print di index.css hanya mencetak paket ini.
import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { fmtDT, fmtDur, fmtDate, toTime, totalDurationMs } from '../../helpers';
import MediaThumb from './MediaThumb';

const rupiah = (n) => `Rp ${(Number(n) || 0).toLocaleString('id-ID')}`;
const jumlah = (vol, harga) => (Number(vol) || 0) * (Number(harga) || 0);

function Table({ head, children, minWidth = 0 }) {
  return (
    <table className="w-full border-collapse text-[11px]" style={minWidth ? { minWidth } : undefined}>
      <thead>
        <tr className="bg-slate-100">
          {head.map((h, i) => (
            <th key={i} className={`border border-slate-300 px-2 py-1 text-left font-bold ${h.align === 'right' ? 'text-right' : h.align === 'center' ? 'text-center' : ''}`}>
              {h.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

export default function PrintPreview({ open, onClose, event, items, attendances, budgets, committees, media, instansi }) {
  useEffect(() => {
    if (!open) return undefined;
    document.body.classList.add('print-mode');
    return () => document.body.classList.remove('print-mode');
  }, [open]);

  const mediaById = useMemo(() => {
    const map = {};
    for (const m of media) map[m.id] = m;
    return map;
  }, [media]);

  const photos = media.filter((m) => m.category === 'foto_kegiatan');
  const totalMin = Math.round(totalDurationMs(items) / 60000);
  const totalRencana = budgets.reduce((s, b) => s + jumlah(b.volRencana, b.hargaRencana), 0);
  const totalRealisasi = budgets.reduce((s, b) => s + jumlah(b.volRealisasi, b.hargaRealisasi), 0);

  if (!open) return null;

  const today = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  return createPortal(
    <div className="print-portal fixed inset-0 z-[100] overflow-y-auto bg-slate-300/90 p-4 backdrop-blur-sm">
      {/* toolbar layar */}
      <div className="no-print sticky top-0 z-10 mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-2 rounded-xl bg-slate-900 px-3 py-2 text-white shadow-lg">
        <span className="text-xs font-bold">Pratinjau Paket Laporan</span>
        <div className="flex gap-2">
          <button type="button" id="btnDoPrint" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold hover:bg-blue-500">
            <Printer size={13} /> Cetak / Simpan PDF
          </button>
          <button type="button" id="btnClosePrint" onClick={onClose} className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold hover:bg-white/25">
            <X size={13} /> Tutup
          </button>
        </div>
      </div>

      {/* kertas laporan */}
      <div className="print-package mx-auto w-full max-w-[210mm] space-y-5 bg-white p-8 text-slate-900 shadow-2xl">
        {/* ===== Kop instansi ===== */}
        <header className="print-block border-b-4 border-double border-slate-900 pb-3">
          <div className="flex items-center gap-4">
            {instansi && instansi.logoBlob && (
              <MediaThumb blob={instansi.logoBlob} alt="Logo instansi" className="h-16 w-16 shrink-0 object-contain" />
            )}
            <div className="flex-1 text-center">
              <h1 className="text-lg font-extrabold uppercase leading-tight tracking-wide">
                {instansi?.namaInstansi || 'NAMA INSTANSI'}
              </h1>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                {instansi?.alamatInstansi || 'Alamat instansi belum diatur (menu Backup & Pengaturan)'}
              </p>
            </div>
          </div>
        </header>

        {/* ===== Judul ===== */}
        <div className="text-center">
          <h2 className="text-base font-extrabold uppercase tracking-[0.15em]">Laporan Kegiatan</h2>
          <p className="mt-0.5 text-sm font-bold">{event.nama}</p>
        </div>

        {/* ===== Identitas ===== */}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11px]">
          <div className="flex gap-2"><dt className="w-20 font-bold">Tanggal</dt><dd>: {fmtDate(event.tanggal)}{event.tanggalSelesai && event.tanggalSelesai !== event.tanggal ? ` s.d. ${fmtDate(event.tanggalSelesai)}` : ''}</dd></div>
          <div className="flex gap-2"><dt className="w-20 font-bold">Lokasi</dt><dd>: {event.lokasi || '—'}</dd></div>
          <div className="flex gap-2"><dt className="w-20 font-bold">Jam Buka</dt><dd>: {event.jamBuka || '—'}</dd></div>
          <div className="flex gap-2"><dt className="w-20 font-bold">Status</dt><dd className="capitalize">: {event.status || 'draft'}</dd></div>
        </dl>

        {/* ===== Ringkasan ===== */}
        <section>
          <h3 className="mb-1 border-l-4 border-blue-700 pl-2 text-xs font-extrabold uppercase tracking-wide">A. Ringkasan</h3>
          <div className="grid grid-cols-4 gap-2 text-center text-[10px]">
            <div className="rounded border border-slate-300 px-1 py-2"><div className="text-base font-extrabold">{items.length}</div>Item Rundown</div>
            <div className="rounded border border-slate-300 px-1 py-2"><div className="text-base font-extrabold">{attendances.length}</div>Peserta Hadir</div>
            <div className="rounded border border-slate-300 px-1 py-2"><div className="text-base font-extrabold">{committees.length}</div>Panitia</div>
            <div className="rounded border border-slate-300 px-1 py-2"><div className="text-base font-extrabold">{fmtDur(totalMin)}</div>Total Durasi</div>
          </div>
          {(event.latarBelakang || event.tujuan || event.deskripsi) && (
            <div className="mt-2 space-y-1 text-[11px] leading-relaxed">
              {event.latarBelakang && <p><span className="font-bold">Latar belakang:</span> {event.latarBelakang}</p>}
              {event.tujuan && <p><span className="font-bold">Tujuan:</span> {event.tujuan}</p>}
              {event.deskripsi && <p><span className="font-bold">Deskripsi:</span> {event.deskripsi}</p>}
            </div>
          )}
        </section>

        {/* ===== Rundown ===== */}
        <section className="print-block">
          <h3 className="mb-1 border-l-4 border-blue-700 pl-2 text-xs font-extrabold uppercase tracking-wide">B. Rundown Agenda</h3>
          <Table head={[{ label: 'No' }, { label: 'Waktu' }, { label: 'Sesi / Judul' }, { label: 'PIC' }, { label: 'Logistik' }]}>
            {items.map((it, i) => (
              <tr key={it.id} className={i % 2 ? 'bg-slate-50' : ''}>
                <td className="border border-slate-300 px-2 py-1 text-center">{i + 1}</td>
                <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">
                  {fmtDT(toTime(it.mulai))} – {fmtDT(toTime(it.selesai))}
                </td>
                <td className="border border-slate-300 px-2 py-1">
                  <div className="font-semibold">{it.judul}</div>
                  {it.deskripsi && <div className="text-[10px] text-slate-500">{it.deskripsi}</div>}
                </td>
                <td className="border border-slate-300 px-2 py-1">{it.picName || '—'}</td>
                <td className="border border-slate-300 px-2 py-1">{it.kebutuhanLogistik || '—'}</td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={5} className="border border-slate-300 px-2 py-3 text-center text-slate-400">Belum ada item rundown.</td></tr>
            )}
          </Table>
        </section>

        {/* ===== Keuangan ===== */}
        <section className="print-block">
          <h3 className="mb-1 border-l-4 border-blue-700 pl-2 text-xs font-extrabold uppercase tracking-wide">C. Rekap Keuangan (RAB &amp; Realisasi)</h3>
          <Table head={[{ label: 'No' }, { label: 'Uraian' }, { label: 'Rencana', align: 'right' }, { label: 'Realisasi', align: 'right' }, { label: 'Selisih', align: 'right' }]}>
            {budgets.map((b, i) => {
              const ren = jumlah(b.volRencana, b.hargaRencana);
              const real = jumlah(b.volRealisasi, b.hargaRealisasi);
              return (
                <tr key={b.id} className={i % 2 ? 'bg-slate-50' : ''}>
                  <td className="border border-slate-300 px-2 py-1 text-center">{i + 1}</td>
                  <td className="border border-slate-300 px-2 py-1">
                    <span className="font-semibold">{b.uraianItem}</span>
                    <span className="text-[10px] text-slate-500"> · {b.kategori}</span>
                  </td>
                  <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(ren)}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(real)}</td>
                  <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(real - ren)}</td>
                </tr>
              );
            })}
            <tr className="bg-blue-100 font-extrabold">
              <td className="border border-slate-300 px-2 py-1 text-center" colSpan={2}>TOTAL</td>
              <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(totalRencana)}</td>
              <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(totalRealisasi)}</td>
              <td className="border border-slate-300 px-2 py-1 text-right tabular-nums">{rupiah(totalRealisasi - totalRencana)}</td>
            </tr>
          </Table>
        </section>

        {/* ===== Presensi ===== */}
        <section className="print-block">
          <h3 className="mb-1 border-l-4 border-blue-700 pl-2 text-xs font-extrabold uppercase tracking-wide">D. Daftar Hadir</h3>
          <Table head={[{ label: 'No' }, { label: 'Nama Peserta' }, { label: 'Instansi / Jabatan' }, { label: 'Waktu' }, { label: 'Tanda Tangan' }]}>
            {attendances.map((a, i) => {
              const sig = a.signatureMediaId ? mediaById[a.signatureMediaId] : null;
              return (
                <tr key={a.id} className={i % 2 ? 'bg-slate-50' : ''}>
                  <td className="border border-slate-300 px-2 py-1 text-center">{i + 1}</td>
                  <td className="border border-slate-300 px-2 py-1 font-semibold">{a.namaPeserta}</td>
                  <td className="border border-slate-300 px-2 py-1">{a.instansiAtauJabatan || '—'}</td>
                  <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{a.waktuAbsen ? fmtDT(toTime(a.waktuAbsen)) : '—'}</td>
                  <td className="border border-slate-300 px-2 py-1">
                    {sig ? <MediaThumb blob={sig.blob} alt="TTD" className="h-7 w-auto" /> : <span className="text-slate-400">—</span>}
                  </td>
                </tr>
              );
            })}
            {attendances.length === 0 && (
              <tr><td colSpan={5} className="border border-slate-300 px-2 py-3 text-center text-slate-400">Belum ada peserta tercatat.</td></tr>
            )}
          </Table>
        </section>

        {/* ===== Lampiran foto ===== */}
        {photos.length > 0 && (
          <section className="print-block">
            <h3 className="mb-1 border-l-4 border-blue-700 pl-2 text-xs font-extrabold uppercase tracking-wide">E. Lampiran Dokumentasi</h3>
            <div className="grid grid-cols-2 gap-2">
              {photos.map((p) => (
                <figure key={p.id} className="rounded border border-slate-300 p-1">
                  <MediaThumb blob={p.blob} alt={p.caption || p.fileName} className="h-36 w-full object-cover" />
                  <figcaption className="mt-0.5 text-center text-[10px] text-slate-600">{p.caption || p.fileName}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        {/* ===== Tanda tangan pimpinan ===== */}
        <footer className="flex justify-end pt-6">
          <div className="text-center text-[11px]">
            <p>Dibuat: {today}</p>
            <p className="mt-6 font-bold">{instansi?.namaPimpinan || 'Nama Pimpinan'}</p>
            <p>NIP. {instansi?.nipPimpinan || '…………………'}</p>
          </div>
        </footer>
      </div>
    </div>,
    document.body
  );
}
