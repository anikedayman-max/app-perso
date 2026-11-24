import { describe, expect, it } from 'vitest';
import {
  JAM_PRESETS,
  MODES,
  MODE_BY_ID,
  PHRASES,
  RHYTHMS,
  RHYTHM_BY_ID,
  Segmenter,
  TECHNIQUES,
  WORKSHOPS,
  PATH,
  PIECES,
  JAM_BY_ID,
  PHRASE_BY_ID,
  PIECE_BY_ID,
  TECHNIQUE_BY_ID,
  WORKSHOP_BY_ID,
  computeProgress,
  nextSession,
  phraseMastery,
  youtubeSearch,
  type PianoStat,
  detectPitch,
  generateMotif,
  masteryOf,
  midiToFreq,
  modeNotes,
  modeSpelling,
  noteLabel,
  noteToMidi,
  parsePhrase,
  phraseBeats,
  rhythmBeats,
  scoreAttempt,
  scoringTargets,
  type HeardNote,
  type PitchFrame,
} from '../src';

const WEEK = '2026-11-23';

describe('notes', () => {
  it('noms anglais -> MIDI', () => {
    expect(noteToMidi('C4')).toBe(60);
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('Eb4')).toBe(63);
    expect(noteToMidi('F#3')).toBe(54);
    expect(() => noteToMidi('H4')).toThrow();
  });

  it('solfège et orthographe du mode', () => {
    expect(noteLabel(63)).toBe('Mi♭');
    expect(noteLabel(66, 'solfege', { octave: true })).toBe('Fa♯4');
    // Mi phrygien : Sol♯ et pas La♭
    const sp = modeSpelling(MODE_BY_ID.flamenco!, 64);
    expect(noteLabel(68, 'solfege', { spelling: sp })).toBe('Sol♯');
    expect(noteLabel(68, 'lettres', { spelling: sp })).toBe('G♯');
    // Hijaz sur Ré : Mi♭, Fa♯
    const hj = modeSpelling(MODE_BY_ID.hijaz!, 62);
    expect([63, 66].map((m) => noteLabel(m, 'solfege', { spelling: hj }))).toEqual(['Mi♭', 'Fa♯']);
    expect(noteLabel(60, 'aucun')).toBe('');
  });

  it('notes du Hijaz sur Ré', () => {
    expect(modeNotes(MODE_BY_ID.hijaz!, 62, 62, 74)).toEqual([62, 63, 66, 67, 69, 70, 72, 74]);
  });

  it('chaque mode a 7 notes et des appuis valides', () => {
    for (const m of MODES) {
      expect(m.intervals).toHaveLength(7);
      expect(m.strong.every((s) => s >= 0 && s < 7)).toBe(true);
    }
  });
});

describe('notation des phrases', () => {
  it('durées, silences, accords, ornements', () => {
    const n = parsePhrase('D4:.5 Eb4 r:1 [D3 A3]:2 ~Eb4 F#4:1');
    expect(n.map((x) => [x.midi, x.start, x.dur])).toEqual([
      [62, 0, 0.5],
      [63, 0.5, 0.5],
      [50, 2, 2],
      [57, 2, 2],
      [63, 3.9375, 0.0625],
      [66, 4, 1],
    ]);
    expect(n[4]!.grace).toBe(true);
    expect(phraseBeats(n)).toBe(5);
  });

  it('trille et mordant : la note principale compte, les ornements non', () => {
    const n = parsePhrase('tr(D4,Eb4):1 mo(F#4,G4):1');
    expect(scoringTargets(n).map((x) => x.midi)).toEqual([62, 66]);
    expect(n.filter((x) => x.orn).length).toBeGreaterThan(3);
    expect(phraseBeats(n)).toBe(2);
  });

  it('accord roulé : notes décalées du grave à l’aigu', () => {
    const n = parsePhrase('{E3 B3 E4}:2');
    expect(n.map((x) => x.start)).toEqual([0, 0.06, 0.12]);
  });

  it('erreurs explicites', () => {
    expect(() => parsePhrase('~Eb4')).toThrow();
    expect(() => parsePhrase('D4:0')).toThrow();
  });
});

