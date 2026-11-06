import type { GroceryCategory, GroceryStore } from './grocery';

/**
 * Base de recettes du module Courses : sert au planificateur local (aucun
 * appel LLM). Valeurs nutritionnelles = ordres de grandeur par portion, pour
 * un adulte sportif ; le planificateur les met à l'échelle selon l'objectif.
 *
 * Ajouter une recette : un objet de plus dans RECIPES, avec des ingrédients
 * pris dans INGREDIENTS (l'id sert à fusionner les quantités dans la liste).
 * Les basiques de placard (huile, sel, épices, sauce soja) ne sont pas listés.
 */

export type Unit = 'g' | 'ml' | 'pc';
export interface Ingredient {
  name: string;
  category: GroceryCategory;
  store: GroceryStore;
  unit: Unit;
}

const fl = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'fruits_legumes', store: 'jardin_du_val', unit });
const pr = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'proteines', store: 'lidl', unit });
const fe = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'feculents', store: 'lidl', unit });
const ep = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'epicerie', store: 'lidl', unit });
const la = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'laitiers', store: 'aldi', unit });
const su = (name: string, unit: Unit = 'g'): Ingredient => ({ name, category: 'surgeles', store: 'aldi', unit });

export const INGREDIENTS = {
  // Fruits & légumes (Jardin du Val)
  banane: fl('Bananes', 'pc'),
  pomme: fl('Pommes', 'pc'),
  kiwi: fl('Kiwis', 'pc'),
  citron: fl('Citrons', 'pc'),
  avocat: fl('Avocats', 'pc'),
  tomate: fl('Tomates', 'pc'),
  poivron: fl('Poivrons', 'pc'),
  oignon: fl('Oignons', 'pc'),
  carotte: fl('Carottes', 'pc'),
  concombre: fl('Concombres', 'pc'),
  poireau: fl('Poireaux', 'pc'),
  romaine: fl('Salade romaine', 'pc'),
  epinards: fl('Épinards frais'),
  brocolis: fl('Brocolis'),
  courgette: fl('Courgettes'),
  pdt: fl('Pommes de terre'),
  patate_douce: fl('Patates douces'),
  salade: fl('Jeunes pousses / salade'),
  mache: fl('Mâche'),
  betterave: fl('Betterave cuite'),
  champignons: fl('Champignons de Paris'),
  // Protéines (Lidl)
  oeufs: pr('Œufs', 'pc'),
  poulet: pr('Blanc de poulet'),
  dinde: pr('Escalopes de dinde'),
  dinde_tranches: pr('Blanc de dinde (tranches)'),
  boeuf_hache: pr('Bœuf haché 5 %'),
  rumsteck: pr('Bœuf à sauter (rumsteck)'),
  thon: pr('Thon au naturel (boîtes)'),
  saumon_fume: pr('Saumon fumé'),
  tofu: pr('Tofu ferme'),
  // Féculents (Lidl)
  flocons: fe("Flocons d'avoine"),
  muesli: fe('Muesli sans sucre ajouté'),
  pain_complet: fe('Pain complet'),
  pain_seigle: fe('Pain de seigle'),
  riz_complet: fe('Riz complet'),
  riz_basmati: fe('Riz basmati'),
  quinoa: fe('Quinoa'),
  pates: fe('Pâtes complètes'),
  semoule: fe('Semoule complète'),
  boulgour: fe('Boulgour'),
  lentilles_corail: fe('Lentilles corail'),
  lentilles_vertes: fe('Lentilles vertes'),
  soba: fe('Nouilles soba'),
  nouilles_riz: fe('Nouilles de riz'),
  tortilla: fe('Tortillas complètes', 'pc'),
  // Épicerie (Lidl)
  pois_chiches: ep('Pois chiches (conserve)'),
  haricots_rouges: ep('Haricots rouges (conserve)'),
  coulis: ep('Coulis de tomate'),
  coco: ep('Lait de coco léger', 'ml'),
  amandes: ep('Amandes'),
  noix: ep('Cerneaux de noix'),
  beurre_cacahuete: ep('Beurre de cacahuète'),
  miel: ep('Miel'),
  houmous: ep('Houmous'),
  // Laitiers (Aldi)
  skyr: la('Skyr nature'),
  fromage_blanc: la('Fromage blanc 0 %'),
  yaourt_grec: la('Yaourt grec'),
  cottage: la('Cottage cheese'),
  lait: la('Lait demi-écrémé', 'ml'),
  creme: la('Crème légère', 'ml'),
  feta: la('Feta'),
  parmesan: la('Parmesan'),
  emmental: la('Emmental râpé'),
  chevre: la('Chèvre frais'),
  fromage_frais: la('Fromage frais léger'),
  // Surgelés (Aldi)
  myrtilles: su('Myrtilles surgelées'),
  fruits_rouges: su('Fruits rouges surgelés'),
  haricots_verts: su('Haricots verts surgelés'),
  edamame: su('Edamame surgelés'),
  saumon: su('Pavés de saumon surgelés'),
  cabillaud: su('Dos de cabillaud surgelé'),
  crevettes: su('Crevettes surgelées'),
  legumes_wok: su('Légumes wok surgelés'),
} satisfies Record<string, Ingredient>;

