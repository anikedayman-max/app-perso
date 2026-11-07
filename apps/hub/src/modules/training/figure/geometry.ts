/**
 * Illustrations d'exercices : un pictogramme humain articulé, dessiné en SVG
 * à partir d'angles (cinématique directe), animé entre 2 ou 3 positions clés.
 *
 * Pourquoi pas des images : aucune banque libre de droits cohérente, et une
 * image tierce chargée par le navigateur serait un appel externe (CLAUDE.md
 * §2). Ici tout est dans le bundle (~10 Ko), hors ligne, net en Retina,
 * thème clair/sombre gratuit via currentColor.
 *
 * Repère : viewBox 200×160, y vers le bas, sol à y = 150, le personnage
 * regarde vers la droite. Angles absolus en degrés : 0 = vers le bas,
 * 90 = vers l'avant (droite), 180 = vers le haut, -90 = vers l'arrière.
 */

export const GROUND = 150;
/** Cadre : marge au-dessus pour les bras tendus au-dessus de la tête. */
export const VIEWBOX = '0 -36 200 194';
const L = { torso: 46, neck: 5, head: 9, upper: 26, fore: 24, thigh: 38, shin: 37, foot: 10 };

export type Seg = 'torso' | 'upper' | 'fore' | 'thigh' | 'shin';

/** Position latérale. Les membres "F" (côté opposé) prennent ceux de "N" s'ils sont omis. */
export interface SidePose {
  torso: number;
  head?: number; // inclinaison de la tête par rapport au tronc
  armN: [number, number];
  armF?: [number, number];
  legN: [number, number, number?]; // cuisse, tibia, pied (défaut 90)
  legF?: [number, number, number?];
  /** Articulation posée à une position donnée. Toutes les positions d'un exercice utilisent la même. */
  at: [Joint, number, number];
  /** Courbure du dos : > 0 dos rond (chat), < 0 dos creusé. */
  arch?: number;
}

/** Position de face (symétrique) : angles mesurés depuis le bas, positifs vers l'extérieur. */
export interface FrontPose {
  arm: [number, number];
  leg: [number, number];
  hipY: number;
}

export type Joint = 'hip' | 'shoulder' | 'handN' | 'ankleN' | 'kneeN' | 'toeN' | 'ankleF' | 'kneeF' | 'handF';

export type Prop =
  | { t: 'plate'; on: Joint | 'shoulder'; r?: number } // disque de barre vu de profil
  | { t: 'dumbbell'; on: 'handN' | 'handF' | 'both' }
  | { t: 'kettlebell'; on: 'handN' }
  | { t: 'bench'; x: number; y: number; w: number } // y = hauteur de l'assise
  | { t: 'bar'; x1: number; x2: number; y: number } // barre fixe / barres parallèles
  | { t: 'box'; x: number; y: number; w: number }
  | { t: 'cable'; from: [number, number]; to: Joint }
  | { t: 'mat' };

export interface Illustration {
  view: 'side' | 'front';
  poses: SidePose[] | FrontPose[];
  /** Durée de chaque transition (s). Une valeur = toutes. */
  tempo?: number | number[];
  props?: Prop[];
  /** Segments mis en couleur (muscles ciblés). */
  hi?: Seg[];
  /** Front : haltères dans les mains. */
  frontDumbbells?: boolean;
}

// --------------------------------------------------------------- formes

export type Tone = 'near' | 'far' | 'hi' | 'hiFar' | 'prop' | 'propSoft';
export type Shape =
  | { k: 'line'; x1: number; y1: number; x2: number; y2: number; w: number; tone: Tone }
  | { k: 'circle'; cx: number; cy: number; r: number; tone: Tone; fill?: boolean; w?: number }
  | { k: 'rect'; x: number; y: number; w: number; h: number; tone: Tone; rx?: number }
  | { k: 'curve'; x1: number; y1: number; cx: number; cy: number; x2: number; y2: number; w: number; tone: Tone };

type P = { x: number; y: number };
const rad = (a: number) => (a * Math.PI) / 180;
const go = (p: P, a: number, len: number): P => ({ x: p.x + len * Math.sin(rad(a)), y: p.y + len * Math.cos(rad(a)) });

