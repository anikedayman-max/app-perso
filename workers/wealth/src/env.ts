import type { BaseEnv } from '@perso/workers-shared';

import type { AiRunner } from './scan';

/** ANTHROPIC_API_KEY (BaseEnv) inutilisée : la lecture de capture passe par Workers AI. */
export interface Env extends BaseEnv {
  /** Liaison Workers AI (wrangler.jsonc "ai") : lecture des captures, gratuite. */
  AI?: AiRunner;
  /** Modèle de vision Workers AI (défaut : @cf/google/gemma-4-26b-a4b-it). */
  CAPTURE_MODEL?: string;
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

/** POST /scan : l'origine CORS en plus. La liaison AI est contrôlée après l'authentification (réponse 502 explicite). */
export const REQUIRED_SCAN_BASE: (keyof Env & string)[] = [...REQUIRED, 'ALLOWED_ORIGINS'];
