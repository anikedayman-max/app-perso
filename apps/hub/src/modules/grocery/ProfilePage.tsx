import { useState, type FormEvent, type ReactNode } from 'react';
import type { GroceryProfile } from '@perso/shared';
import { useProfile, useSaveProfile, type ProfileInput } from './api';

const card = 'rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900';
const input = 'w-full rounded-lg border border-neutral-200 bg-transparent px-2 py-1.5 text-sm dark:border-neutral-700';

// Valeurs par défaut du formulaire si aucun profil ; store_notes vide =
// laisser le défaut SQL s'appliquer à la création.
const EMPTY: ProfileInput = {
  goal: '',
  kcal_target: null,
  protein_g_target: null,
  training_days: 3,
  meals_per_day: 3,
  dislikes: '',
  store_notes: '',
};

export function ProfilePage() {
  const profile = useProfile();
  if (profile.isPending) return <p className="mt-8 text-center text-sm text-neutral-400">Chargement…</p>;
  // key : réinitialise le formulaire quand le profil arrive / change.
  return <ProfileForm key={profile.data?.updated_at ?? 'new'} initial={profile.data ?? null} />;
}

function ProfileForm({ initial }: { initial: GroceryProfile | null }) {
  const save = useSaveProfile();
  const [v, setV] = useState<ProfileInput>(initial ?? EMPTY);
  const set = <K extends keyof ProfileInput>(k: K, val: ProfileInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const num = (s: string) => (s.trim() === '' ? null : Number(s));

  function submit(e: FormEvent) {
    e.preventDefault();
    const { store_notes, ...rest } = v;
    save.mutate(store_notes.trim() ? v : (rest as ProfileInput));
  }

  return (
    <form onSubmit={submit} className={`${card} space-y-4`}>
      <Field label="Objectif" hint="Qualitatif : ce que tu veux améliorer.">
        <textarea value={v.goal} onChange={(e) => set('goal', e.target.value)} rows={3} maxLength={1000} className={input}
          placeholder="Plus de protéines, moins de transformé, prise de muscle sèche…" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="kcal / jour" hint="Repère, optionnel">
          <input type="number" inputMode="numeric" min={1200} max={5000} value={v.kcal_target ?? ''} onChange={(e) => set('kcal_target', num(e.target.value))} className={input} />
        </Field>
        <Field label="Protéines g / jour" hint="Repère, optionnel">
          <input type="number" inputMode="numeric" min={30} max={400} value={v.protein_g_target ?? ''} onChange={(e) => set('protein_g_target', num(e.target.value))} className={input} />
        </Field>
        <Field label="Séances / semaine">
          <input type="number" inputMode="numeric" min={0} max={7} value={v.training_days} onChange={(e) => set('training_days', Number(e.target.value))} className={input} />
        </Field>
        <Field label="Repas / jour">
          <input type="number" inputMode="numeric" min={2} max={6} value={v.meals_per_day} onChange={(e) => set('meals_per_day', Number(e.target.value))} className={input} />
        </Field>
      </div>

      <Field label="À éviter">
        <input value={v.dislikes} onChange={(e) => set('dislikes', e.target.value)} maxLength={500} className={input} placeholder="Aliments que tu n'aimes pas" />
      </Field>

      <Field label="Où j'achète quoi" hint="C'est ce texte qui guide la répartition par magasin. Vide = valeurs par défaut.">
        <textarea value={v.store_notes} onChange={(e) => set('store_notes', e.target.value)} rows={5} maxLength={2000} className={input} />
      </Field>

      {save.error && <p className="text-sm text-red-600 dark:text-red-400">{save.error.message}</p>}
      <button type="submit" disabled={save.isPending} className="w-full rounded-xl bg-neutral-900 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900">
        {save.isPending ? 'Enregistrement…' : save.isSuccess ? 'Enregistré ✓' : 'Enregistrer'}
      </button>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
    </label>
  );
}
