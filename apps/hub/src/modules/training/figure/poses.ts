import { reach, toHip, type FrontPose, type Illustration, type SidePose } from './geometry';

/**
 * Positions clés de chaque exercice (ids = packages/shared/src/training-exercises.ts).
 * Convention d'angles : voir geometry.ts. Vérification visuelle :
 * scripts de rendu en planche-contact (cf. README du module).
 */

const STAND: Pick<SidePose, 'torso' | 'legN'> = { torso: 180, legN: [0, 0, 90] };
const FEET: SidePose['at'] = ['ankleN', 100, 146];
const s = (p: Partial<SidePose> & Pick<SidePose, 'armN'>): SidePose => ({ ...STAND, at: FEET, ...p }) as SidePose;
const f = (arm: [number, number], leg: [number, number], hipY = 75): FrontPose => ({ arm, leg, hipY });

// Positions réutilisées
const plankHigh = (hx = 150): SidePose => ({ torso: 106, armN: [0, 0], legN: [-74, -74, 12], at: ['handN', hx, 146] });
const squatLow: SidePose = { torso: 135, armN: [90, 90], legN: [82, -28, 90], at: FEET };

export const ILLUSTRATIONS: Record<string, Illustration> = {
  // ---------------------------------------------------------------- jambes
  squat_barre: {
    view: 'side',
    poses: [s({ armN: [-35, 150] }), s({ torso: 132, armN: [-75, 115], legN: [82, -28, 90] })],
    props: [{ t: 'plate', on: 'shoulder' }],
    hi: ['thigh'],
    tempo: 1.4,
  },
  goblet_squat: {
    view: 'side',
    poses: [s({ torso: 178, armN: [25, 165] }), s({ torso: 150, armN: [50, 175], legN: [88, -32, 90] })],
    props: [{ t: 'kettlebell', on: 'handN' }],
    hi: ['thigh'],
    tempo: 1.3,
  },
  squat_pdc: {
    view: 'side',
    poses: [s({ armN: [80, 85] }), { ...squatLow }],
    hi: ['thigh'],
    tempo: 1.1,
  },
  fente_avant: {
    view: 'side',
    poses: [
      reach({ torso: 180, armN: [0, 0], legN: [22, -4, 90], legF: [0, 0, 20], at: ['ankleN', 125, 146] }, { legF: [70, 140, 1] }),
      reach({ torso: 180, armN: [0, 0], legN: [86, -2, 90], legF: [0, 0, 20], at: ['ankleN', 125, 146] }, { legF: [70, 140, 1] }),
    ],
    props: [{ t: 'dumbbell', on: 'both' }],
    hi: ['thigh'],
    tempo: 1.2,
  },
  fente_bulgare: {
    view: 'side',
    poses: [
      reach({ torso: 178, armN: [0, 0], legN: [22, -6, 90], legF: [0, 0, -90], at: ['ankleN', 128, 146] }, { legF: [66, 104, -1] }),
      reach({ torso: 170, armN: [0, 0], legN: [80, -10, 90], legF: [0, 0, -90], at: ['ankleN', 128, 146] }, { legF: [66, 104, -1] }),
    ],
    props: [{ t: 'bench', x: 28, y: 112, w: 46 }, { t: 'dumbbell', on: 'both' }],
    hi: ['thigh'],
    tempo: 1.3,
  },
  souleve_roumain: {
    view: 'side',
    poses: [s({ armN: [0, 0] }), s({ torso: 98, armN: [0, 0], legN: [14, -8, 90] })],
    props: [{ t: 'plate', on: 'handN' }],
    hi: ['thigh', 'torso'],
    tempo: 1.4,
  },
  rdl_halteres: {
    view: 'side',
    poses: [s({ armN: [0, 0] }), s({ torso: 98, armN: [0, 0], legN: [14, -8, 90] })],
    props: [{ t: 'dumbbell', on: 'both' }],
    hi: ['thigh', 'torso'],
    tempo: 1.4,
  },
  hip_thrust: {
    view: 'side',
    poses: [
      reach({ torso: -118, armN: [-95, -95], legN: [118, -6, 90], at: ['shoulder', 66, 108] }, { legN: [148, 146, 1] }),
      reach({ torso: -90, armN: [-95, -95], legN: [80, -8, 90], at: ['shoulder', 66, 108] }, { legN: [148, 146, 1] }),
    ],
    props: [{ t: 'bench', x: 26, y: 112, w: 46 }, { t: 'plate', on: 'hip', r: 13 }],
    hi: ['thigh'],
    tempo: 1.2,
  },
  pont_fessier: {
    view: 'side',
    poses: [
      reach({ torso: -90, armN: [88, 88], legN: [0, 0, 90], at: ['shoulder', 58, 141] }, { legN: [138, 146, 1] }),
      reach({ torso: -62, armN: [88, 88], legN: [0, 0, 90], at: ['shoulder', 58, 141] }, { legN: [138, 146, 1], armN: [100, 146, 1] }),
    ],
    props: [{ t: 'mat' }],
    hi: ['thigh'],
    tempo: 1.1,
  },
  kettlebell_swing: {
    view: 'side',
    poses: [s({ torso: 112, armN: [-25, -25], legN: [22, -12, 90] }), s({ torso: 182, armN: [92, 92] })],
    props: [{ t: 'kettlebell', on: 'handN' }],
    hi: ['thigh', 'torso'],
    tempo: 0.8,
  },

  // ---------------------------------------------------------------- poussée
  developpe_couche: {
    view: 'side',
    poses: [
      { torso: -90, armN: [178, 178], legN: [78, 0, 90], at: ['hip', 112, 106] },
      { torso: -90, armN: [30, 168], legN: [78, 0, 90], at: ['hip', 112, 106] },
    ],
    props: [{ t: 'bench', x: 36, y: 112, w: 96 }, { t: 'plate', on: 'handN' }],
    hi: ['torso', 'upper'],
    tempo: 1.3,
  },
  developpe_halteres: {
    view: 'side',
    poses: [
      { torso: -90, armN: [178, 178], legN: [78, 0, 90], at: ['hip', 112, 106] },
      { torso: -90, armN: [30, 168], legN: [78, 0, 90], at: ['hip', 112, 106] },
    ],
    props: [{ t: 'bench', x: 36, y: 112, w: 96 }, { t: 'dumbbell', on: 'both' }],
    hi: ['torso', 'upper'],
    tempo: 1.3,
  },
  pompes: {
    view: 'side',
    poses: [plankHigh(), { torso: 98, armN: [-52, 52], legN: [-82, -82, 8], at: ['handN', 150, 146] }],
    hi: ['torso', 'upper'],
    tempo: 1.1,
  },
  dips: {
    view: 'side',
    poses: [
      { torso: 176, armN: [2, 0], legN: [10, -55, 30], at: ['handN', 104, 84] },
      { torso: 160, armN: [-55, 50], legN: [20, -45, 30], at: ['handN', 104, 84] },
    ],
    props: [{ t: 'bar', x1: 78, x2: 132, y: 86 }],
    hi: ['upper', 'torso'],
    tempo: 1.2,
  },
  developpe_militaire: {
    view: 'side',
    poses: [s({ armN: [35, 172] }), s({ armN: [176, 178] })],
    props: [{ t: 'plate', on: 'handN' }],
    hi: ['upper'],
    tempo: 1.2,
  },
  developpe_epaules_halteres: {
    view: 'side',
    poses: [s({ armN: [35, 172] }), s({ armN: [176, 178] })],
    props: [{ t: 'dumbbell', on: 'both' }],
    hi: ['upper'],
    tempo: 1.2,
  },
  elevations_laterales: {
    view: 'front',
    poses: [f([12, 10], [3, 0]), f([86, 84], [3, 0])],
    frontDumbbells: true,
    hi: ['upper'],
    tempo: 1.2,
  },
  extension_triceps: {
    view: 'side',
    poses: [s({ armN: [172, 176] }), s({ armN: [168, -20] })],
    props: [{ t: 'dumbbell', on: 'handN' }],
    hi: ['upper'],
    tempo: 1.1,
  },

  // ---------------------------------------------------------------- tirage
  tractions: {
    view: 'side',
    poses: [
      { torso: 180, armN: [178, 180], legN: [8, -25, 40], at: ['handN', 100, 20] },
      { torso: 168, armN: [40, 175], legN: [20, -30, 40], at: ['handN', 100, 20] },
    ],
    props: [{ t: 'bar', x1: 68, x2: 132, y: 20 }],
    hi: ['upper', 'torso'],
    tempo: 1.3,
  },
  tirage_vertical: {
    view: 'side',
    poses: [
      { torso: 174, armN: [172, 176], legN: [90, 0, 90], at: ['hip', 92, 104] },
      { torso: 168, armN: [25, 172], legN: [90, 0, 90], at: ['hip', 92, 104] },
    ],
    props: [{ t: 'bench', x: 66, y: 108, w: 44 }, { t: 'cable', from: [112, 8], to: 'handN' }],
    hi: ['upper', 'torso'],
    tempo: 1.2,
  },
  rowing_barre: {
    view: 'side',
    poses: [s({ torso: 118, armN: [0, 0], legN: [18, -10, 90] }), s({ torso: 118, armN: [-62, 25], legN: [18, -10, 90] })],
    props: [{ t: 'plate', on: 'handN' }],
    hi: ['upper', 'torso'],
    tempo: 1.1,
  },
  rowing_haltere: {
    view: 'side',
    poses: [
      reach({ torso: 100, armN: [2, 2], armF: [8, 0], legN: [8, -6, 90], legF: [-14, -8, 90], at: ['ankleN', 92, 146] }, { armF: [146, 112, 1] }),
      reach({ torso: 100, armN: [-70, 18], armF: [8, 0], legN: [8, -6, 90], legF: [-14, -8, 90], at: ['ankleN', 92, 146] }, { armF: [146, 112, 1] }),
    ],
    props: [{ t: 'bench', x: 128, y: 114, w: 48 }, { t: 'dumbbell', on: 'handN' }],
    hi: ['upper', 'torso'],
    tempo: 1.1,
  },
  rowing_elastique: {
    view: 'side',
    poses: [
      { torso: 176, armN: [88, 90], legN: [90, 90, 180], at: ['hip', 70, 142] },
      { torso: 184, armN: [-55, 70], legN: [90, 90, 180], at: ['hip', 70, 142] },
    ],
    props: [{ t: 'mat' }, { t: 'cable', from: [150, 136], to: 'handN' }],
    hi: ['upper', 'torso'],
    tempo: 1.1,
  },
  curl_halteres: {
    view: 'side',
    poses: [s({ armN: [4, 4] }), s({ armN: [6, 160] })],
    props: [{ t: 'dumbbell', on: 'handN' }],
    hi: ['upper', 'fore'],
    tempo: 1.1,
  },

  // ---------------------------------------------------------------- gainage / cardio
  gainage: {
    view: 'side',
    poses: [
      { torso: 98, armN: [0, 90], legN: [-82, -82, 8], at: ['handN', 160, 146] },
      { torso: 99, armN: [0, 90], legN: [-81, -81, 8], at: ['handN', 160, 146] },
    ],
    props: [{ t: 'mat' }],
    hi: ['torso'],
    tempo: 1.6,
  },
  dead_bug: {
    view: 'side',
    poses: [
      { torso: -90, armN: [180, 180], legN: [180, 90, 90], at: ['hip', 112, 140] },
      { torso: -90, armN: [-95, -95], armF: [180, 180], legN: [180, 90, 90], legF: [96, 94, 90], at: ['hip', 112, 140] },
    ],
    props: [{ t: 'mat' }],
    hi: ['torso'],
    tempo: 1.3,
  },
  mountain_climbers: {
    view: 'side',
    poses: [
      { ...plankHigh(), legF: [40, -40, 30] },
      { ...plankHigh(), legN: [40, -40, 30], legF: [-74, -74, 12] },
    ],
    hi: ['thigh', 'torso'],
    tempo: 0.35,
  },
  burpees: {
    view: 'side',
    poses: [
      toHip(s({ armN: [176, 178], legN: [0, 0, 40] })),
      toHip(reach({ torso: 128, armN: [30, 20], legN: [84, -30, 90], at: FEET }, { armN: [128, 146, -1] })),
      toHip(plankHigh(140)),
    ],
    hi: ['thigh', 'torso'],
    tempo: [0.55, 0.5, 0.65],
  },
  jumping_jacks: {
    view: 'front',
    poses: [f([10, 8], [3, 0], 75), f([158, 172], [20, 20], 73)],
    hi: ['thigh'],
    tempo: 0.45,
  },
  squat_saute: {
    view: 'side',
    poses: [toHip({ ...squatLow, armN: [-40, -40] }), { ...toHip(s({ armN: [170, 175], legN: [0, 0, 30] })), at: ['hip', 100, 62] }],
    hi: ['thigh'],
    tempo: 0.6,
  },
  montees_genoux: {
    view: 'side',
    poses: [
      { torso: 182, armN: [-40, 40], armF: [45, 130], legN: [88, 0, 70], legF: [0, 0, 70], at: ['hip', 100, 72] },
      { torso: 182, armN: [45, 130], armF: [-40, 40], legN: [0, 0, 70], legF: [88, 0, 70], at: ['hip', 100, 72] },
    ],
    hi: ['thigh'],
    tempo: 0.3,
  },

  // ---------------------------------------------------------------- mobilité
  chat_vache: {
    view: 'side',
    poses: [
      { torso: 105, arch: 7, head: -55, armN: [0, 0], legN: [0, -90, -90], at: ['handN', 140, 146] },
      { torso: 105, arch: -6, head: 35, armN: [0, 0], legN: [0, -90, -90], at: ['handN', 140, 146] },
    ],
    props: [{ t: 'mat' }],
    hi: ['torso'],
    tempo: 1.8,
  },
  chien_tete_bas: {
    view: 'side',
    poses: [plankHigh(150), { torso: 40, head: -10, armN: [40, 40], legN: [-38, -38, 90], at: ['handN', 150, 146] }],
    props: [{ t: 'mat' }],
    hi: ['thigh', 'upper'],
    tempo: 1.8,
  },
  fente_basse: {
    view: 'side',
    poses: [
      { torso: 180, armN: [0, 0], legN: [70, -5, 90], legF: [-15, -90, -90], at: ['kneeF', 82, 146] },
      { torso: 186, armN: [176, 178], legN: [88, -18, 90], legF: [-40, -90, -90], at: ['kneeF', 82, 146] },
    ],
    props: [{ t: 'mat' }],
    hi: ['thigh'],
    tempo: 1.8,
  },
  cercles_bras: {
    view: 'front',
    poses: [f([40, 40], [3, 0]), f([95, 95], [3, 0]), f([150, 150], [3, 0])],
    hi: ['upper'],
    tempo: 0.7,
  },
  squat_profond: {
    view: 'side',
    poses: [
      { torso: 158, armN: [62, 168], legN: [96, -38, 90], at: FEET },
      { torso: 150, armN: [72, 165], legN: [100, -40, 90], at: FEET },
    ],
    hi: ['thigh'],
    tempo: 1.8,
  },
  etirement_ischio: {
    view: 'side',
    poses: [s({ armN: [176, 178] }), s({ torso: 28, head: -10, armN: [12, 8] })],
    hi: ['thigh'],
    tempo: 1.8,
  },
};

