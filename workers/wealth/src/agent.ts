import type { SupabaseClient } from '@supabase/supabase-js';
import { WEALTH_ASSET_CLASSES, WEALTH_CATEGORIES, addDays, wealthAgentSnapshot, zonedToday } from '@perso/shared';
import type { Env } from './env';

/**
 * Endpoints de l'agent « patrimoine » (tâche planifiée Claude, sur
 * l'abonnement). Périmètre du jeton : lire la liste des comptes synchronisés,
 * déposer leurs valeurs et leurs lignes à une date. Rien d'autre : pas de
 * lecture des comptes manuels, pas de suppression de compte.
 */

export async function agentContext(env: Env, db: SupabaseClient) {
  const { data: accounts, error } = await db
    .from('wealth_accounts')
    .select('id, source, external_ref, name, category, currency, archived')
    .eq('user_id', env.OWNER_USER_ID)
    .neq('source', 'manual');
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

  // 1. Comptes : upsert sur (user_id, source, external_ref). La catégorie
  //    proposée par l'agent ne sert qu'à la création ; ensuite on garde celle
  //    déjà en base. archived n'est jamais touché.
  const { data: existing, error: e0 } = await db
    .from('wealth_accounts')
    .select('id, source, external_ref, category')
    .eq('user_id', env.OWNER_USER_ID)
    .neq('source', 'manual');
  if (e0) throw new Error(`lecture wealth_accounts: ${e0.message}`);
  const known = new Map((existing ?? []).map((a) => [`${a.source}:${a.external_ref}`, a]));

  const { data: accounts, error: e1 } = await db
    .from('wealth_accounts')
    .upsert(
      snap.accounts.map((a) => ({
        user_id: env.OWNER_USER_ID,
        source: a.source,
        external_ref: a.external_ref,
        name: a.name,
        institution: a.institution,
        category: known.get(`${a.source}:${a.external_ref}`)?.category ?? a.category,
        currency: a.currency,
      })),
      { onConflict: 'user_id,source,external_ref' },
    )
    .select('id, source, external_ref');
  if (e1) throw new Error(`écriture wealth_accounts: ${e1.message}`);
  const idOf = new Map((accounts ?? []).map((a) => [`${a.source}:${a.external_ref}`, a.id as string]));

  // 2. Valeurs : une par compte et par jour.
  const { error: e2 } = await db.from('wealth_snapshots').upsert(
    snap.accounts.map((a) => ({
      user_id: env.OWNER_USER_ID,
      account_id: idOf.get(`${a.source}:${a.external_ref}`)!,
      as_of: snap.as_of,
      value: a.value,
      value_eur: a.value_eur,
    })),
    { onConflict: 'account_id,as_of' },
  );
  if (e2) throw new Error(`écriture wealth_snapshots: ${e2.message}`);

  // 3. Lignes : remplacement complet pour cette date (un titre vendu disparaît).
  const ids = [...idOf.values()];
  const { error: e3 } = await db.from('wealth_holdings').delete().in('account_id', ids).eq('as_of', snap.as_of);
  if (e3) throw new Error(`suppression wealth_holdings: ${e3.message}`);
  const holdings = snap.accounts.flatMap((a) =>
    a.holdings.map((h) => ({ user_id: env.OWNER_USER_ID, account_id: idOf.get(`${a.source}:${a.external_ref}`)!, as_of: snap.as_of, ...h })),
  );
  if (holdings.length) {
    const { error: e4 } = await db.from('wealth_holdings').insert(holdings);
    if (e4) throw new Error(`écriture wealth_holdings: ${e4.message}`);
  }

  return { as_of: snap.as_of, accounts: ids.length, holdings: holdings.length };
}
