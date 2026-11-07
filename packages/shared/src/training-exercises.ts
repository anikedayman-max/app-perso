/**
 * Catalogue d'exercices du module Sport. Les ids sont la clé commune entre
 * le planificateur, l'agent hebdomadaire (validation côté worker), le journal
 * des séances et les illustrations du front (apps/hub/.../figure/poses.ts).
 * Renommer un id = casser l'historique : on ajoute, on ne renomme pas.
 */

export const EQUIPMENT = ['barre', 'halteres', 'banc', 'barre_traction', 'poulie', 'kettlebell', 'barres_paralleles', 'elastique'] as const;
export type Equip = (typeof EQUIPMENT)[number];
export const EQUIP_LABELS: Record<Equip, string> = {
  barre: 'Barre + disques',
  halteres: 'Haltères',
  banc: 'Banc',
  barre_traction: 'Barre de traction',
  poulie: 'Poulie / machines',
  kettlebell: 'Kettlebell',
  barres_paralleles: 'Barres parallèles',
  elastique: 'Élastique',
};

export type Pattern =
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'glutes'
  | 'push_h'
  | 'push_v'
  | 'pull_h'
  | 'pull_v'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'core'
  | 'cardio'
  | 'mobility'
  | 'stretch';

export type Load = 'barbell' | 'dumbbell' | 'kettlebell' | 'machine' | 'bodyweight' | 'band';

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  /** reps : séries × répétitions ; time : effort chronométré. */
  mode: 'reps' | 'time';
  needs: Equip[];
  load: Load;
  /** Pas de progression de charge (kg). */
  inc: number;
  muscles: string;
  cues: [string, string, string];
  /** Erreur la plus fréquente, affichée en rouge. */
  avoid: string;
  level: 1 | 2 | 3;
  /** Exercice par côté (fentes, rowing un bras) : les répétitions s'entendent par côté. */
  perSide?: boolean;
}

const e = (x: Exercise) => x;

