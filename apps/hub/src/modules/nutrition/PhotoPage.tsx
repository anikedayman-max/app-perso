import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { NutritionScan, NutritionScanItem } from '@perso/shared';
import { useAnalyzePhoto, useResolveScan } from './api';
import { useAddContext } from './AddPage';
import { fmt, parseDecimal, roundG, roundKcal, totals } from './calc';
import { BASE, ErrorBanner, MacroLine, MealPicker, card, dayLabel, field, ghostBtn, primaryBtn } from './ui';

/**
 * Réduit la photo avant envoi : 768 px de côté max, JPEG 75 %. Une photo
 * d'iPhone (3-5 Mo, HEIC) devient ~100 Ko : envoi rapide en 4G, coût en
 * tokens image maîtrisé, et JSON léger à parser pour le worker (10 ms CPU).
 */
async function toJpeg(file: File, maxSide = 768, quality = 0.75): Promise<{ base64: string; dataUrl: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    return { dataUrl, base64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Photo d'un repas -> estimation par Claude -> corrections -> ajout au journal. */
export function PhotoPage() {
  const { day, meal, setMeal, now } = useAddContext();
  const analyze = useAnalyzePhoto();
  const [preview, setPreview] = useState<string | null>(null);
  const [prepError, setPrepError] = useState<Error | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setPrepError(null);
    analyze.reset();
    try {
      const { base64, dataUrl } = await toJpeg(file);
      setPreview(dataUrl);
      analyze.mutate({ image: base64, day, meal });
    } catch {
      setPrepError(new Error('Impossible de lire cette image.'));
    }
  }

  const input = (ref: typeof camera, capture: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(capture ? { capture: 'environment' as const } : {})}
      className="hidden"
      onChange={(e) => {
        void pick(e.target.files?.[0]);
        e.target.value = '';
      }}
    />
  );

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <MealPicker value={meal} onChange={setMeal} />
        {day !== now && <p className="text-center text-xs text-neutral-500">{dayLabel(day, now)}</p>}
      </div>

      {preview && <img src={preview} alt="Photo du repas" className="aspect-[4/3] w-full rounded-3xl object-cover" />}

      {analyze.isPending && (
        <p className={`${card} flex items-center gap-3 p-4 text-sm`}>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
          Analyse du repas… (quelques secondes)
        </p>
      )}
      <ErrorBanner error={prepError ?? analyze.error} />

      {analyze.data ? (
        <Review key={analyze.data.id} scan={analyze.data} day={day} onRetry={() => { analyze.reset(); setPreview(null); }} />
      ) : (
        !analyze.isPending && (
          <section className={`${card} space-y-3 p-4`}>
            <p className="text-sm text-neutral-500">
              Prends le repas en entier, de haut ou de trois quarts, avec l’assiette et les couverts dans le cadre : ils servent de repère pour les portions.
            </p>
            <button className={`${primaryBtn} w-full`} onClick={() => camera.current?.click()}>
              📷 Prendre une photo
            </button>
            <button className={`${ghostBtn} w-full`} onClick={() => gallery.current?.click()}>
              Choisir dans la galerie
            </button>
            {input(camera, true)}
            {input(gallery, false)}
          </section>
        )
      )}
    </div>
  );
}

interface Line extends NutritionScanItem {
  key: number;
  /** Quantité saisie (texte) ; les valeurs sont remises à l'échelle depuis l'estimation d'origine. */
  qty: string;
}

function Review({ scan, day, onRetry }: { scan: NutritionScan; day: string; onRetry: () => void }) {
  const { meal } = useAddContext();
  const navigate = useNavigate();
  const resolve = useResolveScan(day);
  const [lines, setLines] = useState<Line[]>(() => scan.items.map((it, key) => ({ ...it, key, qty: String(it.quantity_g) })));

  // Valeurs d'une ligne pour la quantité saisie (proportionnelles à l'estimation).
  const scaled = (l: Line) => {
    const g = parseDecimal(l.qty);
    const f = g !== null && g > 0 ? g / l.quantity_g : 1;
    const s = (n: number | null) => (n === null ? null : roundG(n * f));
    return { quantity_g: g !== null && g > 0 ? g : l.quantity_g, kcal: roundKcal(l.kcal * f), protein_g: s(l.protein_g), carbs_g: s(l.carbs_g), fat_g: s(l.fat_g) };
  };
  const valid = lines.every((l) => {
    const g = parseDecimal(l.qty);
    return l.name.trim() !== '' && g !== null && g > 0 && g <= 5000;
  });
  const t = totals(lines.map(scaled));

  function save() {
    resolve.mutate(
      {
        scanId: scan.id,
        entries: lines.map((l) => ({ id: crypto.randomUUID(), meal, name: l.name.trim(), ...scaled(l) })),
      },
      { onSuccess: () => navigate(`${BASE}?jour=${day}`) },
    );
  }

  function reject() {
    resolve.mutate({ scanId: scan.id, entries: null }, { onSuccess: onRetry });
  }

  if (scan.items.length === 0) {
    return (
      <section className={`${card} space-y-3 p-4`}>
        <p className="text-sm">{scan.note ?? 'Aucun aliment reconnu sur cette photo.'}</p>
        <button className={`${primaryBtn} w-full`} onClick={reject}>
          Reprendre une photo
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className={`${card} p-4`}>
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Estimation</h2>
          <p className="text-2xl font-bold tabular-nums">
            {fmt(t.kcal)} <span className="text-sm font-normal text-neutral-500">kcal</span>
          </p>
        </div>
        <MacroLine v={t} className="mt-1" />
        {scan.note && <p className="mt-2 text-xs text-neutral-500">{scan.note}</p>}
      </section>

      <ul className={`${card} divide-y divide-neutral-100 dark:divide-neutral-800`}>
        {lines.map((l, i) => {
          const v = scaled(l);
          const set = (patch: Partial<Line>) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, ...patch } : x)));
          return (
            <li key={l.key} className="space-y-2 p-4">
              <div className="flex items-start gap-2">
                <input className={`${field} py-2`} value={l.name} onChange={(e) => set({ name: e.target.value })} aria-label="Nom de l’aliment" maxLength={200} />
                <button className="px-2 py-2 text-lg text-neutral-400 active:text-red-600" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label={`Retirer ${l.name}`}>
                  ×
                </button>
              </div>
              <div className="flex items-center gap-3">
                <span className="relative w-28 shrink-0">
                  <input className={`${field} py-2 pr-8`} inputMode="decimal" value={l.qty} onChange={(e) => set({ qty: e.target.value })} aria-label="Quantité en grammes" />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-neutral-400">g</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold tabular-nums">{fmt(v.kcal)} kcal</span>
                  <MacroLine v={v} />
                </span>
                {l.confidence < 0.5 && <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">à vérifier</span>}
              </div>
            </li>
          );
        })}
      </ul>

      <ErrorBanner error={resolve.error} />
      <button className={`${primaryBtn} w-full`} disabled={!valid || lines.length === 0 || resolve.isPending} onClick={save}>
        Ajouter au journal ({lines.length} aliment{lines.length > 1 ? 's' : ''})
      </button>
      <button className={`${ghostBtn} w-full`} disabled={resolve.isPending} onClick={reject}>
        Ignorer cette estimation
      </button>
      <p className="text-center text-xs text-neutral-400">Estimation par Claude à partir de la photo : corrige les grammes avant d’ajouter.</p>
    </div>
  );
}
