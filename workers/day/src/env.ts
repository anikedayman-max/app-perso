import type { BaseEnv } from '@perso/workers-shared';

export interface Env extends BaseEnv {
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  GOOGLE_REFRESH_TOKEN: string;
  /** Liste séparée par des virgules ("primary,xxx@group.calendar.google.com"). */
  GOOGLE_CALENDAR_IDS: string;
  TIMEZONE: string;
  /** Fenêtre de travail que le plan respecte, 'HH:MM' locales. */
  DAY_START: string;
  DAY_END: string;
  /** Origines autorisées à appeler POST /plan (CORS), séparées par des virgules. */
  ALLOWED_ORIGINS: string;
}

export const REQUIRED: (keyof Env & string)[] = [
  'SUPABASE_URL',
  'SUPABASE_SECRET_KEY',
  'ANTHROPIC_API_KEY',
  'OWNER_USER_ID',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REFRESH_TOKEN',
  'TIMEZONE',
];
