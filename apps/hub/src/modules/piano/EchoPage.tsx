import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  LEVEL_OF,
  MODES,
  MODE_BY_ID,
  PHRASES,
  PHRASE_BY_ID,
  STYLES,
  modeSpelling,
  noteLabel,
  parsePhrase,
  pc,
  phraseBeats,
  scoreAttempt,
  scoringTargets,
  type AttemptScore,
  type HeardNote,
  type PNote,
  type PianoStyle,
} from '@perso/shared';
import { useAddLog, useMastery, useProfile, useStats } from './api';
import { keepAwake, unlockAudio } from './audio/engine';
import { openEar, type Ear } from './audio/ear';
import { audioClock, tapNote, usePlayer } from './hooks';
import { Keyboard, Roll, keyRange, type KeyMark } from './Keyboard';
import { getDeviceSettings, useDeviceSettings } from './settings';
import { BASE, BackLink, ErrorBanner, Meter, MasteryTag, ScoreRing, Segmented, Tag, Toggle, card, chip, primaryBtn, softBtn, styleLabel, tagLabel } from './ui';

// --------------------------------------------------------------- liste

export function EchoList() {
  const mastery = useMastery().data;
  const stats = useStats().data ?? [];
  const [style, setStyle] = useState<PianoStyle | 'tous'>('tous');
  const best = (id: string) => stats.find((s) => s.kind === 'echo' && s.ref === id)?.best ?? null;

  return (
    <div className="space-y-4">
      <div className={`${card} p-4 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300`}>
        <p>
          <span className="font-semibold text-neutral-900 dark:text-neutral-100">Écoute, puis rejoue.</span> L’app joue la phrase, se tait, et t’écoute au micro. Main droite seule, une note à la fois.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={chip(style === 'tous')} onClick={() => setStyle('tous')}>
          Tout
        </button>
        {STYLES.map((s) => (
          <button key={s} className={chip(style === s)} onClick={() => setStyle(s)}>
            {styleLabel(s)}
          </button>
        ))}
      </div>
      {MODES.filter((m) => style === 'tous' || m.style === style).map((m) => {
        const list = PHRASES.filter((p) => p.mode === m.id).sort((a, b) => (LEVEL_OF[`echo:${a.id}`] ?? 99) - (LEVEL_OF[`echo:${b.id}`] ?? 99));
        if (!list.length) return null;
        return (
          <section key={m.id} className={`${card} overflow-hidden`}>
            <div className="border-b border-neutral-100 px-4 py-3 dark:border-neutral-800">
              <h2 className="font-semibold">{m.name}</h2>
              <p className="text-xs text-neutral-500">{m.feel}</p>
            </div>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {list.map((p) => {
                const b = best(p.id);
                return (
                  <li key={p.id}>
                    <Link to={`${BASE}/echo/${p.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-neutral-50 dark:active:bg-neutral-800/50">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{p.title}</p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
                          {LEVEL_OF[`echo:${p.id}`] && <Tag tone="indigo">Niv. {LEVEL_OF[`echo:${p.id}`]}</Tag>}
                          {p.tags.map((t) => (
                            <Tag key={t}>{tagLabel(t)}</Tag>
                          ))}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        {mastery && <MasteryTag m={mastery[p.id]!} />}
                        {b !== null && <span className="text-xs tabular-nums text-neutral-400">meilleur {b}</span>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

// --------------------------------------------------------------- lecteur

type Phase = 'ready' | 'demo' | 'listen' | 'result';

export function EchoPlayer() {
  const { id = '' } = useParams();
  const phrase = PHRASE_BY_ID[id];
  const navigate = useNavigate();
  const profile = useProfile().data;
  const addLog = useAddLog();
  const dev = useDeviceSettings();
  const player = usePlayer();

  const names = profile?.note_names ?? 'solfege';
  const octaveFree = profile?.octave_free ?? true;
  const mode = phrase ? MODE_BY_ID[phrase.mode]! : MODES[0]!;
  const root = phrase?.root ?? mode.root;
  const spelling = useMemo(() => modeSpelling(mode, root), [mode, root]);
  const stat = useStats().data?.find((x) => x.kind === 'echo' && x.ref === id);
  const mastery = useMastery().data?.[id];
  const rh = useMemo(() => (phrase ? parsePhrase(phrase.rh, 'r') : []), [phrase]);
  const lh = useMemo(() => (phrase?.lh ? parsePhrase(phrase.lh, 'l') : []), [phrase]);
  const targets = useMemo(() => scoringTargets(rh), [rh]);
  const [lo, hi] = useMemo(() => keyRange(rh.map((n) => n.midi)), [rh]);

  const [phase, setPhase] = useState<Phase>('ready');
  const [tempo, setTempo] = useState(phrase && phrase.level >= 3 ? 75 : 90);
  const [withLeft, setWithLeft] = useState(true);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heard, setHeard] = useState<HeardNote[]>([]);
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState<AttemptScore | null>(null);
  const [nothing, setNothing] = useState(false);
  const ear = useRef<Ear | null>(null);
  const attemptStart = useRef(Date.now());
  const heardRef = useRef<HeardNote[]>([]);
  const listenStart = useRef(0);
  const lastLevel = useRef(0);

  const bpm = phrase ? (phrase.bpm * tempo) / 100 : 80;
  const seconds = phrase ? (phraseBeats(rh) * 60) / bpm : 0;

  // Nouvelle phrase (bouton « Suivante ») : on repart de zéro.
  useEffect(() => {
    ear.current?.stop();
    ear.current = null;
    heardRef.current = [];
    setHeard([]);
    setResult(null);
    setNothing(false);
    setPhase('ready');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Écran allumé pendant l'exercice.
  useEffect(() => keepAwake(), []);
  // Sortie de page : micro et son coupés.
  useEffect(
    () => () => {
      ear.current?.stop();
      ear.current = null;
    },
    [],
  );

  const finish = useCallback(() => {
    ear.current?.stop();
    ear.current = null;
    const played = heardRef.current;
    if (!played.length) {
      setNothing(true);
      setPhase('ready');
      return;
    }
    const r = scoreAttempt(targets, played, { octaveFree });
    setResult(r);
    setPhase('result');
    addLog.mutate({ kind: 'echo', ref: id, score: r.score, tempo_pct: tempo, duration_s: (Date.now() - attemptStart.current) / 1000 });
  }, [targets, octaveFree, addLog, id, tempo]);

  const listen = useCallback(async () => {
    setError(null);
    setNothing(false);
    setResult(null);
    heardRef.current = [];
    setHeard([]);
    const c = unlockAudio();
    if (!c) return setError('Audio indisponible sur cet appareil.');
    player.stop();
    try {
      ear.current = await openEar(c, {
        onNote: (n) => {
          heardRef.current = [...heardRef.current, n];
          setHeard(heardRef.current);
        },
        onLevel: (l) => {
          const now = performance.now();
          if (now - lastLevel.current > 90) {
            lastLevel.current = now;
            setLevel(l);
          }
        },
      });
      listenStart.current = audioClock();
      setPhase('listen');
    } catch (e) {
      setError((e as Error).message);
      setPhase('ready');
    }
  }, [player]);

  // Fin d'écoute automatique : tout joué puis 1 s de silence, 2,5 s de silence, ou trop long.
  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => {
    if (phase !== 'listen') return;
    const iv = setInterval(() => {
      const now = audioClock();
      const h = heardRef.current;
      const last = h[h.length - 1];
      const quiet = last ? now - last.t : Infinity;
      const since = now - listenStart.current;
      if ((h.length >= targets.length && quiet > 1.0) || (last && quiet > 2.5) || (!last && since > 12) || since > seconds * 2.5 + 8) finishRef.current();
    }, 120);
    return () => clearInterval(iv);
  }, [phase, targets.length, seconds]);

  const demo = () => {
    attemptStart.current = Date.now();
    setNothing(false);
    setResult(null);
    setPhase('demo');
    player.play([...rh, ...(withLeft ? lh : [])], bpm, {
      onEnd: () => {
        if (getDeviceSettings().autoTurn) void listen();
        else setPhase('ready');
      },
    });
  };

  const replayMine = () => {
    const h = heardRef.current;
    if (!h.length) return;
    const t0 = h[0]!.t;
    const spb = 60 / bpm;
    const notes: PNote[] = h.map((n, i) => ({ midi: n.midi, start: (n.t - t0) / spb, dur: Math.max(0.25, ((h[i + 1]?.t ?? n.t + 0.6) - n.t) / spb), vel: 0.75, hand: 'r' }));
    player.play(notes, bpm);
  };

  if (!phrase) return <ErrorBanner error="Phrase introuvable." />;

  // Clavier : selon la phase.
  const marks = new Map<number, KeyMark>();
  if (phase === 'ready' || phase === 'demo') for (const t of targets) marks.set(t.midi, 'target');
  if (phase === 'demo') for (const m of player.active) marks.set(m, 'active');
  let expected = 0;
  if (phase === 'listen') {
    // Suivi glouton : avance dans la phrase quand la note jouée correspond.
    let lastStatus: KeyMark | null = null;
    for (const n of heard) {
      const tgt = targets[expected];
      const nxt = targets[expected + 1];
      const same = (a: number, b: number) => (octaveFree ? pc(a) === pc(b) : a === b);
      if (tgt && same(n.midi, tgt.midi)) {
        expected++;
        lastStatus = 'ok';
      } else if (nxt && same(n.midi, nxt.midi)) {
        expected += 2;
        lastStatus = 'ok';
      } else lastStatus = 'off';
    }
    if (hint && targets[expected]) marks.set(targets[expected]!.midi, 'target');
    const last = heard[heard.length - 1];
    if (last && lastStatus) marks.set(last.midi, lastStatus);
  }
  if (phase === 'result' && result) {
    for (const s of result.steps) {
      if (s.status === 'missed') marks.set(s.target, 'target');
      else if (s.played !== null) marks.set(s.played, s.status === 'wrong' ? 'off' : 'ok');
    }
  }

  // Suivante : la prochaine phrase dans l'ordre du parcours.
  const ordered = [...PHRASES].sort((a, b) => (LEVEL_OF[`echo:${a.id}`] ?? 99) - (LEVEL_OF[`echo:${b.id}`] ?? 99));
  const nextPhrase = ordered[(ordered.findIndex((p) => p.id === id) + 1) % ordered.length]!;

  return (
    <div className="space-y-4">
      <BackLink to={`${BASE}/echo`} label="Écho" />
      <div>
        <h2 className="text-xl font-bold">{phrase.title}</h2>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
          <Tag tone="amber">{mode.name}</Tag>
          {LEVEL_OF[`echo:${id}`] && <Tag tone="indigo">Niveau {LEVEL_OF[`echo:${id}`]}</Tag>}
          {mastery && <MasteryTag m={mastery} />}
          {stat && mastery !== 'acquis' && <span>{stat.good}/2 réussites</span>}
          <span>· {Math.round(bpm)} bpm</span>
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl bg-stone-100 ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
        {dev.roll && <Roll lo={lo} hi={hi} notes={phase === 'demo' ? player.notes.filter((n) => n.midi >= lo && n.midi <= hi) : []} t0={phase === 'demo' ? player.t0 : null} spb={player.spb} clock={audioClock} height={150} />}
        <Keyboard lo={lo} hi={hi} marks={marks} names={names} spelling={spelling} labelAll onKey={phase === 'listen' ? undefined : tapNote} height={118} />
      </div>

      <ErrorBanner error={error} />

      {phase === 'listen' && (
        <section className={`${card} space-y-3 p-4`}>
          <div className="flex items-center justify-between">
            <p className="text-lg font-semibold">🎧 À toi</p>
            <p className="text-sm tabular-nums text-neutral-500">
              {Math.min(expected, targets.length)} / {targets.length}
            </p>
          </div>
          <div className="flex gap-1">
            {targets.map((_t, i) => (
              <span key={i} className={`h-2 flex-1 rounded-full ${i < expected ? 'bg-emerald-500' : 'bg-neutral-200 dark:bg-neutral-800'}`} />
            ))}
          </div>
          <Meter level={level} />
          <p className="min-h-5 text-center text-sm text-neutral-500">{heard.length ? heard.slice(-6).map((n) => noteLabel(n.midi, names === 'aucun' ? 'solfege' : names, { spelling })).join(' · ') : 'Joue quand tu veux…'}</p>
          <div className="flex gap-2">
            <button className={`${softBtn} flex-1`} onClick={() => setHint(!hint)}>
              {hint ? 'Masquer l’indice' : '💡 Indice'}
            </button>
            <button className={`${primaryBtn} flex-1`} onClick={finish}>
              Terminé
            </button>
          </div>
        </section>
      )}

      {phase === 'result' && result && (
        <section className={`${card} space-y-4 p-4`}>
          <div className="flex items-center gap-4">
            <ScoreRing score={result.score} size={112} />
            <div className="space-y-1 text-sm">
              <p>
                Notes justes : <b className="tabular-nums">{Math.round(result.pitch * 100)} %</b>
              </p>
              <p>
                Rythme : <b className="tabular-nums">{result.rhythm === null ? '–' : `${Math.round(result.rhythm * 100)} %`}</b>
              </p>
              {result.extra > 0 && <p className="text-neutral-500">{result.extra} note(s) en plus</p>}
            </div>
          </div>
          <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{mastery === 'acquis' ? 'Phrase acquise : elle compte pour ton niveau. Elle reviendra de temps en temps en révision.' : feedback(result, tempo)}</p>
          <div className="flex flex-wrap gap-1.5">
            {result.steps.map((s, i) => (
              <span
                key={i}
                className={`rounded-lg px-2 py-1 text-xs font-medium ${s.status === 'ok' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : s.status === 'octave' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'}`}
              >
                {noteLabel(s.target, names === 'aucun' ? 'solfege' : names, { spelling })}
                {s.status === 'wrong' && s.played !== null && ` → ${noteLabel(s.played, names === 'aucun' ? 'solfege' : names, { spelling })}`}
                {s.status === 'missed' && ' ✕'}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className={softBtn} onClick={demo}>
              ▶ Réécouter
            </button>
            <button className={softBtn} onClick={replayMine} disabled={player.playing}>
              🔁 Ma version
            </button>
            <button className={primaryBtn} onClick={() => void listen()}>
              🎹 Réessayer
            </button>
            <button className={softBtn} onClick={() => navigate(`${BASE}/echo/${nextPhrase.id}`)}>
              Suivante ›
            </button>
          </div>
          {mastery !== 'acquis' && (stat?.sessions ?? 0) >= 3 && (
            <button
              className="w-full text-center text-xs text-neutral-500 underline"
              onClick={() => addLog.mutate({ kind: 'valide', ref: id, duration_s: 0 })}
              disabled={addLog.isPending}
            >
              Tu la joues bien mais le micro décroche (notes rapides, trilles) ? Valider à la main
            </button>
          )}
        </section>
      )}

      {(phase === 'ready' || phase === 'demo') && (
        <section className={`${card} space-y-3 p-4`}>
          {nothing && <p className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">Je n’ai rien entendu. Rapproche le téléphone du piano ou monte la sensibilité du micro (onglet Coach › Réglages).</p>}
          <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{phrase.tip}</p>
          <div className="flex gap-2">
            {phase === 'demo' ? (
              <button className={`${softBtn} flex-1`} onClick={() => (player.stop(), setPhase('ready'))}>
                ■ Stop
              </button>
            ) : (
              <button className={`${primaryBtn} flex-1`} onClick={demo}>
                ▶ Écouter
              </button>
            )}
            <button className={`${softBtn} flex-1`} onClick={() => ((attemptStart.current = Date.now()), void listen())} disabled={phase === 'demo'}>
              🎹 À moi
            </button>
          </div>
          <Segmented value={tempo} onChange={setTempo} options={[50, 75, 90, 100].map((v) => ({ v, label: `${v} %` }))} />
          {lh.length > 0 && <Toggle on={withLeft} onChange={setWithLeft} label="Main gauche dans la démo" hint="Le micro n’écoute que ta main droite." />}
        </section>
      )}
    </div>
  );
}

function feedback(r: AttemptScore, tempo: number): string {
  const missed = r.steps.filter((s) => s.status === 'missed').length;
  const wrong = r.steps.filter((s) => s.status === 'wrong').length;
  if (r.score >= 85 && tempo < 100) return 'Propre. Passe au tempo supérieur : c’est là que la phrase devient tienne.';
  if (r.score >= 85) return 'Au tempo et juste. Refais-la demain : deux réussites au tempo et elle est acquise.';
  if (wrong > missed && wrong >= 2) return 'Les notes en rouge sont celles à réentendre. Réécoute juste la fin, puis rejoue en chantant la note avant de la jouer.';
  if (missed >= 2) return 'Des notes sont passées à la trappe : ralentis à 75 % et laisse chaque note sonner avant la suivante.';
  if (r.rhythm !== null && r.rhythm < 0.6) return 'Les notes sont là, le rythme flotte. Tape la pulsation du pied et rejoue en la suivant.';
  return 'Pas loin. Réécoute une fois en regardant les notes tomber, puis rejoue sans regarder.';
}

