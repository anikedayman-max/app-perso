import { useEffect, useState } from 'react';
import { DEFAULT_NEWS_PROFILE, newsSource, type NewsProfileInput } from '@perso/shared';
import { profileOrDefault, useProfile, useSaveProfile } from './api';
import { ErrorBanner, Skeleton, card, input, primaryBtn, softBtn } from './ui';

const toText = (p: NewsProfileInput) => ({
  topics: p.topics.join('\n'),
  sources: p.sources.map((s) => `${s.name} | ${s.url}`).join('\n'),
  max_items: p.max_items,
  notes: p.notes,
});
type Form = ReturnType<typeof toText>;

/** Texte du formulaire -> profil validé, ou la liste des lignes fautives. */
function parseForm(f: Form): { value?: NewsProfileInput; errors: string[] } {
  const errors: string[] = [];
  const topics = f.topics.split('\n').map((t) => t.trim()).filter(Boolean);
  if (topics.length > 15) errors.push('15 sujets au maximum.');
  if (topics.some((t) => t.length > 120)) errors.push('Un sujet dépasse 120 caractères.');

  const sources = f.sources
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .flatMap((line, i) => {
      const [a, ...rest] = line.split('|');
      const url = (rest.length ? rest.join('|') : a ?? '').trim();
      const name = rest.length ? (a ?? '').trim() : (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
      const r = newsSource.safeParse({ name, url });
      if (!r.success) {
        errors.push(`Source ligne ${i + 1} invalide : « ${line.slice(0, 60)} » (format : Nom | https://…)`);
        return [];
      }
      return [r.data];
    });
  if (!sources.length) errors.push('Ajoute au moins un flux RSS ou Atom.');
  if (sources.length > 25) errors.push('25 sources au maximum.');
  if (f.notes.length > 1000) errors.push('Consignes : 1000 caractères au maximum.');

  return errors.length ? { errors } : { value: { topics, sources, max_items: f.max_items, notes: f.notes.trim() }, errors };
}

export function SettingsPage() {
  const profile = useProfile();
  const save = useSaveProfile();
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile.isPending && !form) setForm(toText(profileOrDefault(profile.data)));
  }, [profile.isPending, profile.data, form]);

  if (profile.isPending || !form) return <Skeleton h="h-96" />;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm({ ...form, [k]: v });
    setSaved(false);
  };

  const submit = () => {
    const r = parseForm(form);
    setErrors(r.errors);
    if (r.value) save.mutate(r.value, { onSuccess: () => setSaved(true) });
  };

  const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500';

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {!profile.data && (
        <p className="rounded-2xl bg-neutral-100 px-4 py-3 text-sm text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
          Profil par défaut. Il est utilisé tel quel tant que tu n’enregistres rien.
        </p>
      )}

      <section className={`${card} space-y-4 p-5`}>
        <div>
          <label className={label} htmlFor="news-topics">Sujets suivis (un par ligne)</label>
          <textarea id="news-topics" rows={6} className={input} value={form.topics} onChange={(e) => set('topics', e.target.value)} />
        </div>

        <div>
          <label className={label} htmlFor="news-sources">Sources (Nom | URL, une par ligne)</label>
          <textarea
            id="news-sources"
            rows={8}
            className={`${input} font-mono text-xs`}
            value={form.sources}
            onChange={(e) => set('sources', e.target.value)}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <p className="mt-1.5 text-xs text-neutral-500">La collecte automatique lit les flux RSS ou Atom parmi les dix premières sources. Les pages d’actualités sont consultées par l’agent planifié s’il est configuré.</p>
        </div>

        <div>
          <label className={label} htmlFor="news-max">Articles par jour : {form.max_items}</label>
          <input id="news-max" type="range" min={3} max={25} value={form.max_items} onChange={(e) => set('max_items', Number(e.target.value))} className="w-full accent-indigo-600" />
        </div>

        <div>
          <label className={label} htmlFor="news-notes">Consignes pour l’agent</label>
          <textarea
            id="news-notes"
            rows={3}
            className={input}
            placeholder="Ex. : écarte les levées de fonds, privilégie les annonces techniques."
            value={form.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>
      </section>

      {errors.length > 0 && (
        <ul className="space-y-1 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
      <ErrorBanner error={save.error} />

      <div className="flex gap-2">
        <button type="button" className={`${primaryBtn} flex-1`} onClick={submit} disabled={save.isPending}>
          {save.isPending ? 'Enregistrement…' : saved ? 'Enregistré ✓' : 'Enregistrer'}
        </button>
        <button type="button" className={softBtn} onClick={() => {
            setForm(toText(DEFAULT_NEWS_PROFILE));
            setSaved(false);
            setErrors([]);
          }}>
          Défauts
        </button>
      </div>
      <p className="px-1 text-xs text-neutral-500">Pris en compte à la prochaine collecte. Collecte quotidienne dès 7 h et récapitulatif de la semaine précédente le lundi dès 7 h, heure de Paris.</p>
    </div>
  );
}