export const EXERCISES: Exercise[] = [
  // ------------------------------------------------------------ jambes
  e({ id: 'squat_barre', name: 'Squat barre', pattern: 'squat', mode: 'reps', needs: ['barre'], load: 'barbell', inc: 2.5, level: 2,
    muscles: 'Quadriceps, fessiers, gainage',
    cues: ['Pieds largeur d’épaules, pointes légèrement ouvertes', 'Inspire, gaine, descends hanches en arrière et genoux vers l’extérieur', 'Remonte en poussant le sol, poitrine haute'],
    avoid: 'Talons qui décollent ou genoux qui rentrent vers l’intérieur' }),
  e({ id: 'goblet_squat', name: 'Goblet squat', pattern: 'squat', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 2, level: 1,
    muscles: 'Quadriceps, fessiers',
    cues: ['Haltère tenu contre la poitrine, coudes sous la charge', 'Descends entre tes genoux, dos droit', 'Pousse dans les talons pour remonter'],
    avoid: 'Dos qui s’arrondit en bas du mouvement' }),
  e({ id: 'squat_pdc', name: 'Squat poids du corps', pattern: 'squat', mode: 'reps', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Quadriceps, fessiers',
    cues: ['Bras tendus devant pour l’équilibre', 'Cuisses au moins parallèles au sol', 'Contrôle 2 s à la descente'],
    avoid: 'Rebondir en bas sans contrôle' }),
  e({ id: 'fente_avant', name: 'Fentes', pattern: 'lunge', mode: 'reps', needs: [], load: 'dumbbell', inc: 2, level: 1, perSide: true,
    muscles: 'Quadriceps, fessiers, équilibre',
    cues: ['Grand pas, buste droit', 'Genou arrière vient frôler le sol', 'Genou avant au-dessus de la cheville'],
    avoid: 'Genou avant qui dépasse largement la pointe du pied' }),
  e({ id: 'fente_bulgare', name: 'Fente bulgare', pattern: 'lunge', mode: 'reps', needs: ['banc'], load: 'dumbbell', inc: 2, level: 2, perSide: true,
    muscles: 'Quadriceps, fessiers',
    cues: ['Dessus du pied arrière posé sur le banc', 'Descends à la verticale, buste légèrement penché', 'Pousse dans le talon avant'],
    avoid: 'Pied avant trop près du banc' }),
  e({ id: 'souleve_roumain', name: 'Soulevé de terre roumain', pattern: 'hinge', mode: 'reps', needs: ['barre'], load: 'barbell', inc: 2.5, level: 2,
    muscles: 'Ischios, fessiers, lombaires',
    cues: ['Genoux légèrement fléchis et fixes', 'Pousse les hanches en arrière, barre collée aux cuisses', 'Remonte en serrant les fessiers'],
    avoid: 'Dos rond : arrête la descente quand le dos ne reste plus plat' }),
  e({ id: 'rdl_halteres', name: 'Soulevé roumain haltères', pattern: 'hinge', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 2, level: 1,
    muscles: 'Ischios, fessiers',
    cues: ['Haltères devant les cuisses', 'Hanches en arrière, dos plat', 'Étirement des ischios puis remonte'],
    avoid: 'Plier les genoux comme un squat' }),
  e({ id: 'kettlebell_swing', name: 'Kettlebell swing', pattern: 'hinge', mode: 'reps', needs: ['kettlebell'], load: 'kettlebell', inc: 4, level: 2,
    muscles: 'Fessiers, ischios, cardio',
    cues: ['Charnière de hanche, pas un squat', 'Claque les hanches vers l’avant, les bras suivent', 'Kettlebell à hauteur d’épaules maximum'],
    avoid: 'Lever la kettlebell avec les bras' }),
  e({ id: 'hip_thrust', name: 'Hip thrust', pattern: 'glutes', mode: 'reps', needs: ['barre', 'banc'], load: 'barbell', inc: 5, level: 2,
    muscles: 'Fessiers',
    cues: ['Haut du dos sur le banc, barre sur les hanches', 'Pousse jusqu’à l’alignement épaules-hanches-genoux', 'Menton rentré, pause 1 s en haut'],
    avoid: 'Cambrer le bas du dos au lieu de serrer les fessiers' }),
  e({ id: 'pont_fessier', name: 'Pont fessier', pattern: 'glutes', mode: 'reps', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Fessiers, ischios',
    cues: ['Pieds à plat, proches des fesses', 'Monte le bassin en serrant les fessiers', 'Pause 2 s en haut'],
    avoid: 'Pousser avec le bas du dos' }),

  // ------------------------------------------------------------ poussée
  e({ id: 'developpe_couche', name: 'Développé couché', pattern: 'push_h', mode: 'reps', needs: ['barre', 'banc'], load: 'barbell', inc: 2.5, level: 2,
    muscles: 'Pectoraux, triceps, épaules',
    cues: ['Omoplates serrées, pieds ancrés au sol', 'Descends la barre au bas des pectoraux, coudes à 45°', 'Pousse en ligne vers les yeux'],
    avoid: 'Coudes ouverts à 90° (épaules en danger)' }),
  e({ id: 'developpe_halteres', name: 'Développé haltères', pattern: 'push_h', mode: 'reps', needs: ['halteres', 'banc'], load: 'dumbbell', inc: 2, level: 1,
    muscles: 'Pectoraux, triceps',
    cues: ['Omoplates serrées sur le banc', 'Descends jusqu’à l’étirement des pectoraux', 'Rapproche les haltères en montant'],
    avoid: 'Rebondir en bas du mouvement' }),
  e({ id: 'pompes', name: 'Pompes', pattern: 'push_h', mode: 'reps', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Pectoraux, triceps, gainage',
    cues: ['Mains sous les épaules, corps gainé en planche', 'Poitrine jusqu’à frôler le sol', 'Coudes à 45° du corps'],
    avoid: 'Bassin qui s’affaisse' }),
  e({ id: 'dips', name: 'Dips', pattern: 'push_h', mode: 'reps', needs: ['barres_paralleles'], load: 'bodyweight', inc: 2.5, level: 2,
    muscles: 'Pectoraux, triceps',
    cues: ['Épaules basses, loin des oreilles', 'Descends jusqu’à bras à 90°', 'Buste légèrement penché'],
    avoid: 'Descendre trop bas, épaules en avant' }),
  e({ id: 'developpe_militaire', name: 'Développé militaire', pattern: 'push_v', mode: 'reps', needs: ['barre'], load: 'barbell', inc: 2.5, level: 2,
    muscles: 'Épaules, triceps',
    cues: ['Fessiers et abdos serrés', 'Barre qui passe près du visage', 'Tête qui passe sous la barre en haut'],
    avoid: 'Se cambrer pour pousser' }),
  e({ id: 'developpe_epaules_halteres', name: 'Développé épaules haltères', pattern: 'push_v', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 2, level: 1,
    muscles: 'Épaules, triceps',
    cues: ['Haltères à hauteur d’oreilles', 'Pousse au-dessus de la tête sans cambrer', 'Redescends lentement'],
    avoid: 'Cambrure lombaire' }),
  e({ id: 'elevations_laterales', name: 'Élévations latérales', pattern: 'shoulders', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 1, level: 1,
    muscles: 'Deltoïdes',
    cues: ['Coudes légèrement fléchis', 'Monte jusqu’à hauteur d’épaules', 'Descends en 2 s'],
    avoid: 'Balancer le buste pour monter' }),
  e({ id: 'extension_triceps', name: 'Extension triceps', pattern: 'triceps', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 1, level: 1,
    muscles: 'Triceps',
    cues: ['Haltère tenu à deux mains au-dessus de la tête', 'Coudes fixes, pointés vers le haut', 'Descends derrière la tête puis tends'],
    avoid: 'Coudes qui s’écartent' }),

  // ------------------------------------------------------------ tirage
  e({ id: 'tractions', name: 'Tractions', pattern: 'pull_v', mode: 'reps', needs: ['barre_traction'], load: 'bodyweight', inc: 2.5, level: 2,
    muscles: 'Dorsaux, biceps',
    cues: ['Pars bras tendus, épaules engagées', 'Tire les coudes vers les hanches', 'Menton au-dessus de la barre'],
    avoid: 'Se balancer pour monter' }),
  e({ id: 'tirage_vertical', name: 'Tirage vertical', pattern: 'pull_v', mode: 'reps', needs: ['poulie'], load: 'machine', inc: 5, level: 1,
    muscles: 'Dorsaux, biceps',
    cues: ['Buste légèrement incliné en arrière', 'Tire la barre vers le haut de la poitrine', 'Remonte en contrôlant'],
    avoid: 'Tirer derrière la nuque' }),
  e({ id: 'rowing_barre', name: 'Rowing barre', pattern: 'pull_h', mode: 'reps', needs: ['barre'], load: 'barbell', inc: 2.5, level: 2,
    muscles: 'Dos, biceps',
    cues: ['Buste penché à 45°, dos plat', 'Tire la barre vers le nombril', 'Serre les omoplates en haut'],
    avoid: 'Redresser le buste à chaque répétition' }),
  e({ id: 'rowing_haltere', name: 'Rowing haltère', pattern: 'pull_h', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 2, level: 1, perSide: true,
    muscles: 'Dos, biceps',
    cues: ['Main libre en appui sur un banc ou une chaise', 'Tire le coude vers la hanche', 'Dos plat, pas de rotation'],
    avoid: 'Tirer avec le bras plutôt que le dos' }),
  e({ id: 'rowing_elastique', name: 'Rowing élastique', pattern: 'pull_h', mode: 'reps', needs: ['elastique'], load: 'band', inc: 0, level: 1,
    muscles: 'Dos, biceps',
    cues: ['Assis jambes tendues, élastique autour des pieds', 'Tire les mains vers le ventre', 'Serre les omoplates 1 s'],
    avoid: 'Se pencher en arrière pour tirer' }),
  e({ id: 'curl_halteres', name: 'Curl haltères', pattern: 'biceps', mode: 'reps', needs: ['halteres'], load: 'dumbbell', inc: 1, level: 1,
    muscles: 'Biceps',
    cues: ['Coudes collés au corps', 'Monte en tournant la paume vers le haut', 'Descends en 2 s'],
    avoid: 'Balancer le dos' }),

  // ------------------------------------------------------------ gainage
  e({ id: 'gainage', name: 'Gainage planche', pattern: 'core', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Abdominaux profonds',
    cues: ['Coudes sous les épaules', 'Serre fessiers et abdos', 'Corps aligné de la tête aux talons'],
    avoid: 'Fesses trop hautes ou bassin qui tombe' }),
  e({ id: 'dead_bug', name: 'Dead bug', pattern: 'core', mode: 'reps', needs: [], load: 'bodyweight', inc: 0, level: 1, perSide: true,
    muscles: 'Abdominaux, coordination',
    cues: ['Bas du dos plaqué au sol', 'Tends bras et jambe opposés', 'Expire en allongeant'],
    avoid: 'Le dos qui décolle du sol' }),

  // ------------------------------------------------------------ cardio
  e({ id: 'jumping_jacks', name: 'Jumping jacks', pattern: 'cardio', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Cardio',
    cues: ['Saute en écartant bras et jambes', 'Réception sur l’avant du pied', 'Rythme régulier'],
    avoid: 'Atterrir talons tendus' }),
  e({ id: 'burpees', name: 'Burpees', pattern: 'cardio', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 2,
    muscles: 'Corps entier, cardio',
    cues: ['Mains au sol, saute en planche', 'Ramène les pieds, saute bras en l’air', 'Garde le gainage en planche'],
    avoid: 'Dos creusé en planche' }),
  e({ id: 'mountain_climbers', name: 'Mountain climbers', pattern: 'cardio', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Gainage, cardio',
    cues: ['Position de pompe, épaules au-dessus des mains', 'Ramène les genoux vers la poitrine en alternance', 'Hanches basses'],
    avoid: 'Fesses en l’air' }),
  e({ id: 'squat_saute', name: 'Squat sauté', pattern: 'cardio', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 2,
    muscles: 'Jambes, explosivité',
    cues: ['Descends en squat, bras en arrière', 'Explose vers le haut', 'Réception souple, genoux fléchis'],
    avoid: 'Réception jambes tendues' }),
  e({ id: 'montees_genoux', name: 'Montées de genoux', pattern: 'cardio', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Cardio, fléchisseurs de hanche',
    cues: ['Genoux à hauteur de hanches', 'Bras qui accompagnent', 'Sur l’avant des pieds'],
    avoid: 'Buste penché en arrière' }),

  // ------------------------------------------------------------ mobilité / étirements
  e({ id: 'cercles_bras', name: 'Cercles de bras', pattern: 'mobility', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Épaules',
    cues: ['Bras tendus sur les côtés', 'Grands cercles lents', 'Change de sens à mi-temps'],
    avoid: 'Hausser les épaules' }),
  e({ id: 'chat_vache', name: 'Chat-vache', pattern: 'mobility', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Colonne, dos',
    cues: ['À quatre pattes, mains sous les épaules', 'Expire en arrondissant le dos', 'Inspire en creusant, regard vers l’avant'],
    avoid: 'Aller vite : suis ta respiration' }),
  e({ id: 'fente_basse', name: 'Fente basse', pattern: 'mobility', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1, perSide: true,
    muscles: 'Fléchisseurs de hanche',
    cues: ['Genou arrière au sol', 'Avance le bassin, fessier arrière serré', 'Bras au ciel pour accentuer'],
    avoid: 'Cambrer le bas du dos' }),
  e({ id: 'squat_profond', name: 'Squat profond tenu', pattern: 'mobility', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Hanches, chevilles',
    cues: ['Descends au plus bas, talons au sol', 'Coudes poussent les genoux vers l’extérieur', 'Respire calmement'],
    avoid: 'Talons qui décollent : écarte un peu plus les pieds' }),
  e({ id: 'chien_tete_bas', name: 'Chien tête en bas', pattern: 'stretch', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Ischios, mollets, épaules',
    cues: ['Depuis la planche, pousse les hanches vers le ciel', 'Talons vers le sol', 'Tête entre les bras'],
    avoid: 'Dos rond : plie un peu les genoux' }),
  e({ id: 'etirement_ischio', name: 'Étirement ischios', pattern: 'stretch', mode: 'time', needs: [], load: 'bodyweight', inc: 0, level: 1,
    muscles: 'Ischios, bas du dos',
    cues: ['Jambes tendues sans verrouiller', 'Penche-toi depuis les hanches', 'Laisse pendre la tête et respire'],
    avoid: 'Forcer par à-coups' }),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((x) => [x.id, x]));
export const exerciseIds = EXERCISES.map((x) => x.id);

export const PATTERN_LABELS: Record<Pattern, string> = {
  squat: 'Squat',
  hinge: 'Charnière de hanche',
  lunge: 'Fentes',
  glutes: 'Fessiers',
  push_h: 'Poussée horizontale',
  push_v: 'Poussée verticale',
  pull_h: 'Tirage horizontal',
  pull_v: 'Tirage vertical',
  shoulders: 'Épaules',
  biceps: 'Biceps',
  triceps: 'Triceps',
  core: 'Gainage',
  cardio: 'Cardio',
  mobility: 'Mobilité',
  stretch: 'Étirement',
};

/** Exercice faisable avec ce matériel. */
export const canDo = (x: Exercise, equip: readonly string[]) => x.needs.every((n) => equip.includes(n));

/** Remplaçants : même schéma moteur, matériel disponible. */
export function alternatives(id: string, equip: readonly string[]): Exercise[] {
  const x = EXERCISE_BY_ID[id];
  if (!x) return [];
  return EXERCISES.filter((o) => o.id !== id && o.pattern === x.pattern && canDo(o, equip));
}
