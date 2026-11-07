import { Sheet } from '../ui';
import { changeCoach } from './music';
import { useCoachSettings, type CoachSettings } from './settings';
import { say } from './voice';
import { unlockAudio } from './audio';

const MUSIC: { v: CoachSettings['music']; label: string; hint: string }[] = [
  { v: 'daf', label: '🥁 Rythme daf', hint: 'Percussions générées par l’app : calmes au repos, intenses à l’effort.' },
  { v: 'own', label: '🎵 Ta musique', hint: 'Tes nasheeds dans Spotify / Apple Music ; le coach baisse le son pour parler.' },
  { v: 'none', label: '🔇 Aucune', hint: 'Seulement la voix et les bips.' },
];
const TONES: { v: CoachSettings['tone']; label: string }[] = [
  { v: 'mixte', label: 'Mixte' },
  { v: 'spirituel', label: 'Spirituel' },
  { v: 'classique', label: 'Sportif' },
];

function Toggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 py-3 text-left">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-neutral-500">{hint}</span>}
      </span>
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-indigo-600' : 'bg-neutral-300 dark:bg-neutral-700'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[1.375rem]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/** Réglages du coach (voix, musique, ton), modifiables en pleine séance. */
export function CoachSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [s] = useCoachSettings();
  return (
    <Sheet open={open} onClose={onClose} title="Ton coach">
      <div className="divide-y divide-neutral-100 pb-2 dark:divide-neutral-800">
        <Toggle on={s.voice} onChange={(v) => changeCoach({ voice: v })} label="🗣️ Voix du coach" hint="Annonces, conseils et motivation" />
        <div className="py-3">
          <p className="mb-2 text-sm font-medium">Ton</p>
          <div className="flex rounded-2xl bg-neutral-100 p-1 text-sm dark:bg-neutral-800">
            {TONES.map((t) => (
              <button
                key={t.v}
                onClick={() => {
                  changeCoach({ tone: t.v });
                  unlockAudio();
                  say([t.v === 'classique' ? 'm_c4' : 'm_s1'], 'motivation');
                }}
                className={`flex-1 rounded-xl py-2 transition ${s.tone === t.v ? 'bg-white font-semibold shadow-sm dark:bg-neutral-950' : 'text-neutral-500'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="py-3">
          <p className="mb-2 text-sm font-medium">Musique</p>
          <div className="space-y-2">
            {MUSIC.map((m) => (
              <button
                key={m.v}
                onClick={() => changeCoach({ music: m.v })}
                className={`w-full rounded-2xl border-2 p-3 text-left transition ${s.music === m.v ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40' : 'border-transparent bg-neutral-100 dark:bg-neutral-800'}`}
              >
                <span className="block text-sm font-semibold">{m.label}</span>
                <span className="block text-xs text-neutral-500">{m.hint}</span>
              </button>
            ))}
          </div>
        </div>
        {s.music === 'daf' && (
          <>
            <label className="block py-3">
              <span className="mb-2 flex justify-between text-sm font-medium">
                Volume du rythme <span className="tabular-nums text-neutral-400">{Math.round(s.musicVol * 100)} %</span>
              </span>
              <input type="range" min={0} max={1} step={0.05} value={s.musicVol} onChange={(e) => changeCoach({ musicVol: Number(e.target.value) })} className="w-full accent-indigo-600" />
            </label>
            <Toggle on={s.choir} onChange={(v) => changeCoach({ choir: v })} label="🎙️ Chœur" hint="Bourdon vocal grave sous les percussions" />
          </>
        )}
        <Toggle on={s.beeps} onChange={(v) => changeCoach({ beeps: v })} label="🔔 Bips" hint="3-2-1 et fin de chrono" />
      </div>
    </Sheet>
  );
}
