import type { SupabaseClient } from '@supabase/supabase-js';
import type { WealthAssetClass, WealthCategory, WealthEntity, WealthZone } from '@perso/shared';
import type { Env } from './env';

export type SyncSource = 'ibkr' | 'qonto' | 'ibkr_flex';

export interface SyncHolding {
  symbol: string;
  name: string | null;
  asset_class: WealthAssetClass;
  currency: string;
  quantity: number;
  avg_cost: number | null;
  price: number;
  value_eur: number;
}

export interface SyncAccount {
  source: SyncSource;
  external_ref: string;
  name: string;
  institution: string | null;
  category: WealthCategory;
  currency: string;
  value: number;
  value_eur: number;
  holdings: SyncHolding[];
}

/** Classement par défaut à la création d'un compte synchronisé. */
const DEFAULTS: Record<SyncSource, { entity: WealthEntity; zone: WealthZone }> = {
  qonto: { entity: 'pro', zone: 'fr' }, // compte de la société
  ibkr: { entity: 'perso', zone: 'intl' }, // connecteur claude.ai = compte personnel
  ibkr_flex: { entity: 'pro', zone: 'intl' }, // Flex Web Service = compte de la société
};

const key = (a: { source: string; external_ref: string | null }) => `${a.source}:${a.external_ref}`;

/**
 * Écrit une photo de comptes synchronisés à une date : comptes (upsert),
 * valeurs (une par compte et par jour), lignes (remplacées pour cette date).
 * Ce que l'utilisateur règle dans le hub n'est jamais écrasé : catégorie,
 * perso/pro, zone, archivage (et le nom pour les comptes Flex).
 */
export async function persistSnapshot(env: Env, db: SupabaseClient, asOf: string, accounts: SyncAccount[]) {
  const sources = [...new Set(accounts.map((a) => a.source))];
  const { data: existing, error: e0 } = await db
    .from('wealth_accounts')
    .select('id, source, external_ref, name, category, entity, zone')
    .eq('user_id', env.OWNER_USER_ID)
    .in('source', sources);
  if (e0) throw new Error(`lecture wealth_accounts: ${e0.message}`);
  const known = new Map((existing ?? []).map((a) => [key(a), a]));

  const { data: rows, error: e1 } = await db
    .from('wealth_accounts')
    .upsert(
      accounts.map((a) => {
        const k = known.get(key(a));
        return {
          user_id: env.OWNER_USER_ID,
          source: a.source,
          external_ref: a.external_ref,
          name: a.source === 'ibkr_flex' && k ? k.name : a.name,
          institution: a.institution,
          category: k?.category ?? a.category,
          entity: k?.entity ?? DEFAULTS[a.source].entity,
          zone: k?.zone ?? DEFAULTS[a.source].zone,
          currency: a.currency,
        };
      }),
      { onConflict: 'user_id,source,external_ref' },
    )
    .select('id, source, external_ref');
  if (e1) throw new Error(`écriture wealth_accounts: ${e1.message}`);
  const idOf = new Map((rows ?? []).map((a) => [key(a), a.id as string]));

  const { error: e2 } = await db.from('wealth_snapshots').upsert(
    accounts.map((a) => ({ user_id: env.OWNER_USER_ID, account_id: idOf.get(key(a))!, as_of: asOf, value: a.value, value_eur: a.value_eur })),
    { onConflict: 'account_id,as_of' },
  );
  if (e2) throw new Error(`écriture wealth_snapshots: ${e2.message}`);

  // Lignes : remplacement complet pour cette date (un titre vendu disparaît).
  const ids = [...idOf.values()];
  const { error: e3 } = await db.from('wealth_holdings').delete().in('account_id', ids).eq('as_of', asOf);
  if (e3) throw new Error(`suppression wealth_holdings: ${e3.message}`);
  const holdings = accounts.flatMap((a) => a.holdings.map((h) => ({ user_id: env.OWNER_USER_ID, account_id: idOf.get(key(a))!, as_of: asOf, ...h })));
  if (holdings.length) {
    const { error: e4 } = await db.from('wealth_holdings').insert(holdings);
    if (e4) throw new Error(`écriture wealth_holdings: ${e4.message}`);
  }
  return { as_of: asOf, accounts: ids.length, holdings: holdings.length };
}
