// src/context/ThemeContext.jsx — tema light/dark global
// Menyimpan ke kunci yang sama dengan versi lama ('agenda-acara-theme')
// dan menerapkan class .dark + atribut data-theme pada <html>.
import { createContext, useContext, useEffect, useState } from 'react';

export const THEME_KEY = 'agenda-acara-theme';

function readTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || 'light';
  } catch (e) {
    return 'light';
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {
    /* abaikan */
  }
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

/**
 * Ambil state tema. Aman dipanggil tanpa <ThemeProvider> (fallback lokal),
 * sehingga komponen shell bisa dipakai mandiri sebelum provider dipasang.
 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  const [local, setLocal] = useState(readTheme);

  useEffect(() => {
    if (!ctx) applyTheme(local);
  }, [ctx, local]);

  if (ctx) return ctx;
  return {
    theme: local,
    toggleTheme: () => setLocal((t) => (t === 'dark' ? 'light' : 'dark')),
  };
}
