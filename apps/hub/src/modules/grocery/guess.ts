import { useEffect, useState } from 'react';
import type { GroceryCategory, GroceryStore } from '@perso/shared';

/**
 * Devine le rayon d'un article saisi à la main, pour que l'ajout rapide se
 * fasse en une frappe. Liste de mots-clés volontairement courte : si rien ne
 * matche, 'autre', et l'utilisateur corrige d'un tap.
 */
const KEYWORDS: [GroceryCategory, RegExp][] = [
  ['surgeles', /surgel|congel/],
  ['fruits_legumes', /pomme|poire|banane|orange|citron|fraise|framboise|myrtille|kiwi|mangue|ananas|raisin|avocat|tomate|salade|laitue|epinard|courgette|aubergine|poivron|carotte|brocoli|chou|haricot vert|concombre|oignon|ail|echalote|champignon|patate douce|pomme de terre|herbe|persil|coriandre|basilic|menthe|gingembre|legume|fruit/],
  ['proteines', /poulet|dinde|boeuf|bœuf|steak|hach|veau|porc|jambon|saumon|thon|cabillaud|colin|crevette|sardine|maquereau|oeuf|œuf|tofu|tempeh|seitan|lentille|pois chiche|whey|proteine/],
  ['laitiers', /lait|yaourt|skyr|fromage|blanc|cottage|mozzarella|feta|parmesan|beurre|creme|crème|kefir/],
  ['feculents', /riz|pate|pâte|quinoa|boulgour|semoule|avoine|flocon|pain|wrap|tortilla|patate|muesli|granola/],
  ['boissons', /eau|jus|cafe|café|the |thé|kombucha|soda/],
  ['epicerie', /huile|vinaigre|sel|poivre|epice|épice|sauce|moutarde|miel|confiture|noix|amande|cajou|noisette|graine|chia|lin|beurre de cacahuete|chocolat|conserve|bouillon|farine|sucre/],
];

export function guessCategory(name: string): GroceryCategory {
  const n = name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  for (const [cat, re] of KEYWORDS) if (re.test(n)) return cat;
  return 'autre';
}

/** Magasin par défaut d'un rayon, aligné sur les notes magasins par défaut. */
export function defaultStore(cat: GroceryCategory): GroceryStore {
  switch (cat) {
    case 'fruits_legumes':
      return 'jardin_du_val';
    case 'laitiers':
    case 'surgeles':
      return 'aldi';
    case 'autre':
      return 'any';
    default:
      return 'lidl';
  }
}

/** Secondes écoulées depuis que `active` est passé à true. */
export function useElapsed(active: boolean) {
  const [s, setS] = useState(0);
  useEffect(() => {
    if (!active) return setS(0);
    const start = Date.now();
    const id = setInterval(() => setS(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(id);
  }, [active]);
  return s;
}