export function sideJoints(p: SidePose) {
  const armF = p.armF ?? p.armN;
  const legF = p.legF ?? p.legN;
  const hip = { x: 0, y: 0 };
  const shoulder = go(hip, p.torso, L.torso);
  const headC = go(shoulder, p.torso + (p.head ?? 0), L.neck + L.head);
  const elbowN = go(shoulder, p.armN[0], L.upper);
  const handN = go(elbowN, p.armN[1], L.fore);
  const elbowF = go(shoulder, armF[0], L.upper);
  const handF = go(elbowF, armF[1], L.fore);
  const kneeN = go(hip, p.legN[0], L.thigh);
  const ankleN = go(kneeN, p.legN[1], L.shin);
  const toeN = go(ankleN, p.legN[2] ?? 90, L.foot);
  const kneeF = go(hip, legF[0], L.thigh);
  const ankleF = go(kneeF, legF[1], L.shin);
  const toeF = go(ankleF, legF[2] ?? 90, L.foot);
  const j = { hip, shoulder, headC, elbowN, handN, elbowF, handF, kneeN, ankleN, toeN, kneeF, ankleF, toeF };
  const [name, tx, ty] = p.at;
  const ref = j[name];
  const dx = tx - ref.x;
  const dy = ty - ref.y;
  for (const v of Object.values(j)) {
    v.x += dx;
    v.y += dy;
  }
  return j;
}

const seg = (a: P, b: P, w: number, tone: Tone): Shape => ({ k: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y, w, tone });
const W = { limb: 8, torso: 13, foot: 6 };

function propShapes(props: Prop[], j: Record<string, P>, layer: 'back' | 'front'): Shape[] {
  const out: Shape[] = [];
  for (const pr of props) {
    const back = pr.t === 'bench' || pr.t === 'bar' || pr.t === 'box' || pr.t === 'mat' || pr.t === 'cable';
    if ((layer === 'back') !== back) continue;
    switch (pr.t) {
      case 'mat':
        out.push({ k: 'rect', x: 30, y: GROUND - 2, w: 140, h: 4, tone: 'propSoft', rx: 2 });
        break;
      case 'bench':
        out.push({ k: 'rect', x: pr.x, y: pr.y, w: pr.w, h: 6, tone: 'prop', rx: 3 });
        out.push({ k: 'rect', x: pr.x + 6, y: pr.y + 6, w: 4, h: GROUND - pr.y - 6, tone: 'propSoft' });
        out.push({ k: 'rect', x: pr.x + pr.w - 10, y: pr.y + 6, w: 4, h: GROUND - pr.y - 6, tone: 'propSoft' });
        break;
      case 'box':
        out.push({ k: 'rect', x: pr.x, y: pr.y, w: pr.w, h: GROUND - pr.y, tone: 'propSoft', rx: 3 });
        break;
      case 'bar':
        out.push(seg({ x: pr.x1, y: pr.y }, { x: pr.x2, y: pr.y }, 4, 'prop'));
        break;
      case 'cable': {
        const to = j[pr.to]!;
        out.push({ k: 'circle', cx: pr.from[0], cy: pr.from[1], r: 4, tone: 'prop', fill: true });
        out.push(seg({ x: pr.from[0], y: pr.from[1] }, to, 1.5, 'propSoft'));
        break;
      }
      case 'plate': {
        const c = j[pr.on]!;
        out.push({ k: 'circle', cx: c.x, cy: c.y, r: pr.r ?? 15, tone: 'prop', w: 5 });
        out.push({ k: 'circle', cx: c.x, cy: c.y, r: 2.5, tone: 'prop', fill: true });
        break;
      }
      case 'dumbbell': {
        const hands = pr.on === 'both' ? ['handF', 'handN'] : [pr.on];
        for (const h of hands) {
          const c = j[h]!;
          out.push({ k: 'rect', x: c.x - 7, y: c.y - 4, w: 14, h: 8, tone: h === 'handF' ? 'propSoft' : 'prop', rx: 3 });
        }
        break;
      }
      case 'kettlebell': {
        const c = j.handN!;
        out.push({ k: 'circle', cx: c.x, cy: c.y + 8, r: 7, tone: 'prop', fill: true });
        break;
      }
    }
  }
  return out;
}

function torsoShape(hip: P, sh: P, p: SidePose, tone: Tone): Shape {
  if (!p.arch) return seg(hip, sh, W.torso, tone);
  // Normale "dorsale" : direction du tronc tournée vers l'arrière du corps.
  const d = { x: Math.sin(rad(p.torso)), y: Math.cos(rad(p.torso)) };
  const n = { x: d.y, y: -d.x };
  const m = { x: (hip.x + sh.x) / 2 + n.x * p.arch * 2, y: (hip.y + sh.y) / 2 + n.y * p.arch * 2 };
  return { k: 'curve', x1: hip.x, y1: hip.y, cx: m.x, cy: m.y, x2: sh.x, y2: sh.y, w: W.torso, tone };
}

