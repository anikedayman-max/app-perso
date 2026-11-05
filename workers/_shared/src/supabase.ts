import { createClient } from '@supabase/supabase-js';
import type { BaseEnv } from './env';

/**
 * Client Supabase avec la clé secrète (rôle service_role : contourne la RLS).
 * N'existe que côté worker. Chaque insert doit renseigner user_id.
 */
export function createAdminClient(env: Pick<BaseEnv, 'SUPABASE_URL' | 'SUPABASE_SECRET_KEY'>) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