describe('contenu', () => {
  const ids = [...PHRASES, ...JAM_PRESETS, ...TECHNIQUES, ...WORKSHOPS].map((x) => x.id);

  it('identifiants uniques', () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(PHRASES.map((p) => [p.id, p] as const))('phrase %s : mesures complètes, mains de même longueur, mode connu', (_id, p) => {
    const rh = parsePhrase(p.rh);
    const beats = phraseBeats(rh);
    expect(beats % p.beatsPerBar).toBeCloseTo(0, 6);
    if (p.lh) expect(phraseBeats(parsePhrase(p.lh, 'l'))).toBeCloseTo(beats, 6);
    expect(MODE_BY_ID[p.mode]).toBeDefined();
    expect(scoringTargets(rh).length).toBeGreaterThanOrEqual(4);
  });

  it.each(PHRASES.map((p) => [p.id, p] as const))('phrase %s : notes exigées dans le mode', (_id, p) => {
    const m = MODE_BY_ID[p.mode]!;
    const root = p.root ?? m.root;
    const pcs = new Set(m.intervals.map((i) => (root + i) % 12));
    // Bayati approché : le Mi naturel simule le quart de ton.
    if (p.mode === 'bayati') pcs.add((root + 4) % 12);
    // Nahawand : 7e mineure tolérée en descente.
    if (p.mode === 'nahawand') pcs.add((root + 10) % 12);
    // Mode de Mi : Sol naturel sur l'accord de Sol de la cadence andalouse.
    if (p.mode === 'flamenco') pcs.add((root + 3) % 12);
    for (const n of scoringTargets(parsePhrase(p.rh))) expect(pcs.has(n.midi % 12), `${p.id} : ${n.midi}`).toBe(true);
  });

  it('presets, techniques et ateliers : références valides', () => {
    for (const j of JAM_PRESETS) {
      expect(MODE_BY_ID[j.mode]).toBeDefined();
      expect(RHYTHM_BY_ID[j.rhythm]).toBeDefined();
      for (const c of j.progression) expect(parsePhrase(`[${c.notes}]:1`, 'l').length).toBeGreaterThan(1);
    }
    for (const t of TECHNIQUES) {
      if (t.demo.rh) parsePhrase(t.demo.rh);
      if (t.demo.lh) parsePhrase(t.demo.lh, 'l');
      if (t.jam) expect(JAM_PRESETS.some((j) => j.id === t.jam)).toBe(true);
    }
    for (const w of WORKSHOPS)
      for (const s of w.steps) {
        if (s.technique) expect(TECHNIQUES.some((t) => t.id === s.technique)).toBe(true);
        if (s.jam) expect(JAM_PRESETS.some((j) => j.id === s.jam)).toBe(true);
        if (s.demo?.rh) parsePhrase(s.demo.rh);
        if (s.demo?.lh) parsePhrase(s.demo.lh, 'l');
      }
  });

  it('rythmes : nombre de pas entier par temps', () => {
    for (const r of RHYTHMS) {
      expect(Number.isInteger(rhythmBeats(r)) || r.pattern.length % r.stepsPerBeat === 0).toBe(true);
      expect(/^[DTk.]+$/.test(r.pattern)).toBe(true);
    }
  });
});

describe('motifs générés', () => {
  it('déterministes, dans le mode, et finissent sur un appui', () => {
    const m = MODE_BY_ID.hijaz!;
    const a = generateMotif(m, 62, 8, 42);
    expect(generateMotif(m, 62, 8, 42)).toEqual(a);
    const pcs = new Set(m.intervals.map((i) => (62 + i) % 12));
    expect(a.every((n) => pcs.has(n.midi % 12))).toBe(true);
    const last = a[a.length - 1]!;
    expect(last.start + last.dur).toBeCloseTo(8, 6);
    expect(m.strong.map((d) => (62 + m.intervals[d]!) % 12)).toContain(last.midi % 12);
  });
});

// --------------------------------------------------------------- écoute

function tone(freq: number, sr = 48000, len = 2048, harmonics = [1, 0.5, 0.3, 0.15]) {
  const b = new Float32Array(len);
  for (let i = 0; i < len; i++) harmonics.forEach((a, h) => (b[i]! += a * 0.2 * Math.sin((2 * Math.PI * freq * (h + 1) * i) / sr)));
  return b;
}

describe('détection de hauteur (YIN)', () => {
  it.each([45, 57, 62, 69, 76, 84, 93])('MIDI %i avec harmoniques de piano', (midi) => {
    const r = detectPitch(tone(midiToFreq(midi)), 48000);
    expect(r).not.toBeNull();
    expect(Math.round(69 + 12 * Math.log2(r!.freq / 440))).toBe(midi);
    expect(r!.clarity).toBeGreaterThan(0.8);
  });

  it('bruit : pas de hauteur fiable', () => {
    const b = new Float32Array(2048);
    let s = 7;
    for (let i = 0; i < b.length; i++) b[i] = ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.2;
    const r = detectPitch(b, 48000);
    expect(r === null || r.clarity < 0.8).toBe(true);
  });
});

describe('segmentation en notes', () => {
  const f = (t: number, midi: number | null, rms = 0.05): PitchFrame => ({ t, rms, freq: midi === null ? null : midiToFreq(midi), clarity: 0.95 });

  it('silence, legato, refrappe, fantôme d’octave', () => {
    const s = new Segmenter();
    const frames = [
      f(0, null, 0.001),
      f(0.025, 62, 0.08), // attaque
      f(0.05, 62, 0.07), // confirmée (2 trames)
      f(0.075, 74, 0.06), // fantôme d'octave pendant la résonance : ignoré
      f(0.1, 62, 0.05),
      f(0.125, 63, 0.05), // legato vers Mi♭
      f(0.15, 63, 0.05),
      f(0.175, 63, 0.04),
      f(0.2, 63, 0.12), // refrappe (saut d'énergie)
      f(0.225, 63, 0.1),
      f(0.25, null, 0.001),
      f(0.275, null, 0.001),
      f(0.3, 66, 0.08), // après un silence
      f(0.325, 66, 0.08),
    ];
    frames.forEach((x) => s.push(x));
    expect(s.notes.map((n) => n.midi)).toEqual([62, 63, 63, 66]);
    expect(s.notes[0]!.t).toBe(0.025);
  });

  it('une trame isolée ne fait pas une note', () => {
    const s = new Segmenter();
    [f(0, 62), f(0.025, null, 0.001), f(0.05, null, 0.001)].forEach((x) => s.push(x));
    expect(s.notes).toHaveLength(0);
  });
});

describe('notation d’une tentative', () => {
  const target = parsePhrase('D4:1 Eb4:1 F#4:1 G4:1 A4:2');
  const heard = (midis: number[], gap = 0.6): HeardNote[] => midis.map((m, i) => ({ midi: m, t: i * gap }));

  it('parfait, même plus lent', () => {
    const played: HeardNote[] = [0, 0.8, 1.6, 2.4, 3.2].map((t, i) => ({ midi: [62, 63, 66, 67, 69][i]!, t }));
    const r = scoreAttempt(target, played, { octaveFree: false });
    expect(r.score).toBe(100);
    expect(r.steps.every((s) => s.status === 'ok')).toBe(true);
  });

  it('note fausse et note manquée', () => {
    const r = scoreAttempt(target, heard([62, 64, 66, 69]), { octaveFree: false });
    expect(r.steps.map((s) => s.status)).toEqual(['ok', 'wrong', 'ok', 'missed', 'ok']);
    expect(r.score).toBeLessThan(70);
  });

  it('octave : tolérée ou non selon le réglage', () => {
    const p = heard([62, 63, 66, 79, 69]);
    expect(scoreAttempt(target, p, { octaveFree: false }).steps[3]!.status).toBe('octave');
    expect(scoreAttempt(target, p, { octaveFree: true }).score).toBe(100);
  });

  it('notes en trop peu pénalisées', () => {
    const r = scoreAttempt(target, heard([62, 63, 64, 66, 67, 69]), { octaveFree: false });
    expect(r.extra).toBe(1);
    expect(r.score).toBeGreaterThan(90);
  });

  it('rythme bousculé : score plus bas', () => {
    const steady = scoreAttempt(target, heard([62, 63, 66, 67, 69]), { octaveFree: false });
    const shaky = scoreAttempt(target, [0, 0.2, 1.4, 1.6, 3.5].map((t, i) => ({ midi: [62, 63, 66, 67, 69][i]!, t })), { octaveFree: false });
    expect(shaky.score).toBeLessThan(steady.score);
    expect(shaky.pitch).toBe(1);
  });

  it('rien joué', () => {
    expect(scoreAttempt(target, [], { octaveFree: false }).score).toBe(0);
  });
});

describe('maîtrise', () => {
  it('acquis après deux bonnes tentatives au tempo', () => {
    expect(masteryOf([])).toBe('nouveau');
    expect(masteryOf([{ score: 90, tempo_pct: 100 }])).toBe('en_cours');
    expect(masteryOf([{ score: 90, tempo_pct: 70 }, { score: 95, tempo_pct: 75 }])).toBe('en_cours');
    expect(masteryOf([{ score: 90, tempo_pct: 100 }, { score: 88, tempo_pct: 90 }])).toBe('acquis');
  });
});

describe('répertoire', () => {
  it('fiches complètes et liens valides', () => {
    expect(PIECES.length).toBeGreaterThanOrEqual(20);
    for (const p of PIECES) {
      expect(p.listen.length).toBeGreaterThanOrEqual(1);
      expect(p.steps.length).toBeGreaterThanOrEqual(1);
      if (p.mode) expect(MODE_BY_ID[p.mode]).toBeDefined();
      if (p.jam) expect(JAM_BY_ID[p.jam]).toBeDefined();
      if (p.workshop) expect(WORKSHOP_BY_ID[p.workshop]).toBeDefined();
      for (const t of p.techniques ?? []) expect(TECHNIQUE_BY_ID[t], `${p.id} -> ${t}`).toBeDefined();
    }
    expect(youtubeSearch('Nuvole Bianche Einaudi piano', true)).toBe('https://www.youtube.com/results?search_query=Nuvole%20Bianche%20Einaudi%20piano%20tutorial');
  });
});

const stat = (kind: PianoStat['kind'], ref: string, over: Partial<PianoStat> = {}): PianoStat => ({ kind, ref, sessions: 1, best: null, good: 0, seconds: 0, last_day: '2026-11-20', ...over });

/** Agrégats qui valident tous les objectifs d'un niveau. */
function completeLevel(n: number): PianoStat[] {
  return PATH[n - 1]!.objectives.map((o) =>
    o.kind === 'echo' ? stat('echo', o.ref, { sessions: 2, best: 92, good: 2 }) : o.kind === 'jam' ? stat('jam', o.ref, { seconds: o.minutes * 60 }) : stat(o.kind, o.ref),
  );
}

describe('parcours par niveaux', () => {
  const styles = ['oriental', 'flamenco', 'neoclassique'] as const;

  it('14 niveaux, références valides, numérotés dans l’ordre', () => {
    expect(PATH).toHaveLength(14);
    PATH.forEach((l, i) => {
      expect(l.n).toBe(i + 1);
      for (const o of l.objectives) {
        const ok =
          o.kind === 'echo' ? PHRASE_BY_ID[o.ref] : o.kind === 'jam' ? JAM_BY_ID[o.ref] : o.kind === 'morceau' ? PIECE_BY_ID[o.ref] : TECHNIQUE_BY_ID[o.ref] ?? WORKSHOP_BY_ID[o.ref];
        expect(ok, `${l.n} : ${o.kind}:${o.ref}`).toBeDefined();
      }
    });
  });

  it('toutes les phrases, techniques et ateliers sont dans le parcours', () => {
    const refs = new Set(PATH.flatMap((l) => l.objectives.map((o) => `${o.kind}:${o.ref}`)));
    for (const p of PHRASES) expect(refs.has(`echo:${p.id}`), p.id).toBe(true);
    for (const t of TECHNIQUES) expect(refs.has(`atelier:${t.id}`), t.id).toBe(true);
    for (const w of WORKSHOPS) expect(refs.has(`atelier:${w.id}`), w.id).toBe(true);
  });

  it('début : niveau 1, rien de fait', () => {
    const p = computeProgress([], [...styles]);
    expect(p.current).toBe(0);
    expect(p.levelNumber).toBe(1);
    expect(p.levels[0]!.fraction).toBe(0);
  });

  it('on monte de niveau en réussissant, quel que soit le jour', () => {
    const p = computeProgress(completeLevel(1), [...styles]);
    expect(p.levels[0]!.done).toBe(true);
    expect(p.levelNumber).toBe(2);
  });

  it('une phrase réussie une seule fois ne suffit pas ; deux fois, oui', () => {
    const base = completeLevel(1).filter((s) => s.ref !== 'hijaz-ecart');
    expect(computeProgress([...base, stat('echo', 'hijaz-ecart', { good: 1, best: 90 })], [...styles]).levelNumber).toBe(1);
    expect(computeProgress([...base, stat('echo', 'hijaz-ecart', { good: 2, best: 90 })], [...styles]).levelNumber).toBe(2);
  });

  it('validation à la main quand le micro décroche', () => {
    const base = completeLevel(1).filter((s) => s.ref !== 'hijaz-appel');
    const p = computeProgress([...base, stat('echo', 'hijaz-appel', { good: 0, best: 40 }), stat('valide', 'hijaz-appel')], [...styles]);
    expect(p.levelNumber).toBe(2);
    expect(phraseMastery([stat('valide', 'hijaz-appel')])['hijaz-appel']).toBe('acquis');
  });

  it('Jam : minutes cumulées, progression partielle', () => {
    const base = completeLevel(1).filter((s) => s.kind !== 'jam');
    const p = computeProgress([...base, stat('jam', 'jam-hijaz-maqsum', { seconds: 150 })], [...styles]);
    const jam = p.levels[0]!.items.find((i) => i.objective.kind === 'jam')!;
    expect(jam.progress).toBeCloseTo(0.5);
    expect(p.levelNumber).toBe(1);
  });

  it('les objectifs hors de tes styles ne bloquent pas', () => {
    // Oriental seul : le niveau 2 ne demande plus la partie néo-classique.
    const oriental = [...completeLevel(1), ...completeLevel(2).filter((s) => !['tech-arpeges-neo', 'neo-montee', 'jam-neo-am'].includes(s.ref))];
    expect(computeProgress(oriental, ['oriental']).levelNumber).toBe(3);
    expect(computeProgress(oriental, [...styles]).levelNumber).toBe(2);
  });

  it('un objectif réussi en avance compte déjà', () => {
    const early = [...completeLevel(1), stat('echo', 'hijaz-cascade', { good: 2, best: 95 })];
    const p = computeProgress(early, [...styles]);
    expect(p.levels[12]!.items.find((i) => i.objective.ref === 'hijaz-cascade')!.done).toBe(true);
  });

  it('parcours complet', () => {
    const all = PATH.flatMap((l) => completeLevel(l.n));
    const p = computeProgress(all, [...styles]);
    expect(p.current).toBe(PATH.length);
    expect(p.levelNumber).toBe(15);
  });
});

describe('séance du moment', () => {
  const styles = ['oriental', 'flamenco', 'neoclassique'] as const;
  const today = '2026-11-24';

  it('technique d’abord, Jam en dernier, taille selon la durée', () => {
    const p = computeProgress(completeLevel(1), [...styles]);
    const s = nextSession(p, completeLevel(1), 20, today);
    expect(s.length).toBeLessThanOrEqual(5);
    expect(s[0]!.objective.kind).toBe('atelier');
    const lvl = s.filter((i) => i.reason === 'niveau');
    expect(lvl[lvl.length - 1]!.objective.kind).toBe('jam');
    expect(nextSession(p, completeLevel(1), 10, today).filter((i) => i.reason === 'niveau')).toHaveLength(3);
  });

  it('révision d’une phrase acquise oubliée depuis quelques jours', () => {
    const stats = completeLevel(1).map((x) => ({ ...x, last_day: '2026-11-10' }));
    const s = nextSession(computeProgress(stats, [...styles]), stats, 20, today);
    const rev = s.find((i) => i.reason === 'revision');
    expect(rev?.objective.kind).toBe('echo');
    // Jouée hier : pas de révision.
    const fresh = completeLevel(1).map((x) => ({ ...x, last_day: '2026-11-23' }));
    expect(nextSession(computeProgress(fresh, [...styles]), fresh, 20, today).some((i) => i.reason === 'revision')).toBe(false);
  });

  it('les objectifs déjà commencés passent avant les nouveaux', () => {
    const stats = [...completeLevel(1), stat('echo', 'hijaz-dialogue', { good: 1, best: 88 }), stat('atelier', 'tech-ecrasee'), stat('atelier', 'tech-arpeges-neo')];
    const s = nextSession(computeProgress(stats, [...styles]), stats, 20, today);
    expect(s[0]!.objective.ref).toBe('hijaz-dialogue');
  });

  it('parcours terminé : révisions et Jam libre', () => {
    const all = PATH.flatMap((l) => completeLevel(l.n)).map((x) => ({ ...x, last_day: '2026-11-01' }));
    const s = nextSession(computeProgress(all, [...styles]), all, 20, today);
    expect(s.some((i) => i.reason === 'revision')).toBe(true);
    expect(s.some((i) => i.reason === 'libre')).toBe(true);
  });
});
