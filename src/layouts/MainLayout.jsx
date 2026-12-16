// src/layouts/MainLayout.jsx — shell Lapisan 1 (Sidebar/Topbar navigasi global)
// Rute: /dashboard, /kegiatan, /laporan, /backup  (lihat BLUEPRINT_REKONSTRUKSI.md bagian 2)
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, Calendar, FileText, Database, Menu, X, Archive } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/kegiatan', label: 'Kegiatan', icon: Calendar },
  { to: '/laporan', label: 'Laporan & Arsip', icon: FileText },
  { to: '/backup', label: 'Backup & Pengaturan', icon: Database },
];

function NavLinks({ onNavigate, variant = 'side' }) {
  return (
    <nav className={variant === 'side' ? 'flex flex-col gap-1' : 'flex flex-col gap-1'}>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
              isActive
                ? 'bg-blue-600 text-white shadow-[0_8px_18px_-12px_rgba(37,99,235,0.9)]'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`
          }
        >
          <Icon size={18} strokeWidth={2.2} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function MainLayout() {
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  // tutup drawer setiap berpindah rute
  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen bg-slate-100 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* ===== Sidebar (desktop) ===== */}
      <aside className="sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-5 dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-lg text-white shadow-md">
            📋
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold leading-tight">Agenda Acara</p>
            <p className="truncate text-[11px] text-slate-400">Paripurna · Local-First</p>
          </div>
        </div>

        <NavLinks />

        <div className="mt-auto px-2 pt-4 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          <Archive size={14} className="mb-1 inline-block" /> Data tersimpan di browser
          (IndexedDB) — ingat untuk backup rutin.
        </div>
      </aside>

      {/* ===== Drawer (mobile) ===== */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute left-0 top-0 h-full w-72 bg-white px-4 py-5 shadow-2xl dark:bg-slate-900">
            <div className="mb-6 flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-extrabold">📋 Agenda Acara</span>
              <button
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 dark:border-slate-700"
              >
                <X size={18} />
              </button>
            </div>
            <NavLinks onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      {/* ===== Konten ===== */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/85 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
          <button
            onClick={() => setDrawerOpen((v) => !v)}
            aria-label="Buka menu"
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 dark:border-slate-700 lg:hidden"
          >
            <Menu size={18} />
          </button>

          <span className="text-sm font-bold lg:hidden">Agenda Acara</span>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700 sm:inline">
              Mode Offline
            </span>
            <button
              id="btnThemeLayout"
              onClick={toggleTheme}
              title="Ganti tema"
              aria-label="Ganti tema"
              className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-lg transition hover:border-blue-300 dark:border-slate-700 dark:bg-slate-800"
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </div>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
