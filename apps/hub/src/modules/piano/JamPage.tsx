import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { JAM_BY_ID, JAM_PRESETS, LEVEL_OF, MODE_BY_ID, PATH, RHYTHM_BY_ID, STYLES, isBlackKey, modeNotes, modeSpelling, rhythmBeats, type PNote } from '@perso/shared';
import { useAddLog, useProfile, useStats } from './api';
import { getBuses, keepAwake, unlockAudio } from './audio/engine';
import { startRecording } from './audio/ear';
import { JamEngine, type JamPhase } from './audio/jam';
import { activeAt, audioClock, tapNote } from './hooks';
import { Keyboard, Roll, type KeyMark } from './Keyboard';
import { BASE, BackLink, ErrorBanner, Tag, Toggle, card, primaryBtn, softBtn, styleLabel } from './ui';

export function JamList() {
  return (
    <div className="space-y-4">
      <div className={`${card} p-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300`}>
        <p>
          <span className="font-semibold text-neutral-900 dark:text-neutral-100">Improvise sans fausse note.</span> Un rythme, un bourdon, et seules les touches du mode allumées. Le mode Dialogue te pose des questions musicales : tu réponds.
        </p>
      </div>
      {STYLES.map((s) => {
        const list = JAM_PRESETS.filter((j) => j.style === s);
        return (
          <section key={s} className="space-y-2">
            <h2 className="px-1 text-sm font-semibold text-neutral-500">{styleLabel(s)}</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {list.map((j) => {
                const r = RHYTHM_BY_ID[j.rhythm]!;
                return (
                  <Link key={j.id} to={`${BASE}/jam/${j.id}`} className={`${card} block p-4 active:scale-[0.99]`}>
                    <p className="font-semibold">{j.title}</p>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      <Tag tone="amber">{MODE_BY_ID[j.mode]!.name}</Tag>
                      <Tag>{r.name}</Tag>
                      <Tag>{r.meter}</Tag>
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs text-neutral-500">{j.tip}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function JamPlayer() {
  const { id = '' } = useParams();
  const preset = JAM_BY_ID[id];
  const profile = useProfile().data;
  const addLog = useAddLog();
  const names = profile?.note_names ?? 'solfege';
  const playedSecs = useStats().data?.find((x) => x.kind === 'jam' && x.ref === id)?.seconds ?? 0;
  const objLevel = LEVEL_OF[`jam:${id}`];
  const objMinutes = objLevel ? PATH[objLevel - 1]!.objectives.find((o) => o.kind === 'jam' && o.ref === id) : undefined;

  const rhythm = preset ? RHYTHM_BY_ID[preset.rhythm]! : null;
  const mode = preset ? MODE_BY_ID[preset.mode]! : null;
  const [bpm, setBpm] = useState(rhythm?.bpm ?? 100);
  const [drums, setDrums] = useState(rhythm?.kit !== 'aucun');
  const [drone, setDrone] = useState(true);
  const [leftHand, setLeftHand] = useState(true);
  const [dialogue, setDialogue] = useState(false);
  const [running, setRunning] = useState(false);
  const [bar, setBar] = useState(0);
  const [chord, setChord] = useState<string | null>(null);
  const [phase, setPhase] = useState<{ phase: JamPhase; motif: PNote[] | null; t0: number; spb: number } | null>(null);
  const [active, setActive] = useState<Set<number>>(new Set());
  const [beat, setBeat] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [rec, setRec] = useState<{ stop: () => Promise<Blob | null> } | null>(null);
  const [take, setTake] = useState<{ url: string; blob: Blob } | null>(null);
  const engine = useRef<JamEngine | null>(null);
  const started = useRef(0);
  const barStart = useRef(0);

  const root = preset?.root ?? 62;
  let lo = root - 2;
  while (isBlackKey(lo)) lo--;
  let hi = root + 21;
  while (isBlackKey(hi)) hi++;
  const spelling = useMemo(() => (mode ? modeSpelling(mode, root) : undefined), [mode, root]);
  const scale = useMemo(() => (mode ? modeNotes(mode, root, lo, hi) : []), [mode, root, lo, hi]);
  const beatsPerBar = rhythm ? rhythmBeats(rhythm) : 4;
  const challengeEvery = beatsPerBar >= 10 ? 2 : 4;
  const challenge = preset ? preset.challenges[Math.floor(bar / challengeEvery) % preset.challenges.length]! : '';

  useEffect(() => keepAwake(), []);
  useEffect(
    () => () => {
      engine.current?.stop();
      engine.current = null;
    },
    [],
  );
  useEffect(
    () => () => {
      if (take) URL.revokeObjectURL(take.url);
    },
    [take],
  );

  // Options en direct.
  useEffect(() => engine.current?.setOptions({ bpm, drums, drone, leftHand, dialogue }), [bpm, drums, drone, leftHand, dialogue]);

  // Pulsation et notes de la question, à ~30 images/s.
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = 0;
    const loop = (ts: number) => {
      if (ts - last > 33) {
        last = ts;
        const now = audioClock();
        setBeat(Math.floor(Math.max(0, now - barStart.current) / (60 / bpm)) % Math.max(1, Math.round(beatsPerBar)));
        if (phase?.phase === 'question' && phase.motif) setActive(activeAt(phase.motif, phase.t0, phase.spb, now));
        else setActive((a) => (a.size ? new Set() : a));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, phase, bpm, beatsPerBar]);

  if (!preset || !rhythm || !mode) return <ErrorBanner error="Jam introuvable." />;

  const start = () => {
    const c = unlockAudio();
    const b = getBuses();
    if (!c || !b) return setError('Audio indisponible sur cet appareil.');
    engine.current?.stop();
    engine.current = new JamEngine(c, { keys: b.keys, drums: b.drums }, preset, { bpm, drums, drone, leftHand, dialogue }, {
      onBar: (n, ch) => {
        barStart.current = audioClock();
        setBar(n);
        setChord(ch);
      },
      onPhase: (p, motif, t0, spb) => setPhase({ phase: p, motif, t0, spb }),
    });
    engine.current.start();
    started.current = Date.now();
    setRunning(true);
  };

  const stop = async () => {
    engine.current?.stop();
    engine.current = null;
    setRunning(false);
    setPhase(null);
    setBar(0);
    if (rec) await stopRec();
    const secs = (Date.now() - started.current) / 1000;
    if (secs >= 30) addLog.mutate({ kind: 'jam', ref: preset.id, duration_s: secs });
  };

  const startRec = async () => {
    setError(null);
    try {
      setRec(await startRecording());
    } catch {
      setError('Impossible d’enregistrer : autorise le micro pour ce site.');
    }
  };
  const stopRec = async () => {
    const r = rec;
    setRec(null);
    const blob = await r?.stop();
    if (blob) setTake({ url: URL.createObjectURL(blob), blob });
  };
  const share = async () => {
    if (!take) return;
    const ext = take.blob.type.includes('mp4') ? 'm4a' : 'webm';
    const file = new File([take.blob], `jam-${preset.id}.${ext}`, { type: take.blob.type });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: preset.title });
      else {
        const a = document.createElement('a');
        a.href = take.url;
        a.download = file.name;
        a.click();
      }
    } catch {
      /* partage annulé */
    }
  };

  const marks = new Map<number, KeyMark>();
  for (const n of scale) {
    const deg = mode.intervals.indexOf((((n - root) % 12) + 12) % 12);
    marks.set(n, deg === 0 ? 'root' : mode.strong.includes(deg) ? 'strong' : 'mode');
  }
  for (const m of active) marks.set(m, 'active');
  const question = phase?.phase === 'question';
  const answer = phase?.phase === 'answer' && dialogue;

  return (
    <div className="space-y-4">
      <BackLink to={`${BASE}/jam`} label="Jam" />
      <div>
        <h2 className="text-xl font-bold">{preset.title}</h2>
        <p className="mt-1 flex flex-wrap gap-1.5">
          <Tag tone="amber">{mode.name}</Tag>
          <Tag>
            {rhythm.name} · {rhythm.meter}
          </Tag>
        </p>
      </div>

      <div className={`rounded-3xl p-4 text-center transition ${answer ? 'bg-emerald-600 text-white' : question ? 'bg-indigo-600 text-white' : 'bg-gradient-to-br from-amber-500 to-orange-600 text-white'}`}>
        <p className="text-xs font-medium uppercase tracking-wide opacity-80">{answer ? 'Dialogue' : question ? 'Dialogue' : running ? `Mesure ${bar + 1}${chord ? ` · ${chord}` : ''}` : 'Défi'}</p>
        <p className="mt-1 text-lg font-semibold leading-snug">{answer ? 'À toi : réponds !' : question ? 'Écoute la question…' : challenge}</p>
        {running && (
          <div className="mt-3 flex justify-center gap-1.5">
            {Array.from({ length: Math.round(beatsPerBar) }, (_, i) => (
              <span key={i} className={`h-2.5 w-2.5 rounded-full ${i === beat ? 'bg-white' : 'bg-white/30'}`} />
            ))}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl bg-stone-100 ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
        {dialogue && <Roll lo={lo} hi={hi} notes={phase?.motif ?? []} t0={question ? phase!.t0 : null} spb={phase?.spb ?? 0.5} clock={audioClock} height={110} />}
        <Keyboard lo={lo} hi={hi} marks={marks} names={names} spelling={spelling} labelAll onKey={tapNote} height={124} />
      </div>
      <p className="px-1 text-xs text-neutral-500">
        <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-400 align-middle" /> tonique
        <span className="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-200 align-middle" /> appui
        <span className="ml-3 mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-amber-50 ring-1 ring-amber-200 align-middle" /> note du mode
      </p>

      <ErrorBanner error={error} />

      <section className={`${card} space-y-3 p-4`}>
        <div className="flex gap-2">
          <button className={`${running ? softBtn : primaryBtn} flex-1 py-4 text-base`} onClick={() => (running ? void stop() : start())}>
            {running ? '■ Stop' : '▶ Lancer'}
          </button>
          <button className={`${softBtn} ${rec ? 'bg-red-600 text-white dark:bg-red-600' : ''}`} onClick={() => (rec ? void stopRec() : void startRec())} aria-label="Enregistrer">
            {rec ? '■ Rec' : '● Rec'}
          </button>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Tempo</span>
          <div className="flex items-center gap-2">
            <button className="h-10 w-10 rounded-xl bg-neutral-100 text-lg dark:bg-neutral-800" onClick={() => setBpm((b) => Math.max(40, b - 4))}>
              −
            </button>
            <span className="w-16 text-center font-semibold tabular-nums">{bpm}</span>
            <button className="h-10 w-10 rounded-xl bg-neutral-100 text-lg dark:bg-neutral-800" onClick={() => setBpm((b) => Math.min(260, b + 4))}>
              +
            </button>
          </div>
        </div>
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {rhythm.kit !== 'aucun' && <Toggle on={drums} onChange={setDrums} label={rhythm.kit === 'palmas' ? 'Palmas et cajón' : 'Darbouka'} hint={rhythm.count} />}
          {preset.drone && <Toggle on={drone} onChange={setDrone} label="Bourdon" hint="Tonique et quinte tenues, comme un qanun ou un orgue." />}
          <Toggle on={leftHand} onChange={setLeftHand} label="Main gauche automatique" hint="Coupe-la pour faire ta propre main gauche." />
          <Toggle on={dialogue} onChange={setDialogue} label="Dialogue" hint="La machine pose une question, tu réponds sur la même durée." />
        </div>
      </section>

      {take && (
        <section className={`${card} space-y-3 p-4`}>
          <p className="text-sm font-semibold">Ta prise</p>
          <audio src={take.url} controls className="w-full" />
          <div className="flex gap-2">
            <button className={`${softBtn} flex-1`} onClick={() => void share()}>
              Partager / enregistrer
            </button>
            <button className={`${softBtn} flex-1`} onClick={() => setTake(null)}>
              Effacer
            </button>
          </div>
          <p className="text-xs text-neutral-500">Reste sur ton téléphone : rien n’est envoyé en ligne.</p>
        </section>
      )}

      {objMinutes?.kind === 'jam' && (
        <p className="px-1 text-xs text-neutral-500">
          Objectif du niveau {objLevel} : {objMinutes.minutes} min · {Math.min(objMinutes.minutes, Math.floor(playedSecs / 60))} min jouées{playedSecs >= objMinutes.minutes * 60 ? ' ✓' : ''} (comptées à partir de 30 s de jeu)
        </p>
      )}
      <p className="px-1 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{preset.tip}</p>
    </div>
  );
}
