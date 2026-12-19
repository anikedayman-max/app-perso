import { z } from 'zod';
import { defineTable } from './base';

const isoTs = z.iso.datetime({ offset: true });

// Constantes préfixées WEALTH_ : index.ts réexporte tous les modules avec
// `export *`, un CATEGORIES nu entrerait en collision.

export const WEALTH_CATEGORIES = ['cash', 'livret', 'pea', 'cto', 'assurance_vie', 'crypto', 'immobilier', 'or', 'materiel', 'autre'] as const;
export const wealthCategory = z.enum(WEALTH_CATEGORIES);
export type WealthCategory = z.infer<typeof wealthCategory>;
export const WEALTH_CATEGORY_LABELS: Record<WealthCategory, string> = {
  cash: 'Comptes courants',
  livret: 'Livrets',
  pea: 'PEA',
  cto: 'Compte-titres',
  assurance_vie: 'Assurance-vie',
  crypto: 'Crypto',
  immobilier: 'Immobilier',
  or: 'Or',
  materiel: 'Matériel',
  autre: 'Autres',
};

export const WEALTH_SOURCES = ['manual', 'ibkr', 'qonto', 'ibkr_flex'] as const;
export const wealthSource = z.enum(WEALTH_SOURCES);
export type WealthSource = z.infer<typeof wealthSource>;
export const WEALTH_SOURCE_LABELS: Record<WealthSource, string> = {
  manual: 'Saisie manuelle',
  ibkr: 'Interactive Brokers',
  qonto: 'Qonto',
  ibkr_flex: 'Interactive Brokers (Flex)',
};

/** Perso = patrimoine privé ; pro = la société (SASU). */
export const WEALTH_ENTITIES = ['perso', 'pro'] as const;
export const wealthEntity = z.enum(WEALTH_ENTITIES);
export type WealthEntity = z.infer<typeof wealthEntity>;
export const WEALTH_ENTITY_LABELS: Record<WealthEntity, string> = { perso: 'Perso', pro: 'Pro' };

export const WEALTH_ZONES = ['fr', 'ma', 'intl'] as const;
export const wealthZone = z.enum(WEALTH_ZONES);
export type WealthZone = z.infer<typeof wealthZone>;
export const WEALTH_ZONE_LABELS: Record<WealthZone, string> = { fr: 'France', ma: 'Maroc', intl: 'International' };

export const WEALTH_ASSET_CLASSES = ['action', 'etf', 'obligation', 'fonds', 'option', 'crypto', 'cash', 'autre'] as const;
export const wealthAssetClass = z.enum(WEALTH_ASSET_CLASSES);
export type WealthAssetClass = z.infer<typeof wealthAssetClass>;

const currency = z.string().regex(/^[A-Z]{3}$/);
const day = z.iso.date();
/** numeric(14,2) : bornes larges, mais finies. */
const money = z.number().finite().min(-1e12).max(1e12);
const qty = z.number().finite().min(-1e14).max(1e14);

// ------------------------------------------------------------------ tables

export const wealthAccounts = defineTable({
  updated_at: isoTs,
  name: z.string().min(1).max(80),
  institution: z.string().max(80).nullable(),
  category: wealthCategory,
  currency,
  source: wealthSource,
  external_ref: z.string().max(120).nullable(),
  archived: z.boolean(),
  entity: wealthEntity,
  zone: wealthZone,
});
export type WealthAccount = z.infer<typeof wealthAccounts.row>;

export const wealthSnapshots = defineTable({
  updated_at: isoTs,
  account_id: z.uuid(),
  as_of: day,
  value: money,
  value_eur: money,
});
export type WealthSnapshot = z.infer<typeof wealthSnapshots.row>;

export const wealthHoldings = defineTable({
  account_id: z.uuid(),
  as_of: day,
  symbol: z.string().min(1).max(40),
  name: z.string().max(160).nullable(),
  asset_class: wealthAssetClass,
  currency,
  quantity: qty,
  avg_cost: qty.nullable(),
  price: qty,
  value_eur: money,
});
export type WealthHolding = z.infer<typeof wealthHoldings.row>;

// ------------------------------------------------- charge utile de l'agent

/**
 * Ce que la tâche planifiée dépose sur PUT /agent/snapshot (worker wealth).
 * Une photo complète des comptes synchronisés (IBKR, Qonto) à une date.
 */
export const wealthAgentHolding = z.object({
  symbol: z.string().min(1).max(40),
  name: z.string().max(160).nullable().default(null),
  asset_class: wealthAssetClass,
  currency,
  quantity: qty,
  avg_cost: qty.nullable().default(null),
  price: qty,
  value_eur: money,
});

