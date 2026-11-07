// Estimation d'un repas à partir d'une photo, par Claude (vision).
// Appel direct à l'API Messages en fetch, comme summarize() dans
// workers/_shared (qui ne gère que du texte) : pas de SDK.

import { nutritionScanOutput, type NutritionScanOutput } from '@perso/shared';
import type { Env } from './env';

const DEFAULT_MODEL = 'claude-haiku-5-5';

export const SYSTEM = `Tu estimes le contenu nutritionnel d'un repas à partir d'une photo, pour un journal alimentaire personnel en France.

Règles :
- Liste chaque aliment visible séparément (ex. "Riz basmati cuit", "Blanc de poulet grillé", "Sauce tomate"), avec un nom court en français.
- Estime la quantité en grammes de ce qui est servi, à partir des repères visibles (assiette ~26 cm, couverts, verre, main). Pour une boisson, 1 ml = 1 g.
- Pour chaque aliment : kcal, protéines, glucides et lipides en grammes POUR LA QUANTITÉ ESTIMÉE (pas pour 100 g). Valeurs de référence type table Ciqual.
- Compte l'huile ou le beurre de cuisson probables quand l'aliment est poêlé, frit ou en sauce, sous un élément séparé ("Huile de cuisson").
- "confidence" entre 0 et 1 : 0,8 et plus si l'aliment et la portion sont nets, 0,5 et moins si tu devines (sauce cachée, plat mélangé, portion difficile à juger).
- Si la photo ne montre pas de nourriture, renvoie "items": [] et explique pourquoi dans "note".
- "note" : une phrase courte, utile, en français (ce qui est incertain), ou null.

Réponds UNIQUEMENT avec un objet JSON, sans texte autour :
{"items": [{"name": string, "quantity_g": number, "kcal": number, "protein_g": number|null, "carbs_g": number|null, "fat_g": number|null, "confidence": number}], "note": string|null}`;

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

const r1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

/** Valide et arrondit la sortie du modèle ; écarte les lignes absurdes plutôt que de tout rejeter. */
export function sanitizeScan(raw: unknown): NutritionScanOutput {
  const obj = (raw ?? {}) as { items?: unknown[]; note?: unknown };
  const items = (Array.isArray(obj.items) ? obj.items : [])
    .map((it) => {
      const x = it as Record<string, unknown>;
      return {
        ...x,
        name: typeof x.name === 'string' ? x.name.trim().slice(0, 200) : x.name,
        // Le modèle renvoie parfois la confiance en pourcentage.
        confidence: typeof x.confidence === 'number' && x.confidence > 1 ? x.confidence / 100 : x.confidence,
      };
    })
    .flatMap((it) => {
      const one = nutritionScanOutput.shape.items.element.safeParse(it);
      if (!one.success) return [];
      const v = one.data;
      return [{ ...v, quantity_g: r1(v.quantity_g)!, kcal: Math.round(v.kcal), protein_g: r1(v.protein_g), carbs_g: r1(v.carbs_g), fat_g: r1(v.fat_g), confidence: r1(v.confidence)! }];
    })
    .slice(0, 20);
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 500) : null;
  return { items, note };
}

export async function estimateMeal(
  env: Pick<Env, 'ANTHROPIC_API_KEY' | 'CLAUDE_MODEL'>,
  imageBase64: string,
): Promise<NutritionScanOutput & { model: string; inputTokens: number; outputTokens: number }> {
  const model = env.CLAUDE_MODEL || DEFAULT_MODEL;
  const res = await fetch('https://api.anthropic.com/v1/messages', {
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
            { type: 'text', text: 'Estime ce repas.' },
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
