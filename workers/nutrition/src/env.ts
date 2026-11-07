import type { BaseEnv } from '@perso/workers-shared';

export interface Env extends BaseEnv {
  /** Origines autorisées à appeler le worker (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
  /** User-Agent envoyé à Open Food Facts. */
  OFF_USER_AGENT: string;
}

// ANTHROPIC_API_KEY n'est pas requise tant que seul /barcode existe.
export const REQUIRED: (keyof Env & string)[] = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'OWNER_USER_ID', 'ALLOWED_ORIGINS', 'OFF_USER_AGENT'];
