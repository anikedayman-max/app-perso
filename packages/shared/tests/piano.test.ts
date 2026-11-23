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
  buildPianoPlan,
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
  pianoPlanOutput,
  rhythmBeats,
  scoreAttempt,
  scoringTargets,
  themeCycle,
  themeOf,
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
    const pcs = new Set(m.intervals.map((i) => (m.root + i) % 12));
    // Bayati approché : le Mi naturel simule le quart de ton.
    if (p.mode === 'bayati') pcs.add(4);
    // Nahawand : Si♭ toléré en descente.
    if (p.mode === 'nahawand') pcs.add(10);
    // Mode de Mi : Sol naturel sur l'accord de Sol de la cadence andalouse.
    if (p.mode === 'flamenco') pcs.add(7);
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

describe('planificateur', () => {
  const profile = { level: 2, styles: ['oriental', 'flamenco'] as ('oriental' | 'flamenco')[], minutes_per_session: 20, days_per_week: 5 };

  it('semaine valide : 7 jours, 5 séances, références connues', () => {
    const p = buildPianoPlan({ profile, weekStart: WEEK, log: [] });
    const parsed = pianoPlanOutput.safeParse(p);
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true);
    expect(p.days.filter((d) => !d.rest)).toHaveLength(5);
    expect(p.days.map((d) => d.day)[6]).toBe('2026-11-29');
  });

  it('le thème tourne d’une semaine à l’autre et suit les styles', () => {
    const themes = Array.from({ length: 6 }, (_, i) => themeOf(profile.styles, `2026-11-${String(2 + 7 * i).padStart(2, '0')}`.replace('2026-11-30', '2026-11-30')));
    expect(new Set(themes).size).toBeGreaterThan(3);
    expect(themeCycle(['flamenco'])).toEqual(['flamenco']);
    expect(themeCycle(['oriental', 'flamenco'])).toContain('flamenco');
    expect(themeCycle(['neoclassique'])).toEqual(['mineur']);
  });

  it('première semaine : le Hijaz, quel que soit le calendrier', () => {
    expect(buildPianoPlan({ profile, weekStart: WEEK, log: [] }).theme).toBe('hijaz');
    expect(buildPianoPlan({ profile, weekStart: '2026-11-30', log: [], startWeek: WEEK }).theme).toBe('nahawand');
  });

  it('un jour atelier morceau, et la durée de séance est tenue', () => {
    const p = buildPianoPlan({ profile, weekStart: WEEK, log: [] });
    const active = p.days.filter((d) => !d.rest);
    expect(active.some((d) => d.items.some((i) => i.ref.startsWith('atelier-')))).toBe(true);
    for (const d of active) {
      const total = d.items.reduce((s, i) => s + i.minutes, 0);
      expect(total).toBeGreaterThanOrEqual(15);
      expect(total).toBeLessThanOrEqual(26);
    }
  });

  it('les phrases en cours passent avant les nouvelles', () => {
    const p0 = buildPianoPlan({ profile: { ...profile, styles: ['oriental'] }, weekStart: WEEK, log: [] });
    const theme = p0.theme;
    const inTheme = PHRASES.filter((x) => x.mode === theme && x.level <= 3);
    const started = inTheme[inTheme.length - 1]!;
    const p = buildPianoPlan({ profile: { ...profile, styles: ['oriental'] }, weekStart: WEEK, log: [{ day: '2026-11-20', kind: 'echo', ref: started.id, score: 60, tempo_pct: 80 }] });
    const firstEcho = p.days.flatMap((d) => d.items).find((i) => i.kind === 'echo')!;
    expect(firstEcho.ref).toBe(started.id);
  });

  it('séance courte d’une seule journée', () => {
    const p = buildPianoPlan({ profile: { ...profile, days_per_week: 1, minutes_per_session: 10 }, weekStart: WEEK, log: [] });
    expect(pianoPlanOutput.safeParse(p).success).toBe(true);
    expect(p.days.filter((d) => !d.rest)).toHaveLength(1);
  });
});
