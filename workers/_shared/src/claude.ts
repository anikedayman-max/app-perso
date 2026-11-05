import type { BaseEnv } from './env';

const DEFAULT_MODEL = 'claude-haiku-5-5';
/** Garde-fou coût (CLAUDE.md §8) : ~15k tokens d'entrée max par appel. */
const DEFAULT_MAX_INPUT_CHARS = 60_000;

export interface SummarizeOptions {
  system: string;
  input: string;
  maxTokens?: number;
  maxInputChars?: number;
}

interface MessagesResponse {
  content: { type: string; text?: string }[];
  usage: { input_tokens: number; output_tokens: number };
}

/**
 * Appel minimal à l'API Messages en fetch (pas de SDK : une requête POST
 * ne justifie pas une dépendance, et le bundle worker reste petit).
 * L'attente réseau ne compte pas dans le budget CPU du Worker.
 */
export async function summarize(
  env: Pick<BaseEnv, 'ANTHROPIC_API_KEY' | 'CLAUDE_MODEL'>,
  { system, input, maxTokens = 1024, maxInputChars = DEFAULT_MAX_INPUT_CHARS }: SummarizeOptions,
): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
  const truncated = input.length > maxInputChars;
  const body = {
    model: env.CLAUDE_MODEL || DEFAULT_MODEL,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: truncated ? `${input.slice(0, maxInputChars)}\n[…tronqué]` : input }],
  };

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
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
  return { text, inputTokens: data.usage.input_tokens, outputTokens: data.usage.output_tokens };
}
