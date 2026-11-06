import { useState } from 'react';
import { currentWeek, useGeneratePlan, useSaveProfile, type ProfileInput } from './api';
import { ErrorBanner, Stepper, card, primaryBtn } from './ui';

export const PRESETS = [
  {
    id: 'muscle',
    icon: '💪',
    label: 'Prise de muscle',
    hint: 'Léger surplus, protéines à chaque repas',
    goal: 'Prise de muscle propre : léger surplus calorique, protéines à chaque repas, glucides complets autour des séances, peu de transformé.',
    meals: 4,
  },
  {
    id: 'seche',
    icon: '🔥',
    label: 'Sèche',
    hint: 'Léger déficit, protéines hautes, beaucoup de légumes',
    goal: 'Sèche : léger déficit calorique, protéines élevées pour garder le muscle, beaucoup de légumes, peu de sucres et d’ultra-transformés.',
    meals: 3,
  },
  {
    id: 'forme',
    icon: '🌿',
    label: 'Forme & équilibre',
    hint: 'Sain, varié, bonne récupération',
    goal: 'Manger sain et varié, assez de protéines pour bien récupérer des séances, peu de transformé, cuisine simple.',
    meals: 3,
  },
] as const;

/** Premier lancement : un profil en 3 taps, puis génération de la semaine. */
export function Welcome() {
  const save = useSaveProfile();
  const generate = useGeneratePlan(currentWeek());
  const [preset, setPreset] = useState<(typeof PRESETS)[number]['id']>('muscle');
  const [sessions, setSessions] = useState(3);
  const [dislikes, setDislikes] = useState('');
  const busy = save.isPending || generate.isPending;

  async function start() {
    const p = PRESETS.find((x) => x.id === preset)!;
    const input: ProfileInput = {
      goal: p.goal,
      kcal_target: null,
      protein_g_target: null,
      training_days: sessions,
      meals_per_day: p.meals,
      dislikes: dislikes.trim(),
      // store_notes omis : défaut SQL (Jardin du Val / Lidl / Aldi / G20)
    };
    await save.mutateAsync(input);
    // Le profil enregistré fait disparaître cet écran ; la génération
    // continue (useGenerating) et la liste se remplit.
    generate.mutate(input);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-white shadow-sm">
        <p className="text-3xl">🛒</p>
        <h2 className="mt-3 text-xl font-bold">Tes courses, au service de ton sport</h2>
        <p className="mt-2 text-sm text-white/85">
          Choisis ton objectif : l’app compose tes repas de la semaine et range la liste par magasin (Jardin du Val, Lidl, Aldi, G20). Chaque dimanche, Claude te propose en plus un menu sur mesure.
        </p>
      </div>

      <section className={`${card} space-y-5 p-5`}>
        <div>
          <h3 className="text-sm font-semibold">1. Ton objectif</h3>
          <div className="mt-3 grid gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${
                  preset === p.id ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'
                }`}
              >
                <span className="text-2xl">{p.icon}</span>
                <span>
                  <span className="block text-sm font-semibold">{p.label}</span>
                  <span className="block text-xs text-neutral-500">{p.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">2. Séances par semaine</h3>
          <Stepper value={sessions} min={0} max={7} onChange={setSessions} />
        </div>

        <div>
          <h3 className="text-sm font-semibold">3. À éviter <span className="font-normal text-neutral-400">(optionnel)</span></h3>
          <input
            value={dislikes}
            onChange={(e) => setDislikes(e.target.value)}
            maxLength={500}
            placeholder="ex. champignons, porc, poisson pané"
            className="mt-2 w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-neutral-800"
          />
        </div>

        <ErrorBanner error={save.error} />

        <button onClick={() => void start().catch(() => {})} disabled={busy} className={`${primaryBtn} w-full py-4 text-base`}>
          {save.isPending ? 'Enregistrement…' : '✨ Créer ma semaine'}
        </button>
        <p className="text-center text-xs text-neutral-400">Tu pourras tout ajuster ensuite dans l’onglet Profil.</p>
      </section>
    </div>
  );
}
