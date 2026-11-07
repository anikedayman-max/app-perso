import type { BaseEnv } from '@perso/workers-shared';

export interface Env extends BaseEnv {
  /** Origines autorisées à appeler le worker (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
  /** User-Agent envoyé à Open Food Facts. */
  OFF_USER_AGENT: string;
}

// /barcode n'a pas besoin de la clé Anthropic : le scan de code-barres
// marche même sans crédits API.
export const REQUIRED: (keyof Env & string)[] = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'OWNER_USER_ID', 'ALLOWED_ORIGINS', 'OFF_USER_AGENT'];

/** /scan (photo du repas) : en plus, la clé API Anthropic. */
export const REQUIRED_SCAN: (keyof Env & string)[] = [...REQUIRED, 'ANTHROPIC_API_KEY'];
