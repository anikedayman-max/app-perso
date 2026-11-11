// Lecture d'une capture d'écran de soldes de comptes, par Claude (vision).
// Appel direct à l'API Messages en fetch (pas de SDK), comme
// workers/nutrition/src/vision.ts. Rien n'est stocké : la proposition revient
// au hub, qui la fait valider avant d'écrire en base.

import { WEALTH_SCAN_KINDS, wealthScanAccount, type WealthScanResponse } from '@perso/shared';
import type { Env } from './env';

const DEFAULT_MODEL = 'claude-haiku-5-5';
const MAX_ACCOUNTS = 20;

export const SYSTEM = `Tu lis une capture d'écran d'une application bancaire ou de courtage (souvent marocaine, en français ou en arabe) pour en extraire les soldes de comptes.

Règles :
- Liste chaque compte visible avec un nom court tel qu'affiché (ex. "Compte courant", "Compte titres", "Livret"), son type et son solde.
- "kind" : "courant" pour un compte courant ou d'épargne bancaire, "titres" pour un compte titres, un portefeuille ou un PEA, "autre" sinon.
- "balance" : le montant exact affiché, en chaîne, tel que lu (ex. "12 345,67"). Pour un compte titres, la valeur totale du portefeuille. Ne calcule rien, n'arrondis pas.
- NE JAMAIS estimer ni déduire un solde : si le montant est illisible, coupé ou absent, mets "balance": null.
- "currency" : le code ISO à 3 lettres si la devise est visible (MAD, EUR…), sinon null.
- Ignore tout ce qui n'est pas un solde de compte (publicités, opérations, menus, soldes de cartes de paiement différé).
- Si l'image ne montre aucun solde exploitable, renvoie "accounts": [] et explique pourquoi dans "note".
- "note" : une phrase courte en français sur ce qui est incertain, ou null.

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"accounts": [{"name": string, "kind": "courant"|"titres"|"autre", "balance": string|null, "currency": string|null}], "note": string|null}`;

interface MessagesResponse {
  content: { type: string; text?: string }[];
  usage: { input_tokens: number; output_tokens: number };
}

/** Extrait l'objet JSON de la réponse (tolère un éventuel ```json autour). */
export function extractJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error(`Réponse Claude sans JSON : ${text.slice(0, 200)}`);
  return JSON.parse(text.slice(start, end + 1));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * "12 345,67", "12,345.67", "1.234,5" -> nombre à 2 décimales ; illisible -> null.
 * Quand virgule et point coexistent, le dernier est la décimale ; un séparateur
 * répété est un séparateur de milliers ; une virgule seule est une décimale.
 */
export function parseScanAmount(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? round2(v) : null;
  if (typeof v !== 'string') return null;
  let t = v.replace(/[\s  ]/g, '');
  if (!/^-?[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    const [dec, thou] = lastComma > lastDot ? [',', '.'] : ['.', ','];
    t = t.split(thou).join('').replace(dec, '.');
  } else if (lastComma >= 0) {
    t = t.split(',').length > 2 ? t.split(',').join('') : t.replace(',', '.');
  } else if (t.split('.').length > 2) {
    t = t.split('.').join('');
  }
  const n = Number(t);
  return Number.isFinite(n) ? round2(n) : null;
}

/** Valide la sortie du modèle ; écarte les comptes invalides plutôt que de tout rejeter. */
export function sanitizeScan(raw: unknown): WealthScanResponse {
  const obj = (raw ?? {}) as { accounts?: unknown; note?: unknown };
  const accounts = (Array.isArray(obj.accounts) ? obj.accounts : [])
    .flatMap((it) => {
      const x = (it ?? {}) as Record<string, unknown>;
      const currency = typeof x.currency === 'string' ? x.currency.trim().toUpperCase() : null;
      const one = wealthScanAccount.safeParse({
        name: typeof x.name === 'string' ? x.name.trim().slice(0, 80) : x.name,
        kind: (WEALTH_SCAN_KINDS as readonly unknown[]).includes(x.kind) ? x.kind : 'autre',
        balance: parseScanAmount(x.balance),
        currency: currency && /^[A-Z]{3}$/.test(currency) ? currency : null,
      });
      return one.success ? [one.data] : [];
    })
    .slice(0, MAX_ACCOUNTS);
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 500) : null;
  return { accounts, note };
}

export async function readCapture(
  env: Pick<Env, 'ANTHROPIC_API_KEY' | 'CLAUDE_MODEL'>,
  imageBase64: string,
  knownNames: string[],
  fetchImpl: typeof fetch = fetch,
): Promise<WealthScanResponse & { model: string; inputTokens: number; outputTokens: number }> {
  const model = env.CLAUDE_MODEL || DEFAULT_MODEL;
  const known = knownNames.length
    ? `Comptes déjà suivis (reprends exactement ces libellés quand un compte de la capture correspond) : ${knownNames.join(' ; ')}.`
    : 'Aucun compte déjà suivi.';
  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
            { type: 'text', text: `Lis les soldes de cette capture. ${known}` },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    // Ne jamais logger les en-têtes : ils contiennent la clé.
    throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 500)}`);
  }
  const data = (await res.json()) as MessagesResponse;
  const text = data.content
    .filter((c) => c.type === 'text')
    .map((c) => c.text ?? '')
    .join('');
  return { ...sanitizeScan(extractJson(text)), model, inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens };
}
