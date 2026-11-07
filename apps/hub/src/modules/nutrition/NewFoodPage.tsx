import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useCreateFood, type NewFood } from './api';
import { useAddContext } from './AddPage';
import { parseDecimal } from './calc';
import { BASE, ErrorBanner, card, field, primaryBtn } from './ui';

type NumKey = 'kcal' | 'protein_g' | 'carbs_g' | 'fat_g' | 'sugar_g' | 'fiber_g' | 'salt_g' | 'serving_g';

const NUM_FIELDS: { key: NumKey; label: string; unit: string; max: number; required?: boolean }[] = [
  { key: 'kcal', label: 'Énergie', unit: 'kcal', max: 900, required: true },
  { key: 'protein_g', label: 'Protéines', unit: 'g', max: 100 },
  { key: 'carbs_g', label: 'Glucides', unit: 'g', max: 100 },
  { key: 'sugar_g', label: 'dont sucres', unit: 'g', max: 100 },
  { key: 'fat_g', label: 'Lipides', unit: 'g', max: 100 },
  { key: 'fiber_g', label: 'Fibres', unit: 'g', max: 100 },
  { key: 'salt_g', label: 'Sel', unit: 'g', max: 100 },
];

/** Aliment perso, valeurs pour 100 g (recopiées de l'étiquette). Ouvre ensuite sa fiche pour l'ajouter. */
export function NewFoodPage() {
  const { qs } = useAddContext();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const create = useCreateFood();

  const [name, setName] = useState(params.get('nom') ?? '');
  const [brand, setBrand] = useState(params.get('marque') ?? '');
  // Produit scanné mais inconnu d'Open Food Facts : le code est gardé pour le prochain scan.
  const ean = params.get('ean');
  const [servingLabel, setServingLabel] = useState('');
  const [nums, setNums] = useState<Record<NumKey, string>>({
    kcal: '',
    protein_g: '',
    carbs_g: '',
    fat_g: '',
    sugar_g: '',
    fiber_g: '',
    salt_g: '',
    serving_g: '',
  });

  const parsed = Object.fromEntries(Object.entries(nums).map(([k, v]) => [k, parseDecimal(v)])) as Record<NumKey, number | null>;
  const errors: Partial<Record<NumKey | 'name', string>> = {};
  if (!name.trim()) errors.name = 'Nom requis';
  for (const f of NUM_FIELDS) {
    const raw = nums[f.key].trim();
    const v = parsed[f.key];
    if (f.required && v === null) errors[f.key] = 'Requis';
    else if (raw && (v === null || v < 0 || v > f.max)) errors[f.key] = `Entre 0 et ${f.max}`;
  }
  if (parsed.sugar_g !== null && parsed.carbs_g !== null && parsed.sugar_g > parsed.carbs_g) errors.sugar_g = 'Plus que les glucides';
  if (nums.serving_g.trim() && (parsed.serving_g === null || parsed.serving_g <= 0 || parsed.serving_g > 2000)) errors.serving_g = 'Entre 1 et 2000';
  const valid = Object.keys(errors).length === 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    const food: NewFood = {
      name: name.trim(),
      brand: brand.trim() || null,
      kcal: parsed.kcal!,
      protein_g: parsed.protein_g,
      carbs_g: parsed.carbs_g,
      fat_g: parsed.fat_g,
      fiber_g: parsed.fiber_g,
      sugar_g: parsed.sugar_g,
      salt_g: parsed.salt_g,
      serving_g: parsed.serving_g,
      serving_label: parsed.serving_g ? servingLabel.trim() || null : null,
    };
    const id = await create.mutateAsync({ ...food, ean });
    navigate(`${BASE}/aliment/${id}${qs()}`, { replace: true });
  }

  const touched = (k: string) => (k === 'name' ? name !== '' : nums[k as NumKey] !== '');

  return (
    <form onSubmit={submit} className="space-y-4">
      {ean && (
        <p className="rounded-2xl bg-neutral-100 px-4 py-3 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
          Code-barres <span className="font-mono">{ean}</span> : il sera reconnu au prochain scan.
        </p>
      )}
      <section className={`${card} space-y-3 p-4`}>
        <Field label="Nom" error={touched('name') ? errors.name : undefined}>
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} placeholder="Skyr nature Lidl" autoFocus={!name} />
        </Field>
        <Field label="Marque (facultatif)">
          <input className={field} value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={120} />
        </Field>
      </section>

      <section className={`${card} space-y-3 p-4`}>
        <h2 className="text-sm font-semibold">
          Pour 100 g <span className="font-normal text-neutral-500">(tableau de l’étiquette)</span>
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {NUM_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} error={touched(f.key) || (f.required && name.trim() !== '') ? errors[f.key] : undefined}>
              <NumInput value={nums[f.key]} unit={f.unit} onChange={(v) => setNums((n) => ({ ...n, [f.key]: v }))} />
            </Field>
          ))}
        </div>
      </section>

      <section className={`${card} space-y-3 p-4`}>
        <h2 className="text-sm font-semibold">
          Portion usuelle <span className="font-normal text-neutral-500">(facultatif)</span>
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nom de la portion">
            <input className={field} value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} maxLength={40} placeholder="1 pot" />
          </Field>
          <Field label="Poids" error={touched('serving_g') ? errors.serving_g : undefined}>
            <NumInput value={nums.serving_g} unit="g" onChange={(v) => setNums((n) => ({ ...n, serving_g: v }))} />
          </Field>
        </div>
      </section>

      <ErrorBanner error={create.error} />
      <button type="submit" className={`${primaryBtn} w-full`} disabled={!valid || create.isPending}>
        Créer et choisir la quantité
      </button>
    </form>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs font-medium text-neutral-500">
        {label}
        {error && <span className="text-red-600 dark:text-red-400">{error}</span>}
      </span>
      {children}
    </label>
  );
}

function NumInput({ value, unit, onChange }: { value: string; unit: string; onChange: (v: string) => void }) {
  return (
    <span className="relative block">
      <input className={`${field} pr-12`} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs text-neutral-400">{unit}</span>
    </span>
  );
}
