import type { BaseEnv } from '@perso/workers-shared';

/** ANTHROPIC_API_KEY (BaseEnv) inutilisée : ce worker n'appelle aucun LLM. */
export interface Env extends BaseEnv {
  TIMEZONE: string;
  /** SHA-256 (hex) du jeton de l'agent patrimoine. Valeur publique. */
  AGENT_TOKEN_SHA256?: string;
  /** Secrets facultatifs : relevé du compte IBKR pro par le Flex Web Service. */
  IBKR_FLEX_TOKEN?: string;
  IBKR_FLEX_QUERY_ID?: string;
}

export const REQUIRED: (keyof Env & string)[] = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'OWNER_USER_ID', 'TIMEZONE'];
