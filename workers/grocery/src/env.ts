import type { BaseEnv } from '@perso/workers-shared';

export interface Env extends BaseEnv {
  TIMEZONE: string;
  /** Origines autorisées à appeler POST /plan (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
}

export const REQUIRED: (keyof Env & string)[] = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'ANTHROPIC_API_KEY',
  'OWNER_USER_ID',
  'TIMEZONE',
];
