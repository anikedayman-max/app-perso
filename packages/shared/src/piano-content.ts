/**
 * Module Piano -- contenu pédagogique versionné (petit volume : reste en TS,
 * comme training-exercises.ts ; pas de package dédié).
 *
 * Toutes les phrases sont des compositions originales écrites pour ce module,
 * dans le vocabulaire des modes. Aucun morceau existant n'est transcrit : les
 * ateliers "morceau" donnent des approches à appliquer à un air que tu
 * connais déjà d'oreille.
 */
import type { PianoStyle } from './piano-theory';

export const LEVELS_PIANO = [1, 2, 3] as const;
export type PianoLevel = (typeof LEVELS_PIANO)[number];
export const LEVEL_PIANO_LABELS: Record<PianoLevel, string> = { 1: 'Fondation', 2: 'Couleur', 3: 'Virtuose' };

export const TECHNIQUE_TAGS = ['gamme', 'ornement', 'trille', 'rythme', 'arpege', 'accords', 'octaves', 'main_gauche', 'impro'] as const;
export type TechniqueTag = (typeof TECHNIQUE_TAGS)[number];
export const TAG_LABELS: Record<TechniqueTag, string> = {
  gamme: 'Gamme',
  ornement: 'Ornement',
  trille: 'Trille',
  rythme: 'Rythme',
  arpege: 'Arpège',
  accords: 'Accords',
  octaves: 'Octaves',
  main_gauche: 'Main gauche',
  impro: 'Impro',
};

// --------------------------------------------------------------- Écho

/** Phrase d'écoute-répétition. La main droite est notée au scoring ; la main gauche accompagne la démo. */
export interface EchoPhrase {
  id: string;
  title: string;
  style: PianoStyle;
  mode: string;
  /** Tonique si elle diffère de celle du mode (transposition), en MIDI. */
  root?: number;
  level: PianoLevel;
  tags: TechniqueTag[];
  bpm: number;
  /** Temps par mesure (pour l'affichage et la boucle). */
  beatsPerBar: number;
  rh: string;
  lh?: string;
  /** Ce qu'il faut écouter et sentir, en 1 à 2 phrases. */
  tip: string;
}

