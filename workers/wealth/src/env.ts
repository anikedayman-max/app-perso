import type { BaseEnv } from '@perso/workers-shared';

/** ANTHROPIC_API_KEY (BaseEnv) : utilisée seulement par POST /scan (lecture de capture). */
export interface Env extends BaseEnv {
  TIMEZONE: string;
  /** Origines autorisées à appeler /scan depuis le navigateur (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
  /** SHA-256 (hex) du jeton de l'agent patrimoine. Valeur publique. */
  AGENT_TOKEN_SHA256?: string;
  /** Secrets facultatifs : relevé du compte IBKR pro par le Flex Web Service. */
  IBKR_FLEX_TOKEN?: string;
  IBKR_FLEX_QUERY_ID?: string;
}

export const REQUIRED: (keyof Env & string)[] = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'OWNER_USER_ID', 'TIMEZONE'];

/** POST /scan : en plus, l'origine CORS et la clé API Anthropic. */
export const REQUIRED_SCAN: (keyof Env & string)[] = [...REQUIRED, 'ALLOWED_ORIGINS', 'ANTHROPIC_API_KEY'];
