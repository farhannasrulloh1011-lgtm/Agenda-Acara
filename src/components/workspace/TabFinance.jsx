// src/components/workspace/TabFinance.jsx — Tab 5: Keuangan (RAB & Realisasi SPJ)
// Blueprint 3.4: tabel kalkulasi RAB vs realisasi otomatis, unggah foto nota
// terkompresi ke mediaFiles, total rencana/realisasi/selisih.
import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Pencil, Trash2, Wallet } from 'lucide-react';
import { useBudgets, useMediaFiles } from '../../db/hooks';
import { newId } from '../../db/database';
import { putRecord, removeRecord } from '../../services/eventService';
import { deleteMedia, saveImageFile } from '../../services/mediaService';
import MediaThumb from './MediaThumb';

const KATEGORI = ['Konsumsi', 'Transportasi', 'Perlengkapan', 'Honorarium', 'Sewa', 'Publikasi', 'Lainnya'];

const emptyForm = {
  kategori: 'Konsumsi',
  uraianItem: '',
  satuan: 'porsi',
  volRencana: '',
  hargaRencana: '',
  volRealisasi: '',
  hargaRealisasi: '',
  nomorKuitansi: '',
  tanggalTransaksi: '',
};

const rupiah = (n) => `Rp ${(Number(n) || 0).toLocaleString('id-ID')}`;
const jumlah = (vol, harga) => (Number(vol) || 0) * (Number(harga) || 0);