export const wealthAgentAccount = z.object({
  source: z.enum(['ibkr', 'qonto']),
  external_ref: z.string().min(1).max(120),
  name: z.string().min(1).max(80),
  institution: z.string().max(80).nullable().default(null),
  category: wealthCategory,
  currency,
  value: money,
  value_eur: money,
  holdings: z.array(wealthAgentHolding).max(500).default([]),
});

export const wealthAgentSnapshot = z.object({
  as_of: day,
  accounts: z.array(wealthAgentAccount).min(1).max(50),
});
export type WealthAgentSnapshot = z.infer<typeof wealthAgentSnapshot>;

// ------------------------------------------------------------- calculs purs

const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * Dernière valeur connue de chaque compte à la date `asOf` (incluse).
 * Les comptes sans valeur à cette date sont absents.
 */
export function latestByAccount(snapshots: Pick<WealthSnapshot, 'account_id' | 'as_of' | 'value_eur'>[], asOf?: string) {
  const out = new Map<string, { as_of: string; value_eur: number }>();
  for (const s of snapshots) {
    if (asOf && s.as_of > asOf) continue;
    const cur = out.get(s.account_id);
    if (!cur || s.as_of > cur.as_of) out.set(s.account_id, { as_of: s.as_of, value_eur: s.value_eur });
  }
  return out;
}

/**
 * Patrimoine net jour par jour : à chaque date où une valeur change, somme
 * de la dernière valeur connue de chaque compte (report de la précédente).
 * `accountIds` : comptes à inclure (ex. non archivés).
 */
export function netWorthSeries(snapshots: (Pick<WealthSnapshot, 'account_id' | 'as_of' | 'value_eur'> & { amount?: number })[], accountIds?: Set<string>) {
  const rows = snapshots.filter((s) => !accountIds || accountIds.has(s.account_id)).sort((a, b) => a.as_of.localeCompare(b.as_of));
  const current = new Map<string, number>();
  const series: { day: string; total: number }[] = [];
  for (let i = 0; i < rows.length; i++) {
    const s = rows[i]!;
    current.set(s.account_id, s.amount ?? s.value_eur);
    if (rows[i + 1]?.as_of === s.as_of) continue;
    let total = 0;
    for (const v of current.values()) total += v;
    series.push({ day: s.as_of, total: cents(total) });
  }
  return series;
}

/** Répartition par catégorie (valeurs positives = actifs ; une dette est négative). */
export function wealthAllocation(accounts: Pick<WealthAccount, 'id' | 'category'>[], latest: Map<string, { value_eur: number; amount?: number }>) {
  const byCat = new Map<WealthCategory, number>();
  for (const a of accounts) {
    const v = latest.get(a.id)?.amount ?? latest.get(a.id)?.value_eur;
    if (v === undefined) continue;
    byCat.set(a.category, (byCat.get(a.category) ?? 0) + v);
  }
  const assets = [...byCat.values()].filter((v) => v > 0).reduce((s, v) => s + v, 0);
  return WEALTH_CATEGORIES.filter((c) => byCat.has(c))
    .map((c) => {
      const value = cents(byCat.get(c)!);
      return { category: c, value, pct: assets > 0 && value > 0 ? value / assets : 0 };
    })
    .sort((a, b) => b.value - a.value);
}

/** Total par clé (perso/pro, zone…), part calculée sur les valeurs positives. */
export function wealthBreakdown<A extends { id: string }, K extends string>(accounts: A[], latest: Map<string, { value_eur: number }>, keyOf: (a: A) => K) {
  const by = new Map<K, number>();
  for (const a of accounts) {
    const v = latest.get(a.id)?.value_eur;
    if (v === undefined) continue;
    by.set(keyOf(a), (by.get(keyOf(a)) ?? 0) + v);
  }
  const assets = [...by.values()].filter((v) => v > 0).reduce((s, v) => s + v, 0);
  return [...by.entries()]
    .map(([key, v]) => ({ key, value: cents(v), pct: assets > 0 && v > 0 ? v / assets : 0 }))
    .sort((a, b) => b.value - a.value);
}

// ------------------------------------------------------------------- vues

/**
 * Quatre destinations bancaires : entité (perso | pro) × pays.
 * Le filtre du patrimoine inclut aussi les biens non bancaires.
 */
export const WEALTH_VIEWS = ['fr-perso', 'fr-pro', 'ma-perso', 'ma-pro'] as const;
export const wealthView = z.enum(WEALTH_VIEWS);
export type WealthView = z.infer<typeof wealthView>;
export const WEALTH_VIEW_LABELS: Record<WealthView, string> = {
  'fr-perso': 'France Perso',
  'fr-pro': 'France Pro',
  'ma-perso': 'Maroc Perso',
  'ma-pro': 'Maroc Pro',
};

