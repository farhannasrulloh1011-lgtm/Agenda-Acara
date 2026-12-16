import { toTime, fmtDT } from '../../helpers';

export default function Timeline({ items }) {
  const valid = (items || []).filter((it) => {
    const s = toTime(it.mulai);
    const e = toTime(it.selesai);
    return s !== null && e !== null && e > s;
  });

  if (!valid.length) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        Tidak ada item untuk ditampilkan.
      </p>
    );
  }

  const start = Math.min(...valid.map((it) => toTime(it.mulai)));
  const end = Math.max(...valid.map((it) => toTime(it.selesai)));
  const span = Math.max(end - start, 1);

  return (
    <div id="timeline" className="space-y-1.5">
      <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        <span>{fmtDT(start)}</span>
        <span>{fmtDT(end)}</span>
      </div>
      <div className="space-y-1.5">
        {valid.map((it, i) => {
          const s = toTime(it.mulai);
          const e = toTime(it.selesai);
          const left = ((s - start) / span) * 100;
          const width = Math.max(((e - s) / span) * 100, 4);
          return (
            <div key={it.id} className="flex items-center gap-2">
              <div className="relative h-7 w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800/70">
                <div
                  className="timeline-block absolute inset-y-0 flex items-center truncate rounded-lg bg-gradient-to-r px-2 text-[11px] font-semibold text-white shadow-sm"
                  style={{ left: `${left}%`, width: `${width}%`, maxWidth: 'calc(100% - 8px)' }}
                  title={`${it.judul} (${fmtDT(s)} – ${fmtDT(e)})`}
                >
                  <span className="truncate">{it.judul || '(tanpa judul)'}</span>
                </div>
              </div>
              <span className="w-14 shrink-0 text-right text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                {fmtDT(s).slice(11)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