/**
 * Exercices sans dessin propre : figure du mouvement le plus proche (même
 * geste, matériel différent), en attendant une illustration dédiée.
 */
const ALIASES: Record<string, string> = {
  developpe_incline_halteres: 'developpe_halteres',
  developpe_incline_barre: 'developpe_couche',
  presse_pectoraux: 'developpe_couche',
  ecarte_halteres: 'developpe_halteres',
  ecarte_poulie: 'developpe_halteres',
  tirage_horizontal: 'rowing_elastique',
  pullover_poulie: 'tirage_vertical',
  face_pull: 'rowing_elastique',
  oiseau_halteres: 'elevations_laterales',
  elevations_laterales_poulie: 'elevations_laterales',
  curl_barre: 'curl_halteres',
  curl_marteau: 'curl_halteres',
  curl_poulie: 'curl_halteres',
  extension_poulie: 'extension_triceps',
  barre_front: 'extension_triceps',
  presse_cuisses: 'squat_pdc',
  leg_extension: 'squat_pdc',
  leg_curl: 'pont_fessier',
  souleve_terre: 'souleve_roumain',
  releve_jambes: 'dead_bug',
  crunch_poulie: 'dead_bug',
};
for (const [id, like] of Object.entries(ALIASES)) if (!ILLUSTRATIONS[id] && ILLUSTRATIONS[like]) ILLUSTRATIONS[id] = ILLUSTRATIONS[like]!;

export const hasIllustration = (id: string) => id in ILLUSTRATIONS;
