// src/components/workspace/TabAttendance.jsx — Tab 4: Presensi & Mode Kiosk
// Blueprint 3.3: tabel daftar hadir, input manual panitia, tanda tangan
// digital (<canvas>), Mode Meja Registrasi (kiosk fullscreen), ekspor CSV.
import { useEffect, useMemo, useState } from 'react';
import { Download, Maximize2, PenLine, Trash2, X } from 'lucide-react';
import { useAttendances, useMediaFiles } from '../../db/hooks';
import { newId } from '../../db/database';
import { putRecord, removeRecord } from '../../services/eventService';
import { deleteMedia, saveSignature } from '../../services/mediaService';
import { csvEscape, downloadBlob, fmtDT, toTime } from '../../helpers';
import SignaturePad from './SignaturePad';
import MediaThumb from './MediaThumb';

function nowIso() {
  return new Date().toISOString();
}

export default function TabAttendance({ event, locked = false }) {
  const attendances = useAttendances(event.id);
  const media = useMediaFiles(event.id);

  const [manual, setManual] = useState({ namaPeserta: '', instansiAtauJabatan: '' });
  const [msg, setMsg] = useState(null);

  const [kioskOpen, setKioskOpen] = useState(false);
  const [kioskForm, setKioskForm] = useState({ namaPeserta: '', instansiAtauJabatan: '' });
  const [signature, setSignature] = useState('');
  const [kioskMsg, setKioskMsg] = useState(null);
  const [kioskBusy, setKioskBusy] = useState(false);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  useEffect(() => {
    if (!kioskMsg) return undefined;
    const t = setTimeout(() => setKioskMsg(null), 5000);
    return () => clearTimeout(t);
  }, [kioskMsg]);

  const sorted = useMemo(
    () => [...attendances].sort((a, b) => String(a.waktuAbsen || '').localeCompare(String(b.waktuAbsen || ''))),
    [attendances]
  );

  const stats = useMemo(() => {
    const kiosk = sorted.filter((a) => a.metode === 'kiosk').length;
    return { total: sorted.length, kiosk, manual: sorted.length - kiosk };
  }, [sorted]);

  const mediaById = useMemo(() => {
    const map = {};
    for (const m of media) map[m.id] = m;
    return map;
  }, [media]);

  const signatureAvailable = (a) => !!(a.signatureMediaId && mediaById[a.signatureMediaId]);

  /* ---------- input manual ---------- */
  const submitManual = async (e) => {
    e.preventDefault();
    if (locked) return;
    if (!manual.namaPeserta.trim()) {
      setMsg({ type: 'err', text: 'Nama peserta wajib diisi.' });
      return;
    }
    await putRecord('attendances', {
      id: newId('at'),
      eventId: event.id,
      namaPeserta: manual.namaPeserta.trim(),
      instansiAtauJabatan: manual.instansiAtauJabatan.trim(),
      waktuAbsen: nowIso(),
      signatureMediaId: '',
      metode: 'manual',
    });
    setManual({ namaPeserta: '', instansiAtauJabatan: '' });
    setMsg({ type: 'ok', text: 'Peserta ditambahkan ke daftar hadir.' });
  };

  const removeAttendance = async (a) => {
    if (locked) return;
    if (!window.confirm(`Hapus kehadiran "${a.namaPeserta}"?`)) return;
    if (a.signatureMediaId) await deleteMedia(a.signatureMediaId);
    await removeRecord('attendances', a.id);
  };

  /* ---------- kiosk ---------- */
  const openKiosk = () => {
    if (locked) return;
    setKioskOpen(true);
    setKioskMsg(null);
    setKioskForm({ namaPeserta: '', instansiAtauJabatan: '' });
    setSignature('');
    try {
      if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    } catch (e) {
      /* abaikan */
    }
  };

  const closeKiosk = () => {
    setKioskOpen(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    } catch (e) {
      /* abaikan */
    }
  };

  const submitKiosk = async () => {
    if (locked || kioskBusy) return;
    if (!kioskForm.namaPeserta.trim()) {
      setKioskMsg({ type: 'err', text: 'Isi nama peserta terlebih dahulu.' });
      return;
    }
    setKioskBusy(true);
    try {
      const attId = newId('at');
      let signatureMediaId = '';
      if (signature) {
        const saved = await saveSignature({ eventId: event.id, refId: attId, dataUrl: signature });
        signatureMediaId = saved ? saved.id : '';
      }
      await putRecord('attendances', {
        id: attId,
        eventId: event.id,
        namaPeserta: kioskForm.namaPeserta.trim(),
        instansiAtauJabatan: kioskForm.instansiAtauJabatan.trim(),
        waktuAbsen: nowIso(),
        signatureMediaId,
        metode: 'kiosk',
      });
      setKioskMsg({ type: 'ok', text: `Terima kasih, ${kioskForm.namaPeserta.trim()}! Kehadiran tercatat.` });
      setKioskForm({ namaPeserta: '', instansiAtauJabatan: '' });
      setSignature('');
    } finally {
      setKioskBusy(false);
    }
  };

  /* ---------- ekspor CSV ---------- */
  const exportCsv = () => {
    const rows = [['No', 'Nama Peserta', 'Instansi/Jabatan', 'Waktu Absen', 'Metode', 'Tanda Tangan']];
    sorted.forEach((a, i) => {
      rows.push([
        i + 1,
        a.namaPeserta || '',
        a.instansiAtauJabatan || '',
        a.waktuAbsen ? fmtDT(toTime(a.waktuAbsen)) : '',
        a.metode || 'manual',
        a.signatureMediaId ? 'Ada' : '-',
      ]);
    });
    const csv = rows.map((r) => r.map(csvEscape).join(',')).join('\r\n');
    downloadBlob(new Blob([csv], { type: 'text/csv' }), 'daftar-hadir.csv');
    setMsg({ type: 'ok', text: 'Daftar hadir diekspor sebagai daftar-hadir.csv' });
  };

  return (
    <div className="space-y-4">
      {/* ===== Ringkasan + aksi ===== */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="card-title">Presensi Peserta</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {stats.total} hadir · {stats.kiosk} via kiosk · {stats.manual} manual
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={openKiosk} disabled={locked} id="btnOpenKiosk" className="btn btn-primary">
              <Maximize2 size={14} /> Meja Registrasi
            </button>
            <button type="button" onClick={exportCsv} className="btn btn-soft">
              <Download size={14} /> Ekspor CSV
            </button>
          </div>
        </div>

        {/* input manual panitia */}
        <form onSubmit={submitManual} className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-950/40 sm:grid-cols-3">
          <div>
            <label htmlFor="attNama" className="label">Nama Peserta *</label>
            <input id="attNama" type="text" value={manual.namaPeserta} onChange={(e) => setManual({ ...manual, namaPeserta: e.target.value })} disabled={locked} className="field" placeholder="Input manual panitia…" />
          </div>
          <div>
            <label htmlFor="attInstansi" className="label">Instansi / Jabatan</label>
            <input id="attInstansi" type="text" value={manual.instansiAtauJabatan} onChange={(e) => setManual({ ...manual, instansiAtauJabatan: e.target.value })} disabled={locked} className="field" placeholder="Asal instansi…" />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={locked} className="btn btn-primary w-full">
              <PenLine size={14} /> Tambah Kehadiran
            </button>
          </div>
          {msg && (
            <p role="status" className={`text-xs font-semibold sm:col-span-3 ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
              {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
            </p>
          )}
        </form>
      </section>

      {/* ===== Tabel daftar hadir ===== */}
      <section className="card overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
              <th className="px-4 py-3 font-bold">No</th>
              <th className="px-4 py-3 font-bold">Nama Peserta</th>
              <th className="px-4 py-3 font-bold">Instansi / Jabatan</th>
              <th className="px-4 py-3 font-bold">Waktu Absen</th>
              <th className="px-4 py-3 font-bold">Metode</th>
              <th className="px-4 py-3 font-bold">Tanda Tangan</th>
              <th className="px-4 py-3 text-right font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">
                  ✍️ Belum ada peserta. Buka Meja Registrasi atau tambah manual.
                </td>
              </tr>
            )}
            {sorted.map((a, i) => (
              <tr key={a.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                <td className="px-4 py-2.5 text-xs tabular-nums text-slate-400">{i + 1}</td>
                <td className="px-4 py-2.5 font-semibold">{a.namaPeserta || '—'}</td>
                <td className="px-4 py-2.5 text-xs text-slate-500">{a.instansiAtauJabatan || '—'}</td>
                <td className="px-4 py-2.5 text-xs tabular-nums text-slate-500">{a.waktuAbsen ? fmtDT(toTime(a.waktuAbsen)) : '—'}</td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${a.metode === 'kiosk' ? 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30' : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'}`}>
                    {a.metode === 'kiosk' ? 'Kiosk' : 'Manual'}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  {signatureAvailable(a) ? (
                    <MediaThumb blob={mediaById[a.signatureMediaId].blob} alt="Tanda tangan" className="h-8 w-auto rounded border border-slate-200 bg-white dark:border-slate-700" />
                  ) : (
                    <span className="text-xs text-slate-300">—</span>
                  )}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button type="button" onClick={() => removeAttendance(a)} disabled={locked} className="mini del" title="Hapus kehadiran">
                    <Trash2 size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* ===== Mode Kiosk ===== */}
      {kioskOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-gradient-to-br from-blue-900 via-indigo-900 to-violet-900 p-4 sm:p-8">
          <div className="mx-auto max-w-2xl">
            <div className="mb-4 flex items-center justify-between text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">Meja Registrasi</p>
                <h2 className="text-xl font-extrabold">{event.nama}</h2>
              </div>
              <button type="button" onClick={closeKiosk} id="btnKioskClose" aria-label="Tutup kiosk" className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/30 transition hover:bg-white/25">
                <X size={18} />
              </button>
            </div>

            <div className="rounded-3xl bg-white p-5 text-slate-800 shadow-2xl dark:bg-slate-900 dark:text-slate-100 sm:p-8">
              {kioskMsg && kioskMsg.type === 'ok' ? (
                <div className="py-8 text-center">
                  <div className="mb-3 text-5xl">✅</div>
                  <p className="text-lg font-extrabold">{kioskMsg.text}</p>
                  <p className="mt-1 text-sm text-slate-400">Silakan isi untuk peserta berikutnya.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="kioskNama" className="label text-sm">Nama Lengkap *</label>
                    <input
                      id="kioskNama"
                      autoFocus
                      type="text"
                      value={kioskForm.namaPeserta}
                      onChange={(e) => setKioskForm({ ...kioskForm, namaPeserta: e.target.value })}
                      className="field h-14 text-lg"
                      placeholder="Ketik nama Anda…"
                    />
                  </div>
                  <div>
                    <label htmlFor="kioskInstansi" className="label text-sm">Asal Instansi / Kelas / Jabatan</label>
                    <input
                      id="kioskInstansi"
                      type="text"
                      value={kioskForm.instansiAtauJabatan}
                      onChange={(e) => setKioskForm({ ...kioskForm, instansiAtauJabatan: e.target.value })}
                      className="field h-14 text-lg"
                      placeholder="Mis. SMAN 1 / Dinas Pendidikan…"
                    />
                  </div>
                  <div>
                    <span className="label text-sm">Tanda Tangan</span>
                    <SignaturePad value={signature} onChange={setSignature} height={200} />
                  </div>

                  {kioskMsg && kioskMsg.type === 'err' && (
                    <p role="alert" className="text-sm font-semibold text-rose-600 dark:text-rose-400">⚠️ {kioskMsg.text}</p>
                  )}

                  <button type="button" onClick={submitKiosk} disabled={kioskBusy} id="btnKioskSubmit" className="btn btn-primary h-14 w-full text-base">
                    {kioskBusy ? 'Menyimpan…' : 'Daftar Hadir ✓'}
                  </button>
                </div>
              )}
            </div>

            <p className="mt-4 text-center text-xs text-white/50">
              Mode offline · Data langsung tersimpan di perangkat ini
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
