import type { BaseEnv } from '@perso/workers-shared';

/** ANTHROPIC_API_KEY (BaseEnv) : utilisée par le cron seulement, optionnelle. */
export interface Env extends BaseEnv {
  TIMEZONE: string;
  RETENTION_DAYS?: string;
  /** SHA-256 (hex) du jeton de l'agent quotidien. Valeur publique. */
  AGENT_TOKEN_SHA256?: string;
}

export const REQUIRED: (keyof Env & string)[] = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'OWNER_USER_ID', 'TIMEZONE'];
