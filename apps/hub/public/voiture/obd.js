// Dialogue ELM327 en lecture seule. Aucune commande d'effacement ou d'écriture vers la voiture.
(()=>{
const U=s=>s.length===4?`0000${s}-0000-1000-8000-00805f9b34fb`:s;
const VG='e7810a71-73ae-499d-8c15-faa9aef0c3f2',VC='bef8d6c9-9c21-4c9e-b632-bd58c1009f9f';
const SVC=[U('18f0'),VG,U('fff0'),U('ffe0'),U('fee7')];
const PAIRS=[[U('2af0'),U('2af1')],[VC,VC],[U('fff1'),U('fff2')],[U('ffe1'),U('ffe1')]];// [notification, écriture]
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Bluefy (iPhone) peut donner les identifiants en majuscules ou en forme courte.
const uu=u=>{u=String(u).toLowerCase().replace(/^0x/,'');return U(u.length===8?u.replace(/^0000/,''):u)};

// Adaptateur Bluetooth LE. L'iCar Pro 2S s'annonce « IOS-Vlink » : service 18F0, 2AF0 en notification, 2AF1 en écriture.
class Ble{
 async open(all){
  const o=all?{acceptAllDevices:true}:{filters:[...['IOS-Vlink','Vlink','vLink','VLINK','V-LINK','Vgate','VGATE','iCar','OBD'].map(namePrefix=>({namePrefix})),{services:[U('18f0')]}]};
  this.dev=await navigator.bluetooth.requestDevice({...o,optionalServices:SVC});this.name=this.dev.name||'Adaptateur OBD';
  this.dev.addEventListener('gattserverdisconnected',()=>this.onclose?.());
  const g=await this.dev.gatt.connect(),ch=[];
  let sv=[];try{sv=await g.getPrimaryServices()}catch(e){}
  // Certains navigateurs ne savent pas lister : on demande alors les services connus un par un.
  if(!sv.length)for(const u of SVC)try{sv.push(await g.getPrimaryService(u))}catch(e){}
  for(const s of sv)try{ch.push(...await s.getCharacteristics())}catch(e){}
  const can=(c,...p)=>c&&p.some(k=>c.properties[k]),by=u=>ch.find(c=>uu(c.uuid)===u);let rx,tx;
  for(const[a,b]of PAIRS)if(can(by(a),'notify','indicate')&&can(by(b),'write','writeWithoutResponse')){rx=by(a);tx=by(b);break}
  if(!rx){this.close();throw Error("Cet appareil n'a pas de canal OBD reconnu.")}
  this.tx=tx;const td=new TextDecoder;rx.addEventListener('characteristicvaluechanged',e=>this.ondata?.(td.decode(e.target.value)));await rx.startNotifications()}
 async send(s){const b=new TextEncoder().encode(s);for(let i=0;i<b.length;i+=20){const p=b.slice(i,i+20);const f=this.tx.properties.write?'writeValueWithResponse':'writeValueWithoutResponse';await this.tx[this.tx[f]?f:'writeValue'](p)}}
 close(){try{this.dev.gatt.disconnect()}catch(e){}}}

// Fausse voiture, pour essayer sans matériel.
class Sim{
 constructor(ext=true){this.name='Voiture simulée';this.sim=true;this.home=this.x=ext;this.h='';this.t0=Date.now()}
 async open(){}close(){}
 async send(s){const c=s.trim().toUpperCase();await wait(12);const r=this.rep(c);for(let i=0;i<r.length;i+=20)this.ondata?.(r.slice(i,i+20));this.ondata?.('\r\r>')}
 fr(id,hex){const n=hex.length/2;if(n<8)return id+n.toString(16).padStart(2,'0')+hex.padEnd(14,'A');const o=[id+(0x1000+n).toString(16)+hex.slice(0,12)];for(let i=12,k=1;i<hex.length;i+=14,k++)o.push(id+'2'+(k&15).toString(16)+hex.slice(i,i+14).padEnd(14,'A'));return o.join('\r')}
 rep(c){
  if(c==='ATZ'||c==='ATI')return'ELM327 v2.2';if(c==='ATRV')return'14.1V';if(c==='ATDPN')return this.home?'A7':'A6';if(/^AT[ST]P[67]$/.test(c)){this.x=c[4]==='7';this.h='';return'OK'}if(c.startsWith('ATSH')){this.h=c.slice(4).replace(/^(7DF|DB33F1)$/,'');return'OK'}if(c.startsWith('AT'))return'OK';
  const E=this.home?'18DAF158':'7E8',B=this.home?'18DAF15A':'7E9',P=this.home?this.fr('18DAF159',c==='0100'?'410018180001':c==='0101'?'410100040000':c==='0120'?'412080008001':c==='0140'?'414040000000':c==='03'?'4300':c==='07'?'4700':c==='0A'?'4A00':c==='0105'?'410554':c==='010C'?'410C0000':'')+'\r':'',t=(Date.now()-this.t0)/1000,x=(v,n=2)=>Math.round(v).toString(16).toUpperCase().padStart(n,'0');
  const Q='5902FF',M=['CRD','5902FF04010008'+'24630004'],G=['VGS','5902FF'],S=['SRS','5902FF'],I=['IC','5902FF'],ESP=['7EA','ESP9','5902FF'+'50012A08'+'C1210008'],N=['620','','7F1931'];
  const X=(this.home?this.x?{DA58F1:[E,'','7F1911'],DA59F1:['18DAF159','',Q],DA48F1:['18DAF148',...S],DA60F1:['18DAF160',...I]}:{'7E0':['7E8','',Q],'7E1':['7E9','',Q],'7E2':['7EA','',Q],'7E3':['7EB','',Q],'7E5':['7ED','',Q],'6A0':N}:this.x?{}:{'7E0':[E,...M],'7E1':[B,...G],'7E2':ESP,'623':['5A3',...S],'60A':['481',...I],'6A0':N})[this.h];
  if(!this.h&&this.x!==this.home)return'NO DATA';
  if(this.h){if(!X)return'NO DATA';const y=v=>this.fr(X[0],v);if(c==='3E00')return y('7E00');if(c==='22F111'&&this.h==='7E2')return y('62F111'+'31373739303030303030');{const m={'7E0':{2095:'7F',2030:'1C',2071:x(61000,4),'016F':'00'.repeat(16)+x(3050,4),2017:x(150,4),'016B':'00'.repeat(36)+x(85000,4)},'7E1':{'0230':'00'.repeat(11)+x(108)},'7E2':{2001:'0000'.repeat(4),2002:'00'.repeat(9)+x(12,4)+'00'+x(650,4)+'00'.repeat(6)},'7E5':{2005:x(139),'550F':'64',D50A:'00'},'60A':{'0001':x(170000,6)}}[this.h]?.[c.slice(2)];if(m&&c.startsWith('22'))return y('62'+c.slice(2)+m)}if(c==='22F197')return y(X[1]?'62F197'+[...X[1]].map(q=>q.charCodeAt(0).toString(16)).join(''):'7F2231');if(c.startsWith('1902'))return(X[2].length>14?y('7F1978')+'\r':'')+y(X[2]);return'NO DATA'}
  const V={'05':x(88+2*Math.sin(t/9)+40),'0C':x((830+30*Math.sin(t))*4,4),'0D':'00','0B':x(101),'0F':x(61),'10':x(1050+60*Math.sin(t),4),'04':x(56),'23':x(3050+40*Math.sin(t*2),4),'2C':x(60),'2F':x(140),'31':x(4200,4),'33':x(101),'42':x(14100+80*Math.sin(t),4),'46':x(46),'5C':x(131),'5E':x(14,4),'21':x(0,4),'7A':'01'+x(110,4)+'00000000','7F':'01'+x(9000000,8)+'0'.repeat(16),'85':'0400000000'+x(153)+'00000000','8B':'7100'+x(115)+x(540,4)+x(430,4),'A6':x(1700000,8)};
  const bits=b=>{let n=0;for(let i=1;i<=32;i++){const p=(b+i).toString(16).toUpperCase().padStart(2,'0');if(V[p]||p==='01'||(i===32&&b<0xA0))n+=2**(32-i)}return x(n,8)};
  if(c==='0100')return P+this.fr(E,'4100'+bits(0))+'\r'+this.fr(B,'410080000000');
  if(/^01[2468A]0$/.test(c))return(/^01[24]0$/.test(c)?P:'')+this.fr(E,'41'+c.slice(2)+bits(parseInt(c.slice(2),16)));
  if(c==='0101')return P+this.fr(E,'410101086A20');
  if(c.startsWith('01'))return V[c.slice(2)]?(/^01(05|0C)$/.test(c)?P:'')+this.fr(E,'41'+c.slice(2)+V[c.slice(2)]):'NO DATA';
  if(c==='03')return P+this.fr(E,'43010401')+'\r'+this.fr(B,'4300');
  if(c==='07')return P+this.fr(E,'47012463')+'\r'+this.fr(B,'4700');if(c==='0A')return P+this.fr(E,'4A00')+'\r'+this.fr(B,this.home?'4A01F00A':'4A00');
  if(c==='0902')return this.fr(E,'490201'+[...'SIMULATION0123456'].map(q=>x(q.charCodeAt(0))).join(''));
  if(c==='090A')return(this.home?this.fr('18DAF159','490A01'+[...'PCM\0-PowertrainCtrl'].map(q=>x(q.charCodeAt(0))).join(''))+'\r':'')+this.fr(E,'490A01'+[...'ECM\0-EngineControl\0\0'].map(q=>x(q.charCodeAt(0))).join(''))+'\r'+this.fr(B,'490A01'+[...'TCM\0-TransmisCtrl\0\0\0'].map(q=>x(q.charCodeAt(0))).join(''));
  if(c==='020200')return this.fr(E,'4202000401');if(/^02(04|05|0C|0D)00$/.test(c))return this.fr(E,'42'+c.slice(2,4)+'00'+({'04':'70','05':'7D','0C':'1F40','0D':'52'})[c.slice(2,4)]);
  return'NO DATA'}}

const dtc=(a,b)=>'PCBU'[a>>6]+((a>>4)&3)+(a&15).toString(16).toUpperCase()+b.toString(16).toUpperCase().padStart(2,'0');
// Trames CAN avec en-têtes -> {idCalculateur:[messages]}, un message étant un tableau d'octets.
function frames(txt,ext){
 const out={},cur={},n=ext?8:3;
 for(const l0 of txt.split(/[\r\n]+/)){const l=l0.replace(/\s/g,'').toUpperCase();if(!/^[0-9A-F]+$/.test(l)||l.length<n+4||(l.length-n)%2)continue;
  const id=l.slice(0,n),d=l.slice(n).match(/../g).map(h=>parseInt(h,16)),t=d[0]>>4,m=out[id]??=[];
  if(t===0){const k=d[0]&15;if(k&&d.length>k)m.push(d.slice(1,1+k))}
  else if(t===1)cur[id]={n:(d[0]&15)*256+d[1],s:1,b:d.slice(2)};
  else if(t===2&&cur[id]){const c=cur[id];if((d[0]&15)!==c.s){delete cur[id];continue}c.s=(c.s+1)&15;c.b.push(...d.slice(1));if(c.b.length>=c.n){m.push(c.b.slice(0,c.n));delete cur[id]}}}
 return out}

// Identité d'un calculateur d'après son nom interne. role : zone de la voiture qu'il couvre.
const who=t=>/(^|[^A-Z])(ESP|ABS|ABR|EBS|IBS)/i.test(t)?['ESP et ABS','freins']:/(^|[^A-Z])(SRS|ORC|AIRBAG|ACSM)/i.test(t)?['Airbags','habitacle']:/(^|[^A-Z])(IC|KOMBI)([^A-Z]|$)/i.test(t)?['Combiné','reseau']:/(^|[^A-Z])(TCM|TRANS|EGS|VGS|TCU)/i.test(t)?['Boîte automatique','boite']:/(^|[^A-Z])(ECM|ENGINE|CRD|CDI)/i.test(t)?['Moteur','moteur']:/(^|[^A-Z])(PCM|POWERTRAIN)/i.test(t)?['Gestion motopropulseur','moteur']:null;
// Rôles usuels des adresses 11 bits standard. Suppositions, tant qu'un nom ne les confirme pas.
const STD={'7E8':['Moteur','moteur'],'7E9':['Boîte automatique','boite'],'7EA':['ESP et ABS','freins']};
const hx=n=>n.toString(16).toUpperCase();
class Obd{
 constructor(link,log){this.l=link;this.log=log||(()=>{});this.buf='';this.q=Promise.resolve();link.ondata=s=>{this.buf+=s.replace(/\0/g,'');if(this.buf.includes('>'))this.done?.()}}
 cmd(c,ms=6000){const p=this.q.then(()=>new Promise((ok,ko)=>{
   if(this.dead)return ko(Error('Connexion perdue.'));this.buf='';const T=setTimeout(()=>{this.done=this.fail=null;this.dead=true;this.l.close();ko(Error("L'adaptateur ne répond plus. Débranche-le, rebranche-le, puis reconnecte-toi."))},ms),end=f=>x=>{clearTimeout(T);this.done=this.fail=null;f(x)};
   this.fail=end(ko);this.done=()=>{const r=this.buf.split('>')[0].trim();this.log(c,/^(0902|22F1(90|8C))/.test(c)?'(masqué)':r);end(ok)(r)};this.l.send(c+'\r').catch(this.fail)}));this.q=p.catch(()=>{});return p}
 lost(){this.dead=true;this.fail?.(Error('Connexion perdue.'))}
 async init(){
  await this.cmd('ATZ',8000);for(const c of['ATE0','ATL0','ATS0','ATH1','ATCAF1','ATAT1','ATST64','ATSP0'])await this.cmd(c);
  this.volt=parseFloat(await this.cmd('ATRV'))||null;
  const r=await this.cmd('0100',20000);if(!/4100/.test(r))throw Error(/UNABLE|NO DATA|ERROR|STOPPED/.test(r)?"La voiture ne répond pas. Mets le contact et vérifie que l'adaptateur est bien enfoncé.":'Réponse inattendue : '+r.slice(0,60));
  const n=(await this.cmd('ATDPN')).replace('A','').trim();this.home=this.ext=n==='7'||n==='9';this.pn=n;if(!'6789'.includes(n))throw Error('Protocole non pris en charge : '+n);
  this.ids=Object.keys(frames(r,this.ext));this.eng=this.ids.find(i=>i==='7E8'||i.endsWith('10'))||this.ids[0]}
 async ask(c,ms){const r=await this.cmd(c,ms);return frames(r,this.ext)}
 // Première réponse positive, calculateur moteur d'abord.
 pick(f,h){const n=h.match(/../g).map(x=>parseInt(x,16));for(const id of[this.eng,...Object.keys(f)])for(const m of f[id]||[])if(n.every((b,i)=>m[i]===b))return m.slice(n.length);return null}
 async supported(){const s=new Set;for(let b=0;b<=0xA0;b+=32){const h=hx(b).padStart(2,'0'),f=await this.ask('01'+h);let more=false;for(const id in f)for(const x of f[id])if(x[0]===0x41&&x[1]===b){const m=x.slice(2);for(let i=0;i<32;i++)if(m[i>>3]>>(7-i%8)&1){s.add(hx(b+i+1).padStart(2,'0'));if(i===31)more=true}}if(!more)break}return[...s]}
 async pid(p){const q=p.slice(0,2),f=await this.ask('01'+q),d=Diag.PID[p];let m=null;
  // Plusieurs calculateurs peuvent répondre : on garde le premier qui fournit vraiment la valeur, moteur d'abord.
  for(const id of[this.eng,...Object.keys(f)])for(const x of f[id]||[])if(d&&!m&&x[0]===0x41&&x[1]===parseInt(q,16)&&x.length>2){const v=d[3](x.slice(2));if(v!=null&&isFinite(v))m=x.slice(2)};if(!m||!m.length||!d)return null;const v=d[3](m);return v==null||!isFinite(v)?null:v}
 async scan(step){
  const R={app:'carnet-classe-a',v:1,at:Date.now(),src:'ble',sim:!!this.l.sim,codes:[],ecus:[],vals:{},mon:[],miss:[]},codes=new Map(),rk={conf:3,perm:2,pend:1};
  const put=(c,k,ecu)=>{const o=codes.get(c);if(!o||rk[k]>rk[o.k])codes.set(c,{...o,c,k,ecu})};
  const safe=async(n,f)=>{step(n);try{return await f()}catch(e){if(this.dead)throw e;R.miss.push(n)}};
  await safe('Calculateurs présents',async()=>{const f=await this.ask('090A');R.ecus=[...new Set([...this.ids,...Object.keys(f)])].map(id=>{const m=(f[id]||[]).find(m=>m[0]===0x49),t=m?String.fromCharCode(...m.slice(3).filter(b=>b>31&&b<127)):'',w=who(t),g=w||STD[id]||(id==='18DAF110'?STD['7E8']:id==='18DAF118'?STD['7E9']:null);return{id,n:g?g[0]:t||'Calculateur '+id,t,role:g?g[1]:'',sure:!!w}});
   // Le calculateur moteur est l'ECM s'il s'annonce, sinon le premier de rôle moteur.
   const g=R.ecus.find(e=>e.n==='Moteur')||R.ecus.find(e=>e.role==='moteur');if(g)this.eng=g.id});
  const en=id=>R.ecus.find(e=>e.id===id)?.n||id;
  await safe('Voyant et tests antipollution',async()=>{const f=await this.ask('0101'),T=new Map;let ok=0;R.mil=false;R.nb=0;const add=(n,done)=>T.set(n,(T.get(n)??true)&&done);
   for(const id in f)for(const x of f[id]){if(x[0]!==0x41||x[1]!==1||x.length<6)continue;const m=x.slice(2);ok=1;if(m[0]&128)R.mil=true;R.nb+=m[0]&127;
    const N=m[1]&8?['Catalyseur','Système NOx / AdBlue',,'Pression du turbo',,"Sondes d'échappement",'Filtre à particules','EGR']:['Catalyseur','Catalyseur chauffé','Évaporation','Air secondaire',,'Sonde lambda','Chauffage de sonde','EGR'];
    ['Ratés de combustion',"Circuit d'injection",'Composants'].forEach((n,i)=>{if(m[1]>>i&1)add(n,!(m[1]>>(i+4)&1))});N.forEach((n,i)=>{if(m[2]>>i&1)add(n,!(m[3]>>i&1))})}
   if(!ok)throw 0;R.mon=[...T].map(([n,ok])=>({n,ok}))});
  for(const[c,k,n]of[['03','conf','Codes confirmés'],['07','pend','Codes en attente'],['0A','perm','Codes permanents']])await safe(n,async()=>{const f=await this.ask(c,10000),s=parseInt(c,16)+0x40;let ok=0;for(const id in f)for(const m of f[id])if(m[0]===s){ok=1;if(c==='03'){const e=R.ecus.find(e=>e.id===id);if(e)e.obd=true;if(id===this.eng)R.read=1}for(let i=2;i+1<m.length;i+=2)if(m[i]||m[i+1])put(dtc(m[i],m[i+1]),k,en(id))}if(!ok&&c!=='0A')throw 0});
  // Lecture UDS détaillée (service 19 02), en session normale : calculateurs présents, puis adresses 11 bits 7E0 à 7E7.
  this.v0=await this.pid('0D').catch(()=>null);
  await safe('Lecture détaillée des calculateurs',async()=>{const say=q=>step('Lecture détaillée des calculateurs, '+q);try{
   if(this.home){for(const e of[...R.ecus])if(/^18DAF1/.test(e.id)){const a=e.id.slice(6);say(a);await this.uds(R,codes,'DA'+a+'F1',e.id)}await this.bus(false)}
   for(let q=0x7E0;q<0x7E8;q++){say(hx(q));await this.uds(R,codes,hx(q),hx(q+8))}}finally{await this.rest()}});
  R.codes=[...codes.values()];R.v=1;
  let sup=[];await safe('Mesures disponibles',async()=>{sup=await this.supported()});this.sup=Object.keys(Diag.PID).filter(p=>sup.includes(p.slice(0,2)));
  for(const p of this.sup)await safe(Diag.PID[p][0],async()=>{const v=await this.pid(p);if(v!=null)R.vals[p]={v:+v.toFixed(3)}});
  if(R.vals['42']==null&&this.volt)R.vals['42']={v:this.volt};
  if(R.codes.some(c=>c.k==='conf'))await safe('Conditions du défaut',async()=>{const m=this.pick(await this.ask('020200'),'420200');if(m&&(m[0]||m[1])){R.freeze={c:dtc(m[0],m[1]),vals:{}};for(const p of['04','05','0C','0D']){const d=this.pick(await this.ask('02'+p+'00'),'42'+p+'00');if(d)R.freeze.vals[p]={v:+Diag.PID[p][3](d).toFixed(1)}}}});
  await safe('Numéro de châssis',async()=>{const m=this.pick(await this.ask('0902',10000),'4902');if(m)this.vin=String.fromCharCode(...m.slice(1).filter(b=>b>31&&b<127))});
  return R}
 // Lit un calculateur précis : défauts (19 02), puis nom interne (22 F1 97). N'ouvre aucune session, n'écrit rien.
 async uds(R,codes,req,res){
  await this.cmd('ATSH'+req);await this.cmd('ATCRA'+res);if(!/^7E[0-7]$/.test(req)){for(const c of['ATFCSH'+req,'ATFCSD300000','ATFCSM1'])await this.cmd(c)}await this.cmd('ATSTFF');
  let ms=[],ok,nrc;for(const c of['19020D','1902FF']){ms=(await this.ask(c,15000))[res]||[];ok=ms.find(m=>m[0]===0x59&&m[1]===2);if(ok||!ms.length)break;nrc=ms.find(m=>m[0]===0x7F&&m[2]!==0x78)?.[2]}
  let e=R.ecus.find(e=>e.id===res);if(!ms.length&&!e)return null;
  // Identifiants lisibles (service 22) : nom, références de pièce et de logiciel. Ni châssis, ni numéro de série.
  const did={};let t='';if(ms.length)for(const d of['F197','F18A','F187','F111','F121','F100','F154',...(res==='7EA'?['2001','2002']:res==='481'?['0001']:[])]){const m=((await this.ask('22'+d,8000))[res]||[]).find(m=>m[0]===0x62&&m[1]===parseInt(d.slice(0,2),16)&&m[2]===parseInt(d.slice(2),16));if(!m)continue;const b=m.slice(3,43);did[d]=b.map(x=>hx(x).padStart(2,'0')).join('');if(d==='F197')t=String.fromCharCode(...b.filter(x=>x>31&&x<127)).trim()}
  const w=who(t);
  // Données propres à Mercedes (mb.js), regroupées par identifiant.
  if(ms.length)await this.mb(R,res);
  // 7E2 porte l'ESP sur d'autres Mercedes proches : simple supposition tant que le nom ne le confirme pas.
  if(!e&&t&&R.ecus.some(x=>x.t===t))return null;// même calculateur, déjà lu sur l'autre format d'adresse
  if(!e){const g=STD[res];e={id:res,n:g?g[0]:'Calculateur '+res,role:g?g[1]:'',sure:false};R.ecus.push(e)}
  if(Object.keys(did).length)e.did=did;if(nrc!=null&&!ok)e.nrc=hx(nrc).padStart(2,'0');e.rep=!!ms.length;
  if(t&&!e.t)e.t=t;if(w&&!e.sure){e.n=w[0];e.role=w[1];e.sure=true}
  // Sur la W177, l'ESP publie les quatre vitesses de roue ici : quatre valeurs cohérentes avec la vitesse confirment son identité.
  if(res==='7EA'&&!e.sure){const v=R.mb?.filter(m=>m.id==='7EA'&&m.did==='2001')||[],k=R.vals['0D']?.v??this.v0;if(v.length===4&&k!=null&&v.every(m=>Math.abs(m.v-k)<3)){e.n='ESP et ABS';e.role='freins';e.sure=true;e.via='roues'}}
  e.uds=!!ok;e.nb=0;if(ok)for(let i=3;i+3<ok.length;i+=4){const f=ok[i+3];if(!(f&13))continue;e.nb++;const c=dtc(ok[i],ok[i+1]),k=f&8?'conf':f&4?'pend':'conf',o=codes.get(c);if(!o||k==='conf'&&o.k==='pend'||!o.f)codes.set(c,{c,k:o?.k==='perm'||o?.k==='conf'?o.k:k,ecu:o?.ecu||e.n,f:hx(ok[i+2]).padStart(2,'0'),st:f,act:!!(f&1)})}
  return e}
 async mb(R,res){
  const L=window.MB?.T.filter(m=>m.id===res)||[];for(const d of new Set(L.map(m=>m.did))){const b=(await this.rd(res,d));if(!b)continue;
   for(const m of L)if(m.did===d&&b.length>=m.len){const v=m.f(b);if(v==null||!isFinite(v))continue;R.mb??=[];R.mb=R.mb.filter(x=>!(x.id===res&&x.n===m.n));R.mb.push({id:res,did:d,n:m.n,u:m.u,v:+v.toFixed(2)})}}}
 // Une donnée du service 22, sans l'en-tête de réponse.
 async rd(res,d){const m=((await this.ask('22'+d,8000))[res]||[]).find(m=>m[0]===0x62&&m[1]===parseInt(d.slice(0,2),16)&&m[2]===parseInt(d.slice(2),16));return m?m.slice(3):null}
 async still(){const rpm=await this.pid('0C'),v=await this.pid('0D');if(rpm==null||v==null)throw Error("Je ne peux pas vérifier que la voiture est à l'arrêt. Recherche annulée.");if(rpm>0||v>0)throw Error('Coupe le moteur et laisse seulement le contact, puis relance la recherche.')}
 // Exploration : lit les identifiants F100 à F1FF de chaque calculateur 11 bits. Châssis et numéros de série exclus.
 async explore(R,step){
  await this.still();this.halt=false;const X={},ids=R.ecus.map(e=>e.id).filter(i=>/^7E[8-F]$/.test(i)),tot=ids.length*256;let n=0,i=0;if(!ids.length)throw Error("Aucun calculateur ne se prête à l'exploration. Fais d'abord le test rapide.");
  try{await this.bus(false);for(const id of ids){if(this.halt)break;await this.cmd('ATSH'+hx(parseInt(id,16)-8));await this.cmd('ATCRA'+id);await this.cmd('ATAT1');await this.cmd('ATST32');
    for(let q=0;q<256&&!this.halt;q++){if(i++%8===0)step(`Exploration, ${Math.round(i/tot*100)} %, ${n} donnée${n>1?'s':''} trouvée${n>1?'s':''}`,i/tot);const d='F1'+hx(q).padStart(2,'0');if(window.MB.PRIV.includes(d))continue;const b=await this.rd(id,d);if(!b)continue;
     const t=String.fromCharCode(...b);if(/[A-HJ-NPR-Z0-9]{17}/.test(t)||this.vin&&t.includes(this.vin.slice(-6)))continue;(X[id]??={})[d]=b.slice(0,64).map(x=>hx(x).padStart(2,'0')).join('');n++}}}finally{await this.rest()}
  return{n,full:!this.halt,X}}
 // Passe en CAN 29 bits (true) ou 11 bits (false), même vitesse. ATTP ne change pas le protocole mémorisé par l'adaptateur.
 async bus(ext){if(this.ext===ext)return;const p=ext===this.home?this.pn:({'6':'7','7':'6','8':'9','9':'8'})[this.pn];if(/\?/.test(await this.cmd('ATTP'+p)))throw Error('Changement de protocole refusé.');this.ext=ext}
 async rest(){if(this.dead)return;await this.bus(this.home);for(const c of['ATCRA','ATAR','ATFCSM0',this.home?'ATSHDB33F1':'ATSH7DF','ATAT1','ATST64'])await this.cmd(c)}
 // Recherche des autres calculateurs : simple « présence du testeur » (3E 00) à chaque adresse, puis lecture de ceux qui répondent.
 async wide(R,step){
  await this.still();
  this.halt=false;const codes=new Map(R.codes.map(c=>[c.c,c])),L=[];let n=0,i=0,part=false;
  // Adresse -> [en-tête de requête, réponse attendue]. Les calculateurs déjà lus sont sautés.
  const range=(a,b,f)=>{const o=[];for(let q=a;q<b;q++){const x=f(q);if(!R.ecus.some(e=>e.id===x[1]&&e.uds!==undefined))o.push(x)}return o},h2=q=>hx(q).padStart(2,'0');
  if(this.home)L.push([true,range(0,0xF1,q=>['DA'+h2(q)+'F1','18DAF1'+h2(q)])]);
  L.push([false,[...range(0x600,0x700,q=>[hx(q),hx(q-0x80)]),...range(0x700,0x7DF,q=>[hx(q),hx(q+8)])]]);
  const tot=L.reduce((s,l)=>s+l[1].length,0);
  try{for(const[ext,Q]of L){if(this.halt)break;const hit=[];let open=true;try{await this.bus(ext)}catch(e){if(this.dead)throw e;part=true;continue}await this.cmd('ATAT0');await this.cmd('ATST19');
    const all=async()=>{await this.cmd('ATCF'+(ext?'00000000':'000'));await this.cmd('ATCM'+(ext?'00000000':'000'))};await all();
    for(const[q,g]of Q){if(this.halt)break;if(i++%8===0)step(`Recherche des calculateurs, ${Math.round(i/tot*100)} %, ${n} trouvé${n>1?'s':''}`);
     await this.cmd('ATSH'+q);if(!open)await this.cmd('ATCRA'+g);let t=await this.cmd('3E00');
     if(open&&/BUFFER FULL/.test(t)){open=false;await this.cmd('ATCRA'+g);t=await this.cmd('3E00')}
     const f=frames(t,ext);for(const id in f)if(!R.ecus.some(e=>e.id===id&&e.uds!==undefined)&&!hit.some(h=>h[1]===id)&&f[id].some(m=>m[0]===0x7E||(m[0]===0x7F&&m[1]===0x3E))){hit.push([q,id]);n++}}
    await this.cmd('ATAT1');for(const[q,id]of hit){if(this.halt)break;step('Lecture du calculateur '+id);await this.uds(R,codes,q,id)}}
  }finally{await this.rest()}
  R.codes=[...codes.values()];R.wide={n,full:!this.halt&&!part};R.at=Date.now();return R}}
window.OBD={who,Ble,Sim,Obd,frames,dtc};
})();
