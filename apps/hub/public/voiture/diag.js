// Connaissances communes au carnet et au lecteur : codes, zones de la voiture, mesures OBD.
(()=>{
// Codes OBD génériques (SAE J2012). [libellé, urgence 1-3, première vérification]
const DTC={
P0016:['Calage vilebrequin / arbre à cames incohérent',3,'Ne pas insister : contrôler la distribution avant de rouler.'],
P0087:['Pression de gazole trop basse',2,'Filtre à gazole, puis pompe et fuites.'],
P0101:["Débitmètre d'air hors plage",1,"Filtre à air, durites, propreté du débitmètre."],
P0128:['Moteur trop froid trop longtemps',1,'Thermostat probable. Gêne aussi la régénération du FAP.'],
P0234:['Suralimentation trop forte',2,'Commande du turbo et géométrie variable.'],
P0299:['Suralimentation trop faible',2,"Fuite de durite d'admission, puis commande du turbo."],
P0335:['Signal du capteur de vilebrequin',2,'Capteur et câblage. Peut couper le moteur.'],
P0380:['Circuit de préchauffage',1,'Bougies et relais de préchauffage.'],
P0401:['Débit EGR insuffisant',1,'Encrassement de la vanne ou du refroidisseur EGR.'],
P0402:['Débit EGR excessif',1,'Vanne EGR bloquée ouverte.'],
P0524:["Pression d'huile trop basse",3,"Arrêter le moteur. Niveau d'huile, puis mesure de pression réelle."],
P0562:['Tension électrique basse',1,'Batterie et alternateur.'],
P0700:['Défaut signalé par la boîte',2,'Lire le calculateur de boîte avec un outil Mercedes.'],
P2002:['Efficacité du FAP insuffisante',2,'Capteur de pression différentielle, état du FAP.'],
P203F:["Niveau d'AdBlue trop bas",2,"Faire l'appoint d'AdBlue avant le blocage du démarrage."],
P204F:["Performance du système AdBlue",2,"Qualité de l'AdBlue, injecteur, capteurs NOx."],
P20EE:['Efficacité antipollution NOx insuffisante',2,"Capteurs NOx, qualité et injection d'AdBlue."],
P2201:['Capteur NOx hors plage',2,'Capteur NOx et son câblage.'],
P0045:["Commande du turbo : circuit", 2, "Connecteur et actionneur de turbo."],
P0088:["Pression de gazole trop haute", 2, "Régulateur de pression et capteur de rampe."],
P0093:["Fuite importante du circuit de gazole", 3, "Ne pas rouler : chercher une fuite et une odeur de gazole."],
P0100:["Circuit du débitmètre d'air", 1, "Connecteur et débitmètre."],
P0102:["Débitmètre d'air : signal trop bas", 1, "Connecteur, câblage, débitmètre."],
P0103:["Débitmètre d'air : signal trop haut", 1, "Câblage et débitmètre."],
P0113:["Température d'air admis : signal trop haut", 1, "Capteur ou connecteur débranché."],
P0117:["Température du liquide : signal trop bas", 2, "Capteur et câblage."],
P0118:["Température du liquide : signal trop haut", 2, "Capteur ou connecteur débranché."],
P0190:["Circuit du capteur de pression de rampe", 2, "Capteur et câblage. Peut empêcher le démarrage."],
P0191:["Capteur de pression de rampe incohérent", 2, "Capteur, filtre à gazole, pompe."],
P0201:["Circuit de l'injecteur 1", 2, "Connecteur, câblage, injecteur."],
P0202:["Circuit de l'injecteur 2", 2, "Connecteur, câblage, injecteur."],
P0203:["Circuit de l'injecteur 3", 2, "Connecteur, câblage, injecteur."],
P0204:["Circuit de l'injecteur 4", 2, "Connecteur, câblage, injecteur."],
P0236:["Capteur de pression de turbo incohérent", 1, "Capteur, durites."],
P0300:["Ratés de combustion sur plusieurs cylindres", 2, "Gazole, injecteurs, compression."],
P0301:["Ratés de combustion, cylindre 1", 2, "Injecteur, puis compression du cylindre 1."],
P0302:["Ratés de combustion, cylindre 2", 2, "Injecteur, puis compression du cylindre 2."],
P0303:["Ratés de combustion, cylindre 3", 2, "Injecteur, puis compression du cylindre 3."],
P0304:["Ratés de combustion, cylindre 4", 2, "Injecteur, puis compression du cylindre 4."],
P0340:["Circuit du capteur d'arbre à cames", 2, "Capteur et câblage, puis calage de la distribution."],
P0341:["Signal du capteur d'arbre à cames incohérent", 3, "Contrôler le calage de la distribution avant de rouler."],
P0403:["Commande de la vanne EGR : circuit", 1, "Connecteur et vanne EGR."],
P0404:["Vanne EGR : position incohérente", 1, "Vanne EGR encrassée ou bloquée."],
P0420:["Efficacité du catalyseur insuffisante", 1, "Fuite d'échappement, capteurs, puis catalyseur."],
P0480:["Commande du ventilateur de radiateur", 2, "Fusible, connecteur, ventilateur. Surveiller la température."],
P0500:["Capteur de vitesse du véhicule", 2, "Capteurs de roue et calculateur d'ESP."],
P0520:["Circuit du capteur de pression d'huile", 2, "Contrôler le niveau d'huile d'abord, puis le capteur."],
P0563:["Tension électrique haute", 2, "Alternateur et sa régulation."],
P0606:["Processeur du calculateur moteur", 2, "Tension de batterie, puis calculateur."],
P0671:["Bougie de préchauffage, cylindre 1", 1, "Bougie et câblage."],
P0672:["Bougie de préchauffage, cylindre 2", 1, "Bougie et câblage."],
P0673:["Bougie de préchauffage, cylindre 3", 1, "Bougie et câblage."],
P0674:["Bougie de préchauffage, cylindre 4", 1, "Bougie et câblage."],
P0705:["Capteur de position du sélecteur", 2, "Capteur de rapport de la boîte."],
P0715:["Capteur de vitesse d'entrée de boîte", 2, "Capteur, câblage, huile de boîte."],
P0730:["Rapport de boîte incorrect", 2, "Niveau et état de l'huile de boîte, embrayages."],
P2200:["Circuit du capteur NOx", 2, "Capteur NOx et connecteur."],
P2262:["Pression de turbo non détectée", 2, "Durite déboîtée, puis turbo."],
P2452:["Capteur de pression différentielle du FAP", 1, "Capteur et ses deux tuyaux."],
P2453:["Pression différentielle du FAP incohérente", 1, "Capteur et tuyaux fendus ou bouchés."],
P2458:["Régénération du FAP trop longue", 2, "Trajets courts, capteurs de température."],
P2459:["Régénérations du FAP trop fréquentes", 2, "Charge en suie anormale : injecteurs, EGR, turbo."],
P203B:["Capteur de niveau d'AdBlue incohérent", 1, "Faire l'appoint, puis contrôler le capteur."],
P207F:["Qualité de l'AdBlue incorrecte", 2, "Vérifier le produit versé, puis le capteur."],
P20E8:["Pression d'AdBlue trop basse", 2, "Pompe, conduite ou cristaux d'AdBlue."],
U0001:["Réseau CAN rapide", 2, "Batterie, puis câblage du réseau."],
U0073:["Réseau CAN coupé", 2, "Batterie, puis câblage du réseau."],
U0100:["Communication perdue avec le moteur", 2, "Batterie, fusibles, câblage."],
U0101:["Communication perdue avec la boîte", 2, "Batterie, fusibles, câblage."],
U0121:["Communication perdue avec l'ABS", 2, "Batterie, fusibles, calculateur d'ABS."],
U0140:["Communication perdue avec l'habitacle", 1, "Batterie, fusibles, câblage."],
U0151:["Communication perdue avec les airbags", 2, "Contrôle en atelier : ne pas intervenir soi-même."],
U0155:["Communication perdue avec le combiné", 1, "Batterie, fusibles, câblage."],
U300A:["Contacteur d'allumage",1,"Libellé donné par Car Scanner. Relire après un cycle de contact et vérifier la batterie, avant de chercher une panne."],
P242F:['FAP chargé en cendres',2,'Mesurer la charge : nettoyage ou remplacement.'],
P2463:['FAP chargé en suie',2,"Régénération nécessaire. Chercher aussi pourquoi elle n'aboutit pas."]};
const URG=['','Faible : à planifier','Moyenne : à contrôler rapidement','Haute : ne pas rouler'];

// obd : ce que le calculateur moteur ou boîte peut confirmer. Le reste demande un contrôle visuel ou un outil Mercedes.
const ZONES={
 moteur:{n:'Moteur',obd:'moteur'},
 distri:{n:'Distribution',no:"L'usure de la courroie ne se lit pas en OBD : il faut une facture ou un contrôle visuel."},
 huile:{n:'Huile moteur',no:"Le niveau et la qualité de l'huile se contrôlent à la main."},
 turbo:{n:'Turbo et admission',obd:'moteur'},
 froid:{n:'Refroidissement',obd:'moteur'},
 gazole:{n:'Circuit de gazole',obd:'moteur'},
 echap:{n:'FAP et AdBlue',obd:'moteur'},
 batterie:{n:'Batterie et charge',obd:'moteur'},
 boite:{n:'Boîte automatique',obd:'boite'},
 freins:{n:'Freins et châssis',no:"L'ABS et l'ESP demandent un calculateur qui répond et s'identifie, sinon la zone reste « Non lu ». L'usure des freins se contrôle à l'œil. Un voyant ABS ou ESP allumé impose un passage au garage, même sans défaut lu."},
 habitacle:{n:'Airbags et habitacle',no:"Les airbags demandent un calculateur qui répond et s'identifie, sinon la zone reste « Non lu ». Un voyant airbag allumé impose un passage au garage, même sans défaut lu."},
 reseau:{n:'Réseau électronique',no:"La lecture OBD standard ne couvre pas tous les calculateurs de la voiture."}};
const ST={bad:'À traiter',warn:'À surveiller',ok:'Aucun défaut lu',none:'Non lu'};
function zoneOf(c){
 if(c[0]==='C')return'freins';if(c[0]==='B')return'habitacle';if(c[0]==='U')return'reseau';
 if(/^P(07|08|09|17|27|28|29)/.test(c))return'boite';
 if(/^P001[6-9]$/.test(c))return'distri';
 if(/^P052[0-4]$/.test(c))return'huile';
 if(/^P(056[0-3]|062[0-2])$/.test(c))return'batterie';
 if(/^P(011[5-9]|012[5-8]|0217|048[0-5])$/.test(c))return'froid';
 if(/^P(20|24|04[2-7]|22[01])/.test(c))return'echap';
 if(/^P(004[5-9]|010|011[0-4]|023[4-9]|0299|040|226|256|21)/.test(c))return'turbo';
 if(/^P(008[7-9]|009|018|019|02[0-9])/.test(c))return'gazole';
 return'moteur'}

// Mesures du service 01 (SAE J1979) : [nom, unité, décimales, conversion]. Clé = PID, plus une lettre quand un PID porte plusieurs mesures.
// Format des PID 70 à 9B vérifié dans les données ouvertes OBDb/SAEJ1979. Le premier octet dit ce que la voiture fournit.
const w=d=>d[0]*256+d[1];
const PID={
'04':['Charge moteur','%',0,d=>d[0]/2.55],
'05':['Température du liquide','°C',0,d=>d[0]-40],
'0B':["Pression d'admission",'kPa',0,d=>d[0]],
'0C':['Régime moteur','tr/min',0,d=>w(d)/4],
'0D':['Vitesse','km/h',0,d=>d[0]],
'0F':["Température de l'air admis",'°C',0,d=>d[0]-40],
'10':["Débit d'air",'g/s',1,d=>w(d)/100],
'1F':['Temps depuis le démarrage','s',0,w],
'21':['Distance avec voyant moteur allumé','km',0,w],
'23':['Pression de rampe gazole','bar',0,d=>w(d)/10],
'2C':['Commande EGR','%',0,d=>d[0]/2.55],
'2D':['Écart EGR','%',0,d=>d[0]/1.28-100],
'2F':['Niveau de gazole','%',0,d=>d[0]/2.55],
'31':["Distance depuis l'effacement des codes",'km',0,w],
'33':['Pression atmosphérique','kPa',0,d=>d[0]],
'42':['Tension du calculateur','V',1,d=>w(d)/1000],
'46':['Température extérieure','°C',0,d=>d[0]-40],
'49':["Position de l'accélérateur",'%',0,d=>d[0]/2.55],
'5C':["Température d'huile",'°C',0,d=>d[0]-40],
'5E':['Débit de gazole','L/h',1,d=>w(d)/20],
'30':["Démarrages à froid depuis l'effacement des codes",'',0,d=>d[0]],
'70':['Pression de turbo demandée','kPa',0,d=>d[0]&1?w(d.slice(1))/32:null],
'70b':['Pression de turbo mesurée','kPa',0,d=>d[0]&2?w(d.slice(3))/32:null],
'7C':["Température à l'entrée du FAP",'°C',0,d=>d[0]&1?w(d.slice(1))/10-40:null],
'7F':['Heures de marche du moteur','h',0,d=>d[0]&1?(w(d.slice(1))*65536+w(d.slice(3)))/3600:null],
'83':['NOx avant traitement','ppm',0,d=>d[0]&1&&!(d[0]&16)&&w(d.slice(1))<65535?w(d.slice(1)):null],
'83b':['NOx après traitement','ppm',0,d=>d[0]&2&&!(d[0]&32)&&w(d.slice(3))<65535?w(d.slice(3)):null],
'85':["Niveau d'AdBlue",'%',0,d=>d[0]&4?d[5]/2.55:null],
'88':['Blocage AdBlue engagé (1 = oui)','',0,d=>d[0]>>7],
'8B':['Régénération du FAP en cours (1 = oui)','',0,d=>d[0]&1?d[1]&1:null],
'8Bb':['Avancement vers la prochaine régénération','%',0,d=>d[0]&16?d[2]/2.55:null],
'8Bc':['Temps moyen entre deux régénérations','min',0,d=>d[0]&32?w(d.slice(3)):null],
'8Bd':['Distance moyenne entre deux régénérations','km',0,d=>d[0]&64?w(d.slice(5)):null],
'9B':["Niveau du réservoir d'AdBlue",'%',0,d=>d[0]&8?d[3]/2.55:null],
'9Bb':["Concentration de l'AdBlue",'%',1,d=>d[0]&2?d[1]/4:null],
'7A':['Pression différentielle du FAP','kPa',2,d=>{if(!(d[0]&1))return null;let v=d[1]*256+d[2];return(v>32767?v-65536:v)/100}],
'A6':['Kilométrage du calculateur','km',0,d=>(d[0]*16777216+d[1]*65536+d[2]*256+d[3])/10]};

// Repères prudents. vals : {pid:{v}}.
function assess(vals={}){
 const g=p=>vals[p]?.v,o=[],run=g('0C')>400,t=g('05'),u=g('42'),A=(z,s,m)=>o.push({z,s,t:m});
 if(t>112)A('froid','bad',`Liquide à ${Math.round(t)} °C : arrête le moteur et laisse refroidir.`);
 else if(t>105)A('froid','warn',`Liquide à ${Math.round(t)} °C, plutôt chaud. À recontrôler.`);
 if(u!=null&&u<(run?12.5:11.9))A('batterie','warn',`${u.toFixed(1).replace('.',',')} V ${run?'moteur tournant':'moteur arrêté'} : fais tester la batterie et la charge.`);
 if(u>15.3)A('batterie','warn',`${u.toFixed(1).replace('.',',')} V : tension élevée, fais contrôler la charge.`);
 if(g('5C')>135)A('huile','warn',`Huile à ${Math.round(g('5C'))} °C, très chaude.`);
 if(g('21')>0)A('moteur','warn',`Voyant moteur allumé depuis ${Math.round(g('21'))} km.`);
 {const l=g('85')??g('9B');if(l<20)A('echap',l<10?'bad':'warn',`AdBlue à ${Math.round(l)} % : fais l'appoint.`)}
 if(g('88')===1)A('echap','bad','La voiture annonce un blocage lié à l\'AdBlue : elle peut refuser de redémarrer.');
 if(g('31')!=null&&g('31')<100)A('moteur','warn',`Codes effacés il y a ${Math.round(g('31'))} km : un défaut peut ne pas être encore revenu.`);
 return o}
// État de chaque zone d'après une lecture. {zone:{s,why:[]}}. Une zone n'est « ok » que si son calculateur a vraiment répondu.
const RANK={none:0,ok:1,warn:2,bad:3},KD={conf:'confirmé',pend:'en attente',perm:'permanent'};
const kd=c=>(KD[c.k]||'lu')+(c.act===true?', actif':c.act===false&&c.k==='conf'?', mémorisé':'');
function states(R){
 const o={};for(const z in ZONES)o[z]={s:'none',why:[]};const up=(z,s,t)=>{if(RANK[s]>RANK[o[z].s])o[z].s=s;if(t)o[z].why.push(t)};
 if(R){for(const z in ZONES){const k=ZONES[z].obd;if(k==='moteur'&&R.read||k==='boite'&&R.ecus?.some(e=>e.role==='boite'&&(e.uds||e.obd||(e.obd===undefined&&e.sure))))up(z,'ok')}
  for(const e of R.ecus||[]){if(!['freins','habitacle'].includes(e.role))continue;const z=o[e.role],t=e.n+(e.sure?'':' (identité supposée)');
   if(e.uds&&!e.nb&&e.sure)up(e.role,'ok',t+' : a répondu, aucun défaut.');else if(e.uds&&!e.nb)z.why.push(t+" : a répondu sans défaut, mais son identité n'est pas confirmée. La zone reste donc « Non lu ».");else if(e.uds)z.why.push(t+' : a répondu, '+e.nb+' défaut'+(e.nb>1?'s':'')+'.');else z.why.push(t+' : présent, mais il ne donne pas ses défauts.')}
  for(const c of R.codes||[])up(zoneOf(c.c),c.k==='pend'||(DTC[c.c]||[])[1]===1||(c.act===false&&(DTC[c.c]||[])[1]!==3)?'warn':'bad',`${c.c}${c.f?'-'+c.f:''} (${kd(c)}) : ${DTC[c.c]?DTC[c.c][0]+'. '+DTC[c.c][2]:'code hors de la liste intégrée'}`);
  for(const c of R.codes||[]){const e=R.ecus?.find(e=>e.n===c.ecu&&e.role&&ZONES[e.role]?.obd);if(e&&zoneOf(c.c)!==e.role)o[e.role].why.push(`Ce calculateur signale ${c.c}, détaillé dans la zone « ${ZONES[zoneOf(c.c)].n} ».`)}
  if(R.mil)up('moteur','bad','Le calculateur demande le voyant moteur.');
  for(const a of assess(R.vals))up(a.z,a.s,a.t)}
 return{o,up}}
// Ce que chaque calculateur a répondu.
const ecuTxt=e=>e.n+(e.sure?'':e.role?' (identité supposée)':' (non identifié)')+(e.via==='roues'?' (reconnu à ses vitesses de roue)':'')+' : '+(e.uds?(e.nb?e.nb+' défaut'+(e.nb>1?'s':''):'a répondu, aucun défaut'):e.obd?'a répondu en OBD, '+(e.rep?'détail refusé':'sans détail'):e.uds===false?'présent, défauts non communiqués':'présent');
window.Diag={states,KD,kd,ecuTxt,DTC,URG,ZONES,ST,PID,zoneOf,assess};
})();
