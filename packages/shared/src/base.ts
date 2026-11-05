import { z } from 'zod';

/** Colonnes présentes sur toute table (CLAUDE.md §5). */
export const baseColumns = {
  id: z.uuid(),
  user_id: z.uuid(),
  // PostgREST renvoie les timestamptz avec offset ("…+00:00")
  created_at: z.iso.datetime({ offset: true }),
};

/**
 * Déclare une table à partir de ses colonnes métier. Renvoie :
 * - row    : une ligne lue (front, via PostgREST)
 * - insert : une ligne écrite par un worker. id/created_at sont générés
 *            par Postgres ; user_id est OBLIGATOIRE car la clé secrète
 *            contourne la RLS et auth.uid() y vaut null.
 *
 *   export const mailDigests = defineTable({ day: z.iso.date(), summary: z.string() });
 *   export type MailDigest = z.infer<typeof mailDigests.row>;
 */
export function defineTable<T extends z.ZodRawShape>(columns: T) {
  return {
    row: z.object({ ...baseColumns, ...columns }),
    insert: z.object({ user_id: baseColumns.user_id, ...columns }),
  };
}
