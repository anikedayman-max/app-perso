import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Registre des modules du hub. Ajouter un module = une entrée ici
 * (CLAUDE.md §10, étape 4). Chaque module est chargé à la demande
 * (React.lazy) : un module lourd ne ralentit pas l'ouverture de l'app.
 *
 * Le module exporte par défaut un composant. Il peut définir ses propres
 * sous-routes avec <Routes> : il est monté sur `${path}/*`.
 */
export interface HubModule {
  id: string;
  label: string;
  icon: string;
  path: string;
  Component: LazyExoticComponent<ComponentType>;
}

export const modules: HubModule[] = [
  { id: 'day', label: 'Journée', icon: '◷', path: 'jour', Component: lazy(() => import('../modules/day')) },
  { id: 'grocery', label: 'Courses', icon: '🛒', path: 'courses', Component: lazy(() => import('../modules/grocery')) },
  { id: 'training', label: 'Sport', icon: '🏋️', path: 'sport', Component: lazy(() => import('../modules/training')) },
  { id: 'nutrition', label: 'Nutrition', icon: '🥗', path: 'nutrition', Component: lazy(() => import('../modules/nutrition')) },
  { id: 'certs', label: 'Certifs', icon: '🎓', path: 'certifs', Component: lazy(() => import('../modules/certs')) },
  { id: 'news', label: 'Veille IA', icon: '📰', path: 'veille', Component: lazy(() => import('../modules/news')) },
  { id: 'wealth', label: 'Patrimoine', icon: '💰', path: 'patrimoine', Component: lazy(() => import('../modules/wealth')) },
  { id: 'piano', label: 'Piano', icon: '🎹', path: 'piano', Component: lazy(() => import('../modules/piano')) },
  // Pas « voiture » : /voiture/ est la page statique du lecteur (public/voiture/).
  { id: 'voiture', label: 'Voiture', icon: '🚗', path: 'ma-voiture', Component: lazy(() => import('../modules/voiture')) },
];