const deg = (r: number) => (r * 180) / Math.PI;

/** IK à deux segments : angles absolus pour aller de `root` à `target`. bend = +1 articulation vers l'avant. */
function ik(root: P, target: P, a: number, b: number, bend: 1 | -1): [number, number] {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const d = Math.min(Math.hypot(dx, dy), a + b - 0.01);
  const phi = deg(Math.atan2(dx, dy));
  const alpha = deg(Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))));
  const first = phi + bend * alpha;
  const mid = go(root, first, a);
  return [first, deg(Math.atan2(target.x - mid.x, target.y - mid.y))];
}

type Target = [number, number, 1 | -1];
/**
 * Place l'extrémité d'un membre (main, cheville) sur un point (banc, sol)
 * en recalculant ses deux angles. Résolu une fois, à la déclaration.
 */
export function reach(p: SidePose, t: { armN?: Target; armF?: Target; legN?: Target; legF?: Target }): SidePose {
  const j = sideJoints(p);
  const out = { ...p };
  if (t.armN) out.armN = ik(j.shoulder, { x: t.armN[0], y: t.armN[1] }, L.upper, L.fore, t.armN[2]);
  if (t.armF) out.armF = ik(j.shoulder, { x: t.armF[0], y: t.armF[1] }, L.upper, L.fore, t.armF[2]);
  if (t.legN) out.legN = [...ik(j.hip, { x: t.legN[0], y: t.legN[1] }, L.thigh, L.shin, t.legN[2]), p.legN[2]];
  if (t.legF) {
    const lf = p.legF ?? p.legN;
    out.legF = [...ik(j.hip, { x: t.legF[0], y: t.legF[1] }, L.thigh, L.shin, t.legF[2]), lf[2]];
  }
  return out;
}

/** Réexprime une position par rapport à la hanche (pour mélanger des positions ancrées différemment). */
export function toHip(p: SidePose): SidePose {
  const j = sideJoints(p);
  return { ...p, at: ['hip', j.hip.x, j.hip.y] };
}

export function drawSide(p: SidePose, ill: Illustration): Shape[] {
  const j = sideJoints(p);
  const hi = new Set(ill.hi ?? []);
  const t = (s: Seg, far: boolean): Tone => (hi.has(s) ? (far ? 'hiFar' : 'hi') : far ? 'far' : 'near');
  const props = ill.props ?? [];
  return [
    ...propShapes(props, j, 'back'),
    // côté opposé (derrière)
    seg(j.shoulder, j.elbowF, W.limb, t('upper', true)),
    seg(j.elbowF, j.handF, W.limb, t('fore', true)),
    seg(j.hip, j.kneeF, W.limb + 1, t('thigh', true)),
    seg(j.kneeF, j.ankleF, W.limb, t('shin', true)),
    seg(j.ankleF, j.toeF, W.foot, 'far'),
    // tronc (courbe si dos rond / creusé) et tête
    torsoShape(j.hip, j.shoulder, p, t('torso', false)),
    { k: 'circle', cx: j.headC.x, cy: j.headC.y, r: L.head, tone: 'near', fill: true },
    // côté proche
    seg(j.hip, j.kneeN, W.limb + 1, t('thigh', false)),
    seg(j.kneeN, j.ankleN, W.limb, t('shin', false)),
    seg(j.ankleN, j.toeN, W.foot, 'near'),
    ...propShapes(props, j, 'front').filter((s) => s.tone !== 'propSoft'),
    seg(j.shoulder, j.elbowN, W.limb, t('upper', false)),
    seg(j.elbowN, j.handN, W.limb, t('fore', false)),
    ...propShapes(props, j, 'front').filter((s) => s.tone === 'propSoft'),
  ];
}

