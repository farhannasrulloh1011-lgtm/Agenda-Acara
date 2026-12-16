// src/components/workspace/ComingSoon.jsx — placeholder modul tab yang
// dijadwalkan pada fase berikutnya (menjaga urutan roadmap blueprint).
export default function ComingSoon({ title, phase, description, icon = '🧩', children }) {
  return (
    <section className="card p-6">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-xl">{icon}</span>
        <h2 className="card-title">{title}</h2>
        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
          dijadwalkan Fase {phase}
        </span>
      </div>
      <p className="max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
      {children}
    </section>
  );
}
