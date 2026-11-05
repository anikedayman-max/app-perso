import { useState, type FormEvent } from 'react';
import { signInWithPassword } from '../lib/auth';

/**
 * Connexion e-mail + mot de passe, rempli par le trousseau iCloud (Face ID).
 *
 * Pourquoi pas un lien magique : sur iOS, une PWA installée a un stockage
 * séparé de Safari ; le lien s'ouvre dans Safari et c'est Safari qui serait
 * connecté. Pourquoi pas un code par mail : le service mail par défaut de
 * Supabase n'autorise pas à modifier le template (lien seul) sans SMTP perso.
 *
 * Les attributs autocomplete="username" / "current-password" dans un vrai
 * <form> sont ce qui déclenche la proposition du trousseau sur iOS et macOS.
 */
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await signInWithPassword(email.trim(), password);
    setPending(false);
    // En cas de succès, onAuthStateChange bascule l'app : rien à faire ici.
    if (error) setError(error.message === 'Invalid login credentials' ? 'Identifiants incorrects' : error.message);
  }

  const input =
    'w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-neutral-300';

  return (
    <div className="flex min-h-dvh items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-2xl font-semibold">Hub</h1>

        <form onSubmit={onSubmit} className="space-y-3" method="post" action="#">
          <input
            className={input}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            placeholder="E-mail"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className={input}
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Mot de passe"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            className="w-full rounded-xl bg-neutral-900 px-4 py-3 font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
            disabled={pending}
          >
            {pending ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
}
