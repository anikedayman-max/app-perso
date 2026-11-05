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

// Les inscriptions sont fermées côté projet (enable_signup = false) : le
// compte unique est créé dans le dashboard, aucune fonction signUp ici.
export async function signInWithPassword(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut() {
  await supabase.auth.signOut();
  queryClient.clear();
  // Le cache du service worker contient des réponses authentifiées.
  if ('caches' in window) await caches.delete('supabase-rest');
}
