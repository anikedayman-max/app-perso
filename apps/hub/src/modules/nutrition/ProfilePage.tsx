import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { NUTRITION_ACTIVITIES, NUTRITION_ACTIVITY_LABELS, NUTRITION_GOAL_LABELS, NUTRITION_GOALS, type NutritionProfile } from '@perso/shared';
import { pickProfile, today, useProfile, useSaveProfile, useSaveWeight, useWeights, type ProfileInput } from './api';
import { fmt, parseDecimal, referenceWeight, targets } from './calc';
import { BASE, Chips, ErrorBanner, MACROS, MACRO_STYLE, Skeleton, card, field, primaryBtn } from './ui';

const rateFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
const fmtRate = (r: number) => rateFmt.format(r);

export function ProfilePage() {
  const profile = useProfile();
  const weights = useWeights();
  if (profile.isPending || weights.isPending) return <Skeleton className="h-96" />;
  const error = profile.error ?? weights.error;
  if (error) return <ErrorBanner error={error} />;
  // key : réinitialise le formulaire quand le profil change en base.
  return <ProfileForm key={profile.data?.updated_at ?? 'new'} initial={profile.data ?? null} weightKg={referenceWeight(weights.data ?? [])} />;
}

function ProfileForm({ initial, weightKg }: { initial: NutritionProfile | null; weightKg: number | null }) {
  const save = useSaveProfile();
  const saveWeight = useSaveWeight();
  const [v, setV] = useState<ProfileInput>(() => pickProfile(initial));
  const set = <K extends keyof ProfileInput>(k: K, val: ProfileInput[K]) => setV((x) => ({ ...x, [k]: val }));

  // Champs texte gardés tels que saisis ; convertis à l'enregistrement.
  const [birth, setBirth] = useState(v.birth_year ? String(v.birth_year) : '');
  const [height, setHeight] = useState(v.height_cm ? String(v.height_cm) : '');
  const [override, setOverride] = useState(v.kcal_override ? String(v.kcal_override) : '');
  const [weightInput, setWeightInput] = useState('');

  const birthN = parseDecimal(birth);
  const heightN = parseDecimal(height);
  const overrideN = parseDecimal(override);
  const weightN = parseDecimal(weightInput);
  const errors = {
    birth: birth && (birthN === null || !Number.isInteger(birthN) || birthN < 1920 || birthN > 2015) ? 'Entre 1920 et 2015' : null,
    height: height && (heightN === null || heightN < 120 || heightN > 230) ? 'Entre 120 et 230 cm' : null,
    override: override && (overrideN === null || overrideN < 1200 || overrideN > 5000) ? 'Entre 1 200 et 5 000' : null,
    weight: weightInput && (weightN === null || weightN < 25 || weightN > 350) ? 'Entre 25 et 350 kg' : null,
  };
  const valid = Object.values(errors).every((e) => e === null);

  const next: ProfileInput = {
    ...v,
    birth_year: birth && !errors.birth ? birthN : null,
    height_cm: height && !errors.height ? Math.round(heightN!) : null,
    kcal_override: override && !errors.override ? Math.round(overrideN!) : null,
  };
  const effectiveWeight = weightKg ?? (weightInput && !errors.weight ? weightN : null);
  const preview = targets(next, effectiveWeight);
  const dirty = JSON.stringify(next) !== JSON.stringify(pickProfile(initial)) || (weightKg === null && !!weightInput);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    if (weightKg === null && weightN !== null) await saveWeight.mutateAsync({ day: today(), weight_kg: weightN });
    save.mutate(next);
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-20">
      <Preview targets={preview} rate={next.goal === 'maintenir' ? 0 : next.rate_kg_week} goal={next.goal} />

      <Section title="Toi">
        <Chips value={v.sex} options={[{ value: 'homme', label: 'Homme' }, { value: 'femme', label: 'Femme' }]} onChange={(s) => set('sex', s)} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Année de naissance" error={errors.birth}>
            <input className={field} inputMode="numeric" value={birth} onChange={(e) => setBirth(e.target.value)} placeholder="1990" />
          </Field>
          <Field label="Taille" error={errors.height}>
            <Unit unit="cm">
              <input className={`${field} pr-12`} inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="178" />
            </Unit>
          </Field>
        </div>
        {weightKg === null ? (
          <Field label="Poids actuel" error={errors.weight}>
            <Unit unit="kg">
              <input className={`${field} pr-12`} inputMode="decimal" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} placeholder="78,5" />
            </Unit>
          </Field>
        ) : (
          <Link to={`${BASE}/poids`} className="flex items-center justify-between rounded-2xl bg-neutral-100 px-4 py-3 text-sm dark:bg-neutral-800">
            <span>
              Poids de référence <span className="font-semibold tabular-nums">{fmt(weightKg)} kg</span>
              <span className="block text-xs text-neutral-500">moyenne de tes 7 dernières pesées</span>
            </span>
            <span className="text-neutral-400" aria-hidden>
              ›
            </span>
          </Link>
        )}
      </Section>

      <Section title="Activité" hint="Sport compris. En cas de doute, prends le niveau en dessous.">
        <div className="space-y-1.5">
          {NUTRITION_ACTIVITIES.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => set('activity', a)}
              aria-pressed={v.activity === a}
              className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left text-sm transition ${
                v.activity === a ? 'bg-orange-50 font-medium text-orange-900 ring-2 ring-orange-500 dark:bg-orange-950/50 dark:text-orange-100' : 'bg-neutral-100 dark:bg-neutral-800'
              }`}
            >
              {NUTRITION_ACTIVITY_LABELS[a]}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Objectif">
        <Chips value={v.goal} options={NUTRITION_GOALS.map((g) => ({ value: g, label: NUTRITION_GOAL_LABELS[g] }))} onChange={(g) => set('goal', g)} />
        {v.goal !== 'maintenir' && (
          <Line label="Rythme">
            <Chips value={v.rate_kg_week} options={[0.25, 0.5, 0.75, 1].map((r) => ({ value: r, label: `${fmtRate(r)} kg/sem` }))} onChange={(r) => set('rate_kg_week', r)} />
          </Line>
        )}
      </Section>

      <Section title="Répartition" hint="Les glucides prennent ce qui reste une fois protéines et lipides servis.">
        <Line label={`Protéines${effectiveWeight ? ` · ${Math.round(v.protein_g_kg * effectiveWeight)} g` : ''}`}>
          <Chips value={v.protein_g_kg} options={[1.2, 1.6, 2, 2.2].map((x) => ({ value: x, label: `${fmt(x)} g/kg` }))} onChange={(x) => set('protein_g_kg', x)} />
        </Line>
        <Line label="Lipides">
          <Chips value={v.fat_pct} options={[20, 25, 30, 35].map((x) => ({ value: x, label: `${x} %` }))} onChange={(x) => set('fat_pct', x)} />
        </Line>
      </Section>

      <Section title="Cible manuelle" hint="Facultatif : remplace le calcul si ton diététicien ou ton coach t’a donné un chiffre.">
        <Field label="kcal par jour" error={errors.override}>
          <input className={field} inputMode="numeric" value={override} onChange={(e) => setOverride(e.target.value)} placeholder="Calcul automatique" />
        </Field>
      </Section>

      <ErrorBanner error={save.error ?? saveWeight.error} />

      {(dirty || save.isPending || save.isError) && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-[5] px-4 pb-3">
          <div className="mx-auto max-w-2xl">
            <button type="submit" disabled={!valid || save.isPending} className={`${primaryBtn} w-full py-3.5 shadow-lg`}>
              {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

/** Aperçu en direct des cibles, recalculé à chaque changement du formulaire. */
function Preview({ targets: t, rate, goal }: { targets: ReturnType<typeof targets>; rate: number; goal: ProfileInput['goal'] }) {
  if (!t) {
    return (
      <section className={`${card} p-4 text-sm text-neutral-500`}>
        Sexe, année de naissance, taille et poids suffisent pour calculer tes objectifs.
      </section>
    );
  }
  const delta = Math.round((rate * 7700) / 7);
  return (
    <section className={`${card} p-5`}>
      <p className="text-xs font-medium tracking-wide text-neutral-400 uppercase">Ta cible par jour</p>
      <p className="mt-1 text-4xl font-bold tabular-nums">
        {fmt(t.kcal)}
        <span className="ml-1.5 text-base font-normal text-neutral-500">kcal</span>
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {MACROS.map((k) => (
          <div key={k} className="rounded-2xl bg-neutral-50 px-3 py-2 dark:bg-neutral-800/60">
            <p className={`text-xs font-medium ${MACRO_STYLE[k].text}`}>{MACRO_STYLE[k].label}</p>
            <p className="text-base font-semibold tabular-nums">
              {t[k]}
              <span className="ml-0.5 text-xs font-normal text-neutral-500">g</span>
            </p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-neutral-500">
        {t.overridden
          ? 'Cible manuelle.'
          : `Métabolisme de base ${fmt(t.bmr)} · dépense estimée ${fmt(t.tdee)} kcal${goal === 'maintenir' ? '' : ` · ${goal === 'perdre' ? '−' : '+'}${fmt(delta)} kcal pour ${fmtRate(rate)} kg/sem`}.`}
      </p>
      {t.floored && (
        <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          Le rythme choisi donnerait moins de 1 200 kcal : la cible est relevée à 1 200. Choisis un rythme plus doux.
        </p>
      )}
    </section>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={`${card} space-y-3 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        {hint && <p className="text-xs text-neutral-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-neutral-500">{label}</span>
      {children}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string | null; children: ReactNode }) {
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

function Unit({ unit, children }: { unit: string; children: ReactNode }) {
  return (
    <span className="relative block">
      {children}
      <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs text-neutral-400">{unit}</span>
    </span>
  );
}
