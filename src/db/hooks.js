// src/db/hooks.js — hook React untuk data IndexedDB (Dexie) secara live.
// Semua hook aman dipakai di lingkungan tanpa IndexedDB (jsdom, mode privat):
// hook langsung mengembalikan nilai default tanpa melempar error.
import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db, hasIndexedDB } from './database';

/** Nilai live dari satu query Dexie. */
function useLiveValue(queryFn, fallback, deps) {
  const [value, setValue] = useState(fallback);

  useEffect(() => {
    if (!hasIndexedDB()) return undefined;
    let cancelled = false;
    const sub = liveQuery(queryFn).subscribe({
      next: (v) => {
        if (!cancelled) setValue(v === undefined ? fallback : v);
      },
      error: () => {
        if (!cancelled) setValue(fallback);
      },
    });
    return () => {
      cancelled = true;
      sub.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return value;
}

/** Satu kegiatan berdasarkan id: { ready, event }. */
export function useEvent(id) {
  const [state, setState] = useState({ ready: !hasIndexedDB(), event: null });

  useEffect(() => {
    if (!hasIndexedDB() || !id) {
      setState({ ready: true, event: null });
      return undefined;
    }
    setState({ ready: false, event: null });
    const sub = liveQuery(() => db.events.get(id)).subscribe({
      next: (event) => setState({ ready: true, event: event || null }),
      error: () => setState({ ready: true, event: null }),
    });
    return () => sub.unsubscribe();
  }, [id]);

  return state;
}

/** Seluruh kegiatan, terbaru lebih dulu. */
export function useEvents() {
  return useLiveValue(() => db.events.orderBy('updatedAt').reverse().toArray(), [], []);
}

/** Item rundown satu kegiatan (urut `urutan`): { ready, items }. */
export function useAgendaItems(eventId) {
  const [state, setState] = useState({ ready: !hasIndexedDB(), items: [] });

  useEffect(() => {
    if (!hasIndexedDB() || !eventId) {
      setState({ ready: true, items: [] });
      return undefined;
    }
    setState((s) => ({ ...s, ready: false }));
    const sub = liveQuery(async () => {
      const rows = await db.agendaItems.where('eventId').equals(eventId).toArray();
      return rows.sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
    }).subscribe({
      next: (items) => setState({ ready: true, items }),
      error: () => setState({ ready: true, items: [] }),
    });
    return () => sub.unsubscribe();
  }, [eventId]);

  return state;
}

/** Seluruh item rundown (untuk hitungan cepat di direktori). */
export function useAllAgendaItems() {
  return useLiveValue(() => db.agendaItems.toArray(), [], []);
}

/** Panitia satu kegiatan. */
export function useCommittees(eventId) {
  return useLiveValue(
    () => (eventId ? db.committees.where('eventId').equals(eventId).toArray() : []),
    [],
    [eventId]
  );
}

/** Presensi satu kegiatan. */
export function useAttendances(eventId) {
  return useLiveValue(
    () => (eventId ? db.attendances.where('eventId').equals(eventId).toArray() : []),
    [],
    [eventId]
  );
}

/** Anggaran satu kegiatan. */
export function useBudgets(eventId) {
  return useLiveValue(
    () => (eventId ? db.budgets.where('eventId').equals(eventId).toArray() : []),
    [],
    [eventId]
  );
}

/** Seluruh anggaran (KPI dashboard). */
export function useAllBudgets() {
  return useLiveValue(() => db.budgets.toArray(), [], []);
}

/** Seluruh presensi lintas kegiatan (rekap laporan). */
export function useAllAttendances() {
  return useLiveValue(() => db.attendances.toArray(), [], []);
}

/** Seluruh panitia lintas kegiatan (rekap laporan). */
export function useAllCommittees() {
  return useLiveValue(() => db.committees.toArray(), [], []);
}

/** Media satu kegiatan (metadata + blob). */
export function useMediaFiles(eventId) {
  return useLiveValue(
    () => (eventId ? db.mediaFiles.where('eventId').equals(eventId).toArray() : []),
    [],
    [eventId]
  );
}

/** Satu pengaturan key-value (mis. 'instansi_config'). */
export function useSetting(key) {
  return useLiveValue(() => db.settings.get(key), null, [key]);
}
