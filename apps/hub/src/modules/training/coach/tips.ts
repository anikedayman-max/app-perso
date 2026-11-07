import type { TrainingGoal } from '@perso/shared';

/**
 * Conseils du coach : avant, pendant et après la séance. Repères généraux
 * pour un adulte en bonne santé (pas un avis médical), formulés pour être
 * appliqués sans calcul.
 */

export interface Tip {
  icon: string;
  title: string;
  text: string;
}

export function beforeTips(goal: TrainingGoal, hour = new Date().getHours()): Tip[] {
  const tips: Tip[] = [
    { icon: '🍽️', title: 'Repas 2 à 3 h avant', text: 'Glucides + protéines, peu de gras : riz et poulet, flocons d’avoine et skyr, pâtes et thon.' },
    { icon: '🍌', title: 'Ou une collation 30 à 60 min avant', text: 'Si le repas est loin : une banane ou 3-4 dattes, avec un yaourt ou un skyr. Digeste et rapide.' },
    {
      icon: '☕',
      title: 'Café : 30 à 60 min avant (optionnel)',
      text:
        hour >= 16
          ? `Il est ${hour} h : évite la caféine maintenant. Elle reste des heures dans le sang et abîme ton sommeil, donc ta récupération.`
          : 'Un café avant la séance aide l’énergie et la concentration. Pas dans les 6 à 8 h avant le coucher.',
    },
    { icon: '💧', title: 'Eau', text: 'Environ 500 ml dans les 2 h avant, puis quelques gorgées toutes les 15-20 min pendant la séance. Plus s’il fait chaud.' },
  ];
  const byGoal: Record<TrainingGoal, Tip> = {
    force: { icon: '🏋️', title: 'Séance lourde', text: 'Ne viens pas à jeun : les séries lourdes demandent de l’énergie et de la concentration.' },
    muscle: { icon: '💪', title: 'Prise de muscle', text: 'Le repas d’après compte autant que la séance : ne le saute jamais.' },
    seche: { icon: '🔥', title: 'Sèche', text: 'Place tes glucides autour de la séance : c’est là qu’ils servent le mieux.' },
    forme: { icon: '🫀', title: 'Forme', text: 'Un repas léger suffit. L’essentiel : être hydraté et bien échauffé.' },
  };
  tips.push(byGoal[goal]);
  tips.push({ icon: '🌙', title: 'Si tu jeûnes', text: 'Séance modérée juste avant l’iftar, ou 1 à 2 h après pour avoir bu et mangé. Évite les séances très intenses à jeun.' });
  return tips;
}

export function restAdvice(goal: TrainingGoal): string {
  switch (goal) {
    case 'force':
      return 'Repos longs (2-3 min) : c’est ce qui te permet de soulever lourd à la série suivante. Ne les raccourcis pas.';
    case 'muscle':
      return 'Repos de 1 à 2 min : assez pour garder des séries de qualité, sans refroidir.';
    case 'seche':
      return 'Repos courts pour garder le rythme, mais pas au point de bâcler la technique.';
    default:
      return 'Récupère juste assez pour repartir propre. Reste debout et respire.';
  }
}

export const DURING_TIPS: Tip[] = [
  { icon: '🫁', title: 'Respiration', text: 'Inspire avant l’effort, gaine, expire en poussant.' },
  { icon: '💧', title: 'Hydratation', text: 'Quelques gorgées entre les exercices, pas un litre d’un coup.' },
  { icon: '🎯', title: 'Technique', text: 'Si la technique se dégrade, la série est finie. Une répétition propre vaut mieux que deux bâclées.' },
];

export function afterTips(goal: TrainingGoal, feeling: number | null): Tip[] {
  const tips: Tip[] = [
    { icon: '🥩', title: 'Protéines dans les 2 h', text: '20 à 40 g : skyr, œufs, poulet, thon, lentilles. Avec des glucides si tu t’entraînes de nouveau dans les 24 h.' },
    { icon: '💧', title: 'Réhydrate-toi', text: 'Un grand verre d’eau maintenant, puis bois régulièrement jusqu’au soir.' },
    { icon: '😴', title: 'Sommeil', text: '7 à 9 h : c’est pendant le sommeil que le muscle se reconstruit.' },
    { icon: '🚶', title: 'Demain', text: 'Courbatures ? Marche et mobilité légère, plutôt que le canapé.' },
  ];
  if (goal === 'seche') tips.splice(1, 0, { icon: '🔥', title: 'Sèche', text: 'Garde ce repas riche en protéines et en légumes ; les glucides, plutôt maintenant que ce soir tard.' });
  if (feeling != null && feeling <= 2) tips.unshift({ icon: '🫶', title: 'Séance difficile', text: 'Ça arrive. Dors bien ce soir ; si la fatigue dure, allège la prochaine séance.' });
  return tips;
}

/** Rappel d'hydratation : toutes les 12 min de séance, pendant un repos assez long. */
export const HYDRATE_EVERY_MS = 12 * 60 * 1000;