export function viewParts(v: WealthView): { entity: WealthEntity; country: 'fr' | 'ma' } {
  const [country, entity] = v.split('-') as ['fr' | 'ma', WealthEntity];
  return { entity, country };
}

const OTHER_ASSET_CATEGORIES: readonly WealthCategory[] = ['immobilier', 'crypto', 'or', 'materiel', 'autre'];

/** Bien ou actif saisi à la main qui n'est ni un compte bancaire ni un compte titres. */
export function isOtherAsset(a: Pick<WealthAccount, 'category'>): boolean {
  return OTHER_ASSET_CATEGORIES.includes(a.category);
}

/** Rattachement commun aux comptes et aux biens, y compris IBKR (intl). */
export function wealthCountry(zone: WealthZone): 'fr' | 'ma' {
  return zone === 'ma' ? 'ma' : 'fr';
}

export function matchesScope(account: Pick<WealthAccount, 'entity' | 'zone'>, { entity, country }: { entity: WealthEntity | null; country: 'fr' | 'ma' | null }) {
  if (entity && account.entity !== entity) return false;
  return !country || wealthCountry(account.zone) === country;
}

/** Vue bancaire d'un compte, ou null pour un bien non bancaire. */
export function viewOf(a: Pick<WealthAccount, 'entity' | 'zone' | 'category'>): WealthView | null {
  if (isOtherAsset(a)) return null;
  return `${wealthCountry(a.zone)}-${a.entity}`;
}

/** Comptes courants, comptes titres, ou autre (pour regrouper le détail d'une vue). */
export function accountKind(category: WealthCategory): 'courant' | 'titres' | 'autre' {
  if (category === 'cash' || category === 'livret') return 'courant';
  if (category === 'pea' || category === 'cto' || category === 'assurance_vie') return 'titres';
  return 'autre';
}

/** Total, nombre de comptes et dernière date de relevé de chacune des 4 vues. */
export function viewSummary<A extends Pick<WealthAccount, 'id' | 'entity' | 'zone' | 'category'>>(
  accounts: A[],
  latest: Map<string, { as_of: string; value_eur: number }>,
): Record<WealthView, { value: number; count: number; lastAsOf: string | null }> {
  const out = Object.fromEntries(WEALTH_VIEWS.map((v) => [v, { value: 0, count: 0, lastAsOf: null as string | null }])) as Record<
    WealthView,
    { value: number; count: number; lastAsOf: string | null }
  >;
  for (const a of accounts) {
    const v = viewOf(a);
    if (!v) continue;
    const row = out[v];
    row.count += 1;
    const l = latest.get(a.id);
    if (!l) continue;
    row.value = cents(row.value + l.value_eur);
    if (!row.lastAsOf || l.as_of > row.lastAsOf) row.lastAsOf = l.as_of;
  }
  return out;
}

/** Filtre historique des vues bancaires. */
export type WealthScope = 'all' | WealthView;

/** Valeur mémorisée -> filtre ; toute valeur inconnue (dont l'ancien perso / pro) vaut all. */
export function parseScope(v: unknown): WealthScope {
  const r = wealthView.safeParse(v);
  return r.success ? r.data : 'all';
}

export function inScope(a: Pick<WealthAccount, 'entity' | 'zone' | 'category'>, scope: WealthScope): boolean {
  return scope === 'all' || viewOf(a) === scope;
}

/** Entité d'un filtre (pour les objectifs, qui n'ont pas de pays) ; null pour all. */
export function scopeEntity(scope: WealthScope): WealthEntity | null {
  return scope === 'all' ? null : viewParts(scope).entity;
}

// ------------------------------------------------------ lecture de capture

export const WEALTH_SCAN_KINDS = ['courant', 'titres', 'autre'] as const;

/** Capture d'écran envoyée au worker wealth (JPEG en base64, déjà réduit). */
export const wealthScanRequest = z.object({
  image: z.string().min(100).max(1_400_000).regex(/^[A-Za-z0-9+/]+={0,2}$/, 'base64 attendu'),
  entity: wealthEntity,
  currency: z.string().regex(/^[A-Z]{3}$/),
});
export type WealthScanRequest = z.infer<typeof wealthScanRequest>;

export const wealthScanAccount = z.object({
  name: z.string().min(1).max(80),
  kind: z.enum(WEALTH_SCAN_KINDS),
  /** null = montant illisible : jamais estimé. */
  balance: z.number().finite().nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
});
export type WealthScanAccount = z.infer<typeof wealthScanAccount>;

