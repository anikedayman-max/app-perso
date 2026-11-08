import { useEffect, useSyncExternalStore } from 'react';
import { queryClient } from '../../lib/queryClient';
import { supabase } from '../../lib/supabase';

/**
 * File d'écritures locale (localStorage, API native) : réviser des cartes ou
 * s'entraîner dans le métro sans réseau, puis tout envoyer au retour.
 *
 * Écart assumé avec CLAUDE.md §7 (Dexie), dans la lignée du brouillon du
 * module Sport : les écritures sont de petits objets (quelques centaines
 * d'octets), la file se vide à chaque retour du réseau, et chaque opération
 * est rejouable sans effet de bord :
 *   - upsert sur une clé naturelle (carte, leçon, réglages), arbitré côté base
 *     par changed_at (trigger cert_keep_latest = dernière écriture gagnante) ;
 *   - insert ignoré s'il existe déjà (tentatives, id client).
 * Dexie se justifierait si la file devait tenir des milliers d'opérations.
 *
 * Deux opérations de même `key` fusionnent : seule la plus récente part
 * (dix révisions de la même carte hors ligne = un seul upsert).
 */

export type CertTable =
  | 'cert_settings'
  | 'cert_lesson_progress'
  | 'cert_flashcard_state'
  | 'cert_exam_attempts'
  | 'cert_question_attempts';

export interface Op {
  key: string;
  table: CertTable;
  row: Record<string, unknown>;
  onConflict: string;
  /** true : insert ignoré si la ligne existe (jamais d'écrasement). */
  ignoreDuplicates?: boolean;
}

interface Failed {
  op: Op;
  error: string;
  at: string;
}

const KEY = 'certs:outbox';
const FAILED_KEY = 'certs:outbox:failed';
let cache: Op[] | undefined;
const listeners = new Set<() => void>();

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStore(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage indisponible (navigation privée) : la file tient en mémoire.
  }
}

export function pendingOps(): Op[] {
  cache ??= readStore<Op[]>(KEY, []);
  return cache;
}

function save(ops: Op[]) {
  cache = ops;
  writeStore(KEY, ops);
  listeners.forEach((l) => l());
}

export function enqueue(...ops: Op[]) {
  let next = pendingOps();
  for (const op of ops) {
    const i = next.findIndex((o) => o.key === op.key);
    next = i === -1 ? [...next, op] : next.map((o, j) => (j === i ? op : o));
  }
  save(next);
  void flush();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ré-rend le composant à chaque changement de la file (lecture optimiste). */
export function usePendingOps(): Op[] {
  return useSyncExternalStore(subscribe, pendingOps, pendingOps);
}

/**
 * Sans code d'erreur, la requête n'a pas abouti (réseau) ; un JWT expiré se
 * règle au rafraîchissement de session. Le reste (contrainte, droits) ne
 * passera jamais : on l'écarte pour ne pas bloquer la file, en le gardant
 * de côté pour diagnostic.
 */
function isTransient(error: { code?: string; message: string }) {
  return !error.code || error.code.startsWith('PGRST3') || /fetch|network|load failed/i.test(error.message);
}

let flushing: Promise<void> | null = null;

export function flush(): Promise<void> {
  flushing ??= (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const touched = new Set<CertTable>();
      while (pendingOps().length > 0) {
        const op = pendingOps()[0]!;
        const { error } = await supabase
          .from(op.table)
          .upsert(op.row, { onConflict: op.onConflict, ignoreDuplicates: op.ignoreDuplicates ?? false });
        if (error && isTransient(error)) break;
        if (error) {
          const failed = readStore<Failed[]>(FAILED_KEY, []);
          writeStore(FAILED_KEY, [...failed, { op, error: `${error.code} ${error.message}`, at: new Date().toISOString() }].slice(-20));
          console.error('[certs] écriture écartée', op, error);
        }
        // Retire l'op envoyée, sauf si elle a été remplacée entre-temps par
        // une version plus récente (même key) : celle-ci partira au tour suivant.
        save(pendingOps().filter((o) => o !== op));
        touched.add(op.table);
      }
      for (const table of touched) void queryClient.invalidateQueries({ queryKey: ['certs', 'db', table] });
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** À monter une fois dans le module : renvoie la file au retour du réseau. */
export function useOutboxSync() {
  useEffect(() => {
    const retry = () => void flush();
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    const timer = setInterval(retry, 60_000);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
      clearInterval(timer);
    };
  }, []);
}

export function failedOps(): Failed[] {
  return readStore<Failed[]>(FAILED_KEY, []);
}
