// Données propres à Mercedes, lues avec le service 22 (lecture seule).
// Source : données ouvertes OBDb/Mercedes-Benz-A-200 (Classe A W177). Elles viennent d'une A 200, pas d'une A 180 d : à confirmer sur la voiture.
// [réponse, identifiant, octets nécessaires, nom, unité, décimales, conversion, explication, PID standard comparable, écart admis]
(()=>{
const u=(b,i)=>b[i]*256+b[i+1],s=(b,i)=>{const v=u(b,i);return v>32767?v-65536:v},wh=i=>b=>u(b,i)===65535?null:u(b,i)*9/160;
const MB=[
['7E8','2095',1,"Température d'huile moteur",'°C',0,b=>b[0]-40,"Une huile entre 80 et 110 °C protège bien le moteur. Évite les fortes accélérations avant.",'5C',4],
['7E8','2030',1,'Gazole dans le réservoir','L',0,b=>b[0],"Quantité restante, plus précise que la jauge."],
['7E8','2071',2,'Pression de la rampe de gazole','bar',0,b=>u(b,0)*.4998701/100,"Pression fournie aux injecteurs. Elle monte avec la charge.",'23',40],
['7E8','016F',18,'Température du gazole','°C',0,b=>u(b,16)/10-273,"Un gazole très chaud est moins dense, donc un peu moins de puissance."],
['7E8','2017',2,'Température du radiateur','°C',0,b=>u(b,0)*15/32,"Sa différence avec la température du moteur montre si le radiateur évacue la chaleur."],
['7E8','016B',38,'Kilométrage vu par le moteur','km',0,b=>u(b,36)*2,"Si le calculateur vient d'une autre voiture, il peut différer du compteur.",'A6',50],
['7E9','0230',12,"Température d'huile de boîte",'°C',0,b=>b[11]-50,"Au-delà de 110 °C pendant longtemps, l'huile vieillit plus vite."],
['7E9','0234',4,"Température d'huile de boîte, autre format",'°C',0,b=>b[3]-50,"Même mesure, placée ailleurs selon la version de la boîte."],
['7EA','2001',8,'Vitesse roue avant gauche','km/h',1,wh(0),"À vitesse stable en ligne droite, les quatre roues doivent afficher presque la même valeur."],
['7EA','2001',8,'Vitesse roue avant droite','km/h',1,wh(2),"Une roue qui décroche seule oriente vers son capteur."],
['7EA','2001',8,'Vitesse roue arrière gauche','km/h',1,wh(4),"Un pneu plus usé ou sous-gonflé tourne légèrement plus vite."],
['7EA','2001',8,'Vitesse roue arrière droite','km/h',1,wh(6),"À comparer avec l'autre roue arrière."],
['7EA','2002',11,'Angle du volant','°',0,b=>s(b,9)/10,"Proche de 0 quand tu roules droit. Un écart net oriente vers la géométrie ou le calage du capteur."],
['7EA','2002',14,'Pression du circuit de frein','bar',0,b=>s(b,12)/65.35883831,"Appuie sur la pédale : la pression doit monter franchement et tenir."],
['7ED','2005',1,'Tension de la batterie 12 V','V',1,b=>b[0]*25.9/255,"Mesurée par un autre calculateur : utile pour repérer un mauvais contact.",'42',.6],
['7ED','550F',1,'Volet de calandre','%',0,b=>b[0],"Il se ferme pour chauffer plus vite et réduire la traînée."],
['7ED','D50A',1,'Ventilateur du radiateur','%',0,b=>b[0]*20/51,"À 0 % moteur froid. Il peut tourner après l'arrêt, surtout pendant une régénération du FAP."],
['481','0001',3,'Kilométrage du combiné','km',0,b=>b[0]*65536+u(b,1),"C'est la valeur du compteur.",'A6',50]
].map(([id,did,len,n,u,d,f,t,pid,tol])=>({id,did,len,n,u,d,f,t,pid,tol}));
// Identifiants jamais lus : numéro de châssis et numéros de série.
const PRIV=['F190','F18C','F18B','F199','F1A0'];
window.MB={T:MB,PRIV};
})();
