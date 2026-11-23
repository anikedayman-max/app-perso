import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { LEVEL_PIANO_LABELS, STYLES, noteLabel, type PianoLevel, type PianoStyle } from '@perso/shared';
import { DEFAULT_PROFILE, currentWeek, pickProfile, useGeneratePlan, useSaveProfile, useProfile, type ProfileInput } from './api';
import { unlockAudio } from './audio/engine';
import { midiSupported, openEar, type Ear } from './audio/ear';
import { setDeviceSettings, useDeviceSettings, type InputSource } from './settings';
import { BASE, BackLink, ErrorBanner, Meter, Segmented, Toggle, card, chip, primaryBtn, softBtn, styleLabel } from './ui';

const LEVEL_HINT: Record<PianoLevel, string> = {
  1: 'Tu joues d’oreille des morceaux simples.',
  2: 'Tu joues des morceaux complets (Mariage d’amour, Einaudi) et tu veux de la couleur.',
  3: 'À l’aise partout : ornements rapides, rythmes impairs, octaves.',
};

export function ProfileForm({ initial, submitLabel, busy, onSubmit }: { initial: ProfileInput; submitLabel: string; busy: boolean; onSubmit: (p: ProfileInput) => void }) {
  const [p, setP] = useState(initial);
  const set = (patch: Partial<ProfileInput>) => setP((x) => ({ ...x, ...patch }));
  const toggleStyle = (s: PianoStyle) => {
    const has = p.styles.includes(s);
    if (has && p.styles.length === 1) return;
    set({ styles: has ? p.styles.filter((x) => x !== s) : [...p.styles, s] });
  };

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(p);
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-semibold">Ton niveau</legend>
        {([1, 2, 3] as PianoLevel[]).map((l) => (
          <button key={l} type="button" onClick={() => set({ level: l })} className={`w-full rounded-2xl p-3 text-left ring-1 transition ${p.level === l ? 'bg-amber-50 ring-amber-500 dark:bg-amber-950/40' : 'ring-neutral-200 dark:ring-neutral-800'}`}>
            <span className="block text-sm font-semibold">
              {'●'.repeat(l)}
              {'○'.repeat(3 - l)} {LEVEL_PIANO_LABELS[l]}
            </span>
            <span className="block text-xs text-neutral-500">{LEVEL_HINT[l]}</span>
          </button>
        ))}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Styles à travailler</legend>
        <div className="flex flex-wrap gap-2">
          {STYLES.map((s) => (
            <button key={s} type="button" className={chip(p.styles.includes(s))} onClick={() => toggleStyle(s)}>
              {styleLabel(s)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Durée d’une séance</legend>
        <Segmented value={p.minutes_per_session} onChange={(v) => set({ minutes_per_session: v })} options={[10, 15, 20, 30, 45].map((v) => ({ v, label: `${v}′` }))} />
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Séances par semaine</legend>
        <Segmented value={p.days_per_week} onChange={(v) => set({ days_per_week: v })} options={[1, 2, 3, 4, 5, 6, 7].map((v) => ({ v, label: String(v) }))} />
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Nom des notes sur le clavier</legend>
        <Segmented
          value={p.note_names}
          onChange={(v) => set({ note_names: v })}
          options={[
            { v: 'solfege', label: 'Do Ré Mi' },
            { v: 'lettres', label: 'C D E' },
            { v: 'aucun', label: 'Aucun' },
          ]}
        />
      </fieldset>

      <Toggle on={p.octave_free} onChange={(v) => set({ octave_free: v })} label="Octave libre en Écho" hint="Une note juste mais une octave plus haut ou plus bas compte comme juste." />

      <label className="block">
        <span className="mb-2 block text-sm font-semibold">Ce que tu joues, ce que tu veux travailler</span>
        <textarea
          className="min-h-24 w-full rounded-2xl border-0 bg-neutral-100 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-amber-500 dark:bg-neutral-800"
          maxLength={1000}
          value={p.notes}
          placeholder="Ex. : je joue Mariage d’amour et Lamma Bada, je veux des intros improvisées et plus de main gauche."
          onChange={(e) => set({ notes: e.target.value })}
        />
        <span className="mt-1 block text-xs text-neutral-500">Le coach hebdomadaire lit ce texte pour adapter ton programme.</span>
      </label>

      <button type="submit" className={`${primaryBtn} w-full`} disabled={busy}>
        {busy ? '…' : submitLabel}
      </button>
    </form>
  );
}

/** Test du micro : niveau et note entendue, pour régler la sensibilité. */
function MicTest() {
  const dev = useDeviceSettings();
  const [on, setOn] = useState(false);
  const [level, setLevel] = useState(0);
  const [note, setNote] = useState<number | null>(null);
  const [last, setLast] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const ear = useRef<Ear | null>(null);

  const stop = () => {
    ear.current?.stop();
    ear.current = null;
    setOn(false);
  };
  useEffect(() => stop, []);
  // La sensibilité est lue à l'ouverture : on relance l'écoute quand elle change.
  useEffect(() => {
    if (on) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dev.sensitivity, dev.input]);

  async function start() {
    setError(null);
    ear.current?.stop();
    const c = unlockAudio();
    if (!c) return setError('Audio indisponible.');
    try {
      let lastUi = 0;
      ear.current = await openEar(c, {
        onNote: (n) => setLast((l) => [...l.slice(-7), n.midi]),
        onLevel: (l, m) => {
          const now = performance.now();
          if (now - lastUi < 80) return;
          lastUi = now;
          setLevel(l);
          setNote(m);
        },
      });
      setOn(true);
    } catch (e) {
      setError((e as Error).message);
      setOn(false);
    }
  }

  return (
    <div className="space-y-3">
      <ErrorBanner error={error} />
      <button className={`${on ? softBtn : primaryBtn} w-full`} onClick={() => (on ? stop() : void start())}>
        {on ? '■ Arrêter le test' : '🎙️ Tester l’écoute'}
      </button>
      {on && (
        <div className="space-y-2">
          <Meter level={level} />
          <p className="text-center text-3xl font-bold">{note !== null ? noteLabel(note, 'solfege', { octave: true }) : '–'}</p>
          <p className="min-h-5 text-center text-sm text-neutral-500">{last.map((m) => noteLabel(m, 'solfege')).join(' · ') || 'Joue quelques notes une par une'}</p>
          <p className="text-xs text-neutral-500">Chaque note jouée doit apparaître une fois. Des notes fantômes en silence : baisse la sensibilité. Des notes oubliées : monte-la.</p>
        </div>
      )}
    </div>
  );
}

export function DeviceSettings() {
  const dev = useDeviceSettings();
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Écoute</legend>
        <Segmented<InputSource>
          value={dev.input}
          onChange={(v) => setDeviceSettings({ input: v })}
          options={[
            { v: 'auto', label: 'Auto' },
            { v: 'micro', label: 'Micro' },
            { v: 'midi', label: 'Clavier USB' },
          ]}
        />
        <p className="mt-1 text-xs text-neutral-500">
          {midiSupported()
            ? 'Ce navigateur sait lire un clavier USB (MIDI) : branche le Yamaha et l’app entend tout, accords compris.'
            : 'Ce navigateur ne lit pas le MIDI (Safari) : l’app écoute au micro, une note à la fois.'}
        </p>
      </fieldset>
      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-semibold">
          Sensibilité du micro <span className="tabular-nums text-neutral-500">{dev.sensitivity}/10</span>
        </span>
        <input type="range" min={1} max={10} step={1} value={dev.sensitivity} onChange={(e) => setDeviceSettings({ sensitivity: Number(e.target.value) })} className="w-full accent-amber-600" />
      </label>
      <MicTest />
      <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
        <Toggle on={dev.autoTurn} onChange={(v) => setDeviceSettings({ autoTurn: v })} label="À toi juste après la démo" hint="L’écoute démarre seule quand la phrase se termine." />
        <Toggle on={dev.roll} onChange={(v) => setDeviceSettings({ roll: v })} label="Notes qui tombent" hint="Comme dans les vidéos YouTube, au-dessus du clavier." />
      </div>
    </div>
  );
}

export function ProfilePage() {
  const profile = useProfile().data;
  const save = useSaveProfile();
  const regen = useGeneratePlan(currentWeek());
  const navigate = useNavigate();
  return (
    <div className="space-y-4">
      <BackLink to={BASE} label="Coach" />
      <section className={`${card} p-5`}>
        <h2 className="mb-4 text-lg font-semibold">Ton profil</h2>
        <ErrorBanner error={save.error ?? regen.error} />
        <ProfileForm
          key={profile?.updated_at ?? 'new'}
          initial={profile ? pickProfile(profile) : DEFAULT_PROFILE}
          submitLabel="Enregistrer et refaire le plan"
          busy={save.isPending || regen.isPending}
          onSubmit={async (p) => {
            await save.mutateAsync(p);
            await regen.mutateAsync(p);
            navigate(BASE);
          }}
        />
      </section>
      <section className={`${card} p-5`}>
        <h2 className="mb-4 text-lg font-semibold">Sur cet appareil</h2>
        <DeviceSettings />
      </section>
    </div>
  );
}
