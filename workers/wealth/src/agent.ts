import type { SupabaseClient } from '@supabase/supabase-js';
import { WEALTH_ASSET_CLASSES, WEALTH_CATEGORIES, addDays, wealthAgentSnapshot, zonedToday } from '@perso/shared';
import type { Env } from './env';
import { persistSnapshot } from './persist';

/**
 * Endpoints de l'agent « patrimoine » (tâche planifiée Claude, sur
 * l'abonnement). Périmètre du jeton : lire la liste des comptes synchronisés,
 * déposer leurs valeurs et leurs lignes à une date. Rien d'autre : pas de
 * lecture des comptes manuels, pas de suppression de compte.
 */

export async function agentContext(env: Env, db: SupabaseClient) {
  const { data: accounts, error } = await db
    .from('wealth_accounts')
    .select('id, source, external_ref, name, category, entity, currency, archived')
    .eq('user_id', env.OWNER_USER_ID)
    // Uniquement les sources que l'agent relève : un compte ibkr_flex (relevé
    // par le worker) ne doit pas pouvoir être confondu avec celui du connecteur.
    .in('source', ['ibkr', 'qonto']);
  if (error) throw new Error(`lecture wealth_accounts: ${error.message}`);

  const ids = (accounts ?? []).map((a) => a.id as string);
  const last = new Map<string, string>();
  if (ids.length) {
    const { data: snaps, error: e2 } = await db.from('wealth_snapshots').select('account_id, as_of').in('account_id', ids).order('as_of', { ascending: false });
    if (e2) throw new Error(`lecture wealth_snapshots: ${e2.message}`);
    for (const s of snaps ?? []) if (!last.has(s.account_id)) last.set(s.account_id, s.as_of);
  }

  return {
    today: zonedToday(env.TIMEZONE),
    known_accounts: (accounts ?? []).map((a) => ({
      source: a.source,
      external_ref: a.external_ref,
      name: a.name,
      category: a.category,
      entity: a.entity,
      currency: a.currency,
      archived: a.archived,
      last_as_of: last.get(a.id) ?? null,
    })),
    categories: WEALTH_CATEGORIES,
    asset_classes: WEALTH_ASSET_CLASSES,
    format: {
      as_of: 'YYYY-MM-DD',
      accounts: [
        {
          source: 'ibkr | qonto',
          external_ref: 'identifiant stable du compte côté source',
          name: 'libellé court',
          institution: 'texte ou null',
          category: 'une valeur de categories',
          currency: 'devise ISO du compte',
          value: 'valeur totale dans la devise du compte',
          value_eur: 'contre-valeur en euros',
          holdings: [{ symbol: '', name: '', asset_class: '', currency: '', quantity: 0, avg_cost: 'nombre ou null', price: 0, value_eur: 0 }],
        },
      ],
    },
  };
}

export async function agentPutSnapshot(env: Env, db: SupabaseClient, body: unknown) {
  const parsed = wealthAgentSnapshot.safeParse(body);
  if (!parsed.success) {
    throw new Error(`invalid: ${JSON.stringify(parsed.error.issues.slice(0, 15).map((i) => ({ path: i.path.join('.'), message: i.message })))}`);
  }
  const snap = parsed.data;
  const today = zonedToday(env.TIMEZONE);
  if (snap.as_of > today || snap.as_of < addDays(today, -31)) throw new Error(`invalid: as_of doit être entre ${addDays(today, -31)} et ${today}`);
  const keys = snap.accounts.map((a) => `${a.source}:${a.external_ref}`);
  if (new Set(keys).size !== keys.length) throw new Error('invalid: compte en double (source + external_ref)');
  for (const a of snap.accounts) {
    const seen = new Set<string>();
    for (const h of a.holdings) {
      if (seen.has(h.symbol)) throw new Error(`invalid: symbole en double dans ${a.source}:${a.external_ref} : ${h.symbol} (un symbole par compte, contrat complet pour une option, une ligne cash par devise)`);
      seen.add(h.symbol);
    }
  }

  return persistSnapshot(env, db, snap.as_of, snap.accounts);
}
