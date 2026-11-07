import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { LoggedSet, ProgramDay, SessionEntry, TrainingSession } from '@perso/shared';
import { keys, upsertSession, type SessionUpsert } from '../api';

/**
 * Séance en cours = un brouillon dans localStorage (API native, aucune
 * dépendance). Choix assumé face à CLAUDE.md §7 (Dexie) : il n'y a jamais
 * qu'UN brouillon, de quelques Ko, et il vit le temps d'une séance. Dexie se
 * justifierait pour un historique écrit hors ligne sur plusieurs jours.
 *
 * Synchronisation : le brouillon est upserté (id client) après chaque série
 * dès que le réseau le permet. Hors ligne en salle, rien n'est perdu : il est
 * renvoyé au retour du réseau, même après un redémarrage de l'app. Une
 * séance terminée ET confirmée en base est retirée du stockage local par le
 * module (index.tsx), hors de l'écran de séance.
 */

export type Phase = 'intro' | 'work' | 'log' | 'rest' | 'done';

export interface Draft {
  v: 1;
  id: string;
  day: string;
  week_start: string;
  title: string;
  kind: ProgramDay['kind'];
  plan: ProgramDay;
  deload: boolean;
  started_at: string;
  idx: number;
  phase: Phase;
  /** Fin du chrono en cours (ms epoch), null si pas de chrono. */
  endsAt: number | null;
  /** Chrono en pause : ms restantes. */
  pausedLeft: number | null;
  /** Compte à rebours "Prépare-toi" avant un effort chronométré (ms epoch). */
  prepUntil: number | null;
  /** Dernière gorgée signalée (ms epoch) : rythme les rappels d'hydratation. */
  hydratedAt?: number | null;
  entries: SessionEntry[];
  swaps: Record<string, string>;
  finished_at: string | null;
  feeling: number | null;
  notes: string;
  /** Révision locale non encore confirmée par Supabase. */
  dirty: number;
  synced: number;
}

const KEY = 'training:active';
let cache: Draft | null | undefined;
const listeners = new Set<() => void>();

function read(): Draft | null {
  if (cache !== undefined) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    cache = null;
  }
  return cache;
}

function write(d: Draft | null) {
  cache = d;
  try {
    if (d) localStorage.setItem(KEY, JSON.stringify(d));
    else localStorage.removeItem(KEY);
  } catch {
    // Stockage indisponible (navigation privée) : la séance tient en mémoire.
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDraft(): [Draft | null, (fn: (d: Draft) => Draft) => void] {
  const d = useSyncExternalStore(subscribe, read, () => null);
  const update = useCallback((fn: (d: Draft) => Draft) => {
    const cur = read();
    if (cur) write(fn(cur));
  }, []);
  return [d, update];
}

export const getDraft = read;
export const clearDraft = () => write(null);

export function startDraft(p: { day: string; week_start: string; plan: ProgramDay; deload: boolean }): Draft {
  const d: Draft = {
    v: 1,
    id: crypto.randomUUID(),
    day: p.day,
    week_start: p.week_start,
    title: p.plan.title,
    kind: p.plan.kind,
    plan: p.plan,
    deload: p.deload,
    started_at: new Date().toISOString(),
    idx: 0,
    phase: 'intro',
    endsAt: null,
    pausedLeft: null,
    prepUntil: null,
    entries: [],
    swaps: {},
    finished_at: null,
    feeling: null,
    notes: '',
    dirty: 0,
    synced: 0,
  };
  write(d);
  return d;
}

/** Ajoute une série au journal du brouillon (et le marque à synchroniser). */
export function addSet(d: Draft, ex: string, target: SessionEntry['target'], set: LoggedSet): Draft {
  const entries = d.entries.map((e) => ({ ...e, sets: [...e.sets] }));
  let en = entries.find((e) => e.ex === ex);
  if (!en) {
    en = { ex, target, sets: [] };
    entries.push(en);
  }
  en.sets.push(set);
  return { ...d, entries, dirty: d.dirty + 1 };
}

export function removeLastSet(d: Draft, ex: string): Draft {
  const entries = d.entries.map((e) => (e.ex === ex ? { ...e, sets: e.sets.slice(0, -1) } : e)).filter((e) => e.sets.length > 0);
  return { ...d, entries, dirty: d.dirty + 1 };
}

export function toRow(d: Draft): SessionUpsert {
  const end = d.finished_at ? Date.parse(d.finished_at) : Date.now();
  return {
    id: d.id,
    day: d.day,
    week_start: d.week_start,
    title: d.title.slice(0, 60),
    kind: d.kind,
    started_at: d.started_at,
    finished_at: d.finished_at,
    duration_s: Math.max(0, Math.round((end - Date.parse(d.started_at)) / 1000)),
    entries: d.entries,
    feeling: d.feeling,
    notes: d.notes,
  };
}

/**
 * Pousse le brouillon quand il a changé. Retente toutes les 15 s et au retour
 * du réseau.
 */
export function useDraftSync() {
  const qc = useQueryClient();
  const [d] = useDraft();
  const busy = useRef(false);

  const push = useCallback(async () => {
    const cur = read();
    if (!cur || busy.current || cur.synced >= cur.dirty || !navigator.onLine) return;
    busy.current = true;
    const rev = cur.dirty;
    try {
      await upsertSession(toRow(cur));
      const now = read();
      if (now && now.id === cur.id) {
        write({ ...now, synced: Math.max(now.synced, rev) });
        if (cur.finished_at) {
          // Le journal inclut la séance : progression et recommandations à jour.
          const row = toRow(cur);
          qc.setQueryData<TrainingSession[]>(keys.sessions, (old) => [{ ...row, user_id: '', created_at: row.started_at, updated_at: new Date().toISOString() }, ...(old ?? []).filter((s) => s.id !== row.id)]);
          void qc.invalidateQueries({ queryKey: keys.sessions });
        }
      }
    } catch {
      // Réseau mort ou refus : on retentera.
    } finally {
      busy.current = false;
    }
  }, [qc]);

  useEffect(() => {
    void push();
  }, [d?.dirty, push]);

  useEffect(() => {
    const on = () => void push();
    window.addEventListener('online', on);
    const t = setInterval(on, 15_000);
    return () => {
      window.removeEventListener('online', on);
      clearInterval(t);
    };
  }, [push]);

  return d ? { pending: d.dirty > d.synced, finished: !!d.finished_at, title: d.title } : null;
}