export const PHRASES: EchoPhrase[] = [
  // ---------------------------------------------------------- Hijaz (Ré)
  {
    id: 'hijaz-ecart',
    title: 'Le grand écart',
    style: 'oriental',
    mode: 'hijaz',
    level: 1,
    tags: ['gamme'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'D4:.5 Eb4 F#4:1 G4:.5 F#4 Eb4:1 D4:.5 Eb4 F#4 Eb4 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Écoute le saut Mi♭ → Fa♯ : c’est lui qui sonne "oriental". Appuie un peu plus le Fa♯, comme une voix qui monte.',
  },
  {
    id: 'hijaz-quinte',
    title: 'Monter jusqu’à la quinte',
    style: 'oriental',
    mode: 'hijaz',
    level: 1,
    tags: ['gamme'],
    bpm: 88,
    beatsPerBar: 4,
    rh: 'D4:.5 Eb4 F#4 G4 A4:1 Bb4:.5 A4 G4 F#4 Eb4 F#4 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Le La est la porte du haut du mode. Monte vers lui, frôle le Si♭, puis redescends sans te presser.',
  },
  {
    id: 'hijaz-ecrase',
    title: 'Notes écrasées',
    style: 'oriental',
    mode: 'hijaz',
    level: 2,
    tags: ['ornement'],
    bpm: 80,
    beatsPerBar: 4,
    rh: '~Eb4 F#4:1 ~G4 F#4:.5 Eb4 D4:1 ~Eb4 D4:1 A4:.5 G4 ~G4 F#4:1 Eb4:.5 D4:1.5',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'La petite note passe presque en même temps que la principale : c’est un frisson, pas une note de plus. Le micro ne la compte pas.',
  },
  {
    id: 'hijaz-mordant',
    title: 'Mordants du souk',
    style: 'oriental',
    mode: 'hijaz',
    level: 2,
    tags: ['ornement', 'rythme'],
    bpm: 92,
    beatsPerBar: 4,
    rh: 'mo(A4,Bb4):1 G4:.5 F#4 mo(G4,A4):1 Eb4:.5 F#4 D4:.5 Eb4 mo(F#4,G4):1 D4:2',
    lh: 'D2:1 [A2 D3]:.5 [A2 D3] D2:1 [A2 D3]:1 D2:1 [A2 D3]:.5 [A2 D3] D2:1 [A2 D3]:1',
    tip: 'Un mordant = la note, sa voisine du dessus, la note, très vite. Pense "di-li-di" et garde le temps fort bien posé.',
  },
  {
    id: 'hijaz-cascade',
    title: 'Cascade et trille',
    style: 'oriental',
    mode: 'hijaz',
    level: 3,
    tags: ['gamme', 'trille'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'C5:.25 Bb4 A4 G4 Bb4 A4 G4 F#4 A4 G4 F#4 Eb4 G4 F#4 Eb4 D4 ~Eb4 F#4:.5 Eb4 tr(D4,Eb4):3',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Des groupes de 4 qui descendent en escalier, chacun commence une marche plus bas. Le trille final se joue doigts 2-3, poignet souple.',
  },
  {
    id: 'hijaz-dialogue',
    title: 'Question, réponse',
    style: 'oriental',
    mode: 'hijaz',
    level: 2,
    tags: ['impro'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'A4:1 Bb4:.5 A4 G4:1 F#4:1 G4:.5 A4 F#4 Eb4 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Première mesure : une question qui reste en l’air sur le Fa♯. Deuxième : la réponse qui rentre à la maison sur Ré. Toute impro se construit comme ça.',
  },
  {
    id: 'hijaz-chaabi',
    title: 'Chaâbi en 6/8',
    style: 'oriental',
    mode: 'hijaz',
    level: 3,
    tags: ['rythme'],
    bpm: 66,
    beatsPerBar: 3,
    rh: 'D4:.5 Eb4 F#4 G4 F#4 Eb4 F#4:1 Eb4:.5 D4:1.5 A4:.5 G4 F#4 G4 F#4 Eb4 D4:3',
    lh: 'D2:1.5 A2:1.5 D2:1.5 A2:1.5 D2:1.5 A2:1.5 D2:3',
    tip: 'Pense en deux grands temps par mesure (UN-deux-trois, DEUX-deux-trois). Ça balance tout seul quand la main gauche tombe sur les UN.',
  },

  // ---------------------------------------------------------- Nahawand (Do)
  {
    id: 'nahawand-melancolie',
    title: 'Mélancolie',
    style: 'oriental',
    mode: 'nahawand',
    level: 1,
    tags: ['gamme'],
    bpm: 76,
    beatsPerBar: 4,
    rh: 'G4:1 Ab4:.5 G4 F4 Eb4 D4:1 Eb4:.5 F4 D4 B3 C4:2',
    lh: '[C3 G3]:4 [G2 D3]:2 [C3 G3]:2',
    tip: 'Le Si sous le Do final "tire" vers la tonique : laisse-le respirer une fraction avant de conclure.',
  },
  {
    id: 'nahawand-sensible',
    title: 'La note qui tire',
    style: 'oriental',
    mode: 'nahawand',
    level: 2,
    tags: ['gamme'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'C4:.5 D4 Eb4 F4 G4:1 Ab4:.5 B4 C5:1 B4:.5 Ab4 G4:2',
    lh: '[C3 G3]:4 [Ab2 Eb3]:2 [G2 D3]:2',
    tip: 'Entre La♭ et Si, le même grand écart que dans le Hijaz, mais en haut du mode. C’est là que Nahawand devient oriental.',
  },
  {
    id: 'nahawand-dix',
    title: 'Phrase en 10 temps',
    style: 'oriental',
    mode: 'nahawand',
    level: 2,
    tags: ['rythme'],
    bpm: 120,
    beatsPerBar: 5,
    rh: 'G4:1.5 F4:.5 Eb4:1 D4:.5 Eb4 F4:1 Eb4:.5 D4 C4:1 D4:.5 Eb4 ~D4 C4:2',
    lh: 'C2:1.5 G2:1 C3:.5 C3 G2:1.5 C2:1.5 G2:1 C3:.5 C3 G2:1.5',
    tip: 'Le cadre des muwashshahat comme Lamma Bada : 10 croches, groupées 3 + 2 + 2 + 3. La main gauche te donne le balancement, la main droite chante par-dessus.',
  },
  {
    id: 'nahawand-arpege',
    title: 'Arpège sombre',
    style: 'oriental',
    mode: 'nahawand',
    level: 3,
    tags: ['arpege'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'C4:.25 Eb4 G4 C5 B4 G4 F4 D4 Eb4:.5 D4 B3 D4 C4:.25 D4 Eb4 F4 G4:1 Ab4:.5 F4 C4:1',
    lh: '[C3 G3]:4 [C3 G3]:2 [G2 D3]:2',
    tip: 'Monte en arpège avec le pouce qui passe sous la main sur le Do aigu. Le La♭ final est le soupir de la phrase.',
  },

  // ---------------------------------------------------------- Kurd (Ré)
  {
    id: 'kurd-douceur',
    title: 'La seconde douce',
    style: 'oriental',
    mode: 'kurd',
    level: 1,
    tags: ['gamme'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'D4:.5 Eb4 F4:1 Eb4:.5 D4 C4:1 D4:.5 F4 Eb4:1 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Rejoue ensuite la même phrase avec Fa♯ au lieu de Fa : tu passes de Kurd à Hijaz. Une seule touche change toute la couleur.',
  },
  {
    id: 'kurd-retour',
    title: 'Retour à la maison',
    style: 'oriental',
    mode: 'kurd',
    level: 2,
    tags: ['ornement'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'A4:.5 G4 F4 G4 A4:1 Bb4:1 A4:.5 G4 F4 Eb4 ~Eb4 D4:2',
    lh: '[D3 A3]:4 [G2 D3]:2 [D3 A3]:2',
    tip: 'Descente par degrés voisins vers la tonique, avec une note écrasée juste avant d’arriver : c’est la ponctuation orientale.',
  },

  // ---------------------------------------------------------- Bayati (Ré)
  {
    id: 'bayati-quart',
    title: 'Le faux quart de ton',
    style: 'oriental',
    mode: 'bayati',
    level: 2,
    tags: ['ornement'],
    bpm: 76,
    beatsPerBar: 4,
    rh: 'D4:.5 ~Eb4 E4 F4:1 G4:.5 F4 ~Eb4 E4:1 D4:.5 C4 D4 ~Eb4 E4 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Le Mi du Bayati est "entre" Mi♭ et Mi. Écrase Mi♭ juste avant Mi : l’oreille entend une note qui n’existe pas sur le piano.',
  },

  // ---------------------------------------------------------- Nikriz, Hijaz Kar, Ajam (Do)
  {
    id: 'nikriz-boheme',
    title: 'Nikriz bohème',
    style: 'oriental',
    mode: 'nikriz',
    level: 2,
    tags: ['gamme'],
    bpm: 88,
    beatsPerBar: 4,
    rh: 'C4:.5 D4 Eb4 F#4 G4:1 F#4:.5 Eb4 F#4 Eb4 D4 Eb4 C4:2',
    lh: '[C3 G3]:4 [C3 G3]:4',
    tip: 'Le grand écart est entre Mi♭ et Fa♯, juste sous le Sol : la phrase tourne autour comme une danse.',
  },
  {
    id: 'hijazkar-double',
    title: 'Le double écart',
    style: 'oriental',
    mode: 'hijazkar',
    level: 2,
    tags: ['gamme'],
    bpm: 88,
    beatsPerBar: 4,
    rh: 'C4:.5 Db4 E4 F4 G4 Ab4 B4 C5 Ab4 B4 G4 F4 E4 Db4 C4:1',
    lh: '[C3 G3]:4 [C3 G3]:4',
    tip: 'Deux fois le même motif à une quinte d’écart : Do-Ré♭-Mi-Fa, puis Sol-La♭-Si-Do. Même doigté pour les deux.',
  },
  {
    id: 'hijazkar-serpent',
    title: 'Le serpent',
    style: 'oriental',
    mode: 'hijazkar',
    level: 3,
    tags: ['trille', 'ornement'],
    bpm: 76,
    beatsPerBar: 4,
    rh: 'tr(E4,F4):1 Db4:.5 E4 G4:1 Ab4:.5 G4 F4 E4 Db4 E4 ~Db4 C4:2',
    lh: '[C3 G3]:4 [C3 G3]:4',
    tip: 'Le trille ondule, puis la mélodie glisse par le Ré♭. Joue tout legato, comme une ney qui souffle.',
  },
  {
    id: 'ajam-fete',
    title: 'Ajam de fête',
    style: 'oriental',
    mode: 'ajam',
    level: 1,
    tags: ['ornement', 'rythme'],
    bpm: 100,
    beatsPerBar: 4,
    rh: 'C4:.5 E4 G4 E4 F4 A4 G4:1 E4:.5 F4 D4 B3 ~D4 C4:2',
    lh: 'C2:1 [G2 C3]:.5 [G2 C3] C2:1 [G2 C3]:1 G2:1 [G2 B2]:.5 [G2 B2] C2:2',
    tip: 'Le majeur devient oriental par le rythme : accentue les débuts de groupes et ajoute une note écrasée avant la fin.',
  },

  // ---------------------------------------------------------- Flamenco (Mi)
  {
    id: 'flamenco-cadence',
    title: 'Chanter sur la cadence andalouse',
    style: 'flamenco',
    mode: 'flamenco',
    level: 1,
    tags: ['accords'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'C5:.5 B4 A4:1 E4 A4 B4:.5 A4 G4:1 D4 G4 A4:.5 G4 F4:1 C4 F4 G#4:.5 F4 E4:3',
    lh: '[A2 E3 A3]:4 [G2 D3 G3]:4 [F2 C3 F3]:4 [E2 B2 E3 G#3]:4',
    tip: 'La m, Sol, Fa, Mi : chaque mesure descend d’un cran. Ta mélodie suit l’accord, et le Sol♯ de la fin claque comme une guitare.',
  },
  {
    id: 'flamenco-falseta',
    title: 'Falseta phrygienne',
    style: 'flamenco',
    mode: 'flamenco',
    level: 2,
    tags: ['gamme'],
    bpm: 88,
    beatsPerBar: 4,
    rh: 'E4:.25 F4 G#4 A4 B4:.5 A4 G#4 F4 E4:1 D5:.25 C5 B4 A4 G#4:.5 A4 F4 G#4 E4:1',
    lh: '[E2 B2 E3]:4 [F2 C3 F3]:2 [E2 B2 E3]:2',
    tip: 'Une falseta, c’est la petite phrase de guitare entre deux couplets. Fais sonner le Fa → Mi de la fin comme une plainte.',
  },
  {
    id: 'flamenco-bulerias',
    title: 'Accents de bulerías',
    style: 'flamenco',
    mode: 'flamenco',
    level: 3,
    tags: ['rythme'],
    bpm: 100,
    beatsPerBar: 6,
    rh: '!E4:.5 F4 G#4 !A4 G#4 F4 !E4 F4 !G#4 A4 !B4 A4 !G#4 F4 E4 !F4 E4 D4 !C4 B3 !C4 D4 !E4:1',
    lh: '[E2 B2]:1.5 [E2 B2]:1.5 [F2 C3]:1 [E2 B2]:2 [E2 B2]:1.5 [E2 B2]:1.5 [F2 C3]:1 [E2 B2]:2',
    tip: 'On compte 12 1 2 3 4 5 6 7 8 9 10 11 et on frappe 12, 3, 6, 8, 10. Les notes accentuées tombent exactement là.',
  },

  // ---------------------------------------------------------- Néo-classique (La)
  {
    id: 'neo-respire',
    title: 'L’arpège qui respire',
    style: 'neoclassique',
    mode: 'mineur',
    level: 1,
    tags: ['arpege', 'main_gauche'],
    bpm: 72,
    beatsPerBar: 4,
    rh: 'E5:2 C5:1 B4:1 A4:2 C5:2 G4:2 E5:1 D5:1 D5:4',
    lh: 'A2:.5 E3 A3 C4 E4 C4 A3 E3 F2 C3 F3 A3 C4 A3 F3 C3 C3 G3 C4 E4 G4 E4 C4 G3 G2 D3 G3 B3 D4 B3 G3 D3',
    tip: 'La main gauche fait la vague, la main droite pose peu de notes. Moins tu en joues, plus chacune compte.',
  },
  {
    id: 'neo-octaves',
    title: 'Octaves suspendues',
    style: 'neoclassique',
    mode: 'mineur',
    level: 2,
    tags: ['octaves'],
    bpm: 66,
    beatsPerBar: 4,
    rh: 'A4:1 E5:1 D5:1 C5:1 B4:.5 C5 D5:1 E5:2',
    lh: '[A2 E3 A3]:4 [G2 D3 G3]:2 [C3 G3 C4]:2',
    tip: 'Joue ensuite la même mélodie en octaves (pouce et auriculaire) : c’est la signature des pianistes néo-classiques.',
  },  // ---------------------------------------------------------- v2 : Hijaz
  {
    id: 'hijaz-appel',
    title: 'L’appel',
    style: 'oriental',
    mode: 'hijaz',
    level: 1,
    tags: ['gamme'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'A4:1.5 Bb4:.5 A4:1 G4:1 F#4:.5 G4 F#4 Eb4 D4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Pars d’en haut, sur la quinte, comme un chanteur qui appelle avant de redescendre vers la tonique. Tiens bien le premier La.',
  },
  {
    id: 'hijaz-sequence',
    title: 'La marche',
    style: 'oriental',
    mode: 'hijaz',
    level: 2,
    tags: ['gamme', 'impro'],
    bpm: 88,
    beatsPerBar: 4,
    rh: 'D4:.5 Eb4 F#4 D4 Eb4 F#4 G4 Eb4 F#4 G4 A4 F#4 G4:1 D4:1',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Un même petit motif de 3 notes, rejoué une marche plus haut à chaque fois. C’est l’outil numéro un pour improviser longtemps sans être à court d’idées.',
  },
  {
    id: 'hijaz-sol-transpose',
    title: 'Le Hijaz sur Sol',
    style: 'oriental',
    mode: 'hijaz',
    root: 67,
    level: 2,
    tags: ['gamme'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'G4:.5 Ab4 B4:1 C5:.5 B4 Ab4:1 G4:.5 Ab4 B4 Ab4 G4:2',
    lh: '[G3 D4]:4 [G3 D4]:4',
    tip: 'Exactement « Le grand écart », cinq notes plus haut : La♭ → Si remplace Mi♭ → Fa♯. Même forme de main, nouvelle tonalité.',
  },
  {
    id: 'hijaz-sol-descente',
    title: 'Descente sur Sol',
    style: 'oriental',
    mode: 'hijaz',
    root: 67,
    level: 3,
    tags: ['gamme', 'trille'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'G5:.25 F5 Eb5 D5 Eb5 D5 C5 B4 D5 C5 B4 Ab4 C5 B4 Ab4 G4 ~Ab4 B4:.5 C5 B4 Ab4 tr(G4,Ab4):2',
    lh: '[G2 D3]:4 [G2 D3]:4',
    tip: 'Quatre groupes de 4 qui descendent en escalier, puis le grand écart Si → La♭ et un trille pour se poser.',
  },

  // ---------------------------------------------------------- v2 : Nahawand
  {
    id: 'nahawand-descente',
    title: 'Descente douce',
    style: 'oriental',
    mode: 'nahawand',
    level: 1,
    tags: ['gamme'],
    bpm: 76,
    beatsPerBar: 4,
    rh: 'C5:1 B4:.5 Ab4 G4:1 F4:.5 Eb4 D4:1 Eb4:.5 D4 C4:2',
    lh: '[C3 G3]:4 [G2 D3]:2 [C3 G3]:2',
    tip: 'Toute la gamme qui redescend, en respirant sur le Sol. Le La♭ → Sol est le soupir typique du Nahawand.',
  },
  {
    id: 'nahawand-hijaz',
    title: 'Le Hijaz caché',
    style: 'oriental',
    mode: 'nahawand',
    level: 3,
    tags: ['gamme', 'ornement'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'G4:.5 Ab4 B4 C5 D5:1 C5:.5 B4 Ab4:.5 G4 F4 Eb4 D4 Eb4 ~D4 C4:1',
    lh: '[G2 D3]:4 [C3 G3]:4',
    tip: 'Sol, La♭, Si, Do : un Hijaz posé sur la quinte du Nahawand. C’est ce qui donne au mode sa tension orientale quand il monte.',
  },
  {
    id: 'nahawand-re',
    title: 'Nahawand sur Ré',
    style: 'oriental',
    mode: 'nahawand',
    root: 62,
    level: 2,
    tags: ['gamme'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'A4:1 Bb4:.5 A4 G4:.5 F4 E4:1 F4:.5 G4 E4 C#4 D4:2',
    lh: '[D3 A3]:4 [A2 E3]:2 [D3 A3]:2',
    tip: 'Le même mode transposé sur Ré : la note qui tire vers la tonique devient Do♯. Beaucoup de chansons orientales se jouent dans cette tonalité.',
  },

  // ---------------------------------------------------------- v2 : Kurd, Bayati, Nikriz, Hijaz Kar, Ajam
  {
    id: 'kurd-balancement',
    title: 'Kurd qui balance (6/8)',
    style: 'oriental',
    mode: 'kurd',
    level: 2,
    tags: ['rythme'],
    bpm: 66,
    beatsPerBar: 3,
    rh: 'D4:.5 Eb4 F4 Eb4:1 D4:.5 C4:.5 D4 Eb4 D4:1.5',
    lh: 'D2:1.5 A2:1.5 D2:1.5 A2:1.5',
    tip: 'Deux grands temps par mesure : appuie le premier Ré et le Mi♭ long, laisse le reste couler.',
  },
  {
    id: 'kurd-cascade',
    title: 'Cascade en Kurd',
    style: 'oriental',
    mode: 'kurd',
    level: 3,
    tags: ['gamme'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'A4:.25 G4 F4 Eb4 G4 F4 Eb4 D4 F4 Eb4 D4 C4 Eb4 D4 C4 Bb3 D4:.5 Eb4 F4 G4 A4:2',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Descente par groupes de 4 jusqu’au Si♭ grave, puis remontée lente vers la quinte. Garde les doubles très égales.',
  },
  {
    id: 'bayati-priere',
    title: 'Bayati, la prière',
    style: 'oriental',
    mode: 'bayati',
    level: 2,
    tags: ['ornement'],
    bpm: 72,
    beatsPerBar: 4,
    rh: 'G4:1 F4:.5 ~Eb4 E4 D4:1 C4:1 D4:.5 ~Eb4 E4:.5 F4:1 ~Eb4 E4:1 D4:1',
    lh: '[D3 A3]:4 [D3 A3]:4',
    tip: 'Une phrase lente et intime : chaque Mi est précédé de son Mi♭ écrasé. C’est la couleur du Bayati, entre majeur et mineur.',
  },
  {
    id: 'nikriz-danse',
    title: 'La danse du Nikriz',
    style: 'oriental',
    mode: 'nikriz',
    level: 3,
    tags: ['gamme', 'rythme'],
    bpm: 96,
    beatsPerBar: 4,
    rh: 'G4:.5 A4 Bb4 A4 G4 F#4 Eb4 F#4 G4 F#4 Eb4 D4 C4:2',
    lh: 'C2:1 [G2 C3]:.5 [G2 C3] C2:1 [G2 C3]:1 C2:1 [G2 C3]:.5 [G2 C3] C2:2',
    tip: 'La phrase tourne autour du Sol en frôlant le Fa♯ et le Mi♭. Garde un poignet léger : c’est une danse, pas une gamme.',
  },
  {
    id: 'hijazkar-meditation',
    title: 'Méditation en Hijaz Kar',
    style: 'oriental',
    mode: 'hijazkar',
    level: 2,
    tags: ['ornement'],
    bpm: 68,
    beatsPerBar: 4,
    rh: 'G4:1 Ab4:.5 G4 F4:.5 E4 Db4:1 E4:.5 F4 G4:1 ~Db4 C4:2',
    lh: '[C3 G3]:4 [C3 G3]:4',
    tip: 'Lent, comme un ney. Le Ré♭ → Do final est la signature du mode : laisse-le résonner.',
  },
  {
    id: 'ajam-chaabi',
    title: 'Ajam en 6/8',
    style: 'oriental',
    mode: 'ajam',
    level: 2,
    tags: ['rythme'],
    bpm: 70,
    beatsPerBar: 3,
    rh: 'C5:.5 B4 A4 G4:1 E4:.5 F4:.5 E4 D4 C4:1.5',
    lh: 'C3:1.5 G2:1.5 C3:1.5 G2:1.5',
    tip: 'Le balancement des fêtes, en majeur. Accentue le premier temps de chaque moitié de mesure.',
  },

  // ---------------------------------------------------------- v2 : Flamenco
  {
    id: 'flamenco-plainte',
    title: 'La plainte Fa → Mi',
    style: 'flamenco',
    mode: 'flamenco',
    level: 1,
    tags: ['gamme'],
    bpm: 80,
    beatsPerBar: 4,
    rh: 'A4:1 G#4:.5 F4 E4:2 A4:.5 B4 C5 B4 A4 G#4 F4 E4',
    lh: '[E2 B2 E3]:4 [A2 E3 A3]:2 [E2 B2 E3]:2',
    tip: 'Le demi-ton Fa → Mi est le cri du flamenco. Appuie le Fa, relâche sur le Mi.',
  },
  {
    id: 'flamenco-rumba',
    title: 'Petite rumba',
    style: 'flamenco',
    mode: 'flamenco',
    level: 2,
    tags: ['rythme'],
    bpm: 96,
    beatsPerBar: 4,
    rh: 'A4:.75 B4:.75 A4:.5 G4:1 F4:1 F4:.75 G4:.75 F4:.5 E4:2',
    lh: '[A2 E3 A3]:4 [E2 B2 E3 G#3]:4',
    tip: 'Le rythme 3 + 3 + 2 (tresillo) : les deux premières notes « boitent » un peu. C’est le groove de la rumba.',
  },
  {
    id: 'flamenco-solea',
    title: 'Phrase de soleá',
    style: 'flamenco',
    mode: 'flamenco',
    level: 2,
    tags: ['rythme'],
    bpm: 108,
    beatsPerBar: 6,
    rh: 'A4:.5 G#4 !F4 E4 F4 !G#4 A4 !B4 A4 !G#4 F4 !E4 C5:.5 B4 !A4 G#4 A4 !B4 C5 !B4 A4 !G#4 F4 !E4',
    lh: '[E2 B2]:1.5 [E2 B2]:1.5 [F2 C3]:1 [F2 C3]:1 [E2 B2]:1 [E2 B2]:1.5 [E2 B2]:1.5 [F2 C3]:1 [F2 C3]:1 [E2 B2]:1',
    tip: 'Une note par temps du compás de 12 ; les accents tombent sur 3, 6, 8, 10 et 12. Grave et lent, chaque accent pèse.',
  },
  {
    id: 'flamenco-picado',
    title: 'Picado',
    style: 'flamenco',
    mode: 'flamenco',
    level: 3,
    tags: ['gamme'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'E4:.25 F4 G#4 A4 B4 C5 D5 E5 D5 C5 B4 A4 G#4 F4 E4 F4 G#4:.5 A4 F4 G#4 E4:2',
    lh: '[E2 B2 E3]:4 [E2 B2 E3]:4',
    tip: 'Le picado, c’est la gamme fulgurante des guitaristes. Monte et redescends d’un seul geste, pouce qui passe sous la main.',
  },
  {
    id: 'flamenco-orientale',
    title: 'Le pont Orient-Andalousie',
    style: 'flamenco',
    mode: 'flamenco',
    level: 3,
    tags: ['ornement'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'E4:.5 F4 G#4:1 A4:.5 G#4 F4:1 ~F4 E4:.5 D4 C4 B3 C4 ~C4 B3 E4:1',
    lh: '[E2 B2 E3]:4 [E2 B2 E3]:4',
    tip: 'Mêmes notes que le Hijaz sur Mi, ornements orientaux, rythme flamenco : la preuve que les deux mondes parlent la même langue.',
  },

  // ---------------------------------------------------------- v2 : Néo-classique
  {
    id: 'neo-montee',
    title: 'Montée en arpège',
    style: 'neoclassique',
    mode: 'mineur',
    level: 1,
    tags: ['arpege'],
    bpm: 72,
    beatsPerBar: 4,
    rh: 'A4:.5 C5 E5 A5 G5:1 E5:1 F5:.5 E5 C5 A4 B4:2',
    lh: '[A2 E3]:4 [F2 C3]:2 [G2 D3]:2',
    tip: 'Monte l’accord note par note, puis laisse la mélodie redescendre. Pédale enfoncée pendant chaque accord.',
  },
  {
    id: 'neo-balancier',
    title: 'Le balancier',
    style: 'neoclassique',
    mode: 'mineur',
    level: 2,
    tags: ['main_gauche'],
    bpm: 96,
    beatsPerBar: 4,
    rh: 'E5:1.5 D5:.5 C5:1 B4:1 C5:1.5 B4:.5 A4:2',
    lh: 'A2:.5 E3 A2 E3 A2 E3 A2 E3 F2:.5 C3 F2 C3 F2 C3 F2 C3',
    tip: 'La main gauche oscille en continu entre deux notes, comme un balancier. La main droite chante lentement par-dessus.',
  },
  {
    id: 'neo-lumineux',
    title: 'Lumineux',
    style: 'neoclassique',
    mode: 'majeur',
    level: 1,
    tags: ['arpege'],
    bpm: 76,
    beatsPerBar: 4,
    rh: 'C5:1 A4:.5 Bb4 C5:1 F5:1 E5:.5 D5 C5 Bb4 A4:2',
    lh: '[F2 C3 F3]:4 [C3 G3 C4]:2 [F2 C3 F3]:2',
    tip: 'Une phrase en majeur qui monte vers le Fa aigu et redescend doucement. Joue-la comme une respiration.',
  },
  {
    id: 'neo-mi-mineur',
    title: 'Mi mineur',
    style: 'neoclassique',
    mode: 'mineur',
    root: 64,
    level: 2,
    tags: ['gamme'],
    bpm: 72,
    beatsPerBar: 4,
    rh: 'E5:1 D5:.5 B4 G4:1 B4:1 A4:1 G4:.5 F#4 E4:2',
    lh: '[E2 B2 E3]:4 [C3 G3]:2 [D3 A3]:2',
    tip: 'Le mineur naturel transposé sur Mi : un Fa♯ remplace le Fa. La tonalité de beaucoup de pièces néo-classiques au piano.',
  },
  {
    id: 'neo-ostinato',
    title: 'Ostinato de main droite',
    style: 'neoclassique',
    mode: 'mineur',
    level: 2,
    tags: ['arpege', 'main_gauche'],
    bpm: 84,
    beatsPerBar: 4,
    rh: 'A4:.5 C5 E5 C5 A4 C5 E5 C5 A4 C5 F5 C5 A4 C5 F5 C5 G4 C5 E5 C5 G4 C5 E5 C5 G4 B4 D5 B4 G4 B4 D5 B4',
    lh: '[A2 E3]:4 [F2 C3]:4 [C3 G3]:4 [G2 D3]:4',
    tip: 'La main droite répète un motif presque identique pendant que les accords changent dessous : une seule note bouge à chaque mesure.',
  },
  {
    id: 'neo-suspension',
    title: 'Suspensions',
    style: 'neoclassique',
    mode: 'mineur',
    level: 3,
    tags: ['accords'],
    bpm: 60,
    beatsPerBar: 4,
    rh: 'D5:2 C5:2 C5:2 B4:2 G5:2 F5:2 F5:2 E5:2',
    lh: '[A2 E3 A3]:4 [G2 D3 G3]:4 [F2 C3 F3]:4 [E2 B2 E3]:4',
    tip: 'Chaque mesure commence sur une note « en trop » qui se résout un cran plus bas. Appuie la première, caresse la seconde : c’est là que naît l’émotion.',
  },
];

export const PHRASE_BY_ID: Record<string, EchoPhrase> = Object.fromEntries(PHRASES.map((p) => [p.id, p]));

// --------------------------------------------------------------- Jam

export interface JamChord {
  /** Voicing main gauche, notation de phrase sans durée (ex. "A2 E3 A3"). */
  notes: string;
  label: string;
  /** Durée en mesures. */
  bars: number;
}

export interface JamPreset {
  id: string;
  title: string;
  style: PianoStyle;
  mode: string;
  /** Tonique utilisée (MIDI). */
  root: number;
  rhythm: string;
  /** Bourdon tenu (tonique + quinte), comme un qanun ou un orgue. */
  drone: boolean;
  /** Accords de main gauche joués sur les temps forts du rythme. Vide = bourdon seul. */
  progression: JamChord[];
  /** Défis qui tournent toutes les 4 mesures. */
  challenges: string[];
  tip: string;
}

const ORIENTAL_CHALLENGES = [
  'Trois notes seulement : la tonique et ses deux voisines.',
  'Joue une phrase, puis répète-la exactement.',
  'Finis chaque phrase sur la tonique.',
  'Ajoute une note écrasée avant chaque note longue.',
  'Une seule note, mais en changeant le rythme.',
  'Monte jusqu’à la note d’appui et reste-y une mesure.',
  'Question en l’air, réponse qui rentre à la maison.',
  'Silence d’une mesure entière : laisse le rythme parler.',
];
const FLAMENCO_CHALLENGES = [
  'Joue uniquement sur les accents.',
  'Fa → Mi à chaque fin de phrase : la plainte flamenca.',
  'Accords roulés du grave à l’aigu, comme un rasgueado.',
  'Une phrase rapide, puis une note tenue.',
  'Réponds à la main gauche : elle frappe, tu réponds.',
  'Descends la gamme de La à Mi en accélérant.',
];
const NEO_CHALLENGES = [
  'Une note par mesure, pas plus.',
  'Joue la mélodie en octaves.',
  'Reprends la même phrase une octave plus haut.',
  'Retarde chaque note : arrive juste après la main gauche.',
  'Laisse une note sonner pendant tout un accord.',
];

export const JAM_PRESETS: JamPreset[] = [
  { id: 'jam-hijaz-maqsum', title: 'Hijaz sur maqsum', style: 'oriental', mode: 'hijaz', root: 62, rhythm: 'maqsum', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Le classique pour commencer : bourdon sur Ré, maqsum, et toutes les touches du Hijaz allumées.' },
  { id: 'jam-nahawand-samai', title: 'Nahawand en 10/8', style: 'oriental', mode: 'nahawand', root: 60, rhythm: 'samai', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Le cadre rythmique de Lamma Bada : idéal pour improviser une intro ou un pont dans cet esprit.' },
  { id: 'jam-kurd-baladi', title: 'Kurd sur baladi', style: 'oriental', mode: 'kurd', root: 62, rhythm: 'baladi', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Sombre et dansant. Le double DOUM du baladi pousse à des phrases courtes et appuyées.' },
  { id: 'jam-bayati-wahda', title: 'Bayati lent', style: 'oriental', mode: 'bayati', root: 62, rhythm: 'wahda', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Lent, pour soigner les notes écrasées Mi♭-Mi. Prends ton temps.' },
  { id: 'jam-hijazkar-saidi', title: 'Hijaz Kar sur saïdi', style: 'oriental', mode: 'hijazkar', root: 60, rhythm: 'saidi', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Le rythme du bâton égyptien : énergique, parfait pour les mordants et les trilles.' },
  { id: 'jam-nikriz-malfuf', title: 'Nikriz rapide', style: 'oriental', mode: 'nikriz', root: 60, rhythm: 'malfuf', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Malfuf = rythme d’entrée en scène. Des phrases courtes qui tournent.' },
  { id: 'jam-chaabi', title: 'Chaâbi en 6/8', style: 'oriental', mode: 'hijaz', root: 62, rhythm: 'chaabi', drone: false, progression: [{ notes: 'D2 A2 D3', label: 'Ré', bars: 2 }, { notes: 'C2 G2 C3', label: 'Do', bars: 1 }, { notes: 'D2 A2 D3', label: 'Ré', bars: 1 }], challenges: ORIENTAL_CHALLENGES, tip: 'Le balancement des fêtes marocaines, en Hijaz sur Ré, avec le passage par Do typique.' },
  { id: 'jam-tangos', title: 'Cadence andalouse (tangos)', style: 'flamenco', mode: 'flamenco', root: 64, rhythm: 'tangos', drone: false, progression: [{ notes: 'A2 E3 A3 C4', label: 'La m', bars: 1 }, { notes: 'G2 D3 G3 B3', label: 'Sol', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }, { notes: 'E2 B2 E3 G#3', label: 'Mi', bars: 1 }], challenges: FLAMENCO_CHALLENGES, tip: 'La m, Sol, Fa, Mi en boucle. Toutes les notes du mode de Mi marchent dessus.' },
  { id: 'jam-rumba', title: 'Rumba flamenca', style: 'flamenco', mode: 'flamenco', root: 64, rhythm: 'rumba', drone: false, progression: [{ notes: 'A2 E3 A3 C4', label: 'La m', bars: 2 }, { notes: 'G2 D3 G3 B3', label: 'Sol', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }, { notes: 'E2 B2 E3 G#3', label: 'Mi', bars: 2 }], challenges: FLAMENCO_CHALLENGES, tip: 'Plus festive : le tresillo pousse à répéter de petites cellules rythmiques.' },
  { id: 'jam-bulerias', title: 'Bulerías sur Mi', style: 'flamenco', mode: 'flamenco', root: 64, rhythm: 'bulerias', drone: false, progression: [{ notes: 'E2 B2 E3 G#3', label: 'Mi', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }], challenges: FLAMENCO_CHALLENGES, tip: 'Rapide et en 12 temps. Commence par ne jouer que sur les accents, puis remplis.' },
  { id: 'jam-solea', title: 'Soleá', style: 'flamenco', mode: 'flamenco', root: 64, rhythm: 'solea', drone: false, progression: [{ notes: 'E2 B2 E3 G#3', label: 'Mi', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }], challenges: FLAMENCO_CHALLENGES, tip: 'Le flamenco grave et lent. Chaque phrase peut durer tout un cycle de 12.' },
  { id: 'jam-neo-am', title: 'Néo-classique en La mineur', style: 'neoclassique', mode: 'mineur', root: 69, rhythm: 'libre', drone: false, progression: [{ notes: 'A2 E3 A3 C4', label: 'La m', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }, { notes: 'C3 G3 C4 E4', label: 'Do', bars: 1 }, { notes: 'G2 D3 G3 B3', label: 'Sol', bars: 1 }], challenges: NEO_CHALLENGES, tip: 'Quatre accords qui tournent, en arpèges. Pose une mélodie simple, en notes longues.' },
  { id: 'jam-hijaz-sol', title: 'Hijaz sur Sol', style: 'oriental', mode: 'hijaz', root: 67, rhythm: 'maqsum', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Le même Hijaz, cinq notes plus haut : Sol, La♭, Si, Do. Rejoue tes phrases connues avec cette nouvelle tonique.' },
  { id: 'jam-nahawand-re', title: 'Nahawand sur Ré', style: 'oriental', mode: 'nahawand', root: 62, rhythm: 'baladi', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Une tonalité très courante pour les chansons orientales. Le Do♯ tire vers le Ré.' },
  { id: 'jam-kurd-chaabi', title: 'Kurd en 6/8', style: 'oriental', mode: 'kurd', root: 62, rhythm: 'chaabi', drone: true, progression: [], challenges: ORIENTAL_CHALLENGES, tip: 'Le balancement du 6/8 avec la douceur sombre du Kurd.' },
  { id: 'jam-neo-em', title: 'Balancier en Mi mineur', style: 'neoclassique', mode: 'mineur', root: 64, rhythm: 'libre', drone: false, progression: [{ notes: 'E2 B2 E3 G3', label: 'Mi m', bars: 1 }, { notes: 'C3 G3 C4 E4', label: 'Do', bars: 1 }, { notes: 'G2 D3 G3 B3', label: 'Sol', bars: 1 }, { notes: 'D3 A3 D4 F#4', label: 'Ré', bars: 1 }], challenges: NEO_CHALLENGES, tip: 'Mi m, Do, Sol, Ré : l’enchaînement de mille musiques de film. Une mélodie simple suffit.' },
  { id: 'jam-neo-fa', title: 'Fa majeur lumineux', style: 'neoclassique', mode: 'majeur', root: 65, rhythm: 'libre', drone: false, progression: [{ notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }, { notes: 'C3 G3 C4 E4', label: 'Do', bars: 1 }, { notes: 'D3 A3 D4 F4', label: 'Ré m', bars: 1 }, { notes: 'Bb2 F3 Bb3 D4', label: 'Si♭', bars: 1 }], challenges: NEO_CHALLENGES, tip: 'I, V, vi, IV : lumineux avec une pointe de nostalgie sur le Ré mineur.' },
  { id: 'jam-neo-dm', title: 'Ré mineur dramatique', style: 'neoclassique', mode: 'mineur', root: 62, rhythm: 'libre', drone: false, progression: [{ notes: 'D3 A3 D4 F4', label: 'Ré m', bars: 1 }, { notes: 'Bb2 F3 Bb3 D4', label: 'Si♭', bars: 1 }, { notes: 'F2 C3 F3 A3', label: 'Fa', bars: 1 }, { notes: 'C3 G3 C4 E4', label: 'Do', bars: 1 }], challenges: NEO_CHALLENGES, tip: 'Grave et cinématographique. Essaie la mélodie en octaves pour la montée.' },
];

export const JAM_BY_ID: Record<string, JamPreset> = Object.fromEntries(JAM_PRESETS.map((j) => [j.id, j]));

// --------------------------------------------------------------- Atelier

export interface Demo {
  rh?: string;
  lh?: string;
  bpm: number;
}

export interface Technique {
  id: string;
  title: string;
  style: PianoStyle | 'tous';
  tags: TechniqueTag[];
  level: PianoLevel;
  summary: string;
  steps: string[];
  demo: Demo;
  /** Défi de la séance, à faire 2-3 minutes. */
  challenge: string;
  /** Preset Jam pour le mettre en pratique. */
  jam?: string;
}

export const TECHNIQUES: Technique[] = [
  {
    id: 'tech-ecrasee',
    title: 'La note écrasée',
    style: 'oriental',
    tags: ['ornement'],
    level: 1,
    summary: 'Le geste qui rend une mélodie orientale : une petite note voisine frappée juste avant la vraie.',
    steps: [
      'Choisis une note longue de ta mélodie.',
      'Juste avant, frappe sa voisine du dessus, très brièvement, presque en même temps.',
      'Relâche la petite note tout de suite : seule la note principale doit rester.',
      'Fais-le sur une note longue sur deux, pas partout.',
    ],
    demo: { rh: 'D4:1 ~Eb4 D4:1 F#4:1 ~G4 F#4:1 A4:1 ~Bb4 A4:1 ~Eb4 D4:2', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 76 },
    challenge: 'Reprends une mélodie que tu connais et ajoute une note écrasée sur chaque note longue.',
    jam: 'jam-hijaz-maqsum',
  },
  {
    id: 'tech-mordant',
    title: 'Le mordant',
    style: 'oriental',
    tags: ['ornement'],
    level: 2,
    summary: 'Note, voisine, note : un rebond rapide qui fait "chanter" le piano comme un oud.',
    steps: [
      'Doigts 2 et 3 sur deux touches voisines.',
      'Frappe 2-3-2 le plus vite possible, puis tiens la première.',
      'Le temps fort tombe sur la première note : le rebond est dedans, pas avant.',
      'Commence lentement, sans crisper le poignet.',
    ],
    demo: { rh: 'mo(D4,Eb4):1 F#4:1 mo(G4,A4):1 F#4:1 mo(A4,Bb4):2 G4:1 F#4:1', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 84 },
    challenge: 'Un mordant au début de chaque phrase pendant 2 minutes de Jam.',
    jam: 'jam-hijazkar-saidi',
  },
  {
    id: 'tech-quart',
    title: 'Simuler les quarts de ton',
    style: 'oriental',
    tags: ['ornement'],
    level: 2,
    summary: 'Le piano n’a pas de quart de ton. On trompe l’oreille avec deux touches voisines.',
    steps: [
      'Repère la note "entre deux" (Mi du Bayati, entre Mi♭ et Mi).',
      'Méthode 1 : écrase Mi♭ juste avant Mi.',
      'Méthode 2 : trille très court Mi♭-Mi, puis lâche.',
      'Utilise-le surtout sur les notes de passage, pas sur la tonique.',
    ],
    demo: { rh: 'D4:1 ~Eb4 E4:1 F4:1 ~Eb4 E4:1 tr(Eb4,E4):1 D4:3', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 72 },
    challenge: 'Joue un air en Bayati et écrase chaque Mi.',
    jam: 'jam-bayati-wahda',
  },
  {
    id: 'tech-trille',
    title: 'Trille et trémolo',
    style: 'tous',
    tags: ['trille'],
    level: 2,
    summary: 'Le trille fait vibrer une note ; le trémolo d’octave imite le qanun ou le santour.',
    steps: [
      'Trille : deux doigts voisins (2-3 ou 3-4), poignet souple, mouvement venu de la main, pas du bras.',
      'Trémolo : pouce et auriculaire sur une octave, la main pivote de gauche à droite.',
      'Commence fort et rapide, puis ralentis et adoucis : c’est plus expressif qu’un trille régulier.',
    ],
    demo: { rh: 'tr(A4,Bb4):2 G4:1 F#4:1 tr(D4,D5):4', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 72 },
    challenge: 'Termine chacune de tes phrases sur un trille de 2 temps.',
  },
  {
    id: 'tech-bourdon',
    title: 'Bourdon et ostinato main gauche',
    style: 'oriental',
    tags: ['main_gauche', 'rythme'],
    level: 1,
    summary: 'Ta main gauche devient la darbouka : grave sur les DOUM, plus haut sur les tak.',
    steps: [
      'Tonique grave (Ré) sur chaque DOUM.',
      'Quinte et octave (La-Ré) sur chaque tak.',
      'Garde ce motif sans y penser, puis improvise de la main droite par-dessus.',
      'Version Lamma Bada : le même principe en 10 temps (3 + 2 + 2 + 3).',
    ],
    demo: { lh: 'D2:.5 [A2 D3] r [A2 D3] D2 r [A2 D3] r D2:.5 [A2 D3] r [A2 D3] D2 r [A2 D3] r', rh: 'r:4 A4:.5 G4 F#4 Eb4 D4:2', bpm: 100 },
    challenge: '3 minutes de maqsum à la main gauche seule, puis ajoute la main droite.',
    jam: 'jam-hijaz-maqsum',
  },
  {
    id: 'tech-rasgueado',
    title: 'Accords roulés (rasgueado)',
    style: 'flamenco',
    tags: ['accords'],
    level: 2,
    summary: 'Le coup de guitare flamenca au piano : on égrène l’accord très vite du grave à l’aigu.',
    steps: [
      'Pose l’accord à deux mains (ex. Mi majeur : Mi-Si-Mi / Sol♯-Si-Mi).',
      'Joue les notes l’une après l’autre en partant de la plus grave, en moins d’une demi-seconde.',
      'Frappe fort sur les accents (12, 3, 6, 8, 10 en bulerías).',
      'Alterne Mi et Fa : tout le flamenco tient dans ce mouvement.',
    ],
    demo: { rh: '{E3 B3 E4 G#4}:1 {F3 C4 F4 A4}:1 {E3 B3 E4 G#4}:2 {D3 A3 D4 F4}:.5 {E3 B3 E4 G#4}:.5 {F3 C4 F4 A4}:1 {E3 B3 E4 G#4}:2', lh: 'E2:4 E2:4', bpm: 92 },
    challenge: 'Sur le Jam bulerías, un accord roulé sur chaque accent pendant 2 cycles.',
    jam: 'jam-bulerias',
  },
  {
    id: 'tech-andalouse',
    title: 'La cadence andalouse',
    style: 'flamenco',
    tags: ['accords', 'main_gauche'],
    level: 1,
    summary: 'La m, Sol, Fa, Mi : quatre accords qui descendent et qui portent tout le flamenco.',
    steps: [
      'Main gauche : basse puis accord, La m, Sol, Fa, Mi.',
      'Sur le Mi, joue Sol♯ (Mi majeur) : c’est la tension flamenca.',
      'Dans une autre tonalité : Sol m, Fa, Mi♭, Ré. C’est exactement la couleur de Mariage d’amour poussée vers l’Andalousie.',
    ],
    demo: { lh: '[A2 E3 A3 C4]:2 [A2 E3 A3 C4]:2 [G2 D3 G3 B3]:4 [F2 C3 F3 A3]:4 {E2 B2 E3 G#3}:4', rh: 'C5:4 B4:4 A4:4 G#4:4', bpm: 88 },
    challenge: 'Transpose la cadence en Sol mineur et improvise dessus.',
    jam: 'jam-tangos',
  },
  {
    id: 'tech-taqsim',
    title: 'Le taqsim : improviser sans tempo',
    style: 'oriental',
    tags: ['impro'],
    level: 2,
    summary: 'L’intro libre des musiciens orientaux : on présente le mode, on prend son temps, on respire.',
    steps: [
      'Bourdon sur la tonique, pas de rythme.',
      'Explore seulement les 4 premières notes du mode : pose, tiens, laisse résonner.',
      'Monte ensuite jusqu’à la note d’appui (la 4e ou la 5e) et reste-y.',
      'Redescends en ornant chaque note longue, et finis sur la tonique.',
      '20 à 40 secondes suffisent avant de lancer le morceau.',
    ],
    demo: { rh: 'D4:2 ~Eb4 D4:1 Eb4:.5 F#4:2.5 G4:1 F#4:.5 Eb4:.5 ~Eb4 D4:3 A4:2 ~Bb4 A4:2 G4:.5 F#4:.5 Eb4:1 D4:4', lh: '[D2 A2]:8 [D2 A2]:8', bpm: 60 },
    challenge: 'Un taqsim de 30 secondes avant ton morceau favori, chaque jour de la semaine.',
    jam: 'jam-bayati-wahda',
  },
  {
    id: 'tech-octaves',
    title: 'Mélodie en octaves',
    style: 'tous',
    tags: ['octaves'],
    level: 2,
    summary: 'Doubler la mélodie à l’octave donne de la puissance : Pamart, Omar Khairat, les finales.',
    steps: [
      'Pouce sur la note, auriculaire une octave au-dessus.',
      'La main garde sa forme et se déplace d’un bloc.',
      'Le poids vient de l’épaule : laisse tomber le bras plutôt que de frapper.',
      'Garde-les pour les moments forts, pas pour tout le morceau.',
    ],
    demo: { rh: '[A4 A5]:1 [E5 E6]:1 [D5 D6]:1 [C5 C6]:1 [B4 B5]:.5 [C5 C6] [D5 D6]:1 [E5 E6]:2', lh: '[A2 E3 A3]:4 [C3 G3 C4]:4', bpm: 66 },
    challenge: 'Rejoue la dernière phrase d’un morceau en octaves.',
    jam: 'jam-neo-am',
  },
  {
    id: 'tech-arpeges-neo',
    title: 'La main gauche en arpèges',
    style: 'neoclassique',
    tags: ['arpege', 'main_gauche'],
    level: 1,
    summary: 'Le moteur de presque toute la musique néo-classique : l’accord égrené en continu, du grave vers l’aigu.',
    steps: [
      'Forme de main : basse, quinte, octave, puis la dixième (la tierce une octave plus haut).',
      'Monte ces 4 notes puis redescends, en croches régulières, sans accent.',
      'Change d’accord sans couper le mouvement : seule la position de la main bouge.',
      'Pédale : relève-la et renfonce-la juste après chaque nouvelle basse.',
    ],
    demo: { lh: 'A2:.5 E3 A3 C4 E4 C4 A3 E3 F2 C3 F3 A3 C4 A3 F3 C3', rh: 'E5:4 C5:4', bpm: 76 },
    challenge: '3 minutes d’arpèges sur La m, Fa, Do, Sol, sans t’arrêter, avant d’ajouter une seule note par mesure à droite.',
    jam: 'jam-neo-am',
  },
  {
    id: 'tech-balancier',
    title: 'Le balancier de main gauche',
    style: 'neoclassique',
    tags: ['main_gauche', 'rythme'],
    level: 2,
    summary: 'Basse puis accord, basse puis accord, en croches rapides : la main gauche des musiques de film à la française.',
    steps: [
      'Auriculaire sur la basse, pouce et index sur l’accord au-dessus.',
      'Alterne basse et accord, très régulièrement, poignet qui roule de gauche à droite.',
      'Garde la basse un peu plus forte que l’accord.',
      'Quand c’est automatique, chante une mélodie lente à droite.',
    ],
    demo: { lh: 'E2:.5 [G3 B3] B2 [G3 B3] E2 [G3 B3] B2 [G3 B3] C3 [G3 C4] G2 [G3 C4] C3 [G3 C4] G2 [G3 C4]', rh: 'B4:2 G4:2 G4:2 E4:2', bpm: 100 },
    challenge: 'Tiens le balancier 2 minutes sans regarder ta main gauche.',
    jam: 'jam-neo-em',
  },
  {
    id: 'tech-pedale',
    title: 'La pédale de résonance',
    style: 'tous',
    tags: ['accords'],
    level: 1,
    summary: 'La pédale de droite fait chanter le piano ; mal changée, elle mélange tout. Le bon geste tient en une règle.',
    steps: [
      'Joue la nouvelle basse, PUIS relève et renfonce la pédale aussitôt après (pédale « syncopée »).',
      'Jamais pédale relevée et note jouée en même temps : il y aurait un trou de son.',
      'Change de pédale à chaque changement d’accord, pas avant.',
      'En oriental, pédale courte : les ornements doivent rester nets.',
    ],
    demo: { lh: '[A2 E3 A3]:4 [F2 C3 F3]:4 [C3 G3 C4]:4 [G2 D3 G3]:4', rh: 'E5:4 F5:4 E5:4 D5:4', bpm: 66 },
    challenge: 'Joue quatre accords en changeant la pédale juste après chaque basse, en écoutant qu’aucun son ne se coupe.',
  },
  {
    id: 'tech-modulation',
    title: 'Changer de mode en une touche',
    style: 'oriental',
    tags: ['gamme', 'impro'],
    level: 2,
    summary: 'Kurd et Hijaz ne diffèrent que d’une note. Passer de l’un à l’autre en pleine phrase est l’un des effets les plus forts de la musique orientale.',
    steps: [
      'Sur Ré : joue en Kurd (Fa naturel) pendant quelques phrases.',
      'Puis remplace seulement le Fa par Fa♯ : tu es en Hijaz, l’atmosphère se tend.',
      'Reviens au Fa naturel pour détendre.',
      'Même principe entre Nahawand et Hijaz sur la quinte (Si naturel ou Si♭).',
    ],
    demo: { rh: 'D4:.5 Eb4 F4 G4 A4:2 D4:.5 Eb4 F#4 G4 A4:2', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 84 },
    challenge: 'Improvise 2 minutes en Kurd et glisse vers le Hijaz au moment que tu choisis.',
    jam: 'jam-kurd-baladi',
  },
  {
    id: 'tech-transposer',
    title: 'Transposer un mode',
    style: 'oriental',
    tags: ['gamme'],
    level: 2,
    summary: 'Un mode, c’est une forme de main, pas une liste de touches. Garde les écarts, change la tonique, et tout ton vocabulaire te suit.',
    steps: [
      'Joue le Hijaz sur Ré et repère les écarts : demi-ton, grand écart, demi-ton.',
      'Pose la même forme sur Sol : Sol, La♭, Si, Do.',
      'Rejoue une phrase que tu connais, en suivant les écarts plutôt que les touches.',
      'Sol est une tonalité très courante pour chanter : c’est utile pour accompagner une voix.',
    ],
    demo: { rh: 'D4:.5 Eb4 F#4 G4 A4:2 G4:.5 Ab4 B4 C5 D5:2', lh: '[D3 A3]:4 [G2 D3]:4', bpm: 84 },
    challenge: 'Prends ta phrase préférée de l’onglet Écho et rejoue-la sur Sol.',
    jam: 'jam-hijaz-sol',
  },
  {
    id: 'tech-picado',
    title: 'Le picado au piano',
    style: 'flamenco',
    tags: ['gamme'],
    level: 3,
    summary: 'Les gammes fulgurantes des guitaristes flamencos, transposées au piano : vitesse, régularité, et un accent qui tranche.',
    steps: [
      'Doigté : 1-2-3, pouce qui passe, 1-2-3-4, sans tourner le poignet.',
      'Commence lent, en accentuant le début de chaque groupe de 4.',
      'Accélère par paliers : ne gagne en vitesse que si c’est régulier.',
      'Finis toujours sur une note tenue et appuyée.',
    ],
    demo: { rh: 'E4:.25 F4 G#4 A4 B4 C5 D5 E5 F5 E5 D5 C5 B4 A4 G#4 F4 E4:4', lh: '[E2 B2 E3]:4 [E2 B2 E3]:4', bpm: 84 },
    challenge: 'Un picado à la fin de chaque cycle sur le Jam rumba.',
    jam: 'jam-rumba',
  },
  {
    id: 'tech-dynamiques',
    title: 'Du murmure à l’orage',
    style: 'neoclassique',
    tags: ['accords'],
    level: 2,
    summary: 'Ce qui rend un morceau néo-classique émouvant, ce n’est pas les notes : c’est la montée progressive du son, puis le retour au murmure.',
    steps: [
      'Commence presque sans bruit : le poids du doigt, pas la force du bras.',
      'Monte sur 4 mesures, en ajoutant à chaque fois un peu de poids et des notes (octaves, accords plus pleins).',
      'Au sommet, ne frappe pas : laisse tomber le bras.',
      'Retombe d’un coup au murmure : le contraste fait tout.',
    ],
    demo: { rh: '_A4:1 _C5 _E5 _D5 C5 D5 E5 G5 !A5:2 !G5:1 !E5:1 _D5:2 _C5:2', lh: '[A2 E3]:4 [F2 C3]:4 [C3 G3]:4 [G2 D3]:4', bpm: 72 },
    challenge: 'Joue une même phrase trois fois : murmure, normal, fort. Puis une quatrième fois, au murmure.',
    jam: 'jam-neo-fa',
  },
];

export const TECHNIQUE_BY_ID: Record<string, Technique> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t]));

/** Atelier "morceau" : des approches à greffer sur un air que tu joues déjà d'oreille. */
export interface Workshop {
  id: string;
  title: string;
  subtitle: string;
  mode: string;
  steps: { title: string; text: string; technique?: string; jam?: string; demo?: Demo }[];
}

export const WORKSHOPS: Workshop[] = [
  {
    id: 'atelier-lamma-bada',
    title: 'Lamma Bada Yatathanna',
    subtitle: 'Muwashshah en Nahawand, cadre de 10 temps',
    mode: 'nahawand',
    steps: [
      { title: 'Ouvre par un taqsim', text: 'Avant le thème, 30 secondes libres sur les 4 premières notes du mode, bourdon à la main gauche. Finis sur la note où commence le thème.', technique: 'tech-taqsim' },
      { title: 'Installe le 10/8 à la main gauche', text: 'Basse sur les temps 1 et 6, accord sur 4, 7 et 8 : DOUM . . tak . DOUM-DOUM-tak . . Joue-le seul jusqu’à ce qu’il devienne automatique.', jam: 'jam-nahawand-samai', demo: { lh: 'C2:1.5 G2:1 C3:.5 C3 G2:1.5 C2:1.5 G2:1 C3:.5 C3 G2:1.5', bpm: 120 } },
      { title: 'Premier passage sobre, deuxième orné', text: 'Joue le thème une fois tel que tu le connais. À la reprise, ajoute une note écrasée sur chaque note longue et un mordant au début des phrases.', technique: 'tech-ecrasee' },
      { title: 'Colore le pont avec le Hijaz caché', text: 'En Nahawand, La♭-Si-Do forment déjà un Hijaz sur Sol. Appuie-toi sur ce Si en montant : le passage central prend une couleur plus tendue.', demo: { rh: 'G4:.5 Ab4 B4:1 C5:1 B4:.5 Ab4 G4:2', lh: '[G2 D3]:4', bpm: 84 } },
      { title: 'Finis en trémolo', text: 'Dernière note du thème tenue en trémolo d’octave à la main droite, bourdon Do-Sol à la main gauche, et laisse mourir.', technique: 'tech-trille' },
    ],
  },
  {
    id: 'atelier-mariage',
    title: 'Mariage d’amour, version orientale',
    subtitle: 'Ton morceau en Sol mineur, emmené vers l’Orient et l’Andalousie',
    mode: 'hijaz',
    steps: [
      { title: 'Tu joues déjà du Hijaz', text: 'Le morceau utilise Sol, La, Si♭, Do, Ré, Mi♭, Fa♯. Pose la main gauche sur un bourdon Ré-La au lieu de Sol : avec les mêmes notes, tu es en Hijaz sur Ré.', demo: { rh: 'D4:.5 Eb4 F#4 G4 A4 Bb4 C5:.5 D5 C5:.5 Bb4 A4 G4 F#4 Eb4 D4:1', lh: '[D3 A3]:4 [D3 A3]:4', bpm: 88 } },
      { title: 'Ornements sur les notes longues', text: 'Sur les notes tenues de la mélodie, écrase la voisine du dessus juste avant (Mi♭ avant Ré, Sol avant Fa♯). Pas partout : une sur deux.', technique: 'tech-ecrasee' },
      { title: 'Le thème sur un maqsum', text: 'Remplace les arpèges par l’ostinato DOUM-tak sur Sol à la main gauche. Le morceau devient dansant sans changer une note de la mélodie.', technique: 'tech-bourdon', jam: 'jam-hijaz-maqsum' },
      { title: 'Le détour andalou', text: 'Pour un passage, fais tourner Sol m, Fa, Mi♭, Ré : la cadence andalouse dans ta tonalité. Le Fa♯ de la mélodie sonne alors flamenco.', technique: 'tech-andalouse' },
      { title: 'Finale en octaves', text: 'Dernière reprise du thème en octaves à la main droite, et accord roulé final.', technique: 'tech-octaves' },
    ],
  },
  {
    id: 'atelier-ton-morceau',
    title: 'N’importe quel morceau, à l’orientale',
    subtitle: 'La méthode en 5 étapes, pour un air que tu joues d’oreille',
    mode: 'hijaz',
    steps: [
      { title: 'Trouve la tonique', text: 'Joue la dernière note du morceau : c’est presque toujours la tonique. Pose-la en bourdon à la main gauche.' },
      { title: 'Écoute s’il y a un grand écart', text: 'Cherche dans la mélodie deux notes séparées d’un ton et demi (comme Mi♭-Fa♯). S’il y en a un, le morceau est déjà oriental : appuie dessus.' },
      { title: 'Change le rythme de la main gauche', text: 'Remplace l’accompagnement par un maqsum ou un 6/8 chaâbi. La mélodie reste la même, l’ambiance bascule.', jam: 'jam-chaabi' },
      { title: 'Ornemente', text: 'Notes écrasées sur les notes longues, mordants au début des phrases, trille à la fin.', technique: 'tech-mordant' },
      { title: 'Ajoute ton intro', text: 'Un taqsim de 30 secondes dans le mode du morceau avant de lancer le thème.', technique: 'tech-taqsim' },
    ],
  },
];

export const WORKSHOP_BY_ID: Record<string, Workshop> = Object.fromEntries(WORKSHOPS.map((w) => [w.id, w]));
