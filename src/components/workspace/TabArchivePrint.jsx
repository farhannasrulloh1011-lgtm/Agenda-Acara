// src/components/workspace/TabArchivePrint.jsx — Tab 6: Arsip & Cetak
// Blueprint 3.5: galeri foto terkompresi + arsip berkas, ekspor Excel
// multi-sheet (Rundown/Presensi/Keuangan), cetak paket laporan ber-Kop
// Instansi, dan ekspor paket kegiatan (.json / .zip).
import { useEffect, useState } from 'react';
import { Download, FileArchive, FileText, ImagePlus, Printer, Sheet, Trash2 } from 'lucide-react';
import {
  useAgendaItems,
  useAttendances,
  useBudgets,
  useCommittees,
  useMediaFiles,
  useSetting,
} from '../../db/hooks';
import { deleteMedia, saveImageFile, saveMediaBlob } from '../../services/mediaService';
import { exportEventPackageJson, exportEventPackageZip } from '../../services/backupService';
import { exportEventWorkbook } from '../../services/exportService';
import { downloadBlob } from '../../helpers';
import MediaThumb from './MediaThumb';
import PrintPreview from './PrintPreview';

function fmtBytes(n) {
  if (!n && n !== 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export default function TabArchivePrint({ event, locked = false }) {
  const media = useMediaFiles(event.id);
  const { items } = useAgendaItems(event.id);
  const attendances = useAttendances(event.id);
  const budgets = useBudgets(event.id);
  const committees = useCommittees(event.id);
  const instansi = useSetting('instansi_config');

  const [caption, setCaption] = useState('');
  const [msg, setMsg] = useState(null);
  const [printOpen, setPrintOpen] = useState(false);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  const photos = media.filter((m) => m.category === 'foto_kegiatan');
  const documents = media.filter((m) => m.category === 'dokumen');

  const uploadPhoto = async (file) => {
    if (!file || locked) return;
    try {
      await saveImageFile({
        eventId: event.id,
        category: 'foto_kegiatan',
        file,
        caption: caption.trim(),
      });
      setCaption('');
      setMsg({ type: 'ok', text: 'Foto tersimpan (dikompresi otomatis).' });
    } catch (e) {
      setMsg({ type: 'err', text: 'Gagal menyimpan foto.' });
    }
  };

  const uploadDocument = async (file) => {
    if (!file || locked) return;
    try {
      await saveMediaBlob({
        eventId: event.id,
        category: 'dokumen',
        fileName: file.name,
        mimeType: file.type,
        blob: file,
        caption: file.name,
      });
      setMsg({ type: 'ok', text: `Berkas "${file.name}" tersimpan.` });
    } catch (e) {
      setMsg({ type: 'err', text: 'Gagal menyimpan berkas.' });
    }
  };

  const removeMediaItem = async (m) => {
    if (locked) return;
    if (!window.confirm(`Hapus "${m.caption || m.fileName}"?`)) return;
    await deleteMedia(m.id);
  };

  const downloadMedia = (m) => {
    if (m.blob) downloadBlob(m.blob, m.fileName || 'berkas');
  };

  const exportExcel = () => {
    const ok = exportEventWorkbook({ event, items, attendances, budgets });
    setMsg(
      ok
        ? { type: 'ok', text: 'Excel 3 sheet diekspor sebagai laporan-kegiatan.xlsx' }
        : { type: 'err', text: 'Library Excel belum termuat (CDN xlsx-js-style). Periksa koneksi lalu coba lagi.' }
    );
  };

  const exportJson = async () => {
    const ok = await exportEventPackageJson(event.id);
    setMsg(ok ? { type: 'ok', text: 'Paket kegiatan (.json) diekspor.' } : { type: 'err', text: 'IndexedDB tidak tersedia.' });
  };

  const exportZip = async () => {
    const ok = await exportEventPackageZip(event.id);
    setMsg(ok ? { type: 'ok', text: 'Paket kegiatan + media (.zip) diekspor.' } : { type: 'err', text: 'IndexedDB tidak tersedia.' });
  };

  return (
    <div className="space-y-4">
      {/* ===== Pusat ekspor ===== */}
      <section className="card p-5">
        <h2 className="card-title mb-1">Pusat Ekspor &amp; Cetak</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Semua berkas dihasilkan di perangkat ini — tidak ada data yang dikirim ke server.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportExcel} id="btnExcelAll" className="btn btn-primary">
            <Sheet size={14} /> Excel 3 Sheet
          </button>
          <button type="button" onClick={() => setPrintOpen(true)} id="btnPrintPackage" className="btn btn-soft">
            <Printer size={14} /> Cetak Paket Laporan
          </button>
          <button type="button" onClick={exportJson} className="btn btn-soft">
            <FileText size={14} /> Paket .json
          </button>
          <button type="button" onClick={exportZip} className="btn btn-soft">
            <FileArchive size={14} /> Paket .zip (media)
          </button>
        </div>
        {msg && (
          <p role="status" className={`mt-3 text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
          </p>
        )}
      </section>

      {/* ===== Galeri foto ===== */}
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="card-title">Galeri Dokumentasi ({photos.length})</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Foto otomatis dikompresi (maks ~300 KB, 1280px).</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="photoCaption" className="label">Caption</label>
              <input id="photoCaption" type="text" value={caption} onChange={(e) => setCaption(e.target.value)} disabled={locked} className="field" placeholder="Keterangan foto…" />
            </div>
            <label className={`btn btn-primary ${locked ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}>
              <ImagePlus size={14} /> Unggah Foto
              <input
                type="file"
                id="photoUpload"
                accept="image/*"
                className="hidden"
                disabled={locked}
                onChange={(e) => {
                  const file = e.target.files && e.target.files[0];
                  e.target.value = '';
                  uploadPhoto(file);
                }}
              />
            </label>
          </div>
        </div>

        {photos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700">
            📷 Belum ada foto dokumentasi.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {photos.map((p) => (
              <figure key={p.id} className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                <MediaThumb blob={p.blob} alt={p.caption || p.fileName} className="aspect-video w-full object-cover" />
                <figcaption className="truncate px-2.5 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {p.caption || p.fileName}
                </figcaption>
                <button
                  type="button"
                  onClick={() => removeMediaItem(p)}
                  disabled={locked}
                  title="Hapus foto"
                  className="absolute right-1.5 top-1.5 grid h-7 w-7 place-items-center rounded-lg bg-slate-900/70 text-white opacity-0 transition group-hover:opacity-100 disabled:hidden"
                >
                  <Trash2 size={13} />
                </button>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* ===== Arsip berkas ===== */}
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="card-title">Arsip Berkas ({documents.length})</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">PDF undangan, surat tugas, notulensi, dsb.</p>
          </div>
          <label className={`btn btn-soft ${locked ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}>
            <FileText size={14} /> Unggah Berkas
            <input
              type="file"
              id="docUpload"
              className="hidden"
              disabled={locked}
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                e.target.value = '';
                uploadDocument(file);
              }}
            />
          </label>
        </div>

        {documents.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400 dark:border-slate-700">
            🗂️ Belum ada berkas arsip.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {documents.map((d) => (
              <li key={d.id} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
                <FileText size={15} className="shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{d.fileName}</span>
                <span className="shrink-0 text-[11px] text-slate-400">{fmtBytes(d.blob && d.blob.size)}</span>
                <button type="button" onClick={() => downloadMedia(d)} className="mini dup" title="Unduh">
                  <Download size={12} />
                </button>
                <button type="button" onClick={() => removeMediaItem(d)} disabled={locked} className="mini del" title="Hapus">
                  <Trash2 size={12} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PrintPreview
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        event={event}
        items={items}
        attendances={attendances}
        budgets={budgets}
        committees={committees}
        media={media}
        instansi={instansi}
      />
    </div>
  );
}
