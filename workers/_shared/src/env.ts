/**
 * Variables communes à tous les workers.
 * - Secrets (wrangler secret put) : SUPABASE_SECRET_KEY, ANTHROPIC_API_KEY
 * - Vars non secrètes (wrangler.jsonc "vars") : SUPABASE_URL, OWNER_USER_ID,
 *   CLAUDE_MODEL (optionnelle)
 * En local : workers/<nom>/.dev.vars (gitignoré).
 */
export interface BaseEnv {
  SUPABASE_URL: string;
  SUPABASE_SECRET_KEY: string;
  ANTHROPIC_API_KEY: string;
  /** UUID du compte (auth.users.id) à renseigner dans user_id. */
  OWNER_USER_ID: string;
  CLAUDE_MODEL?: string;
}

export function assertEnv<E extends object>(env: E, keys: (keyof E & string)[]): void {
  const missing = keys.filter((k) => !env[k]);
  if (missing.length > 0) throw new Error(`Variables manquantes : ${missing.join(', ')}`);
}
