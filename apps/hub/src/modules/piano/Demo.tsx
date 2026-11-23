import { useMemo, useState } from 'react';
import { parsePhrase, type Demo, type NoteNames, type Spelling } from '@perso/shared';
import { audioClock, tapNote, usePlayer } from './hooks';
import { Keyboard, Roll, keyRange, type KeyMark } from './Keyboard';
import { useDeviceSettings } from './settings';
import { Segmented, primaryBtn, softBtn } from './ui';

/** Démo jouable : clavier, notes qui tombent, tempo. Utilisé par l'Atelier. */
export function DemoBlock({ demo, names, spelling, compact = false }: { demo: Demo; names: NoteNames; spelling?: Spelling; compact?: boolean }) {
  const dev = useDeviceSettings();
  const [tempo, setTempo] = useState(100);
  const player = usePlayer();
  const notes = useMemo(() => [...(demo.rh ? parsePhrase(demo.rh, 'r') : []), ...(demo.lh ? parsePhrase(demo.lh, 'l') : [])], [demo]);
  const [lo, hi] = useMemo(() => keyRange(notes.map((n) => n.midi), compact ? 15 : 17), [notes, compact]);

  const marks = new Map<number, KeyMark>();
  for (const n of notes) if (!marks.has(n.midi)) marks.set(n.midi, 'target');
  for (const m of player.active) marks.set(m, notes.some((n) => n.midi === m && n.hand === 'l') && !notes.some((n) => n.midi === m && n.hand === 'r') ? 'left' : 'active');

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
        {dev.roll && !compact && <Roll lo={lo} hi={hi} notes={player.notes} t0={player.t0} spb={player.spb} clock={audioClock} height={140} />}
        <Keyboard lo={lo} hi={hi} marks={marks} names={names} spelling={spelling} labelAll onKey={tapNote} height={compact ? 96 : 112} />
      </div>
      <div className="flex items-center gap-2">
        <button
          className={`${player.playing ? softBtn : primaryBtn} flex-1`}
          onClick={() => (player.playing ? player.stop() : player.play(notes, (demo.bpm * tempo) / 100))}
        >
          {player.playing ? '■ Stop' : '▶ Écouter'}
        </button>
        <div className="w-52 shrink-0">
          <Segmented value={tempo} onChange={setTempo} options={[{ v: 60, label: '60 %' }, { v: 80, label: '80 %' }, { v: 100, label: '100 %' }]} />
        </div>
      </div>
    </div>
  );
}