export type IngredientId = keyof typeof INGREDIENTS;
export type Slot = 'petit_dej' | 'dejeuner' | 'collation' | 'diner';
export const SLOT_LABELS: Record<Slot, string> = {
  petit_dej: 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  collation: 'Collation',
  diner: 'Dîner',
};

/** carb = riche en glucides (jours de séance) ; light = plus léger (sèche). */
export type Tag = 'carb' | 'light';

export interface Recipe {
  id: string;
  slot: Slot;
  title: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  prep: number;
  tags?: Tag[];
  ing: [IngredientId, number][];
  how: string;
}

export const RECIPES: Recipe[] = [
  // ------------------------------------------------------------ petit-déjeuner
  { id: 'pd-skyr-avoine', slot: 'petit_dej', title: 'Bowl skyr, avoine et banane', kcal: 520, p: 38, c: 75, f: 8, prep: 5, tags: ['carb'],
    ing: [['skyr', 250], ['flocons', 60], ['banane', 1], ['myrtilles', 80]], how: 'Skyr dans un bol, flocons, banane en rondelles et myrtilles (décongelées 5 min ou directement).' },
  { id: 'pd-omelette-epinards', slot: 'petit_dej', title: 'Omelette épinards-feta, pain complet', kcal: 480, p: 32, c: 30, f: 24, prep: 10,
    ing: [['oeufs', 3], ['epinards', 60], ['feta', 30], ['pain_complet', 60]], how: 'Faire tomber les épinards 1 min, verser les œufs battus, émietter la feta, plier. Servir avec le pain grillé.' },
  { id: 'pd-overnight-oats', slot: 'petit_dej', title: 'Overnight oats protéinés à la pomme', kcal: 510, p: 33, c: 72, f: 8, prep: 5, tags: ['carb'],
    ing: [['flocons', 60], ['lait', 200], ['fromage_blanc', 150], ['pomme', 1]], how: 'La veille : flocons, lait, fromage blanc et cannelle en bocal. Le matin : pomme râpée par-dessus.' },
  { id: 'pd-tartines-avocat', slot: 'petit_dej', title: 'Tartines avocat et œufs mollets', kcal: 520, p: 24, c: 45, f: 26, prep: 10,
    ing: [['pain_complet', 80], ['avocat', 0.5], ['oeufs', 2], ['tomate', 1]], how: 'Œufs 6 min dans l’eau bouillante. Pain grillé, avocat écrasé citronné, tomate en tranches, œufs coupés.' },
  { id: 'pd-pancakes', slot: 'petit_dej', title: 'Pancakes avoine-banane, skyr', kcal: 540, p: 34, c: 68, f: 13, prep: 15, tags: ['carb'],
    ing: [['flocons', 50], ['oeufs', 2], ['banane', 1], ['skyr', 150]], how: 'Mixer flocons, œufs et banane. Petits pancakes à la poêle 2 min par face. Servir avec le skyr.' },
  { id: 'pd-fromage-blanc-muesli', slot: 'petit_dej', title: 'Fromage blanc, muesli et fruits rouges', kcal: 470, p: 32, c: 55, f: 12, prep: 3,
    ing: [['fromage_blanc', 250], ['muesli', 50], ['fruits_rouges', 100], ['amandes', 15]], how: 'Tout dans un bol, amandes concassées par-dessus.' },
  { id: 'pd-cottage-kiwi', slot: 'petit_dej', title: 'Bowl cottage, kiwi et noix', kcal: 430, p: 30, c: 38, f: 17, prep: 3, tags: ['light'],
    ing: [['cottage', 200], ['kiwi', 2], ['noix', 20], ['flocons', 30]], how: 'Cottage cheese, kiwis en dés, noix et flocons.' },
  { id: 'pd-oeufs-saumon', slot: 'petit_dej', title: 'Œufs brouillés, saumon fumé, pain de seigle', kcal: 490, p: 36, c: 28, f: 25, prep: 10,
    ing: [['oeufs', 3], ['saumon_fume', 50], ['pain_seigle', 60]], how: 'Œufs brouillés à feu doux, saumon fumé à côté, pain de seigle grillé.' },

  // ------------------------------------------------------------ déjeuner
  { id: 'de-poulet-riz-brocolis', slot: 'dejeuner', title: 'Poulet grillé, riz complet, brocolis', kcal: 650, p: 50, c: 75, f: 12, prep: 20, tags: ['carb'],
    ing: [['poulet', 150], ['riz_complet', 80], ['brocolis', 200], ['yaourt_grec', 50], ['citron', 0.5]], how: 'Riz complet 20 min. Poulet poêlé 6 min par face. Brocolis vapeur 6 min. Sauce : yaourt grec, citron, sel, poivre.' },
  { id: 'de-quinoa-pois-chiches', slot: 'dejeuner', title: 'Bowl quinoa, pois chiches, légumes rôtis et feta', kcal: 620, p: 27, c: 78, f: 20, prep: 25, tags: ['carb'],
    ing: [['quinoa', 70], ['pois_chiches', 120], ['poivron', 1], ['courgette', 150], ['feta', 40]], how: 'Légumes en dés rôtis 20 min à 200 °C avec les pois chiches. Quinoa 12 min. Assembler, feta émiettée.' },
  { id: 'de-salade-thon', slot: 'dejeuner', title: 'Salade niçoise au thon et pommes de terre', kcal: 560, p: 46, c: 45, f: 17, prep: 20,
    ing: [['thon', 140], ['haricots_verts', 150], ['oeufs', 1], ['pdt', 200], ['tomate', 1]], how: 'Pommes de terre et haricots verts cuits à l’eau, œuf dur 9 min. Assembler avec le thon et la tomate, vinaigrette légère.' },
  { id: 'de-wrap-dinde', slot: 'dejeuner', title: 'Wraps dinde, crudités et fromage frais', kcal: 580, p: 42, c: 60, f: 16, prep: 10,
    ing: [['tortilla', 2], ['dinde_tranches', 120], ['salade', 30], ['carotte', 1], ['fromage_frais', 40]], how: 'Tartiner les tortillas de fromage frais, garnir de dinde, carotte râpée et salade, rouler serré.' },
  { id: 'de-pates-bolo', slot: 'dejeuner', title: 'Pâtes complètes bolognaise maison', kcal: 720, p: 48, c: 82, f: 18, prep: 20, tags: ['carb'],
    ing: [['pates', 90], ['boeuf_hache', 125], ['coulis', 150], ['courgette', 150], ['parmesan', 15]], how: 'Bœuf saisi, courgette en dés, coulis, 10 min à feu doux. Pâtes al dente, parmesan.' },
  { id: 'de-dahl-lentilles', slot: 'dejeuner', title: 'Dahl de lentilles corail, épinards et riz', kcal: 650, p: 27, c: 100, f: 14, prep: 25, tags: ['carb'],
    ing: [['lentilles_corail', 80], ['riz_basmati', 60], ['coco', 100], ['epinards', 100], ['oignon', 1]], how: 'Oignon revenu, curry, lentilles, lait de coco et 300 ml d’eau : 15 min. Épinards à la fin. Avec le riz.' },
  { id: 'de-saumon-patate-douce', slot: 'dejeuner', title: 'Saumon, patate douce rôtie, haricots verts', kcal: 640, p: 35, c: 55, f: 28, prep: 25,
    ing: [['saumon', 130], ['patate_douce', 250], ['haricots_verts', 150]], how: 'Patate douce en cubes 25 min à 200 °C, saumon au four les 12 dernières minutes, haricots verts vapeur.' },
  { id: 'de-poke-thon', slot: 'dejeuner', title: 'Poke bowl thon, edamame et avocat', kcal: 650, p: 43, c: 68, f: 20, prep: 15, tags: ['carb'],
    ing: [['riz_basmati', 70], ['thon', 140], ['edamame', 80], ['concombre', 0.5], ['avocat', 0.5]], how: 'Riz cuit et tiédi, thon, edamame (3 min à l’eau), concombre et avocat en dés, filet de sauce soja.' },
  { id: 'de-chili', slot: 'dejeuner', title: 'Chili con carne et riz', kcal: 690, p: 46, c: 82, f: 15, prep: 30, tags: ['carb'],
    ing: [['boeuf_hache', 120], ['haricots_rouges', 120], ['poivron', 1], ['coulis', 150], ['riz_basmati', 60]], how: 'Bœuf saisi, poivron, épices chili, haricots et coulis : 20 min à couvert. Avec le riz.' },
  { id: 'de-cesar', slot: 'dejeuner', title: 'Salade César légère au poulet', kcal: 520, p: 50, c: 30, f: 20, prep: 15, tags: ['light'],
    ing: [['poulet', 140], ['romaine', 1], ['pain_complet', 40], ['parmesan', 15], ['yaourt_grec', 50]], how: 'Poulet grillé en lamelles, croûtons de pain complet, romaine. Sauce : yaourt grec, parmesan, citron, moutarde.' },
  { id: 'de-tofu-soba', slot: 'dejeuner', title: 'Tofu sauté, nouilles soba et légumes', kcal: 620, p: 34, c: 80, f: 16, prep: 20, tags: ['carb'],
    ing: [['tofu', 150], ['soba', 80], ['poivron', 1], ['brocolis', 150]], how: 'Tofu en dés doré 8 min, légumes 5 min au wok, soba cuites 4 min, sauce soja et gingembre.' },
  { id: 'de-frittata', slot: 'dejeuner', title: 'Frittata aux légumes et salade', kcal: 480, p: 34, c: 14, f: 31, prep: 20, tags: ['light'],
    ing: [['oeufs', 4], ['courgette', 150], ['poivron', 1], ['feta', 30], ['salade', 50]], how: 'Légumes revenus 5 min, œufs battus et feta, 10 min à couvert à feu doux. Avec la salade.' },

  // ------------------------------------------------------------ dîner
  { id: 'di-cabillaud-papillote', slot: 'diner', title: 'Cabillaud en papillote, semoule et courgettes', kcal: 480, p: 38, c: 52, f: 8, prep: 25, tags: ['light'],
    ing: [['cabillaud', 160], ['semoule', 60], ['courgette', 200], ['citron', 0.5]], how: 'Cabillaud et courgettes en rondelles en papillote, citron, 18 min à 200 °C. Semoule gonflée 5 min.' },
  { id: 'di-soupe-houmous', slot: 'diner', title: 'Soupe de légumes, tartines houmous-œuf', kcal: 560, p: 26, c: 62, f: 20, prep: 30, tags: ['light'],
    ing: [['carotte', 2], ['poireau', 1], ['pdt', 150], ['pain_complet', 60], ['houmous', 40], ['oeufs', 2]], how: 'Légumes en morceaux, couverts d’eau, 20 min puis mixer. Tartines houmous et œufs durs.' },
  { id: 'di-poulet-curry', slot: 'diner', title: 'Poulet curry-yaourt, épinards et riz', kcal: 620, p: 50, c: 65, f: 13, prep: 25, tags: ['carb'],
    ing: [['poulet', 150], ['epinards', 150], ['riz_basmati', 70], ['yaourt_grec', 60], ['oignon', 1]], how: 'Oignon et curry revenus, poulet en dés 8 min, épinards, yaourt hors du feu. Avec le riz.' },
  { id: 'di-steak-patate-douce', slot: 'diner', title: 'Steak haché, purée de patate douce, salade', kcal: 560, p: 36, c: 52, f: 18, prep: 20,
    ing: [['boeuf_hache', 125], ['patate_douce', 250], ['salade', 50]], how: 'Patate douce cuite 15 min à l’eau puis écrasée. Steak 3 min par face.' },
  { id: 'di-saumon-quinoa', slot: 'diner', title: 'Saumon, quinoa et brocolis', kcal: 620, p: 38, c: 45, f: 26, prep: 20,
    ing: [['saumon', 130], ['quinoa', 60], ['brocolis', 200]], how: 'Quinoa 12 min, saumon à la poêle 4 min par face, brocolis vapeur.' },
  { id: 'di-shakshuka', slot: 'diner', title: 'Shakshuka et pain complet', kcal: 520, p: 27, c: 50, f: 21, prep: 25,
    ing: [['oeufs', 3], ['coulis', 250], ['poivron', 1], ['oignon', 1], ['pain_complet', 60]], how: 'Oignon et poivron revenus, coulis et cumin 10 min, creuser des puits, casser les œufs, 6 min à couvert.' },
  { id: 'di-dinde-moutarde', slot: 'diner', title: 'Dinde à la moutarde, boulgour, haricots verts', kcal: 540, p: 46, c: 50, f: 12, prep: 20,
    ing: [['dinde', 150], ['boulgour', 60], ['haricots_verts', 200], ['creme', 30]], how: 'Dinde poêlée 4 min par face, déglacer crème + moutarde. Boulgour 10 min, haricots verts vapeur.' },
  { id: 'di-gratin-thon', slot: 'diner', title: 'Gratin léger courgettes et thon', kcal: 470, p: 50, c: 14, f: 20, prep: 35, tags: ['light'],
    ing: [['thon', 140], ['courgette', 300], ['oeufs', 1], ['fromage_blanc', 100], ['emmental', 20]], how: 'Courgettes en rondelles, thon émietté, appareil œuf + fromage blanc, emmental. 25 min à 190 °C.' },
  { id: 'di-buddha-lentilles', slot: 'diner', title: 'Buddha bowl lentilles, betterave et chèvre', kcal: 560, p: 30, c: 58, f: 20, prep: 25,
    ing: [['lentilles_vertes', 70], ['betterave', 150], ['mache', 50], ['chevre', 40], ['noix', 15]], how: 'Lentilles 20 min, tiédies. Betterave en dés, mâche, chèvre émietté, noix, vinaigrette balsamique.' },
  { id: 'di-crevettes-wok', slot: 'diner', title: 'Crevettes sautées, légumes wok et riz', kcal: 480, p: 38, c: 60, f: 6, prep: 15, tags: ['light'],
    ing: [['crevettes', 180], ['legumes_wok', 250], ['riz_basmati', 60]], how: 'Légumes wok 6 min à feu vif, crevettes 3 min, sauce soja et ail. Avec le riz.' },
  { id: 'di-omelette-champignons', slot: 'diner', title: 'Omelette champignons, pommes de terre, salade', kcal: 480, p: 26, c: 38, f: 22, prep: 20, tags: ['light'],
    ing: [['oeufs', 3], ['champignons', 150], ['pdt', 200], ['salade', 50]], how: 'Pommes de terre sautées 12 min. Champignons poêlés, œufs battus par-dessus. Salade à côté.' },
  { id: 'di-boeuf-brocolis', slot: 'diner', title: 'Bœuf sauté aux brocolis, nouilles de riz', kcal: 600, p: 42, c: 62, f: 17, prep: 20, tags: ['carb'],
    ing: [['rumsteck', 140], ['brocolis', 200], ['nouilles_riz', 70]], how: 'Bœuf en lamelles saisi 2 min, brocolis 4 min, sauce soja-gingembre. Nouilles réhydratées 5 min.' },

  // ------------------------------------------------------------ collation
  { id: 'co-skyr-amandes', slot: 'collation', title: 'Skyr et amandes', kcal: 230, p: 18, c: 8, f: 11, prep: 1, ing: [['skyr', 150], ['amandes', 20]], how: 'Skyr, amandes par-dessus.' },
  { id: 'co-banane-cacahuete', slot: 'collation', title: 'Banane et beurre de cacahuète', kcal: 220, p: 6, c: 28, f: 10, prep: 1, tags: ['carb'],
    ing: [['banane', 1], ['beurre_cacahuete', 20]], how: 'Idéal 1 h avant la séance.' },
  { id: 'co-fromage-blanc-miel', slot: 'collation', title: 'Fromage blanc, miel et fruits rouges', kcal: 210, p: 16, c: 28, f: 1, prep: 2,
    ing: [['fromage_blanc', 200], ['miel', 10], ['fruits_rouges', 80]], how: 'Tout mélanger.' },
  { id: 'co-oeufs-crudites', slot: 'collation', title: 'Œufs durs et crudités', kcal: 200, p: 13, c: 10, f: 10, prep: 10, tags: ['light'],
    ing: [['oeufs', 2], ['carotte', 1], ['concombre', 0.5]], how: 'Œufs 9 min, crudités en bâtonnets. Se prépare la veille.' },
  { id: 'co-shake', slot: 'collation', title: 'Shake lait, avoine et banane', kcal: 330, p: 13, c: 55, f: 6, prep: 3, tags: ['carb'],
    ing: [['lait', 250], ['flocons', 30], ['banane', 1]], how: 'Mixer. Parfait après la séance.' },
  { id: 'co-pomme-emmental', slot: 'collation', title: 'Pomme et fromage', kcal: 200, p: 8, c: 20, f: 9, prep: 1, tags: ['light'],
    ing: [['pomme', 1], ['emmental', 30]], how: 'Une pomme, une portion de fromage.' },
];
