import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { queryClient } from './queryClient';

/**
 * undefined = session pas encore lue (premier rendu),
 * null = pas connecté, Session = connecté.
 * onAuthStateChange émet INITIAL_SESSION dès l'abonnement : pas besoin
 * d'appeler getSession() en plus.
 */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return session;
}

export async function sendLoginCode(email: string) {
  // shouldCreateUser: false -> un e-mail inconnu ne crée pas de compte.
  // À doubler par "enable_signup = false" côté projet (supabase/config.toml).
  return supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
}

export async function verifyLoginCode(email: string, token: string) {
  return supabase.auth.verifyOtp({ email, token, type: 'email' });
}

export async function signOut() {
  await supabase.auth.signOut();
  queryClient.clear();
  // Le cache du service worker contient des réponses authentifiées.
  if ('caches' in window) await caches.delete('supabase-rest');
}
