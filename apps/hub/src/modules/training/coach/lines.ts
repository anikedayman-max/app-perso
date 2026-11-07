import { EXERCISES } from '@perso/shared';

/**
 * Tout ce que dit le coach. Chaque réplique a un id ; sa voix est un fichier
 * public/coach/<id>.mp3 généré une fois par scripts/coach-voice (Piper, voix
 * neuronale libre, hors ligne). Une réplique sans fichier est lue par la
 * synthèse vocale de l'appareil : rien ne casse si on ajoute une phrase sans
 * régénérer les voix.
 *
 * Citations religieuses : uniquement des textes établis, sourcés en
 * commentaire. Ajouter une citation = vérifier sa source.
 */

export type Tone = 'mixte' | 'spirituel' | 'classique';
export interface Line {
  text: string;
  /** Orthographe pour la synthèse (mots anglais, translittérations). */
  tts?: string;
}

const fixed: Record<string, Line> = {
  // ---------------------------------------------------------------- début / fin
  start_spirit: { text: 'Bismillah. On commence par l’échauffement, tranquillement.', tts: 'Bissmillah. On commence par l’échauffement, tranquillement.' },
  start_classic: { text: 'C’est parti. On commence par l’échauffement, tranquillement.' },
  warmup_done: { text: 'Échauffement terminé. Le corps est prêt, place au travail.' },
  end_spirit: { text: 'Séance terminée. Al hamdoulillah. Tu as pris soin du dépôt qui t’a été confié.', tts: 'Séance terminée. Al hamdoulillah. Tu as pris soin du dépôt qui t’a été confié.' },
  end_classic: { text: 'Séance terminée. Bravo, le travail est fait.' },
  record: { text: 'Nouveau record ! Le travail paie.' },

  // ---------------------------------------------------------------- séries
  last_set: { text: 'Dernière série. Donne tout ce qu’il te reste !' },
  rpe_fail: { text: 'Bien poussé, jusqu’au bout. Récupère bien.' },
  rpe_easy: { text: 'Trop facile ? La prochaine fois, on charge plus.' },

  // ---------------------------------------------------------------- efforts chronométrés
  prep: { text: 'Mets-toi en place.' },
  go: { text: 'C’est parti !' },
  half: { text: 'Mi-parcours. Garde le rythme.' },
  ten_left: { text: 'Plus que dix secondes. Pousse !' },
  side_gauche: { text: 'Côté gauche.' },
  side_droit: { text: 'Côté droit.' },
  round_rest: { text: 'Fin du tour. Récupère, bois une gorgée.' },

  // ---------------------------------------------------------------- repos
  next: { text: 'À suivre :' },
  ten_sec: { text: 'Dix secondes. Prépare-toi.' },
  breathe: { text: 'Respire. Inspire par le nez, expire lentement par la bouche.' },
  hydrate: { text: 'Bois quelques gorgées d’eau.' },
  stay_active: { text: 'Reste debout, secoue les muscles. Ne t’assois pas trop longtemps.' },

  // ---------------------------------------------------------------- motivation sportive
  m_c1: { text: 'Ne lâche rien.' },
  m_c2: { text: 'Chaque répétition compte.' },
  m_c3: { text: 'Respire, contrôle, pousse.' },
  m_c4: { text: 'Tu es plus fort que ta fatigue.' },
  m_c5: { text: 'La douleur passe. La fierté reste.' },
  m_c6: { text: 'Concentre-toi sur le muscle qui travaille.' },
  m_c7: { text: 'Encore une. Tu peux le faire.' },
  m_c8: { text: 'Propre et contrôlé. La technique avant la charge.' },

  // ---------------------------------------------------------------- motivation spirituelle
  // Sahih Muslim 2664
  m_s1: { text: 'Le croyant fort est meilleur et plus aimé d’Allah que le croyant faible.' },
  // Coran 94:5-6
  m_s2: { text: 'Avec la difficulté vient la facilité. Continue.' },
  // Sahih al-Bukhari 6464
  m_s3: { text: 'Les actes les plus aimés d’Allah sont les plus réguliers, même s’ils sont petits.' },
  m_s4: { text: 'Ton corps est un dépôt qui t’a été confié. Honore-le.' },
  m_s5: { text: 'Fais ta part, et remets-t’en à Allah.' },
  m_s6: { text: 'Patience et persévérance. Une répétition de plus.' },
};

