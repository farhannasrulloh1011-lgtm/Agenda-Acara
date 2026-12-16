// src/components/workspace/TabRundown.jsx — Tab 2: Rundown (inti aplikasi lama)
// Blueprint 2.4: #itemForm, #itemList, #timeline, anti-overlap, undo/redo,
// drag & drop, shortcut keyboard, field picName + kebutuhanLogistik,
// filter multi-hari, tersambung ke tabel agendaItems (Dexie).
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fmtDur,
  insertItemList,
  moveItemInList,
  moveItemToList,
  toLocalInput,
  toTime,
  totalDurationMs,
  uid,
} from '../../helpers';
import { hasIndexedDB } from '../../db/database';
import { useAgendaItems, useCommittees } from '../../db/hooks';
import { saveItems } from '../../services/eventService';
import ItemForm from '../rundown/ItemForm';
import ItemRow from '../rundown/ItemRow';
import Timeline from '../rundown/Timeline';

const emptyForm = {
  judul: '',
  deskripsi: '',
  mulai: '',
  selesai: '',
  picName: '',
  kebutuhanLogistik: '',
};

const clone = (v) => JSON.parse(JSON.stringify(v));

export default function TabRundown({ event, locked = false }) {
  const { ready, items: stored } = useAgendaItems(event && event.id);
  const committees = useCommittees(event && event.id);

  const [items, setItems] = useState(null);
  const [itemForm, setItemForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('');
  const [day, setDay] = useState('all');
  const [msg, setMsg] = useState(null);
  const [activeId, setActiveId] = useState(null);

  const historyRef = useRef([]);
  const redoRef = useRef([]);

  const showMsg = (text, type = 'info') => setMsg({ text, type });

  /* pesan otomatis menghilang */
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 6000);
    return () => clearTimeout(t);
  }, [msg]);

  /* muat ulang saat berganti kegiatan */
  useEffect(() => {
    setItems(null);
    setItemForm(emptyForm);
    setEditingId(null);
    setFilter('');
    setDay('all');
    setMsg(null);
    setActiveId(null);
    historyRef.current = [];
    redoRef.current = [];
  }, [event && event.id]);

  /* hidrasi sekali dari IndexedDB */
  useEffect(() => {
    if (!ready) return;
    setItems((cur) => (cur === null ? stored : cur));
  }, [ready, stored]);

  const list = items || [];

  /* ---------- persist + riwayat ---------- */
  const persist = (next) => {
    setItems(next);
    if (hasIndexedDB() && event && event.id) {
      saveItems(event.id, next).catch(() =>
        showMsg('Gagal menyimpan rundown ke database lokal.', 'err')
      );
    }
  };

  const commit = (next) => {
    if (locked) return;
    historyRef.current.push(clone(list));
    if (historyRef.current.length > 50) historyRef.current.shift();
    redoRef.current = [];
    persist(next);
  };

  const undo = () => {
    if (locked || !historyRef.current.length) return;
    redoRef.current.push(clone(list));
    persist(historyRef.current.pop());
  };

  const redo = () => {
    if (locked || !redoRef.current.length) return;
    historyRef.current.push(clone(list));
    persist(redoRef.current.pop());
  };

  /* ---------- operasi item ---------- */
  const updateItem = (id, patch) => {
    commit(list.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id) => {
    commit(list.filter((it) => it.id !== id));
  };

  const duplicateItem = (item) => {
    if (locked) return;
    const s = toTime(item.mulai);
    const e = toTime(item.selesai);
    if (s === null || e === null || e <= s) return;
    const dur = e - s;
    const newMulai = e;
    const newSelesai = newMulai + dur;
    for (const o of list) {
      if (o.id === item.id) continue;
      if (newMulai < toTime(o.selesai) && toTime(o.mulai) < newSelesai) {
        showMsg(`Duplikat gagal: waktu overlaps dengan "${o.judul || 'item lain'}".`, 'err');
        return;
      }
    }
    const copy = {
      ...item,
      id: uid(),
      mulai: toLocalInput(newMulai),
      selesai: toLocalInput(newSelesai),
    };
    commit(insertItemList(list, copy));
    showMsg('Item duplikat ditambahkan.', 'ok');
  };

  const moveItem = (id, dir) => {
    if (locked) return;
    commit(moveItemInList(list, id, dir));
  };

  const moveItemTo = (id, targetIndex) => {
    if (locked) return;
    commit(moveItemToList(list, id, targetIndex));
  };

  const handleDropTo = (id, targetId) => {
    const targetIndex = list.findIndex((i) => i.id === targetId);
    if (targetIndex >= 0) moveItemTo(id, targetIndex);
  };

  /* ---------- form item ---------- */
  const submitItemForm = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (locked) return;
    const judul = itemForm.judul.trim();
    const { mulai, selesai } = itemForm;
    const deskripsi = (itemForm.deskripsi || '').trim();
    const picName = (itemForm.picName || '').trim();
    const kebutuhanLogistik = (itemForm.kebutuhanLogistik || '').trim();

    if (!judul || !mulai || !selesai) {
      showMsg('Judul, waktu mulai, dan waktu selesai wajib diisi.', 'err');
      return;
    }
    const s = toTime(mulai);
    const en = toTime(selesai);
    if (s === null || en === null) {
      showMsg('Format waktu tidak valid.', 'err');
      return;
    }
    if (s >= en) {
      showMsg('Waktu selesai harus lebih besar dari waktu mulai.', 'err');
      return;
    }
    const others = list.filter((i) => i.id !== editingId);
    const overlap = others.filter((o) => s < toTime(o.selesai) && toTime(o.mulai) < en);
    if (overlap.length) {
      const names = overlap.map((o) => o.judul || 'item lain').join(', ');
      showMsg('Waktu tidak boleh bertabrakan dengan: ' + names + '.', 'err');
      return;
    }

    if (editingId) {
      updateItem(editingId, { judul, mulai, selesai, deskripsi, picName, kebutuhanLogistik });
      showMsg('Item diperbarui.', 'ok');
    } else {
      commit(insertItemList(list, { id: uid(), judul, mulai, selesai, deskripsi, picName, kebutuhanLogistik }));
      showMsg('Item ditambahkan.', 'ok');
    }
    setItemForm(emptyForm);
    setEditingId(null);
  };

  const startEdit = (item) => {
    if (locked) return;
    setEditingId(item.id);
    setItemForm({
      judul: item.judul || '',
      deskripsi: item.deskripsi || '',
      mulai: item.mulai || '',
      selesai: item.selesai || '',
      picName: item.picName || '',
      kebutuhanLogistik: item.kebutuhanLogistik || '',
    });
    showMsg('Mode edit — ubah data item lalu simpan.', 'info');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setItemForm(emptyForm);
  };

  /* ---------- shortcut keyboard ---------- */
  useEffect(() => {
    const handler = (e) => {
      const target = e.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'z') {
        if (typing) return; // biarkan undo bawaan input
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key && e.key.toLowerCase() === 'y') {
        if (typing) return;
        e.preventDefault();
        redo();
        return;
      }
      if (typing) return;
      if (locked) return;
      if (e.key === 'ArrowDown') {
        if (activeId) moveItem(activeId, 1);
        e.preventDefault();
        return;
      }
      if (e.key === 'ArrowUp') {
        if (activeId) moveItem(activeId, -1);
        e.preventDefault();
        return;
      }
      if (e.key === 'Enter') {
        submitItemForm({ preventDefault: () => {} });
        return;
      }
      if (e.key === 'b' || e.key === 'B') {
        cancelEdit();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  });

  /* ---------- filter ---------- */
  const days = useMemo(
    () => [...new Set(list.map((i) => (i.mulai || '').slice(0, 10)).filter(Boolean))].sort(),
    [list]
  );

  const filteredItems = list.filter((it) => {
    if (day !== 'all' && (it.mulai || '').slice(0, 10) !== day) return false;
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      (it.judul || '').toLowerCase().includes(q) ||
      (it.deskripsi || '').toLowerCase().includes(q) ||
      (it.picName || '').toLowerCase().includes(q)
    );
  });

  const totalMin = Math.round(totalDurationMs(list) / 60000);
  const people = (committees || []).map((c) => c.nama).filter(Boolean);

  return (
    <section className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="card-title">Rundown Agenda</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Susun urutan sesi, cek bentrok waktu, dan atur penanggung jawab tiap item.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30">
            {list.length} item
          </span>
          <span className="rounded-full bg-violet-50 px-3 py-1 font-bold text-violet-700 ring-1 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30">
            total {fmtDur(totalMin)}
          </span>
        </div>
      </div>

      {locked && (
        <div role="status" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
          🔒 Kegiatan terkunci. Rundown hanya bisa dibaca — tekan “Buka Kunci” di header untuk mengubah.
        </div>
      )}

      {items === null ? (
        <p className="py-10 text-center text-sm text-slate-400">Memuat rundown…</p>
      ) : (
        <>
          <ItemForm
            itemForm={itemForm}
            setItemForm={setItemForm}
            onSubmit={submitItemForm}
            editing={!!editingId}
            onCancelEdit={cancelEdit}
            people={people}
            disabled={locked}
          />

          <div id="messages" aria-live="polite" className="mt-4">
            {msg && (
              <div className={`msg ${msg.type}`}>
                <span className="mr-1.5">{msg.type === 'ok' ? '✅' : msg.type === 'err' ? '⚠️' : 'ℹ️'}</span>
                {msg.text}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[220px] flex-1">
              <label htmlFor="itemFilter" className="label">Filter Item</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500">🔎</span>
                <input
                  id="itemFilter"
                  type="text"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Cari judul, deskripsi, atau PIC..."
                  className="field pl-9"
                />
              </div>
            </div>
            <p id="itemCount" className="pb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              {`Menampilkan ${filteredItems.length} dari ${list.length} item`}
            </p>
          </div>

          {days.length > 1 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter hari">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Hari:</span>
              <button
                type="button"
                onClick={() => setDay('all')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition ${
                  day === 'all'
                    ? 'bg-blue-600 text-white ring-blue-600'
                    : 'bg-white text-slate-600 ring-slate-200 hover:border-blue-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                }`}
              >
                Semua
              </button>
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDay(day === d ? 'all' : d)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition ${
                    day === d
                      ? 'bg-blue-600 text-white ring-blue-600'
                      : 'bg-white text-slate-600 ring-slate-200 hover:border-blue-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          <ul id="itemList" aria-label="Daftar item agenda" className="mt-4 space-y-2.5">
            {filteredItems.length === 0 && (
              <li className="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                <div className="mb-1 text-2xl">🗓️</div>
                {list.length === 0
                  ? 'Belum ada item. Tambahkan lewat form di atas.'
                  : 'Tidak ada item yang cocok dengan filter.'}
              </li>
            )}
            {filteredItems.map((item) => (
              <ItemRow
                key={item.id}
                item={item}
                locked={locked}
                onMoveUp={(id) => moveItem(id, -1)}
                onMoveDown={(id) => moveItem(id, 1)}
                onDuplicate={duplicateItem}
                onEdit={startEdit}
                onRemove={removeItem}
                onActivate={(id) => setActiveId(id)}
                onDropTo={handleDropTo}
              />
            ))}
          </ul>

          <div className="mt-6 border-t border-dashed border-slate-200 pt-4 dark:border-slate-700">
            <h3 className="card-title mb-3">Timeline</h3>
            <Timeline items={filteredItems} />
          </div>

          <p className="kbd-hint mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-500 dark:bg-slate-950/50 dark:text-slate-400">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Pintasan:</span>{' '}
            <kbd className="font-mono">Ctrl+Z</kbd> undo · <kbd className="font-mono">Ctrl+Shift+Z</kbd> redo ·{' '}
            <kbd className="font-mono">↑</kbd>/<kbd className="font-mono">↓</kbd> geser item ·{' '}
            <kbd className="font-mono">Enter</kbd> simpan item · <kbd className="font-mono">B</kbd> batal edit
          </p>
        </>
      )}
    </section>
  );
}
