import { useState } from 'react';

// Le lecteur est une page statique hors du hub (public/voiture/, CLAUDE.md §4) :
// Safari et la PWA iOS n'ont pas accès au Bluetooth, Bluefy si.
const READER = `${location.host}/voiture/`;
const BLUEFY_LINK = `bluefy://open?url=${READER}`;
const BLUEFY_STORE = 'https://apps.apple.com/app/id1492822055';

// iPadOS se présente comme un Mac, mais avec un écran tactile.
const isIOS =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const card = 'rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 dark:bg-neutral-900 dark:ring-white/10';
const primaryBtn =
  'flex w-full items-center justify-center rounded-2xl bg-red-700 px-4 py-3 text-sm font-semibold text-white active:scale-[0.98]';
const softBtn =
  'flex w-full items-center justify-center rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-semibold active:scale-[0.98] dark:bg-neutral-800';

const steps = [
  'Voiture à l’arrêt, iCar Pro 2S branché.',
  'Contact mis, moteur coupé : bouton Start sans appuyer sur le frein.',
  'Ferme Car Scanner : l’adaptateur n’accepte qu’une connexion.',
  'Touche « Connecter l’iCar Pro 2S », puis choisis « IOS-Vlink ».',
  'À la fin, dans « Rapport », touche « Copier pour le carnet ».',
];

export default function VoitureModule() {
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${READER}`);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className={`${card} space-y-3`}>
        <h2 className="text-lg font-bold">Lire ma voiture</h2>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Codes défaut, calculateurs et mesures en direct, avec une explication à chaque rubrique. Le lecteur ne fait que
          lire : il ne change rien dans la voiture.
        </p>
        {isIOS ? (
          <>
            <a href={BLUEFY_LINK} className={primaryBtn}>
              Ouvrir dans Bluefy
            </a>
            <a href={BLUEFY_STORE} target="_blank" rel="noreferrer" className={softBtn}>
              Installer Bluefy (gratuit)
            </a>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              L’iPhone réserve le Bluetooth aux applications. Bluefy est un navigateur qui le permet au lecteur.
            </p>
          </>
        ) : (
          <a href="/voiture/" target="_blank" rel="noreferrer" className={primaryBtn}>
            Ouvrir le lecteur (Google Chrome)
          </a>
        )}
      </section>

      <section className={card}>
        <h2 className="font-semibold">Dans la voiture</h2>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>

      {isIOS && (
        <section className={`${card} space-y-3`}>
          <h2 className="font-semibold">Bluefy ne s’ouvre pas ?</h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Copie l’adresse, ouvre Bluefy toi-même et colle-la dans sa barre d’adresse.
          </p>
          <button onClick={() => void copy()} className={softBtn}>
            Copier l’adresse
          </button>
          <p role="status" className="break-all text-sm text-neutral-600 dark:text-neutral-400">
            {copied === 'ok' ? 'Adresse copiée.' : copied === 'error' ? `Copie impossible. Adresse : ${READER}` : ''}
          </p>
        </section>
      )}
    </div>
  );
}