export default function TabFinance({ event, locked = false }) {
  const budgets = useBudgets(event.id);
  const media = useMediaFiles(event.id);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busyReceipt, setBusyReceipt] = useState(null);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  const mediaById = useMemo(() => {
    const map = {};
    for (const m of media) map[m.id] = m;
    return map;
  }, [media]);

  const totals = useMemo(() => {
    let rencana = 0;
    let realisasi = 0;
    for (const b of budgets) {
      rencana += jumlah(b.volRencana, b.hargaRencana);
      realisasi += jumlah(b.volRealisasi, b.hargaRealisasi);
    }
    return { rencana, realisasi, selisih: realisasi - rencana };
  }, [budgets]);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (locked) return;
    if (!form.uraianItem.trim()) {
      setMsg({ type: 'err', text: 'Uraian item wajib diisi.' });
      return;
    }
    const record = {
      id: editingId || newId('bg'),
      eventId: event.id,
      kategori: form.kategori,
      uraianItem: form.uraianItem.trim(),
      satuan: (form.satuan || '').trim(),
      volRencana: Number(form.volRencana) || 0,
      hargaRencana: Number(form.hargaRencana) || 0,
      volRealisasi: Number(form.volRealisasi) || 0,
      hargaRealisasi: Number(form.hargaRealisasi) || 0,
      nomorKuitansi: (form.nomorKuitansi || '').trim(),
      tanggalTransaksi: form.tanggalTransaksi || '',
      receiptMediaId: editingId ? budgets.find((b) => b.id === editingId)?.receiptMediaId || '' : '',
    };
    await putRecord('budgets', record);
    setForm(emptyForm);
    setEditingId(null);
    setMsg({ type: 'ok', text: editingId ? 'Baris anggaran diperbarui.' : 'Baris anggaran ditambahkan.' });
  };

  const startEdit = (b) => {
    if (locked) return;
    setEditingId(b.id);
    setForm({
      kategori: b.kategori || 'Lainnya',
      uraianItem: b.uraianItem || '',
      satuan: b.satuan || '',
      volRencana: b.volRencana ?? '',
      hargaRencana: b.hargaRencana ?? '',
      volRealisasi: b.volRealisasi ?? '',
      hargaRealisasi: b.hargaRealisasi ?? '',
      nomorKuitansi: b.nomorKuitansi || '',
      tanggalTransaksi: b.tanggalTransaksi || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const removeRow = async (b) => {
    if (locked) return;
    if (!window.confirm(`Hapus anggaran "${b.uraianItem}"?`)) return;
    if (b.receiptMediaId) await deleteMedia(b.receiptMediaId);
    await removeRecord('budgets', b.id);
  };

  const uploadReceipt = async (b, file) => {
    if (!file || locked) return;
    setBusyReceipt(b.id);
    try {
      const saved = await saveImageFile({
        eventId: event.id,
        refId: b.id,
        category: 'nota_spj',
        file,
        caption: b.uraianItem || '',
      });
      if (saved) {
        if (b.receiptMediaId) await deleteMedia(b.receiptMediaId);
        await putRecord('budgets', { ...b, receiptMediaId: saved.id });
        setMsg({ type: 'ok', text: 'Foto nota tersimpan (terkompresi).' });
      }
    } catch (err) {
      setMsg({ type: 'err', text: 'Gagal menyimpan nota.' });
    } finally {
      setBusyReceipt(null);
    }
  };

  const previewRencana = jumlah(form.volRencana, form.hargaRencana);
  const previewRealisasi = jumlah(form.volRealisasi, form.hargaRealisasi);

  return (
    <div className="space-y-4">
      {/* ===== Ringkasan ===== */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Total Rencana (RAB)</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-blue-700 dark:text-blue-400">{rupiah(totals.rencana)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Total Realisasi</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">{rupiah(totals.realisasi)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Selisih (Realisasi − RAB)</p>
          <p className={`mt-1 text-xl font-extrabold tabular-nums ${totals.selisih > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-200'}`}>
            {rupiah(totals.selisih)}
          </p>
        </div>
      </div>

      {/* ===== Form ===== */}
      <section className="card p-5">
        <h2 className="card-title mb-1 flex items-center gap-2"><Wallet size={15} /> {editingId ? 'Edit Baris Anggaran' : 'Tambah Baris Anggaran'}</h2>
        <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
          Isi volume dan harga satuan; jumlah dihitung otomatis (volume × harga).
        </p>

        <form onSubmit={submit} className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 xl:grid-cols-6">
          <div>
            <label htmlFor="bgKategori" className="label">Kategori</label>
            <select id="bgKategori" value={form.kategori} onChange={set('kategori')} disabled={locked} className="field">
              {KATEGORI.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <label htmlFor="bgUraian" className="label">Uraian Item *</label>
            <input id="bgUraian" type="text" value={form.uraianItem} onChange={set('uraianItem')} disabled={locked} className="field" placeholder="Konsumsi rapat…" />
          </div>
          <div>
            <label htmlFor="bgSatuan" className="label">Satuan</label>
            <input id="bgSatuan" type="text" value={form.satuan} onChange={set('satuan')} disabled={locked} className="field" placeholder="porsi" />
          </div>
          <div>
            <label htmlFor="bgKuitansi" className="label">No. Kuitansi</label>
            <input id="bgKuitansi" type="text" value={form.nomorKuitansi} onChange={set('nomorKuitansi')} disabled={locked} className="field" placeholder="KW-001" />
          </div>
          <div>
            <label htmlFor="bgTanggal" className="label">Tanggal Transaksi</label>
            <input id="bgTanggal" type="date" value={form.tanggalTransaksi} onChange={set('tanggalTransaksi')} disabled={locked} className="field" />
          </div>

          <div className="col-span-2 grid grid-cols-2 gap-2 rounded-xl bg-blue-50/60 p-2.5 dark:bg-blue-500/10 sm:col-span-3 xl:col-span-3">
            <p className="col-span-2 text-[10px] font-bold uppercase tracking-wide text-blue-700 dark:text-blue-300">Rencana (RAB)</p>
            <div>
              <label htmlFor="bgVolRencana" className="label">Volume</label>
              <input id="bgVolRencana" type="number" min="0" step="any" value={form.volRencana} onChange={set('volRencana')} disabled={locked} className="field" />
            </div>
            <div>
              <label htmlFor="bgHargaRencana" className="label">Harga Satuan</label>
              <input id="bgHargaRencana" type="number" min="0" step="any" value={form.hargaRencana} onChange={set('hargaRencana')} disabled={locked} className="field" />
            </div>
            <p className="col-span-2 text-right text-xs font-bold text-blue-700 dark:text-blue-300">Jumlah: {rupiah(previewRencana)}</p>
          </div>

          <div className="col-span-2 grid grid-cols-2 gap-2 rounded-xl bg-emerald-50/60 p-2.5 dark:bg-emerald-500/10 sm:col-span-3 xl:col-span-3">
            <p className="col-span-2 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Realisasi</p>
            <div>
              <label htmlFor="bgVolRealisasi" className="label">Volume</label>
              <input id="bgVolRealisasi" type="number" min="0" step="any" value={form.volRealisasi} onChange={set('volRealisasi')} disabled={locked} className="field" />
            </div>
            <div>
              <label htmlFor="bgHargaRealisasi" className="label">Harga Satuan</label>
              <input id="bgHargaRealisasi" type="number" min="0" step="any" value={form.hargaRealisasi} onChange={set('hargaRealisasi')} disabled={locked} className="field" />
            </div>
            <p className="col-span-2 text-right text-xs font-bold text-emerald-700 dark:text-emerald-300">Jumlah: {rupiah(previewRealisasi)}</p>
          </div>

          <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-4 xl:col-span-6">
            <button type="submit" className="btn btn-primary" disabled={locked}>
              {editingId ? 'Simpan Perubahan' : 'Tambah Anggaran'}
            </button>
            {editingId && <button type="button" onClick={cancelEdit} className="btn btn-soft">Batal</button>}
            {msg && (
              <span role="status" className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* ===== Tabel ===== */}
      <section className="card overflow-x-auto p-0">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-400 dark:border-slate-700">
              <th className="px-3 py-3 font-bold">Uraian</th>
              <th className="px-3 py-3 text-right font-bold">Rencana</th>
              <th className="px-3 py-3 text-right font-bold">Realisasi</th>
              <th className="px-3 py-3 text-right font-bold">Selisih</th>
              <th className="px-3 py-3 text-center font-bold">Nota</th>
              <th className="px-3 py-3 text-right font-bold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {budgets.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-400">
                  💰 Belum ada anggaran. Tambahkan baris pertama di atas.
                </td>
              </tr>
            )}
            {budgets.map((b) => {
              const rencana = jumlah(b.volRencana, b.hargaRencana);
              const realisasi = jumlah(b.volRealisasi, b.hargaRealisasi);
              const receipt = b.receiptMediaId ? mediaById[b.receiptMediaId] : null;
              return (
                <tr key={b.id} className="border-b border-slate-100 align-top last:border-0 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50">
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">{b.kategori}</span>
                      <span className="text-sm font-semibold">{b.uraianItem}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {b.satuan || '—'}
                      {b.nomorKuitansi ? ` · ${b.nomorKuitansi}` : ''}
                      {b.tanggalTransaksi ? ` · ${b.tanggalTransaksi}` : ''}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                    <div className="font-bold">{rupiah(rencana)}</div>
                    <div className="text-slate-400">{b.volRencana || 0} × {rupiah(b.hargaRencana)}</div>
                  </td>
                  <td className="px-3 py-2.5 text-right text-xs tabular-nums">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">{rupiah(realisasi)}</div>
                    <div className="text-slate-400">{b.volRealisasi || 0} × {rupiah(b.hargaRealisasi)}</div>
                  </td>
                  <td className={`px-3 py-2.5 text-right text-xs font-bold tabular-nums ${realisasi - rencana > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
                    {rupiah(realisasi - rencana)}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {receipt ? (
                      <MediaThumb blob={receipt.blob} alt={`Nota ${b.uraianItem}`} className="mx-auto h-10 w-14 rounded border border-slate-200 object-cover dark:border-slate-700" />
                    ) : (
                      <span className="text-[11px] text-slate-300">belum ada</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1">
                      <label className={`mini dup cursor-pointer ${locked ? 'pointer-events-none opacity-50' : ''}`} title="Unggah foto nota">
                        <ImagePlus size={12} />
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={locked || busyReceipt === b.id}
                          onChange={(e) => {
                            const file = e.target.files && e.target.files[0];
                            e.target.value = '';
                            uploadReceipt(b, file);
                          }}
                        />
                      </label>
                      <button type="button" onClick={() => startEdit(b)} disabled={locked} className="mini edit" title="Edit">
                        <Pencil size={12} />
                      </button>
                      <button type="button" onClick={() => removeRow(b)} disabled={locked} className="mini del" title="Hapus">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