export const wealthScanResponse = z.object({
  accounts: z.array(wealthScanAccount).max(20),
  note: z.string().max(500).nullable(),
});
export type WealthScanResponse = z.infer<typeof wealthScanResponse>;

// ---------------------------------------------------------------- objectifs

export const wealthGoals = defineTable({
  updated_at: isoTs,
  name: z.string().min(1).max(80),
  target_eur: z.number().positive().max(1e12),
  target_date: day,
  scope: wealthCategory.nullable(),
  /** null = perso + pro. */
  entity: wealthEntity.nullable(),
  expected_return: z.number().min(-0.5).max(0.5),
});
export type WealthGoal = z.infer<typeof wealthGoals.row>;

/** Nombre de mois entiers entre deux dates ISO (0 si la cible est passée). */
export function monthsBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number) as [number, number, number];
  const [y2, m2, d2] = to.split('-').map(Number) as [number, number, number];
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

/**
 * Valeur future d'un capital `pv` placé à `annualRate`, avec un versement
 * `monthly` en fin de mois, pendant `months` mois (taux mensuel équivalent).
 */
export function futureValue(pv: number, monthly: number, annualRate: number, months: number): number {
  const r = Math.pow(1 + annualRate, 1 / 12) - 1;
  if (Math.abs(r) < 1e-12) return pv + monthly * months;
  const g = Math.pow(1 + r, months);
  return pv * g + (monthly * (g - 1)) / r;
}

/**
 * Versement mensuel nécessaire pour passer de `pv` à `target` en `months` mois.
 * 0 si le capital suffit déjà ; null si l'échéance est passée et la cible non atteinte.
 */
export function requiredMonthly(pv: number, target: number, annualRate: number, months: number): number | null {
  if (months <= 0) return pv >= target ? 0 : null;
  const r = Math.pow(1 + annualRate, 1 / 12) - 1;
  const g = Math.pow(1 + r, months);
  const gap = target - pv * g;
  if (gap <= 0) return 0;
  return Math.abs(r) < 1e-12 ? gap / months : (gap * r) / (g - 1);
}

/** Projection année par année (année 0 = aujourd'hui). */
export function projectWealth(pv: number, monthly: number, annualRate: number, years: number) {
  return Array.from({ length: years + 1 }, (_, y) => ({ year: y, value: cents(futureValue(pv, monthly, annualRate, y * 12)) }));
}

// ---------------------------------------------------- positions additionnées

/**
 * Additionne les lignes d'un même symbole détenues sur plusieurs comptes.
 * PRU moyen pondéré seulement si toutes les lignes ont un PRU dans la même devise.
 */
export function aggregatePositions(holdings: (Pick<WealthHolding, 'account_id' | 'symbol' | 'name' | 'asset_class' | 'currency' | 'quantity' | 'avg_cost' | 'price' | 'value_eur'> & { amount?: number })[]) {
  const by = new Map<string, typeof holdings>();
  for (const h of holdings) by.set(h.symbol, [...(by.get(h.symbol) ?? []), h]);
  const total = holdings.reduce((s, h) => s + (h.amount ?? h.value_eur), 0);
  return [...by.entries()]
    .map(([symbol, list]) => {
      const first = list[0]!;
      const quantity = list.reduce((s, h) => s + h.quantity, 0);
      const value_eur = cents(list.reduce((s, h) => s + h.value_eur, 0));
      const amount = cents(list.reduce((s,h) => s + (h.amount ?? h.value_eur),0));
      const sameCcy = list.every((h) => h.currency === first.currency);
      const withCost = sameCcy && list.every((h) => h.avg_cost !== null);
      const avg_cost = withCost && quantity !== 0 ? list.reduce((s, h) => s + h.avg_cost! * h.quantity, 0) / quantity : null;
      return {
        symbol,
        name: list.find((h) => h.name)?.name ?? null,
        asset_class: first.asset_class,
        currency: sameCcy ? first.currency : null,
        quantity,
        avg_cost,
        price: sameCcy ? first.price : null,
        value_eur,
        amount,
        weight: total > 0 ? amount / total : 0,
        account_ids: [...new Set(list.map((h) => h.account_id))],
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

export const wealthImportLinks = defineTable({
  account_id: z.uuid(),
  origin: z.enum(['csv', 'capture']),
  label: z.string().min(1).max(160),
  entity: wealthEntity,
  zone: wealthZone,
  currency,
});
export type WealthImportLink = z.infer<typeof wealthImportLinks.row>;