export function drawFront(p: FrontPose, ill: Illustration): Shape[] {
  const hi = new Set(ill.hi ?? []);
  const tone = (s: Seg): Tone => (hi.has(s) ? 'hi' : 'near');
  const cx = 100;
  const hipY = p.hipY;
  const shY = hipY - L.torso;
  const out: Shape[] = [];
  out.push({ k: 'rect', x: cx - 13, y: shY - 2, w: 26, h: L.torso + 4, tone: tone('torso'), rx: 9 });
  out.push({ k: 'circle', cx, cy: shY - L.neck - L.head, r: L.head, tone: 'near', fill: true });
  for (const side of [-1, 1]) {
    const sh = { x: cx + side * 15, y: shY + 3 };
    const el = go(sh, side * p.arm[0], L.upper);
    const ha = go(el, side * p.arm[1], L.fore);
    const hp = { x: cx + side * 8, y: hipY };
    const kn = go(hp, side * p.leg[0], L.thigh);
    const an = go(kn, side * p.leg[1], L.shin);
    out.push(seg(hp, kn, W.limb + 1, tone('thigh')));
    out.push(seg(kn, an, W.limb, tone('shin')));
    out.push(seg(an, { x: an.x + side * 6, y: an.y }, W.foot, 'near'));
    out.push(seg(sh, el, W.limb, tone('upper')));
    out.push(seg(el, ha, W.limb, tone('fore')));
    if (ill.frontDumbbells) out.push({ k: 'rect', x: ha.x - 4, y: ha.y - 7, w: 8, h: 14, tone: 'prop', rx: 3 });
  }
  return out;
}

// --------------------------------------------------------------- animation

const ease = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixArr = <T extends (number | undefined)[]>(a: T, b: T, t: number) => a.map((v, i) => mix(v ?? 90, b[i] ?? 90, t)) as T;

function mixSide(a: SidePose, b: SidePose, t: number): SidePose {
  return {
    torso: mix(a.torso, b.torso, t),
    arch: mix(a.arch ?? 0, b.arch ?? 0, t),
    head: mix(a.head ?? 0, b.head ?? 0, t),
    armN: mixArr(a.armN, b.armN, t),
    armF: mixArr(a.armF ?? a.armN, b.armF ?? b.armN, t),
    legN: mixArr(a.legN, b.legN, t),
    legF: mixArr(a.legF ?? a.legN, b.legF ?? b.legN, t),
    at: [a.at[0], mix(a.at[1], b.at[1], t), mix(a.at[2], b.at[2], t)],
  };
}

function mixFront(a: FrontPose, b: FrontPose, t: number): FrontPose {
  return { arm: mixArr(a.arm, b.arm, t), leg: mixArr(a.leg, b.leg, t), hipY: mix(a.hipY, b.hipY, t) };
}

/** Durée totale d'un cycle (aller-retour sur les positions clés). */
export function cycleLength(ill: Illustration): number {
  const n = ill.poses.length;
  const steps = n === 2 ? 2 : n; // 2 poses : A→B→A ; 3+ : boucle A→B→C→A
  const tempo = Array.isArray(ill.tempo) ? ill.tempo : Array(steps).fill(ill.tempo ?? 1.1);
  return tempo.slice(0, steps).reduce((a: number, b: number) => a + b, 0);
}

/** Formes à l'instant `time` (s). Avec une pause courte sur chaque position clé. */
export function frameAt(ill: Illustration, time: number): Shape[] {
  const n = ill.poses.length;
  if (n === 1) return draw(ill, ill.poses[0]!);
  const steps = n === 2 ? 2 : n;
  const tempo: number[] = Array.isArray(ill.tempo) ? ill.tempo : Array(steps).fill(ill.tempo ?? 1.1);
  const total = cycleLength(ill);
  let t = time % total;
  let i = 0;
  while (i < steps - 1 && t > tempo[i]!) t -= tempo[i++]!;
  const raw = Math.min(1, Math.max(0, (t / tempo[i]! - 0.12) / 0.76)); // 12 % de pause aux extrémités
  const a = i % n;
  const b = n === 2 ? (i + 1) % 2 : (i + 1) % n;
  return interp(ill, a, b, ease(raw));
}

function interp(ill: Illustration, a: number, b: number, t: number): Shape[] {
  if (ill.view === 'front') {
    const ps = ill.poses as FrontPose[];
    return drawFront(mixFront(ps[a]!, ps[b]!, t), ill);
  }
  const ps = ill.poses as SidePose[];
  return drawSide(mixSide(ps[a]!, ps[b]!, t), ill);
}

export function draw(ill: Illustration, pose: SidePose | FrontPose): Shape[] {
  return ill.view === 'front' ? drawFront(pose as FrontPose, ill) : drawSide(pose as SidePose, ill);
}
