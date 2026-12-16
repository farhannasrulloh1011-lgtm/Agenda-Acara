// src/pages/BackupSettings.jsx — Lapisan 1: Backup & Pengaturan
// Blueprint 4.2: ekspor/restore Full ZIP (JSZip) + pengaturan Kop Instansi.
import { useEffect, useState } from 'react';
import { Database, Download, ImagePlus, Save, Upload, X } from 'lucide-react';
import { useEvents, useSetting } from '../db/hooks';
import { putRecord } from '../services/eventService';
import { compressImage } from '../services/mediaService';
import { exportFullBackupZip, importFullBackupZip } from '../services/backupService';
import MediaThumb from '../components/workspace/MediaThumb';

const EMPTY = { namaInstansi: '', alamatInstansi: '', namaPimpinan: '', nipPimpinan: '' };

export default function BackupSettings() {
  const saved = useSetting('instansi_config');
  const events = useEvents();

  const [form, setForm] = useState(EMPTY);
  const [logoBlob, setLogoBlob] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [restoreMode, setRestoreMode] = useState('merge');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  /* isi form sekali dari pengaturan tersimpan */
  useEffect(() => {
    if (hydrated || !saved) return;
    setForm({
      namaInstansi: saved.namaInstansi || '',
      alamatInstansi: saved.alamatInstansi || '',
      namaPimpinan: saved.namaPimpinan || '',
      nipPimpinan: saved.nipPimpinan || '',
    });
    setLogoBlob(saved.logoBlob || null);
    setHydrated(true);
  }, [saved, hydrated]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const saveInstansi = async (e) => {
    e.preventDefault();
    await putRecord('settings', { key: 'instansi_config', ...form, logoBlob: logoBlob || null });
    setMsg({ type: 'ok', text: 'Pengaturan kop instansi tersimpan.' });
  };

  const onLogo = async (file) => {
    if (!file) return;
    const compressed = await compressImage(file, { maxSizeMB: 0.15, maxWidthOrHeight: 512 });
    setLogoBlob(compressed);
    setMsg({ type: 'info', text: 'Logo dipilih — tekan “Simpan Pengaturan” untuk menyimpan.' });
  };

  const doExport = async () => {
    setBusy(true);
    try {
      const ok = await exportFullBackupZip();
      setMsg(ok ? { type: 'ok', text: 'Backup penuh (.zip) diekspor.' } : { type: 'err', text: 'IndexedDB tidak tersedia di browser ini.' });
    } catch (e) {
      setMsg({ type: 'err', text: `Gagal membuat backup: ${e.message}` });
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async (file) => {
    if (!file) return;
    if (restoreMode === 'replace' && !window.confirm('Timpa SEMUA data lokal dengan isi backup? Tindakan ini tidak bisa dibatalkan.')) {
      return;
    }
    setBusy(true);
    try {
      const res = await importFullBackupZip(file, restoreMode);
      setMsg(
        res
          ? { type: 'ok', text: `Restore selesai (${restoreMode}): ${res.events} kegiatan, ${res.items} item, ${res.media} media.` }
          : { type: 'err', text: 'IndexedDB tidak tersedia di browser ini.' }
      );
    } catch (e) {
      setMsg({ type: 'err', text: `Restore gagal: ${e.message}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Backup &amp; Pengaturan</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Data milik Anda sepenuhnya di perangkat ini ({events.length} kegiatan di IndexedDB).
        </p>
      </div>

      {msg && (
        <p
          role="status"
          className={`text-xs font-semibold ${
            msg.type === 'ok'
              ? 'text-emerald-600 dark:text-emerald-400'
              : msg.type === 'err'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {msg.type === 'ok' ? '✅' : msg.type === 'err' ? '⚠️' : 'ℹ️'} {msg.text}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* ===== Backup penuh ===== */}
        <section className="card p-5">
          <h2 className="card-title mb-1 flex items-center gap-2"><Database size={15} /> Backup &amp; Restore Penuh</h2>
          <p className="mb-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Satu file ZIP berisi <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">database.json</code> (seluruh 7 tabel)
            plus folder <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">media/</code> berisi semua foto, nota, tanda tangan, dan berkas asli.
          </p>

          <button type="button" id="btnBackupExport" onClick={doExport} disabled={busy} className="btn btn-primary">
            <Download size={14} /> {busy ? 'Memproses…' : 'Ekspor Backup (.zip)'}
          </button>

          <div className="mt-5 rounded-2xl border border-dashed border-slate-300 p-3.5 dark:border-slate-700">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Restore dari backup</p>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="restoreMode" className="label">Mode</label>
                <select id="restoreMode" value={restoreMode} onChange={(e) => setRestoreMode(e.target.value)} disabled={busy} className="field">
                  <option value="merge">Gabung (Merge)</option>
                  <option value="replace">Timpa Semua (Replace)</option>
                </select>
              </div>
              <label className={`btn btn-soft ${busy ? 'pointer-events-none opacity-50' : 'cursor-pointer'}`}>
                <Upload size={14} /> Pilih file .zip
                <input
                  type="file"
                  id="restoreFile"
                  accept=".zip,application/zip"
                  className="hidden"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files && e.target.files[0];
                    e.target.value = '';
                    doRestore(file);
                  }}
                />
              </label>
            </div>
            <p className={`mt-2 text-[11px] leading-relaxed ${restoreMode === 'replace' ? 'font-semibold text-rose-500' : 'text-slate-400'}`}>
              {restoreMode === 'replace'
                ? 'Mode Timpa: seluruh data lokal saat ini akan dihapus lebih dulu.'
                : 'Mode Gabung: data dengan id yang sama ditimpa, sisanya ditambahkan.'}
            </p>
          </div>
        </section>

        {/* ===== Kop instansi ===== */}
        <section className="card p-5">
          <h2 className="card-title mb-1 flex items-center gap-2"><Save size={15} /> Profil Instansi (Kop Laporan)</h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Dipakai pada paket cetak laporan (Tab Arsip &amp; Cetak) dan rekap.
          </p>

          <form onSubmit={saveInstansi} className="space-y-3">
            <div>
              <label htmlFor="instNama" className="label">Nama Instansi</label>
              <input id="instNama" type="text" value={form.namaInstansi} onChange={set('namaInstansi')} className="field" placeholder="Pemerintah Kabupaten …" />
            </div>
            <div>
              <label htmlFor="instAlamat" className="label">Alamat Instansi</label>
              <input id="instAlamat" type="text" value={form.alamatInstansi} onChange={set('alamatInstansi')} className="field" placeholder="Jalan, nomor, kota, kode pos…" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="instPimpinan" className="label">Nama Pejabat Penandatangan</label>
                <input id="instPimpinan" type="text" value={form.namaPimpinan} onChange={set('namaPimpinan')} className="field" placeholder="Nama pimpinan" />
              </div>
              <div>
                <label htmlFor="instNip" className="label">NIP Pejabat</label>
                <input id="instNip" type="text" value={form.nipPimpinan} onChange={set('nipPimpinan')} className="field" placeholder="1980…" />
              </div>
            </div>

            <div>
              <span className="label">Logo Instansi</span>
              <div className="flex items-center gap-2">
                {logoBlob ? (
                  <>
                    <MediaThumb blob={logoBlob} alt="Logo instansi" className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-slate-700" />
                    <button type="button" onClick={() => setLogoBlob(null)} className="mini del" title="Hapus logo">
                      <X size={12} />
                    </button>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">Belum ada logo.</span>
                )}
                <label className="btn btn-soft cursor-pointer !px-3 !py-1.5 text-xs">
                  <ImagePlus size={13} /> {logoBlob ? 'Ganti logo' : 'Unggah logo'}
                  <input
                    type="file"
                    id="instLogo"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files && e.target.files[0];
                      e.target.value = '';
                      onLogo(file);
                    }}
                  />
                </label>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full">Simpan Pengaturan</button>
          </form>

          {/* pratinjau kop */}
          <div className="mt-4 rounded-xl border-2 border-double border-slate-300 bg-white p-3 text-center text-slate-900 dark:border-slate-600 dark:bg-slate-100">
            <div className="flex items-center justify-center gap-3">
              {logoBlob && <MediaThumb blob={logoBlob} alt="Logo" className="h-10 w-10 object-contain" />}
              <div>
                <p className="text-sm font-extrabold uppercase leading-tight">{form.namaInstansi || 'NAMA INSTANSI'}</p>
                <p className="text-[10px] text-slate-500">{form.alamatInstansi || 'Alamat instansi belum diatur'}</p>
              </div>
            </div>
            <p className="mt-2 border-t border-slate-300 pt-1 text-[10px] text-slate-500">
              Penandatangan: <span className="font-semibold">{form.namaPimpinan || 'Nama Pimpinan'}</span>
              {form.nipPimpinan ? ` · NIP ${form.nipPimpinan}` : ''}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
