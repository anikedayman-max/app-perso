import type { BaseEnv } from '@perso/workers-shared';

export interface Env extends BaseEnv {
  TIMEZONE: string;
  /** Origines autorisées à appeler POST /plan (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
  /** SHA-256 (hex) du jeton de l'agent hebdomadaire. Valeur publique. */
  AGENT_TOKEN_SHA256?: string;
}

export const REQUIRED: (keyof Env & string)[] = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'ANTHROPIC_API_KEY',
  'OWNER_USER_ID',
  'TIMEZONE',
];
