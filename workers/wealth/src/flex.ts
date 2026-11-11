import type { SupabaseClient } from '@supabase/supabase-js';
import { addDays, zonedToday, type WealthAssetClass } from '@perso/shared';
import type { Env } from './env';
import { persistSnapshot, type SyncAccount, type SyncHolding } from './persist';

/**
 * Relevé d'un compte Interactive Brokers par le Flex Web Service (lecture
 * seule par construction : un jeton Flex ne permet que de télécharger un
 * rapport). Sert au compte IBKR de la société, que le connecteur claude.ai
 * (un seul compte) ne voit pas. Secrets : IBKR_FLEX_TOKEN, IBKR_FLEX_QUERY_ID.
 *
 * La Flex Query (Activity) doit contenir les sections : Account Information,
 * Open Positions, Cash Report, et Conversion Rates si la devise de base du
 * compte n'est pas l'euro. Net Asset Value (NAV) in Base est facultative.
 */

const BASE = 'https://ndcdyn.interactivebrokers.com/AccountManagement/FlexWebService';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Attributs de chaque balise <tag … /> d'un bloc XML. */
function tags(xml: string, tag: string): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  const re = new RegExp(`<${tag}\\s([^>]*?)/?>`, 'g');
  for (let m = re.exec(xml); m; m = re.exec(xml)) {
    const attrs: Record<string, string> = {};
    const ar = /([\w.]+)="([^"]*)"/g;
    for (let a = ar.exec(m[1]!); a; a = ar.exec(m[1]!)) attrs[a[1]!] = unescapeXml(a[2]!);
    out.push(attrs);
  }
  return out;
}

const element = (xml: string, tag: string) => new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(xml)?.[1]?.trim() ?? null;

