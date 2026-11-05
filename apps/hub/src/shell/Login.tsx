import { useState, type FormEvent } from 'react';
import { sendLoginCode, verifyLoginCode } from '../lib/auth';

const LAST_EMAIL_KEY = 'hub:last-email';

function readLastEmail() {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

/**
 * Connexion par code à 6 chiffres reçu par e-mail, et non par clic sur un
 * lien. Sur iOS, une PWA installée a son propre stockage, séparé de
 * Safari : le lien magique s'ouvrirait dans Safari et c'est Safari qui
 * serait connecté, pas l'app. Le code se saisit dans l'app elle-même.
 */
export function Login() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(readLastEmail);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSendCode(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await sendLoginCode(email.trim());
    setPending(false);
    if (error) return setError(error.message);
    try {
      localStorage.setItem(LAST_EMAIL_KEY, email.trim());
    } catch {
      /* stockage indisponible : sans conséquence */
    }
    setStep('code');
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { error } = await verifyLoginCode(email.trim(), code.trim());
    setPending(false);
    // En cas de succès, onAuthStateChange bascule l'app : rien à faire ici.
    if (error) setError(error.message);
  }

  const input =
    'w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-neutral-300';
  const button =
    'w-full rounded-xl bg-neutral-900 px-4 py-3 font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900';

  return (
    <div className="flex min-h-dvh items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-2xl font-semibold">Hub</h1>

        {step === 'email' ? (
          <form onSubmit={onSendCode} className="space-y-3">
            <input
              className={input}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="E-mail"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button className={button} disabled={pending}>
              {pending ? 'Envoi…' : 'Recevoir un code'}
            </button>
          </form>
        ) : (
          <form onSubmit={onVerify} className="space-y-3">
            <p className="text-sm text-neutral-500">Code envoyé à {email}</p>
            <input
              className={`${input} text-center tracking-[0.4em]`}
              // one-time-code : iOS propose le code depuis Mail/Messages
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6,10}"
              placeholder="123456"
              required
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
            <button className={button} disabled={pending}>
              {pending ? 'Vérification…' : 'Se connecter'}
            </button>
            <button
              type="button"
              className="w-full text-sm text-neutral-500"
              onClick={() => {
                setStep('email');
                setCode('');
                setError(null);
              }}
            >
              Changer d'e-mail
            </button>
          </form>
        )}

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </div>
  );
}
