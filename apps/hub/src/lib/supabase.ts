import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !publishableKey) {
  throw new Error('VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY manquantes');
}

// Clé publishable = publique par construction (elle est dans le bundle).
// La protection des données repose entièrement sur la RLS.
export const supabase = createClient(url, publishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Connexion par mot de passe dans l'app, jamais par lien : rien à lire
    // dans l'URL (voir shell/Login.tsx pour le pourquoi).
    detectSessionInUrl: false,
  },
});
