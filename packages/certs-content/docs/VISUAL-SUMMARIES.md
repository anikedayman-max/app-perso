# Synthèses visuelles et flashcards

Mise à jour du 28 septembre 2026.

## Lecture et mémorisation

Chaque leçon affiche d'abord une synthèse : 3 à 5 repères pour les 28 graphes actuels, ou des fiches par critère pour les 3 tableaux. Les numéros identifient les repères ; les flèches « Vers » reprennent les relations présentes dans le graphe. Une boucle et une branche restent des relations distinctes ; la numérotation ne signifie pas que toutes les étapes sont obligatoires.

Un clic sur un repère affiche ses notions, leurs explications et les relations conditionnelles exactes. « Voir le mécanisme détaillé » charge le schéma Mermaid ou le tableau original. « Tester ma mémoire » masque les réponses ; « Tout révéler » restaure la synthèse.

« Réviser ce schéma » ouvre une session de flashcards filtrée sur la leçon et le format visuel. Le filtre « Schémas » permet aussi de réviser toutes les synthèses d'une certification. Les réponses sont masquées jusqu'à la révélation, puis les évaluations À revoir / Difficile / Bien / Facile suivent le même SM-2 que les cartes textuelles.

## Contenu

Les graphes YAML ont un champ optionnel `visual.recap` :

```yaml
recap:
  - title: { fr: "Demander", en: "Request" }
    nodeIds: [request, checks]
  - title: { fr: "Décider", en: "Decide" }
    nodeIds: [decision, result]
```

Cet exemple décrit la structure et ne remplace pas un contenu technique. Chaque nœud doit apparaître exactement une fois ; les références inconnues, doublons et omissions sont rejetés. Les titres doivent être courts et bilingues. Viser 3 à 5 groupes par leçon, rassembler les éléments qui répondent à une même question et garder les conditions dans les explications d'origine. Aucun nouveau lien n'est inventé entre les groupes : il faut une arête existante entre leurs nœuds.

Les 28 regroupements ajoutés reprennent les nœuds et les faits existants. Les sources, statuts de revue, détails, arêtes, tableaux et autres blocs des leçons sont conservés. Cela ne constitue pas une nouvelle vérification des faits techniques ni une levée des demandes de revue humaine.

## Cartes générées

`buildDeck(files, lessons)` conserve les cartes textuelles puis ajoute une carte visuelle pour chaque leçon rendue. Il y en a actuellement 31 (18 SC-500, 13 CCAR-F). Une carte utilise l'identifiant stable `<lessonId>:__visual`, le titre, la légende et le visuel de la leçon ; il n'y a aucune copie YAML à maintenir. Le format réservé ne peut pas entrer en collision avec un identifiant de carte YAML.

Ces cartes partagent le quota existant de 10 nouvelles cartes par jour et le planning SM-2. Une carte nouvelle peut donc attendre le lendemain si ce quota est épuisé. Le test de mémoire dans la leçon reste disponible à tout moment. Les cartes visuelles entrent aussi dans le nombre de cartes utilisé pour calculer la rétention ; aucun état des anciennes cartes n'est supprimé ni remplacé.

Les visuels `component`, sans renderer enregistré aujourd'hui, ne créent pas de carte. Les nouvelles leçons sans `recap` restent lisibles, avec un repère par nœud, mais doivent être regroupées avant d'obtenir une synthèse compacte.

## Vérifier en cinq étapes

Validation effectuée : `pnpm --filter @perso/certs-content test` vert (197 tests unitaires et validation du contenu), `pnpm e2e` vert (45 tests). Contrôle visuel du résumé PIM sur ordinateur et à 375 px.

1. Ouvrir une leçon PIM : les cinq repères s'affichent immédiatement, sans charger Mermaid.
2. Ouvrir « Approuver si nécessaire » au clavier : vérifier les détails et les branches approuvée / refusée.
3. Tester sa mémoire puis révéler ; ouvrir le mécanisme détaillé pour retrouver le graphe original.
4. Ouvrir « Réviser ce schéma », révéler et noter la carte : son échéance est enregistrée.
5. Contrôler une comparaison Key Vault, les modes FR / EN / Bilingue et une largeur de 375 px.
