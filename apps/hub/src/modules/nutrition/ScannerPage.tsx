import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useBarcodeLookup, type BarcodeResult } from './api';
import { useAddContext } from './AddPage';
import { createDetector, isEan, validCheckDigit } from './scanner';
import { BASE, ErrorBanner, card, field, ghostBtn, primaryBtn } from './ui';

type Camera = 'starting' | 'scanning' | 'denied' | 'unavailable' | 'stopped';

/** Scan d'un code-barres à la caméra, ou saisie des chiffres à la main. */
export function ScannerPage() {
  const { qs } = useAddContext();
  const navigate = useNavigate();
  const lookup = useBarcodeLookup();
  const [ean, setEan] = useState<string | null>(null);
  const [camera, setCamera] = useState<Camera>('starting');
  const [attempt, setAttempt] = useState(0);

  function found(code: string) {
    setEan(code);
    setCamera('stopped');
    navigator.vibrate?.(30);
    lookup.mutate(code, {
      onSuccess: (r) => {
        if (r.kind === 'found') navigate(`${BASE}/aliment/${r.food.id}${qs()}`, { replace: true });
      },
    });
  }

  const retry = () => {
    lookup.reset();
    setEan(null);
    setCamera('starting');
    setAttempt((a) => a + 1);
  };

  const result = lookup.data && lookup.data.kind !== 'found' ? lookup.data : null;

  return (
    <div className="space-y-4">
      {camera === 'starting' || camera === 'scanning' ? (
        <Viewfinder key={attempt} onCode={found} onState={setCamera} scanning={camera === 'scanning'} />
      ) : camera === 'denied' || camera === 'unavailable' ? (
        <p className={`${card} p-4 text-sm text-neutral-600 dark:text-neutral-300`}>
          {camera === 'denied'
            ? 'Accès à la caméra refusé. Autorise-le dans Réglages > Safari > Caméra (ou pour l’app), ou saisis le code ci-dessous.'
            : 'Caméra indisponible sur cet appareil. Saisis les chiffres sous le code-barres.'}
        </p>
      ) : null}

      {lookup.isPending && (
        <p className={`${card} flex items-center gap-3 p-4 text-sm`}>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          Recherche de <span className="font-mono">{ean}</span>…
        </p>
      )}
      <ErrorBanner error={lookup.error} />
      {result && ean && <Unknown result={result} ean={ean} qs={qs} />}
      {(result || lookup.error) && (
        <button className={`${ghostBtn} w-full`} onClick={retry}>
          Scanner un autre produit
        </button>
      )}

      <ManualEntry onSubmit={found} disabled={lookup.isPending} />
    </div>
  );
}

/** Flux caméra + détection toutes les 200 ms. Deux lectures identiques valides d'affilée avant de valider. */
function Viewfinder({ onCode, onState, scanning }: { onCode: (ean: string) => void; onState: (s: Camera) => void; scanning: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  // Callbacks lus via des refs : la caméra ne redémarre pas à chaque rendu du parent.
  const onCodeRef = useRef(onCode);
  const onStateRef = useRef(onState);
  onCodeRef.current = onCode;
  onStateRef.current = onState;

  useEffect(() => {
    const onCode = (c: string) => onCodeRef.current(c);
    const onState = (st: Camera) => onStateRef.current(st);
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let last = '';

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return onState('unavailable');
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      } catch (e) {
        return onState((e as DOMException).name === 'NotAllowedError' ? 'denied' : 'unavailable');
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      const detector = await createDetector();
      // Le chargement de ZXing peut finir après une saisie manuelle : ne pas rallumer l'écran caméra.
      if (stopped) return;
      onState('scanning');

      const tick = async () => {
        if (stopped) return;
        if (v.readyState >= 2) {
          try {
            const codes = (await detector.detect(v)).map((c) => c.rawValue).filter(validCheckDigit);
            const code = codes[0];
            if (code && code === last) {
              stopped = true;
              return onCode(code);
            }
            last = code ?? '';
          } catch {
            // image pas encore prête : on retente au tour suivant
          }
        }
        timer = setTimeout(tick, 200);
      };
      void tick();
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-black">
      <video ref={video} className="aspect-[4/3] w-full object-cover" playsInline muted autoPlay />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="h-28 w-4/5 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
      </div>
      <p className="absolute inset-x-0 bottom-3 text-center text-xs text-white/90">
        {scanning ? 'Place le code-barres dans le cadre' : 'Ouverture de la caméra…'}
      </p>
    </div>
  );
}

function Unknown({ result, ean, qs }: { result: Exclude<BarcodeResult, { kind: 'found' }>; ean: string; qs: (x?: Record<string, string>) => string }) {
  const extra: Record<string, string> = { ean };
  if (result.kind === 'incomplete' && result.name) extra.nom = result.name;
  if (result.kind === 'incomplete' && result.brand) extra.marque = result.brand;
  return (
    <section className={`${card} space-y-3 p-4`}>
      <div>
        <h2 className="font-semibold">{result.kind === 'not_found' ? 'Produit inconnu' : `${result.name ?? 'Produit'} : valeurs manquantes`}</h2>
        <p className="mt-1 text-sm text-neutral-500">
          {result.kind === 'not_found'
            ? 'Open Food Facts ne connaît pas ce code-barres.'
            : 'La fiche Open Food Facts n’indique pas les calories.'}{' '}
          Recopie le tableau de l’étiquette : le produit sera reconnu au prochain scan.
        </p>
      </div>
      <Link to={`${BASE}/nouvel-aliment${qs(extra)}`} className={`${primaryBtn} w-full`}>
        Créer l’aliment
      </Link>
    </section>
  );
}

function ManualEntry({ onSubmit, disabled }: { onSubmit: (ean: string) => void; disabled: boolean }) {
  const [v, setV] = useState('');
  const code = v.replace(/\D/g, '');
  const ok = isEan(code);
  const checksumOk = ok && validCheckDigit(code);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (ok) onSubmit(code);
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-2 p-4`}>
      <label className="block text-xs font-medium text-neutral-500" htmlFor="ean">
        Ou tape les chiffres sous le code-barres
      </label>
      <div className="flex gap-2">
        <input id="ean" className={`${field} font-mono tracking-wider`} inputMode="numeric" value={v} onChange={(e) => setV(e.target.value)} placeholder="3017620422003" maxLength={18} />
        <button type="submit" className={primaryBtn} disabled={!ok || disabled}>
          OK
        </button>
      </div>
      {ok && !checksumOk && <p className="text-xs text-amber-700 dark:text-amber-300">Le dernier chiffre ne correspond pas : vérifie la saisie.</p>}
    </form>
  );
}