/** "20261110" ou "2026-11-10" (éventuellement suivi d'une heure) -> "2026-11-10". */
function isoDay(s: string | undefined): string | null {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(s ?? '');
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

const num = (s: string | undefined): number | null => {
  if (s === undefined || s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const cents = (n: number) => Math.round(n * 100) / 100;

function assetClass(p: Record<string, string>): WealthAssetClass {
  const cat = (p.assetCategory ?? '').toUpperCase();
  if (cat === 'STK') return /ETF/i.test(p.subCategory ?? '') ? 'etf' : 'action';
  if (cat === 'OPT' || cat === 'FOP' || cat === 'WAR') return 'option';
  if (cat === 'BOND' || cat === 'BILL') return 'obligation';
  if (cat === 'FUND') return 'fonds';
  if (cat === 'CRYPTO') return 'crypto';
  if (cat === 'CASH') return 'cash';
  return 'autre';
}

export interface FlexStatement {
  as_of: string;
  account: SyncAccount;
}

/**
 * Transforme la réponse XML d'une Flex Query en comptes à écrire. Fonction
 * pure (testable sans réseau). Lève une erreur explicite plutôt que d'estimer
 * une donnée manquante (taux de change, devise de base).
 */
export function parseFlex(xml: string): FlexStatement[] {
  const blocks = xml.match(/<FlexStatement\s[\s\S]*?<\/FlexStatement>/g) ?? [];
  if (!blocks.length) throw new Error('flex: aucun <FlexStatement> dans la réponse');

  return blocks.map((block) => {
    const head = tags(block, 'FlexStatement')[0] ?? {};
    const info = tags(block, 'AccountInformation')[0] ?? {};
    const accountId = head.accountId || info.accountId;
    if (!accountId) throw new Error('flex: accountId absent');
    const asOf = isoDay(head.toDate);
    if (!asOf) throw new Error('flex: date de fin (toDate) illisible');
    const base = info.currency;
    if (!base || !/^[A-Z]{3}$/.test(base)) throw new Error('flex: devise de base absente, ajoute la section « Account Information » (champ Currency) à la Flex Query');

    // Base -> EUR : rate = nombre d'unités de base pour 1 EUR.
    let toEur = 1;
    if (base !== 'EUR') {
      const rates = tags(block, 'ConversionRate')
        .filter((r) => r.fromCurrency === 'EUR' && r.toCurrency === base && (num(r.rate) ?? 0) > 0)
        .sort((a, b) => (a.reportDate ?? '').localeCompare(b.reportDate ?? ''));
      const rate = num(rates.at(-1)?.rate);
      if (!rate) throw new Error(`flex: taux EUR/${base} indisponible, ajoute la section « Conversion Rates » à la Flex Query`);
      toEur = 1 / rate;
    }

    const seen = new Set<string>();
    const holdings: SyncHolding[] = [];
    let positionsBase = 0;
    for (const p of tags(block, 'OpenPosition')) {
      if (p.levelOfDetail && p.levelOfDetail !== 'SUMMARY') continue; // lots détaillés ignorés
      const quantity = num(p.position);
      const price = num(p.markPrice);
      const value = num(p.positionValue);
      const fx = num(p.fxRateToBase);
      if (!p.symbol || quantity === null || price === null || value === null || fx === null || !/^[A-Z]{3}$/.test(p.currency ?? '')) {
        throw new Error(`flex: position incomplète (${p.symbol ?? '?'}), champs requis : Symbol, Currency, Quantity, Mark Price, Position Value, FX Rate To Base`);
      }
      let symbol = p.symbol.slice(0, 40);
      if (seen.has(symbol)) symbol = `${p.symbol.slice(0, 28)}#${p.conid ?? seen.size}`.slice(0, 40);
      seen.add(symbol);
      positionsBase += value * fx;
      holdings.push({
        symbol,
        name: p.description ? p.description.slice(0, 160) : null,
        asset_class: assetClass(p),
        currency: p.currency!,
        quantity,
        avg_cost: num(p.costBasisPrice),
        price,
        value_eur: cents(value * fx * toEur),
      });
    }

    // Liquidités : ligne de synthèse en devise de base.
    const cashRow = tags(block, 'CashReportCurrency').find((c) => c.currency === 'BASE_SUMMARY');
    const cashBase = num(cashRow?.endingCash);
    if (cashBase === null) throw new Error('flex: liquidités absentes, ajoute la section « Cash Report » (champ Ending Cash) à la Flex Query');
    if (Math.abs(cashBase) >= 0.005) {
      holdings.push({ symbol: `CASH.${base}`, name: 'Liquidités', asset_class: 'cash', currency: base, quantity: cashBase, avg_cost: null, price: 1, value_eur: cents(cashBase * toEur) });
    }

    // Valeur nette : celle d'IBKR si la section NAV est présente, sinon positions + liquidités.
    const nav = tags(block, 'EquitySummaryByReportDateInBase').sort((a, b) => (a.reportDate ?? '').localeCompare(b.reportDate ?? '')).at(-1);
    const valueBase = num(nav?.total) ?? positionsBase + cashBase;

    return {
      as_of: asOf,
      account: {
        source: 'ibkr_flex',
        external_ref: accountId,
        name: 'Interactive Brokers (pro)',
        institution: 'Interactive Brokers',
        category: 'cto',
        currency: base,
        value: cents(valueBase),
        value_eur: cents(valueBase * toEur),
        holdings,
      },
    };
  });
}

async function flexGet(path: string, params: Record<string, string>): Promise<string> {
  const url = new URL(`${BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  // Le jeton est dans l'URL (API IBKR) : ne jamais loguer l'URL.
  const res = await fetch(url, { headers: { 'user-agent': 'app-perso-wealth/1.0' } });
  if (!res.ok) throw new Error(`flex: HTTP ${res.status} sur ${path}`);
  return res.text();
}

export const flexConfigured = (env: Env) => !!(env.IBKR_FLEX_TOKEN && env.IBKR_FLEX_QUERY_ID);

/** Demande le rapport, attend sa génération, l'écrit en base. */
export async function syncFlex(env: Env, db: SupabaseClient) {
  if (!flexConfigured(env)) throw new Error('flex: non configuré (secrets IBKR_FLEX_TOKEN et IBKR_FLEX_QUERY_ID)');
  const t = env.IBKR_FLEX_TOKEN!;

  const sent = await flexGet('SendRequest', { t, q: env.IBKR_FLEX_QUERY_ID!, v: '3' });
  const ref = element(sent, 'ReferenceCode');
  if (element(sent, 'Status') !== 'Success' || !ref) {
    throw new Error(`flex: demande refusée (${element(sent, 'ErrorCode') ?? '?'}) ${(element(sent, 'ErrorMessage') ?? '').slice(0, 200)}`);
  }

  let xml = '';
  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(attempt === 0 ? 1500 : 3000);
    xml = await flexGet('GetStatement', { t, q: ref, v: '3' });
    if (xml.includes('<FlexQueryResponse')) break;
    const code = element(xml, 'ErrorCode');
    // 1019 : rapport en cours de génération -> on réessaie.
    if (code !== '1019') throw new Error(`flex: rapport refusé (${code ?? '?'}) ${(element(xml, 'ErrorMessage') ?? '').slice(0, 200)}`);
    xml = '';
  }
  if (!xml) throw new Error('flex: rapport toujours en cours de génération après 25 s, réessaie plus tard');

  const statements = parseFlex(xml);
  const today = zonedToday(env.TIMEZONE);
  const results = [];
  for (const s of statements) {
    if (s.as_of > today || s.as_of < addDays(today, -31)) throw new Error(`flex: date du rapport hors limites (${s.as_of})`);
    results.push(await persistSnapshot(env, db, s.as_of, [s.account]));
  }
  return { accounts: results.length, holdings: results.reduce((n, r) => n + r.holdings, 0), as_of: results.map((r) => r.as_of).sort().at(-1) };
}
