import type { ComponentType, LazyExoticComponent } from 'react';

/**
 * Registre des modules du hub. Ajouter un module = une entrée ici
 * (CLAUDE.md §10, étape 4). Chaque module est chargé à la demande
 * (React.lazy) : un module lourd ne ralentit pas l'ouverture de l'app.
 *
 * Exemple :
 *   import { lazy } from 'react';
 *   { id: 'mail', label: 'Mail', icon: '✉️', path: 'mail',
 *     Component: lazy(() => import('../modules/mail')) },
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

export const modules: HubModule[] = [];
