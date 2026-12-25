// Explications pour débuter en mécanique, communes au lecteur et au carnet.
(()=>{
const VERSION='2.1 du 25 décembre 2026';
// Mesures : [groupe, explication, repère]. Les repères sont généraux, pas des valeurs Mercedes.
const PIDT={
'0C':['moteur',"Nombre de tours du moteur par minute.","Ralenti chaud : environ 750 à 900, stable."],
'05':['moteur',"Température du liquide qui refroidit le moteur.","Moteur chaud : environ 80 à 100 °C. Au-delà de 110 °C, arrête-toi."],
'5C':['moteur',"Température de l'huile. Elle chauffe plus lentement que le liquide.","Moteur chaud : environ 80 à 110 °C."],
'04':['moteur',"Effort demandé au moteur, par rapport à son maximum.","Ralenti : souvent 10 à 30 %."],
'0D':['moteur',"Vitesse vue par le calculateur moteur.",""],
'49':['moteur',"Enfoncement de la pédale d'accélérateur.","Doit monter sans à-coup quand tu appuies."],
'1F':['moteur',"Temps écoulé depuis le dernier démarrage.",""],
'7F':['moteur',"Durée totale de marche enregistrée. Compare-la au kilométrage pour estimer l'usage.",""],
'A6':['moteur',"Kilométrage enregistré par un calculateur.","Doit être proche du compteur. Un écart se comprend si un calculateur a été remplacé."],
'21':['moteur',"Distance parcourue avec le voyant moteur allumé.","Normal : 0 km."],
'31':['moteur',"Distance depuis le dernier effacement des codes. Un effacement récent peut cacher un défaut.",""],
'30':['moteur',"Nombre de cycles de chauffe depuis l'effacement des codes.",""],
'0B':['air',"Pression de l'air qui entre dans le moteur. Le turbo la fait monter.","Ralenti : proche de la pression atmosphérique, environ 100 kPa."],
'33':['air',"Pression de l'air extérieur. Sert de référence pour le turbo.","Environ 100 kPa au niveau de la mer."],
'70':['air',"Pression que le calculateur demande au turbo.","À comparer avec la pression mesurée."],
'70b':['air',"Pression réellement fournie par le turbo.","En accélération stable, proche de la pression demandée."],
'0F':['air',"Température de l'air qui entre dans le moteur.","Un peu au-dessus de l'air extérieur."],
'46':['air',"Température de l'air dehors.",""],
'10':['air',"Masse d'air avalée par le moteur chaque seconde.","Augmente régulièrement avec le régime."],
'2C':['air',"Ouverture demandée à la vanne EGR, qui renvoie des gaz brûlés dans le moteur pour polluer moins.","Varie en permanence."],
'2D':['air',"Écart entre l'ouverture demandée et la position réelle de la vanne EGR.","Proche de 0 % en régime stable."],
'23':['gazole',"Pression du gazole envoyée aux injecteurs.","Plusieurs centaines de bars, elle monte à l'accélération."],
'2F':['gazole',"Remplissage du réservoir.",""],
'5E':['gazole',"Gazole consommé par heure.","Ralenti chaud : souvent moins de 1 L/h."],
'7A':['echap',"Différence de pression entre l'entrée et la sortie du filtre à particules. Plus il est chargé, plus elle monte.","Faible au ralenti. C'est l'évolution dans le temps qui compte."],
'7C':['echap',"Température des gaz avant le filtre à particules.","Monte vers 600 °C pendant une régénération."],
'8B':['echap',"Indique si le filtre brûle sa suie en ce moment.","Si oui, évite de couper le moteur."],
'8Bb':['echap',"Progression vers le prochain nettoyage automatique du filtre.","À 100 %, une régénération se déclenche."],
'8Bc':['echap',"Durée moyenne entre deux nettoyages du filtre.",""],
'8Bd':['echap',"Distance moyenne entre deux nettoyages du filtre. Une forte baisse signale un encrassement ou des trajets trop courts.","Souvent plusieurs centaines de km."],
'83':['echap',"Quantité d'oxydes d'azote, un polluant, avant le traitement par AdBlue.",""],
'83b':['echap',"Oxydes d'azote restants après le traitement.","Nettement plus bas qu'avant traitement, une fois l'échappement chaud."],
'85':['echap',"AdBlue restant. À vide, la voiture peut refuser de redémarrer.","Fais l'appoint sous 20 %."],
'9B':['echap',"Niveau mesuré directement dans le réservoir d'AdBlue.","Fais l'appoint sous 20 %."],
'9Bb':['echap',"Proportion d'urée dans l'AdBlue, qui dit si le liquide est le bon.","Environ 32,5 %."],
'88':['echap',"Indique si la voiture limite ou bloque le démarrage à cause de l'AdBlue.","Normal : 0."],
'42':['elec',"Tension électrique qui alimente les calculateurs.","Moteur arrêté : 12,4 V ou plus. Moteur tournant : souvent 13 à 15 V."]};
const GRP={moteur:['Moteur','Régime, températures et charge : la santé générale du moteur.'],air:['Air et turbo',"L'air doit entrer proprement et sous la bonne pression. Une fuite ou un filtre bouché se voit ici."],gazole:['Gazole','La pression et la quantité de carburant envoyées aux injecteurs.'],echap:['Échappement et AdBlue',"Le filtre à particules retient la suie et l'AdBlue neutralise les oxydes d'azote."],elec:['Électricité','Une tension trop basse provoque des codes trompeurs dans toute la voiture.']};
// Ce que fait chaque calculateur.
const ECU={moteur:"Il dose le gazole et l'air, et surveille la pollution.",boite:"Il choisit les rapports et commande les deux embrayages.",freins:"Il empêche les roues de se bloquer (ABS) et corrige les dérapages (ESP).",habitacle:"Il déclenche les airbags et tend les ceintures en cas de choc.",reseau:"Il affiche les informations au conducteur ou relie les autres calculateurs.",'':"Il a répondu, mais ne dit pas ce qu'il commande."};
const MON={'Ratés de combustion':"Vérifie que chaque cylindre brûle bien son gazole.","Circuit d'injection":"Surveille l'alimentation en gazole.",'Composants':"Contrôle les capteurs et les commandes électriques.",'Catalyseur':"Vérifie que le catalyseur nettoie les gaz.",'Système NOx / AdBlue':"Vérifie la réduction des oxydes d'azote.",'Pression du turbo':"Vérifie que le turbo atteint la pression demandée.","Sondes d'échappement":"Contrôle les capteurs placés dans l'échappement.",'Filtre à particules':"Vérifie que le filtre retient bien la suie.",'EGR':"Vérifie le recyclage des gaz brûlés."};
const KIND={conf:['Confirmé',"Le défaut a été vu assez de fois pour être enregistré."],pend:['En attente',"Le défaut a été vu une fois. Il disparaît seul s'il ne revient pas."],perm:['Permanent',"Un effacement ne l'enlève pas. Il disparaît quand la voiture a vérifié elle-même que tout va bien, après plusieurs trajets."]};
const FAM={P:['Moteur et boîte','P comme « Powertrain ».'],C:['Châssis : freins, direction','C comme « Chassis ».'],B:['Habitacle : airbags, confort','B comme « Body ».'],U:['Réseau : dialogue entre calculateurs','U comme réseau.']};
// Détail de l'octet d'état d'un code (ISO 14229).
const BITS=[[1,'Présent en ce moment'],[2,'Vu pendant ce trajet'],[4,'En attente de confirmation'],[8,'Confirmé et enregistré'],[128,'Demande un voyant au tableau']];
const GLOSS=[
['ABS',"Empêche les roues de se bloquer au freinage."],['AdBlue',"Liquide injecté dans l'échappement pour neutraliser les oxydes d'azote."],['Bar, kPa',"Unités de pression. 100 kPa valent 1 bar."],['Calculateur (ECU)',"Petit ordinateur qui commande une fonction de la voiture."],['CAN',"Réseau de câbles par lequel les calculateurs se parlent."],['Code défaut (DTC)',"Référence enregistrée par un calculateur quand une mesure sort de la normale. Il indique une piste, pas toujours la pièce en panne."],['Contact mis',"Tableau de bord allumé, moteur arrêté. Sur la tienne : bouton Start sans appuyer sur le frein."],['EGR',"Vanne qui renvoie une partie des gaz brûlés dans le moteur."],['ESP',"Corrige un dérapage en freinant chaque roue séparément."],['FAP',"Filtre à particules : retient la suie de l'échappement."],['Injecteur',"Pulvérise le gazole dans un cylindre."],['NOx',"Oxydes d'azote, des gaz polluants."],['OBD',"Prise et langage communs à toutes les voitures pour lire les défauts."],['Rampe commune',"Tube qui garde le gazole sous haute pression avant les injecteurs."],['Régénération',"Nettoyage du FAP : la suie est brûlée à haute température, en roulant."],['Turbo',"Pousse plus d'air dans le moteur pour gagner en puissance."],['VIN',"Numéro de châssis : l'identité unique de ta voiture."]];
// Rubriques : à quoi elles servent, comment s'en servir, limite.
const WHY={
 accueil:["C'est le point de départ. La synthèse résume ce que la voiture a répondu.","Connecte l'adaptateur, attends la fin du test rapide, puis suis l'ordre des rubriques.","Une voiture sans code n'est pas forcément sans usure : les freins et les pneus ne se lisent pas."],
 calc:["Une voiture contient des dizaines de petits ordinateurs. Le test rapide demande à chacun s'il a enregistré un défaut.","Regarde d'abord les calculateurs marqués en rouge, puis ceux « Sans détail ».","« Sans détail » veut dire présent, mais silencieux sur ses défauts. Un outil Mercedes peut en dire plus."],
 codes:["Quand une mesure sort de la normale, le calculateur enregistre un code.","Lis d'abord l'urgence, puis la première vérification. Commence toujours par la plus simple.","Un code montre où chercher. Ne remplace jamais une pièce sur la seule base d'un code."],
 mes:["Ce sont les capteurs de ta voiture, lus en direct.","Choisis un groupe, démarre la lecture, puis compare avec le repère. Observe surtout ce qui bouge anormalement.","Les repères sont généraux. Une valeur isolée ne prouve pas une panne."],
 tests:["Ces tests enchaînent des mesures et te disent si le résultat est cohérent.","Suis les étapes à l'écran. Moteur tournant : dehors, frein de stationnement serré, sélecteur sur P.","Un résultat à surveiller demande une vérification, pas une réparation immédiate."],
 pollu:["La voiture teste elle-même son système antipollution en roulant. Le contrôle technique relève aussi les défauts antipollution.","« Terminé » veut dire que l'autotest a eu lieu depuis le dernier effacement des codes.","Un test non terminé n'est pas un défaut. Un trajet varié d'une trentaine de minutes suffit souvent."],
 mb:["Au-delà du langage commun, Mercedes utilise ses propres données. Celles-ci viennent de relevés publics faits sur une A 200 de la même génération.","« Confirmé » signifie que la valeur concorde avec une mesure standard lue au même moment.","Une A 200 est à essence : sans confirmation, considère ces valeurs comme une piste."],
 rap:["Le rapport garde une trace de la lecture, à comparer dans le temps ou à montrer au garage.","Copie-le puis colle-le dans le carnet, rubrique Diagnostic.","Le numéro de châssis n'est jamais inclus dans le rapport."],
 aide:["Les mots du garage expliqués simplement, et le journal des échanges avec la voiture.","Si une lecture échoue, copie le journal technique et envoie-le à Claude.",""]};
// Rubriques du carnet : à quoi elles servent, puis comment s'en servir.
const CARNET={
'Zones et pièces':["La voiture est découpée en zones, puis en pièces. La couleur indique ce que l'on sait de chacune.","Touche une zone, puis une pièce, pour la voir de près. Chaque fiche dit d'où vient l'information : lue, constatée ou estimée."],
'Alertes':["Ce qui mérite ton attention maintenant, du plus urgent au moins urgent.","Commence par la première ligne. Tu peux mettre une alerte en pause si tu as déjà prévu de t'en occuper."],
'Consommation':["Une hausse durable sans changement de trajets est souvent le premier signe d'un problème : pneus sous-gonflés, filtre à air, injecteurs ou freins qui frottent.","Note chaque plein complet. Il en faut plusieurs pour que la moyenne ait du sens."],
'Huile moteur':["L'huile protège les pièces qui frottent. Sans elle, un moteur casse en quelques minutes.","Contrôle le niveau une fois par mois et note chaque appoint. C'est ainsi que l'on mesure si le moteur consomme de l'huile."],
'Journal':["La mémoire de la voiture : pleins, entretiens, codes et contrôles.","Note tout, même les petites choses. Un historique complet aide le garage et rassure un acheteur."],
'Échéances':["Certaines pièces s'usent avec les kilomètres, d'autres avec le temps. Chaque barre montre où tu en es.","Une barre rouge est dépassée. « Jamais noté » veut dire que la date du dernier remplacement est inconnue."],
'Être prévenu':["Choisis combien de kilomètres ou de jours à l'avance une échéance devient une alerte.","1 000 km et 30 jours laissent en général le temps de prendre rendez-vous."],
'Fiche pour le garage':["Un résumé à donner au mécanicien pour éviter de tout réexpliquer.","Montre-la avant le devis, surtout la partie sur le moteur remplacé."],
'Moteur remplacé':["Un moteur d'occasion garde l'âge de ses pièces, courroie comprise. Un moteur neuf repart de zéro.","La facture du garage répond aux trois questions. La courroie est la plus importante : si elle casse, le moteur est souvent détruit."],
'Lecture OBD':["C'est ici que les données de la voiture entrent dans le carnet.","Dans le lecteur, ouvre Rapport, clique sur « Copier pour le carnet », puis colle ici."],
'Dernière lecture':["Ce que les calculateurs ont dit la dernière fois.","« Non lu » n'est ni bon ni mauvais : le calculateur n'a pas répondu. Compare les mesures d'une lecture à l'autre."],
'Que fait la voiture ?':["Pour partir de ce que tu vois, entends ou sens, même sans code défaut.","Choisis le symptôme le plus proche. Le carnet propose les causes à vérifier, en commençant par les plus simples."],
'Codes défaut':["Un code indique où chercher, pas forcément la pièce en panne.","Tape le code pour voir son urgence et la première vérification. Ne remplace pas une pièce sur la seule base d'un code."],
'Analyse par Claude':["Claude croise toutes tes données pour proposer un ordre de contrôle.","C'est une aide pour préparer ta visite au garage, pas un diagnostic définitif."]};
window.Aide={CARNET,VERSION,PIDT,GRP,ECU,MON,KIND,FAM,BITS,GLOSS,WHY};
})();