const SPIRIT_MOTIV = ['m_s1', 'm_s2', 'm_s3', 'm_s4', 'm_s5', 'm_s6'];
const CLASSIC_MOTIV = ['m_c1', 'm_c2', 'm_c3', 'm_c4', 'm_c5', 'm_c6', 'm_c7', 'm_c8'];

const NUM = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];

export const REST_VALUES = [30, 45, 60, 75, 90, 120, 150, 180];
export const DUR_VALUES = [20, 30, 40, 45, 60];

const restText = (s: number) => {
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (!m) return `${s} secondes`;
  return `${m === 1 ? 'une' : NUM[m]} minute${m > 1 ? 's' : ''}${r ? ` ${r}` : ''}`;
};

/** Prononciation des noms d'exercices anglais ou ambigus. */
const EX_TTS: Record<string, string> = {
  hip_thrust: 'Hip throste',
  kettlebell_swing: 'Kettlebelle souingue',
  dead_bug: 'Dède beug',
  jumping_jacks: 'Djampingue djacks',
  mountain_climbers: 'Mountaine klaïmeurs',
  burpees: 'Beurpiz',
  dips: 'Dipse',
  goblet_squat: 'Gobelette squate',
  squat_barre: 'Squate barre',
  squat_pdc: 'Squate au poids du corps',
  squat_saute: 'Squate sauté',
  squat_profond: 'Squate profond tenu',
  rowing_barre: 'Rowingue barre',
  rowing_haltere: 'Rowingue haltère',
  rowing_elastique: 'Rowingue élastique',
  curl_halteres: 'Curle haltères',
  developpe_epaules_halteres: 'Développé épaules, haltères',
  rdl_halteres: 'Soulevé de terre roumain, haltères',
};

/** Toutes les répliques (fixes + générées). Sert au front ET au script de génération des voix. */
export function allLines(): Record<string, Line> {
  const out: Record<string, Line> = { ...fixed };
  for (let n = 2; n <= 6; n++)
    for (let s = 1; s <= n; s++) out[`set_${s}_${n}`] = { text: `Série ${s} sur ${n}.`, tts: `Série ${NUM[s] === 'une' ? 'un' : NUM[s]} sur ${NUM[n]}.` };
  for (let n = 2; n <= 5; n++) for (let r = 1; r <= n; r++) out[`round_${r}_${n}`] = { text: `Tour ${r} sur ${n}.`, tts: `Tour ${NUM[r] === 'une' ? 'un' : NUM[r]} sur ${NUM[n]}.` };
  for (const s of REST_VALUES) out[`rest_${s}`] = { text: `Repos, ${restText(s)}.` };
  for (const s of DUR_VALUES) out[`dur_${s}`] = { text: `${restText(s)}.` };
  for (const x of EXERCISES) out[`ex_${x.id}`] = { text: `${x.name}.`, tts: EX_TTS[x.id] ? `${EX_TTS[x.id]}.` : undefined };
  return out;
}

export const LINES = allLines();

// ---------------------------------------------------------------- choix selon le ton

let k = 0;
export function motivation(tone: Tone): string {
  const pool = tone === 'classique' ? CLASSIC_MOTIV : tone === 'spirituel' ? [...SPIRIT_MOTIV, ...SPIRIT_MOTIV, 'm_c3', 'm_c8'] : [...SPIRIT_MOTIV, ...CLASSIC_MOTIV];
  k = (k + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  return pool[k]!;
}
export const startLine = (tone: Tone) => (tone === 'classique' ? 'start_classic' : 'start_spirit');
export const endLine = (tone: Tone) => (tone === 'classique' ? 'end_classic' : 'end_spirit');

export const setLine = (s: number, n: number) => (n >= 2 && n <= 6 ? `set_${s}_${n}` : null);
export const roundLine = (r: number, n: number) => (n >= 2 && n <= 5 ? `round_${r}_${n}` : null);
const nearest = (v: number, xs: number[]) => xs.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
export const restLine = (s: number) => `rest_${nearest(s, REST_VALUES)}`;
export const durLine = (s: number) => `dur_${nearest(s, DUR_VALUES)}`;
