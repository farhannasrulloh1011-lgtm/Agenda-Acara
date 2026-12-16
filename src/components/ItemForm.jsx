import { useEffect, useRef } from 'react';

export default function ItemForm({ itemForm, setItemForm, onSubmit, editing, onCancelEdit }) {
  const judulRef = useRef(null);

  // saat masuk mode edit, langsung fokus ke judul agar bisa langsung diketik
  useEffect(() => {
    if (editing && judulRef.current) judulRef.current.focus();
  }, [editing]);

  return (
    <form
      id="itemForm"
      onSubmit={onSubmit}
      className={`grid grid-cols-1 gap-3.5 rounded-2xl border p-4 transition md:grid-cols-2 ${
        editing
          ? 'border-amber-300 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/10'
          : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/40'
      }`}
    >
      <div className="flex items-center justify-between gap-2 md:col-span-2">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          {editing ? '✏️ Edit Item' : '➕ Tambah Item'}
        </h3>
        <span className="hidden text-[11px] text-slate-400 dark:text-slate-500 md:inline">
          Enter untuk menyimpan
        </span>
      </div>

      <div>
        <label htmlFor="itemJudul" className="label">Judul Item *</label>
        <input
          id="itemJudul"
          ref={judulRef}
          type="text"
          placeholder="Judul kegiatan…"
          value={itemForm.judul}
          onChange={(e) => setItemForm({ ...itemForm, judul: e.target.value })}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="itemDeskripsi" className="label">Deskripsi</label>
        <input
          id="itemDeskripsi"
          type="text"
          placeholder="Keterangan tambahan…"
          value={itemForm.deskripsi}
          onChange={(e) => setItemForm({ ...itemForm, deskripsi: e.target.value })}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="itemMulai" className="label">Waktu Mulai *</label>
        <input
          id="itemMulai"
          type="datetime-local"
          value={itemForm.mulai}
          onChange={(e) => setItemForm({ ...itemForm, mulai: e.target.value })}
          className="field"
        />
      </div>
      <div>
        <label htmlFor="itemSelesai" className="label">Waktu Selesai *</label>
        <input
          id="itemSelesai"
          type="datetime-local"
          value={itemForm.selesai}
          onChange={(e) => setItemForm({ ...itemForm, selesai: e.target.value })}
          className="field"
        />
      </div>

      <div className="flex gap-2 md:col-span-2">
        <button type="submit" id="itemSubmitBtn" className="btn btn-primary flex-1">
          {editing ? 'Simpan Perubahan' : 'Tambahkan Item'}
        </button>
        <button
          type="button"
          id="btnCancelItem"
          onClick={onCancelEdit}
          hidden={!editing}
          className="btn btn-soft flex-1"
        >
          Batalkan Edit
        </button>
      </div>
    </form>
  );
}
