import { useState, type FormEvent, type ReactNode } from 'react';
import type { GroceryProfile } from '@perso/shared';
import { pickProfile, useProfile, useSaveProfile, type ProfileInput } from './api';
import { ErrorBanner, Stepper, card, primaryBtn } from './ui';
import { PRESETS } from './Welcome';

const field = 'w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-neutral-800';

export function ProfilePage() {
  const profile = useProfile();
  if (!profile.data) return null; // le module affiche l'onboarding dans ce cas
  // key : réinitialise le formulaire quand le profil change en base.
  return <ProfileForm key={profile.data.updated_at} initial={profile.data} />;
}

function ProfileForm({ initial }: { initial: GroceryProfile }) {
  const save = useSaveProfile();
  const [v, setV] = useState<ProfileInput>(() => pickProfile(initial));
  const set = <K extends keyof ProfileInput>(k: K, val: ProfileInput[K]) => setV((x) => ({ ...x, [k]: val }));
  const num = (s: string) => (s.trim() === '' ? null : Number(s));
  const dirty = JSON.stringify(v) !== JSON.stringify(pickProfile(initial));

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate(v);
  }

  return (
    <form onSubmit={submit} className="space-y-4 pb-20">
      <Section title="Objectif" hint="Un point de départ ; tu peux réécrire le texte librement.">
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setV((x) => ({ ...x, goal: p.goal, meals_per_day: p.meals }))}
              className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-xs font-medium ${
                v.goal === p.goal ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'
              }`}
            >
              <span className="text-xl">{p.icon}</span>
              {p.label}
            </button>
          ))}
        </div>
        <textarea value={v.goal} onChange={(e) => set('goal', e.target.value)} rows={3} maxLength={1000} className={field} />
      </Section>

      <Section title="Rythme">
        <Line label="Séances / semaine">
          <Stepper value={v.training_days} min={0} max={7} onChange={(n) => set('training_days', n)} />
        </Line>
        <Line label="Repas / jour">
          <Stepper value={v.meals_per_day} min={2} max={6} onChange={(n) => set('meals_per_day', n)} />
        </Line>
      </Section>

      <Section title="Repères chiffrés" hint="Optionnels. Laisse vide pour que Claude reste sur des portions raisonnables.">
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-xs text-neutral-500">kcal / jour</span>
            <input type="number" inputMode="numeric" min={1200} max={5000} placeholder="ex. 2600" value={v.kcal_target ?? ''} onChange={(e) => set('kcal_target', num(e.target.value))} className={field} />
          </label>
          <label className="space-y-1">
            <span className="text-xs text-neutral-500">Protéines g / jour</span>
            <input type="number" inputMode="numeric" min={30} max={400} placeholder="ex. 150" value={v.protein_g_target ?? ''} onChange={(e) => set('protein_g_target', num(e.target.value))} className={field} />
          </label>
        </div>
      </Section>

      <Section title="À éviter">
        <input value={v.dislikes} onChange={(e) => set('dislikes', e.target.value)} maxLength={500} className={field} placeholder="Aliments que tu n'aimes pas" />
      </Section>

      <Section title="Où j’achète quoi" hint="C’est ce texte qui guide la répartition de la liste par magasin.">
        <textarea value={v.store_notes ?? ''} onChange={(e) => set('store_notes', e.target.value)} rows={5} maxLength={2000} className={field} />
      </Section>

      <ErrorBanner error={save.error} />

      {/* Barre d'enregistrement, visible seulement s'il y a quelque chose à enregistrer */}
      {(dirty || save.isPending || save.isError) && (
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-[5] px-4 pb-3">
        <div className="mx-auto max-w-2xl">
          <button type="submit" disabled={save.isPending} className={`${primaryBtn} w-full py-3.5 shadow-lg`}>
            {save.isPending ? 'Enregistrement…' : 'Enregistrer les modifications'}
          </button>
        </div>
      </div>
      )}
    </form>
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
    <div className="flex items-center justify-between">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}
