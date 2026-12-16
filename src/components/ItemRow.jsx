import { toTime, fmtDT } from '../helpers';

export default function ItemRow({ item, onMoveUp, onMoveDown, onDuplicate, onEdit, onRemove, onActivate, onDropTo }) {
  const s = toTime(item.mulai);
  const e = toTime(item.selesai);
  return (
    <li
      data-id={item.id}
      className="item group flex flex-col gap-2.5 rounded-2xl border border-slate-200 border-l-4 border-l-blue-500 bg-white px-3.5 py-3 dark:border-slate-700 dark:border-l-blue-500 dark:bg-slate-900/60 sm:flex-row sm:items-center sm:gap-3"
      draggable
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', item.id); e.dataTransfer.effectAllowed = 'move'; }}
      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
      onDrop={(e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData('text/plain');
        if (!id) return;
        let targetId = null;
        if (e.target && e.target.closest) {
          const li = e.target.closest('li');
          if (li && li.dataset.id) targetId = li.dataset.id;
        }
        if (targetId) onDropTo(id, targetId);
      }}
      onMouseEnter={() => onActivate(item.id)}
      onClick={() => onActivate(item.id)}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="item-time min-w-[110px] shrink-0 rounded-xl bg-blue-50 px-2.5 py-1.5 text-center text-xs font-bold tabular-nums text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30">
          <div>{s === null ? '--:--' : fmtDT(s)}</div>
          <div className="text-[10px] font-medium text-blue-400 dark:text-blue-400/80">↓</div>
          <div>{e === null ? '--:--' : fmtDT(e)}</div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
            {item.judul || <span className="italic text-slate-400">(tanpa judul)</span>}
          </div>
          {item.deskripsi && (
            <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{item.deskripsi}</div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 sm:ml-auto sm:justify-end">
        <button onClick={() => onMoveUp(item.id)} title="Geser ke atas" aria-label="Geser ke atas" className="mini up">↑</button>
        <button onClick={() => onMoveDown(item.id)} title="Geser ke bawah" aria-label="Geser ke bawah" className="mini down">↓</button>
        <button onClick={() => onDuplicate(item)} title="Duplikat" className="mini dup">Duplikat</button>
        <button onClick={() => onEdit(item)} title="Edit" className="mini edit">Edit</button>
        <button onClick={() => onRemove(item.id)} title="Hapus" className="mini del">Hapus</button>
      </div>
    </li>
  );
}
