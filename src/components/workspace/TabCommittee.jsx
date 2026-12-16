// src/components/workspace/TabCommittee.jsx — Tab 3: Tim (Kepanitiaan & Tugas)
// Blueprint 3.2: susunan panitia per kegiatan + daftar tugas (to-do) dengan
// status selesai. Data tersimpan di tabel committees (Dexie).
import { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Pencil, Trash2, UserPlus } from 'lucide-react';
import { useCommittees } from '../../db/hooks';
import { newId } from '../../db/database';
import { putRecord, removeRecord } from '../../services/eventService';

const ROLES = [
  'Ketua',
  'Wakil Ketua',
  'Sekretaris',
  'Bendahara',
  'Seksi Acara',
  'Seksi Konsumsi',
  'Seksi Humas',
  'Seksi Logistik',
  'Seksi Dokumentasi',
  'Lainnya',
];

const ROLE_BADGE = {
  Ketua: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30',
  'Wakil Ketua': 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30',
  Sekretaris: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  Bendahara: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
};

const emptyForm = { nama: '', nipOrKontak: '', peranPanitia: 'Seksi Acara', tugas: '', isTaskDone: false };

export default function TabCommittee({ event, locked = false }) {
  const members = useCommittees(event.id);
  const sorted = useMemo(
    () => [...members].sort((a, b) => (a.peranPanitia || '').localeCompare(b.peranPanitia || '') || (a.nama || '').localeCompare(b.nama || '')),
    [members]
  );

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  const taskStats = useMemo(() => {
    const withTask = sorted.filter((m) => (m.tugas || '').trim());
    const done = withTask.filter((m) => m.isTaskDone).length;
    return { total: withTask.length, done };
  }, [sorted]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm({ ...form, [key]: value });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (locked) return;
    if (!form.nama.trim()) {
      setMsg({ type: 'err', text: 'Nama panitia wajib diisi.' });
      return;
    }
    const record = {
      id: editingId || newId('cm'),
      eventId: event.id,
      nama: form.nama.trim(),
      nipOrKontak: (form.nipOrKontak || '').trim(),
      peranPanitia: form.peranPanitia,
      tugas: (form.tugas || '').trim(),
      isTaskDone: !!form.isTaskDone,
    };
    await putRecord('committees', record);
    setForm(emptyForm);
    setEditingId(null);
    setMsg({ type: 'ok', text: editingId ? 'Data panitia diperbarui.' : 'Anggota panitia ditambahkan.' });
  };

  const startEdit = (m) => {
    if (locked) return;
    setEditingId(m.id);
    setForm({
      nama: m.nama || '',
      nipOrKontak: m.nipOrKontak || '',
      peranPanitia: m.peranPanitia || 'Lainnya',
      tugas: m.tugas || '',
      isTaskDone: !!m.isTaskDone,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const remove = async (m) => {
    if (locked) return;
    if (!window.confirm(`Hapus "${m.nama}" dari kepanitiaan?`)) return;
    await removeRecord('committees', m.id);
  };

  const toggleTask = async (m) => {
    if (locked || !(m.tugas || '').trim()) return;
    await putRecord('committees', { ...m, isTaskDone: !m.isTaskDone });
  };

  return (
    <div className="space-y-4">
      {/* ===== Form anggota ===== */}
      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="card-title flex items-center gap-2"><UserPlus size={15} /> {editingId ? 'Edit Anggota Panitia' : 'Tambah Anggota Panitia'}</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Anggota panitia otomatis muncul sebagai pilihan PIC di Tab Rundown.
            </p>
          </div>
          {taskStats.total > 0 && (
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700 ring-1 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
              Tugas {taskStats.done}/{taskStats.total} selesai
            </span>
          )}
        </div>

        <form onSubmit={submit} className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div>
            <label htmlFor="cmNama" className="label">Nama *</label>
            <input id="cmNama" type="text" value={form.nama} onChange={set('nama')} disabled={locked} className="field" placeholder="Nama lengkap…" />
          </div>
          <div>
            <label htmlFor="cmKontak" className="label">NIP / Kontak</label>
            <input id="cmKontak" type="text" value={form.nipOrKontak} onChange={set('nipOrKontak')} disabled={locked} className="field" placeholder="NIP atau No. HP…" />
          </div>
          <div>
            <label htmlFor="cmPeran" className="label">Peran</label>
            <select id="cmPeran" value={form.peranPanitia} onChange={set('peranPanitia')} disabled={locked} className="field">
              {ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="cmTugas" className="label">Tugas</label>
            <input id="cmTugas" type="text" value={form.tugas} onChange={set('tugas')} disabled={locked} className="field" placeholder="Koordinator acara…" />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2 xl:col-span-4">
            <button type="submit" className="btn btn-primary" disabled={locked}>
              {editingId ? 'Simpan Perubahan' : 'Tambah Panitia'}
            </button>
            {editingId && (
              <button type="button" onClick={cancelEdit} className="btn btn-soft">Batal</button>
            )}
            {msg && (
              <span role="status" className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {msg.type === 'ok' ? '✅' : '⚠️'} {msg.text}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* ===== Daftar panitia ===== */}
      <section className="card p-5">
        <h2 className="card-title mb-3">Susunan Panitia ({sorted.length})</h2>
        {sorted.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700">
            👥 Belum ada panitia. Tambahkan lewat form di atas.
          </p>
        ) : (
          <ul className="space-y-2">
            {sorted.map((m) => (
              <li key={m.id} className="flex flex-col gap-2 rounded-2xl border border-slate-200 px-3.5 py-3 dark:border-slate-700 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold">{m.nama}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${ROLE_BADGE[m.peranPanitia] || 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'}`}>
                      {m.peranPanitia || 'Lainnya'}
                    </span>
                    {m.nipOrKontak && <span className="text-[11px] text-slate-400">{m.nipOrKontak}</span>}
                  </div>
                  {m.tugas ? (
                    <label className="mt-1.5 flex cursor-pointer items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={!!m.isTaskDone}
                        onChange={() => toggleTask(m)}
                        disabled={locked}
                        className="mt-0.5 accent-violet-600"
                      />
                      <span className={m.isTaskDone ? 'text-slate-400 line-through' : ''}>{m.tugas}</span>
                    </label>
                  ) : (
                    <p className="mt-1 text-[11px] italic text-slate-400">Belum ada tugas</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => startEdit(m)} disabled={locked} className="mini edit" title="Edit">
                    <Pencil size={12} />
                  </button>
                  <button type="button" onClick={() => remove(m)} disabled={locked} className="mini del" title="Hapus">
                    <Trash2 size={12} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ===== Ringkasan tugas ===== */}
      <section className="card p-5">
        <h2 className="card-title mb-3 flex items-center gap-2"><ClipboardList size={15} /> Daftar Tugas Panitia</h2>
        {taskStats.total === 0 ? (
          <p className="text-xs text-slate-400">Belum ada tugas. Isi kolom “Tugas” saat menambah panitia.</p>
        ) : (
          <>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all"
                style={{ width: `${Math.round((taskStats.done / taskStats.total) * 100)}%` }}
              />
            </div>
            <ul className="mt-3 space-y-1.5">
              {sorted.filter((m) => (m.tugas || '').trim()).map((m) => (
                <li key={m.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!m.isTaskDone} onChange={() => toggleTask(m)} disabled={locked} className="accent-violet-600" />
                  <span className={`min-w-0 flex-1 truncate ${m.isTaskDone ? 'text-slate-400 line-through' : ''}`}>{m.tugas}</span>
                  <span className="shrink-0 text-[11px] text-slate-400">{m.nama}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
