// Maquette 3D schématique d'une compacte cinq portes aux proportions de la Classe A (L 4,42 m, empattement 2,73 m).
// Maquette(conteneur, {zones, pieces, onZone, onPiece}) -> {set, focus(zone, pièce), explode, xray, paint, zoom, turn, draw}
(()=>{
const COL={bad:0xe8251a,warn:0xf2a31b,ok:0x2fae7a,none:0x8a959e};
const lerp=(T,x)=>{if(x<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(x<=T[i][0]){const[a,p]=T[i-1],[b,q]=T[i],t=(x-a)/(b-a),pr=T[i-2]||T[i-1],nx=T[i+1]||T[i],m0=(q-pr[1])/((b-pr[0])||1)*(b-a),m1=(nx[1]-p)/((nx[0]-a)||1)*(b-a);const t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*p+(t3-2*t2+t)*m0+(3*t2-2*t3)*q+(t3-t2)*m1}return T.at(-1)[1]};
const XF=-1.35,XR=1.38,RW=.335,RA=.395;
const BELT=[[-2.21,.69],[-2.14,.77],[-1.95,.84],[-1.45,.92],[-.95,.97],[0,.985],[1,1.02],[1.7,1.05],[2.08,1.04],[2.21,.93]];
const WID=[[-2.21,.6],[-2.14,.74],[-1.95,.84],[-1.4,.89],[0,.9],[1.4,.9],[1.9,.865],[2.13,.79],[2.21,.7]];
const LOW=[[-2.21,.3],[-2.1,.22],[-1,.2],[1,.21],[2,.27],[2.21,.36]];
const ROOF=[[-.98,.955],[-.6,1.165],[-.2,1.345],[.15,1.42],[.6,1.44],[1.2,1.415],[1.65,1.345],[1.85,1.25],[2.1,1.03]];
const bottom=x=>{let y=lerp(LOW,x);for(const c of[XF,XR]){const d=Math.abs(x-c);if(d<RA)y=Math.max(y,RW-.01+Math.sqrt(RA*RA-d*d))}return y};
// Section : v de 0 (dessous, au centre) à 1 (dessus, au centre), côté z positif.
const sect=(P,v)=>{const n=P.length-1,f=Math.min(n-1e-6,v*n),i=Math.floor(f),t=f-i,g=k=>P[Math.max(0,Math.min(n,k))],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return[0,1].map(k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t))};
const body=(x,v)=>{const y=bottom(x),t=lerp(BELT,x),w=lerp(WID,x),h=t-y;return sect([[0,y],[w*.6,y],[w*.955,y+.01],[w*.995,y+h*.28],[w,y+h*.55],[w*.975,y+h*.82],[w*.9,t-.015],[w*.6,t+.012],[0,t+.025]],v)};
const cabin=(x,v)=>{const t=lerp(BELT,x)-.03,r=Math.max(t+.004,lerp(ROOF,x)),h=r-t,wb=lerp(WID,x)*.925,k=Math.min(1,h/.42),wr=wb-.2*k;return sect([[wb,t],[wb-.035*k,t+h*.35],[wb-.095*k,t+h*.7],[wr,t+h*.93],[wr*.75,r-.012*k],[0,r]],v)};

window.Maquette=(box,opt={})=>{
 const T=window.THREE;let R;try{R=new T.WebGLRenderer({antialias:true,alpha:true})}catch(e){return null}
 const S=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,60),car=new T.Group();S.add(car);
 R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
 R.domElement.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';box.append(R.domElement);
 // Studio : panneaux lumineux reflétés par la peinture.
 {const E=new T.Scene();E.background=new T.Color(0x5d6870);const pan=(x,y,z,a,b,i)=>{const m=new T.Mesh(new T.PlaneGeometry(a,b),new T.MeshBasicMaterial({color:new T.Color(i,i,i),side:2}));m.position.set(x,y,z);m.lookAt(0,0,0);E.add(m)};
  pan(0,8,0,9,3,7);pan(-3,3.5,8,9,1.6,4);pan(3,3.5,-8,9,1.6,3);pan(-9,2.5,0,4,2,2.4);pan(9,2.5,0,4,2,1.8);
  const g=new T.PMREMGenerator(R);S.environment=g.fromScene(E,.03).texture;g.dispose()}
 const sun=new T.DirectionalLight(0xffffff,1.5);sun.position.set(-3,6,4);S.add(sun);
 const M=(c,r=.5,m=0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
 const paint=new T.MeshPhysicalMaterial({color:0xaeb6bd,metalness:.55,roughness:.34,clearcoat:1,clearcoatRoughness:.06,side:2});
 const glass=new T.MeshPhysicalMaterial({color:0x0c1013,metalness:.2,roughness:.05,clearcoat:1,side:2});
 const black=M(0x0d0f11,.55,.1,{side:2}),gap=M(0x15181a,.9,0,{side:2}),chrome=M(0xdfe5e9,.18,1,{side:2}),lamp=M(0xf4f8fb,.12,.3,{emissive:0x9fb4c4,emissiveIntensity:.5,side:2}),tail=M(0xa8140d,.2,.1,{emissive:0x7a0b06,emissiveIntensity:.6,side:2}),rub=M(0x121416,.85),rim=M(0xb9c1c7,.28,.9);
  const loft=(f,us,vs,mats,pick,off=0)=>{// f(x,v)->[z,y], des deux côtés
  const g=new T.BufferGeometry(),p=[],ix=mats.map(()=>[]),nv=vs.length;
  for(const s of[1,-1])for(const u of us)for(const v0 of vs){const v=typeof v0==='function'?v0(u):v0,[z,y]=f(u,v);let dz=0,dy=0;if(off){const a=f(u,Math.max(0,v-.01)),b=f(u,Math.min(1,v+.01)),L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;dz=(b[1]-a[1])/L*off;dy=-(b[0]-a[0])/L*off}p.push(u,y+dy,s*(z+dz))}
  for(let k=0;k<2;k++)for(let i=0;i<us.length-1;i++)for(let j=0;j<nv-1;j++){const a=(k*us.length+i)*nv+j,b=a+nv,q=ix[pick?pick((us[i]+us[i+1])/2,(vs[j]+vs[j+1])/2):0];k?q.push(a,a+1,b,b,a+1,b+1):q.push(a,b,a+1,b,b+1,a+1)}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));const all=[];ix.forEach((q,i)=>{g.addGroup(all.length,q.length,i);for(const n of q)all.push(n)});g.setIndex(all);g.computeVertexNormals();
  const m=new T.Mesh(g,mats);car.add(m);return m};
 const rng=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
 loft(body,rng(-2.21,2.21,260),rng(0,1,56),[paint,black],(x,v)=>v<.27?1:0);
 loft(cabin,rng(-.98,2.1,150),rng(0,1,40),[paint,glass],(x,v)=>{
  if(v>.72)return x<-.2||x>1.68?1:0;               // pare-brise et lunette
  if(v>.55||x<-.62||x>1.5||(x>.4&&x<.47)||(x>1.27&&x<1.31))return 0; // montants
  return v>.04?1:0});
 // Nez et poupe : faces fermées, calandre, plaques.
 const cap=(x0,dir)=>{const n=44,K=14,g=new T.BufferGeometry(),p=[],ix=[],ring=[];for(let i=0;i<=n;i++)ring.push(body(x0,i/n));const pts=[...ring,...ring.slice(1,-1).reverse().map(([z,y])=>[-z,y])],N=pts.length,yc=(ring[0][1]+ring[n][1])/2;
  for(let k=0;k<=K;k++){const t=1-k/K;for(const[z,y]of pts)p.push(x0+dir*.055*(1-t**4),yc+(y-yc)*t,z*t)}
  for(let k=0;k<K;k++)for(let i=0;i<N;i++){const a=k*N+i,b=k*N+(i+1)%N;dir>0?ix.push(a,b,a+N,b,b+N,a+N):ix.push(a,a+N,b,b,a+N,b+N)}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const q=new T.Mesh(g,paint);car.add(q)};
 cap(-2.21,-1);cap(2.21,1);
 const poly=(pts,x,m,t=.012)=>{const s=new T.Shape(pts.map(p=>new T.Vector2(...p))),q=new T.Mesh(new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false}),m);q.rotation.y=-Math.PI/2;q.position.x=x;car.add(q);return q};
 poly([[-.36,.6],[.36,.6],[.47,.44],[.4,.4],[-.4,.4],[-.47,.44]],-2.205,black,.064);
 for(const y of[.45,.55])poly([[-.42,y],[.42,y],[.42,y+.012],[-.42,y+.012]],-2.262,chrome,.014);
 {const r=new T.Mesh(new T.TorusGeometry(.075,.011,10,40),chrome);r.rotation.y=Math.PI/2;r.position.set(-2.278,.5,0);car.add(r)}
 poly([[-.55,.36],[.55,.36],[.48,.3],[-.48,.3]],-2.205,black,.058);
 poly([[-.26,.62],[.26,.62],[.26,.51],[-.26,.51]],2.274,M(0xe9edf0,.6),.02);
 for(const s of[1,-1])poly([[s*.66,.9],[s*.36,.87],[s*.38,.8],[s*.69,.79]],2.262,tail,.05);
 poly([[-.52,.42],[.52,.42],[.45,.37],[-.45,.37]],2.262,black,.05);
 // Phares, feux, lignes de portes, poignées : bandes posées sur la caisse.
 const strip=(x0,x1,a,b,m,off=.006,n=24)=>{const g=loft(body,rng(x0,x1,n),[a,x=>(a(x)+b(x))/2,b],[m],null,off);return g};
 strip(-2.17,-1.72,x=>.66+.03*(x+2.17),x=>.785-.12*(x+2.17),lamp);
 strip(-2.17,-1.74,x=>.79-.12*(x+2.17),x=>.803-.12*(x+2.17),black,.007);
 strip(1.78,2.17,x=>.68-.06*(x-1.78),x=>.755+.07*(x-1.78),tail);
 const vline=(x,a,b)=>loft(body,[x-.004,x+.004],rng(a,b,20),[gap],null,.002);
 vline(-.72,.3,.82);vline(.43,.27,.82);vline(1.02,.45,.82);vline(-.98,.55,.8);
 loft(body,rng(-.72,1.0,60),[.292,.298],[gap],null,.002);loft(body,rng(-1.9,-.98,40),[.8,.806],[gap],null,.002);
 for(const x of[.18,.84])loft(body,rng(x,x+.19,6),[.665,.685],[chrome],null,.02);
 loft(cabin,rng(-.62,1.55,60),[.02,.045],[chrome],null,.006);
 for(const s of[1,-1]){const m=new T.Mesh(new T.SphereGeometry(.1,24,16),paint);m.scale.set(.75,.62,1.05);m.position.set(-.55,1.02,s*.96);car.add(m)}
 {const sp=new T.Mesh(new T.BoxGeometry(.2,.018,1.12),paint);sp.position.set(1.72,1.325,0);sp.rotation.z=-.16;car.add(sp)}

 for(const x of[XF,XR])for(const s of[1,-1]){const H=Math.PI/2,w=new T.Group();w.position.set(x,RW,s*.79);car.add(w);
  const ri=new T.Mesh(new T.TorusGeometry(.225,.013,10,56),rim);ri.position.z=s*.09;w.add(ri);
  for(let i=0;i<5;i++)for(const d of[-.09,.09]){const sp=new T.Mesh(new T.BoxGeometry(.2,.022,.022),rim),a=i*2*Math.PI/5+d*1.6;sp.position.set(Math.cos(a)*.12,Math.sin(a)*.12,s*.082);sp.rotation.z=a+d;w.add(sp)}
  const hb=new T.Mesh(new T.CylinderGeometry(.045,.045,.03,28),rim);hb.rotation.x=H;hb.position.z=s*.085;w.add(hb)}
 // Matières réelles, visibles quand une pièce est vue de près.
 const vis=(c,o,r=.3,m=0)=>M(c,r,m,{transparent:true,opacity:o,depthWrite:false,side:2});
 const N={st:M(0xb9c0c6,.28,.95),al:M(0xd3d8dc,.42,.75,{side:2}),fe:M(0x757c82,.55,.65,{side:2}),rb:M(0x24282b,.88,0,{side:2}),pl:M(0x3a4147,.6,.1,{side:2}),cu:M(0xc17a3a,.35,.85),ce:M(0xd0b58c,.85,0),pa:M(0xe8dfc8,.9,0,{side:2}),pcb:M(0x2c7a50,.6,.1),rd:M(0xc22a1f,.45,.2),yl:M(0xe9c23c,.5,.1),wh:M(0xeceff1,.8),
  gl:vis(0xb4bec6,.2),oil:vis(0xd9982a,.75,.15),eau:vis(0x3d8fe0,.65,.1),gz:vis(0xe7c964,.6,.1),ad:vis(0x86cdf0,.65,.1),rub,lamp,tail};
 {const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#d9c19a';x.fillRect(0,0,256,256);for(let i=0;i<16;i++)for(let j=0;j<16;j++){x.fillStyle=(i+j)%2?'#2a2320':'#b89c72';x.fillRect(i*16+2,j*16+2,12,12)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;N.nid=M(0xffffff,.9,0,{map:t})}
 for(const k in N)if(N[k]!==lamp&&N[k]!==tail)N[k].envMapIntensity=1.7;
 const H=Math.PI/2,B=(a,b,c)=>new T.BoxGeometry(a,b,c),C=(r,h,n=32,r2=r)=>new T.CylinderGeometry(r2,r,h,n),SP=(r,n=20)=>new T.SphereGeometry(r,n,n*.7|0),TO=(r,t,a=2*Math.PI)=>new T.TorusGeometry(r,t,12,44,a);
 const at=(g,p=[0,0,0],r=[0,0,0])=>g.clone().applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...r)).setPosition(...p));
 // Plusieurs volumes fixes réunis en un seul.
 const mix=L=>{const p=[],n=[],u=[];for(const g0 of L){const g=g0.index?g0.toNonIndexed():g0;p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);u.push(...g.attributes.uv.array)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));return g};
 const times=(n,f)=>mix(Array.from({length:n},(_,i)=>f(i,i/n*2*Math.PI)));
 const tube=(pts,r,n=70)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),n,r,10);
 const helix=(r,h,t,w)=>tube(Array.from({length:t*12+1},(_,i)=>[r*Math.cos(i/12*2*Math.PI),h*i/(t*12),r*Math.sin(i/12*2*Math.PI)]),w,t*26);
 const ext=(s,d)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:32}).translate(0,0,-d/2);
 const star=(r1,r2,n)=>{const s=new T.Shape();for(let i=0;i<n*2;i++){const a=i/n*Math.PI,r=i%2?r1:r2;s[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))}s.closePath();return s};
 const gear=(r,n,d,hole=r*.3)=>{const s=new T.Shape();for(let i=0;i<n;i++)for(const[k,q]of[[0,r*.9],[.25,r],[.5,r],[.75,r*.9]]){const a=(i+k)/n*2*Math.PI;s[i||k?'lineTo':'moveTo'](q*Math.cos(a),q*Math.sin(a))}s.closePath();s.holes.push(new T.Path().absarc(0,0,hole,0,2*Math.PI,true));return ext(s,d)};
 const ring=(r1,r2,d)=>{const s=new T.Shape().absarc(0,0,r2,0,2*Math.PI);s.holes.push(new T.Path().absarc(0,0,r1,0,2*Math.PI,true));return ext(s,d)};
 const sector=(r1,r2,a,b,d)=>{const s=new T.Shape();s.absarc(0,0,r2,a,b,false);s.absarc(0,0,r1,b,a,true);s.closePath();return ext(s,d)};
 // Courroie autour de poulies [x,y,r] : enveloppe convexe.
 const hull=(L,o)=>{const p=[];for(const[x,y,r]of L)for(let i=0;i<48;i++)p.push([x+(r+o)*Math.cos(i*Math.PI/24),y+(r+o)*Math.sin(i*Math.PI/24)]);p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const half=q=>{const h=[];for(const c of q){while(h.length>1&&(h.at(-1)[0]-h.at(-2)[0])*(c[1]-h.at(-2)[1])-(h.at(-1)[1]-h.at(-2)[1])*(c[0]-h.at(-2)[0])<=0)h.pop();h.push(c)}h.pop();return h};return[...half(p),...half([...p].reverse())]};
 const belt=(L,d,e=.007)=>{const v=q=>q.map(p=>new T.Vector2(...p)),s=new T.Shape(v(hull(L,e)));s.holes.push(new T.Path(v(hull(L,0).reverse())));return ext(s,d)};
 const along=L=>{const q=hull(L,-.002),l=[0];q.push(q[0]);for(let i=1;i<q.length;i++)l.push(l[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));return t=>{const s=((t%1)+1)%1*l.at(-1);let i=1;while(l[i]<s)i++;const f=(s-l[i-1])/(l[i]-l[i-1]);return[q[i-1][0]+(q[i][0]-q[i-1][0])*f,q[i-1][1]+(q[i][1]-q[i-1][1])*f,Math.atan2(q[i][1]-q[i-1][1],q[i][0]-q[i-1][0])]}};
 const pleat=(w,h,d,n)=>times(n,i=>at(B(w/n*.45,h,d),[-w/2+w*(i+.5)/n,0,0]));
 const blades=(n,r,h,t=.003,tw=.6)=>times(n,(i,a)=>at(B(r,h,t),[Math.cos(a)*r*.55,0,-Math.sin(a)*r*.55],[tw,a,0]));

 // Une pièce : volumes a(géométrie, matière, position, rotation, légende, écartement de la vue éclatée).
 const P={};
 const piece=(k,p,o,f)=>{const q=P[k]={k,g:new T.Group(),m:M(COL.none,.45,.25,{transparent:true,side:2}),parts:[],...o};q.g.position.set(...p);car.add(q.g);
  f((geo,mat,pos=[0,0,0],rot=[0,0,0],n='',e=null)=>{const m=new T.Mesh(geo,q.m);m.position.set(...pos);m.rotation.set(...rot);reg(q,m,N[mat],n,e);q.g.add(m);return m},q)};
 const reg=(q,m,nat,n,e)=>{m.userData={k:q.k,nat,n,e,p0:m.position.clone(),arr:Array.isArray(m.material)};q.parts.push(m)};
 const FR=[-1.57,.35],FL=[-.8,.4],FD=[-2.35,.4],ZC=[-.27,-.155,-.04,.075].map(z=>z+.1);

 piece('bloc',[-1.5,.55,-.1],{v:[-1.1,.3]},(a,q)=>{a(B(.32,.27,.5),'gl',[0,0,0],[0,0,0],'Bloc');a(B(.24,.09,.48),'gl',[0,.19,0],[0,0,0],'Culasse',[0,.16,0]);
  for(const x of[-.05,.05])a(mix([at(C(.011,.46),[0,0,0],[H,0,0]),...ZC.map(z=>at(C(.02,.02),[0,.006,z],[H,0,0]))]),'st',[x,.2,0],[0,0,0],x<0?'Arbres à cames':'',[0,.2,0]);
  const cr=a(mix([at(C(.02,.5),[0,0,0],[H,0,0]),...ZC.flatMap((z,i)=>[at(B(.03,.075,.012),[0,(i%3?-1:1)*.02,z-.025]),at(B(.03,.075,.012),[0,(i%3?-1:1)*.02,z+.025]),at(C(.013,.05),[0,(i%3?-1:1)*.04,z],[H,0,0])])]),'fe',[0,-.09,0],[0,0,0],'Vilebrequin',[0,-.14,0]);
  const ps=ZC.map((z,i)=>[a(mix([at(C(.043,.05)),at(TO(.0425,.002),[0,.012,0],[H,0,0]),at(TO(.0425,.002),[0,.002,0],[H,0,0])]),'al',[0,.07,z],[0,0,0],i===1?'Pistons':'',[0,.05,0]),a(B(.018,.12,.016),'st',[0,0,z],[0,0,0],i===2?'Bielles':'',[0,0,0])]);
  q.anim=t=>{const w=t*3;cr.rotation.z=w;ps.forEach(([p,r],i)=>{const s=(i%3?-1:1),px=-Math.sin(w)*.04*s,py=-.09+Math.cos(w)*.04*s,y=py+Math.sqrt(.13*.13-px*px);p.position.y=p.userData.p0.y-.07+y+p.userData.off;r.position.set(px/2,(py+y)/2,r.position.z);r.rotation.z=Math.atan2(px,y-py)})}});
 piece('bougies',[-1.42,.745,-.1],{v:[-.9,.35]},a=>ZC.forEach((z,i)=>{a(mix([at(C(.007,.05),[0,.02,0]),at(C(.01,.014,6),[0,.05,0]),at(C(.004,.03),[0,.07,0])]),'st',[0,0,z],[0,0,-.25],i===0?'Corps fileté':'');a(C(.0035,.05),'cu',[-.011,-.03,z],[0,0,-.25],i===3?'Pointe chauffante':'',[-.008,-.03,0])}));
 piece('supports',[-1.5,.55,0],{v:FL,f:[-1.5,.62,.62],r:.14},a=>{for(const[z,y,n]of[[.62,.07,1],[-.5,.06,0]]){a(C(.045,.05),'rb',[0,y,z],[0,0,0],n?'Caoutchouc':'');a(B(.13,.018,.1),'al',[0,y+.04,z],[0,0,0],n?'Patte côté moteur':'',[0,.07,0]);a(B(.15,.018,.11),'fe',[0,y-.04,z],[0,0,0],n?'Appui côté caisse':'',[0,-.07,0]);a(C(.008,.13),'st',[0,y+.01,z],[0,0,0],n?'Vis':'',[0,.13,0])}});
 const DB=[[0,0,.05],[0,.27,.085],[.075,.12,.03]];
 piece('courroie',[-1.49,.47,-.39],{v:[-2.75,.15]},(a,q)=>{a(belt(DB,.024),'rb',[0,0,0],[0,0,0],'Courroie crantée',[0,0,-.12]);const g=[a(gear(.085,34,.022),'st',[0,.27,0],[0,0,0],'Poulie d\'arbre à cames',[0,0,.03]),a(gear(.05,20,.022),'fe',[0,0,0],[0,0,0],'Poulie de vilebrequin',[0,0,.03])];
  const f=along(DB),n=46,te=Array.from({length:n},(_,i)=>{const m=a(B(.007,.005,.022),'yl',[0,0,0],[0,0,0],'',[0,0,-.12]);const p=f(i/n);m.position.set(p[0],p[1],0);m.rotation.z=p[2];m.userData.p0.copy(m.position);m.visible=i%6===0;return m});
  q.anim=t=>{const s=t*.12;te.forEach((m,i)=>{const p=f(i/n+s);m.position.x=p[0];m.position.y=p[1];m.rotation.z=p[2]});g[0].rotation.z=t*1.5;g[1].rotation.z=t*2.55}});
 piece('galet',[-1.415,.59,-.39],{v:[-2.6,.25]},(a,q)=>{const r=a(ring(.013,.03,.026),'st',[0,0,0],[0,0,0],'Galet lisse',[0,0,-.03]);const b=a(times(8,(i,w)=>at(SP(.004,10),[.017*Math.cos(w),.017*Math.sin(w),0])),'cu',[0,0,.015],[0,0,0],'Roulement',[0,0,.02]);a(B(.022,.075,.008),'al',[.012,-.03,.022],[0,0,.4],'Bras du tendeur',[0,0,.06]);a(C(.008,.05,6),'fe',[0,0,.012],[H,0,0],'Vis',[0,0,-.08]);q.anim=t=>{b.rotation.z=r.rotation.z=-t*3}});
 const AB=[[0,0,.055],[-.17,.2,.03],[-.17,-.05,.048]];
 piece('accessoire',[-1.49,.47,-.45],{v:[-2.7,.15]},(a,q)=>{a(belt(AB,.018,.005),'rb',[0,0,0],[0,0,0],'Courroie striée',[0,0,-.08]);const L=['Poulie de vilebrequin',"Poulie d'alternateur",'Poulie de climatisation'].map((n,i)=>a(mix([ring(.012,AB[i][2],.016),...[-.005,.005].map(z=>at(TO(AB[i][2],.0016),[0,0,z])),...[0,1,2].map(j=>at(B(.007,AB[i][2]*1.8,.018),[0,0,0],[0,0,j*Math.PI/3]))]),'fe',[AB[i][0],AB[i][1],0],[0,0,0],n));q.anim=t=>L.forEach((m,i)=>m.rotation.z=t*.09/AB[i][2])});
 piece('huile',[-1.5,.33,-.1],{v:[-1.1,.25]},a=>{a(B(.3,.1,.46),'gl',[0,0,0],[0,0,0],"Carter d'huile");a(B(.285,.055,.445),'oil',[0,-.018,0],[0,0,0],'Huile');a(mix([at(C(.035,.012),[0,-.028,0]),at(C(.009,.09),[0,.02,0])]),'fe',[.04,0,.06],[0,0,0],"Crépine d'aspiration",[0,.08,0]);a(mix([at(C(.004,.5),[0,.25,0]),at(TO(.018,.004),[0,.51,0])]),'yl',[-.12,-.03,-.17],[0,0,0],'Jauge',[0,.14,0]);a(C(.013,.018,6),'st',[.08,-.058,-.12],[0,0,0],'Bouchon de vidange',[0,-.09,0])});
 const cart=(a,r,h,mat='pa')=>{a(C(r*1.25,h*1.15,32),'gl',[0,0,0],[0,0,0],'Boîtier');a(at(ext(star(r*.62,r,28),h),[0,0,0],[H,0,0]),mat,[0,0,0],[0,0,0],'Papier plissé',[0,h*1.35,0]);a(C(r*.45,h),'st',[0,0,0],[0,0,0],'Tube central',[0,h*2.5,0]);a(mix([at(C(r*1.3,.014)),at(C(r*.5,.022,6),[0,.014,0])]),'pl',[0,h*.62,0],[0,0,0],'Couvercle',[0,h*3.2,0])};
 piece('filtrehuile',[-1.71,.52,-.2],{v:[-1.9,.25]},a=>cart(a,.034,.1));
 piece('turbo',[-1.24,.68,-.08],{v:[.95,.35]},(a,q)=>{const w=[];for(const[z,m,n]of[[-.06,'fe','Turbine, côté échappement'],[.06,'al','Compresseur, côté air']]){a(mix([TO(.058,.023,Math.PI*1.65),at(C(.023,.06),[.058,-.03,0])]),m,[0,0,z],[0,0,.3],n,[0,0,z*1.6]);w.push(a(mix([at(blades(9,.036,.03),[0,0,0],[H,0,0]),at(C(.012,.034,20,.006),[0,0,0],[H,0,0])]),m==='fe'?'cu':'st',[0,0,z],[0,0,0],m==='fe'?'':'Roue à ailettes',[0,0,z*.7]))}a(C(.008,.14),'st',[0,0,0],[H,0,0],'Axe');a(C(.03,.045),'fe',[0,0,0],[H,0,0],"Palier graissé à l'huile",[0,.08,0]);q.anim=t=>w.forEach(m=>m.rotation.z=t*7)});
 piece('filtreair',[-1.6,.845,-.12],{v:[-1.2,.5]},a=>{a(B(.2,.035,.28),'pl',[0,-.02,0],[0,0,0],'Boîtier');a(at(pleat(.26,.024,.18,26),[0,0,0],[0,H,0]),'pa',[0,.006,0],[0,0,0],'Élément filtrant',[0,.07,0]);a(ring(0,.001,.001),'rb');a(B(.21,.014,.29),'pl',[0,.026,0],[0,0,0],'Couvercle',[0,.15,0]);a(C(.03,.1),'rb',[.12,-.01,.08],[0,0,H],'Vers le turbo',[.06,0,0])});
 piece('echangeur',[-2.04,.35,0],{v:FD,r:.36},a=>{a(mix([B(.016,.11,.52),at(pleat(.52,.11,.036,60),[0,0,0],[0,H,0])]),'al',[0,0,0],[0,0,0],'Ailettes');for(const s of[1,-1])a(B(.045,.13,.05),'pl',[0,0,s*.285],[0,0,0],s>0?'Boîte de sortie':"Boîte d'entrée",[0,0,s*.06]);a(tube([[0,.02,-.31],[.1,.1,-.44],[.34,.3,-.5],[.62,.42,-.42],[.78,.35,-.22]],.024),'rb',[0,0,0],[0,0,0],'Durite air chaud');a(tube([[0,.02,.31],[.12,.14,.4],[.3,.36,.34],[.42,.44,.16]],.024),'rb',[0,0,0],[0,0,0],'Durite air frais')});
 piece('egr',[-1.33,.86,.08],{v:[-.4,.4]},(a,q)=>{a(mix([B(.07,.05,.07),at(C(.024,.05),[-.05,0,0],[0,0,H])]),'gl',[0,0,0],[0,0,0],'Corps de vanne');const v=a(mix([at(C(.004,.07),[0,.01,0]),at(C(.02,.006),[0,-.024,0])]),'st',[0,0,0],[0,0,0],'Soupape');a(C(.026,.045),'pl',[0,.055,0],[0,0,0],'Moteur électrique',[0,.07,0]);a(mix([B(.06,.045,.16),at(pleat(.16,.05,.065,14),[0,0,0],[0,H,0])]),'al',[.01,-.005,.13],[0,0,0],'Refroidisseur de gaz',[0,0,.08]);q.anim=t=>v.position.y=v.userData.p0.y+.006*Math.sin(t*2)});
 piece('radiateur',[-1.97,.53,0],{v:[.95,.35],r:.42},(a,q)=>{a(mix([B(.01,.34,.66),at(pleat(.66,.34,.026,70),[0,0,0],[0,H,0])]),'al',[0,0,0],[0,0,0],'Faisceau',[-.1,0,0]);for(const s of[1,-1])a(B(.045,.36,.045),'pl',[0,0,s*.35],[0,0,0],s>0?"Boîte à eau":'',[-.1,0,s*.05]);const f=a(mix([at(blades(7,.15,.045,.006,.7)),at(C(.045,.05))]),'pl',[.05,0,0],[0,0,H],'Ventilateur',[.1,0,0]);a(at(TO(.163,.01),[0,0,0],[0,H,0]),'pl',[.05,0,0],[0,0,0],'Buse',[.1,0,0]);q.anim=t=>f.rotation.x=t*4});
 piece('liquide',[-1.18,.82,-.45],{v:[-2.5,.4]},a=>{a(B(.13,.12,.15),'gl',[0,0,0],[0,0,0],"Vase d'expansion");a(B(.12,.065,.14),'eau',[0,-.022,0],[0,0,0],'Liquide');a(mix([C(.027,.022),at(C(.03,.008,12),[0,.012,0])]),'pl',[0,.07,0],[0,0,0],'Bouchon : jamais à chaud',[0,.08,0]);for(const y of[-.005,.03])a(B(.002,.003,.05),'rd',[-.066,y,0],[0,0,0],y>0?'Repères min et max':'');a(tube([[0,-.05,.05],[-.1,-.16,.12],[-.45,-.1,.2],[-.74,-.1,.2]],.012),'eau',[0,0,0],[0,0,0],'Durite');a(new T.BufferGeometry().copy(tube([[0,-.05,-.03],[-.12,-.3,-.02],[-.5,-.44,.05],[-.76,-.4,.15]],.012)),'eau')});
 piece('pompeeau',[-1.565,.6,-.375],{v:[-2.6,.2]},(a,q)=>{a(ring(.015,.042,.02),'al',[0,0,.02],[0,0,0],'Corps',[0,0,.05]);const w=[a(gear(.034,18,.022,.008),'st',[0,0,-.015],[0,0,0],'Poulie',[0,0,-.05]),a(mix([at(blades(7,.03,.014,.003,0),[0,0,0],[H,0,0]),at(C(.03,.003),[0,0,-.008],[H,0,0])]),'pl',[0,0,.04],[0,0,0],'Turbine',[0,0,.1])];a(C(.006,.08),'st',[0,0,.01],[H,0,0],'Axe');a(TO(.034,.003),'rb',[0,0,.031],[0,0,0],'Joint',[0,0,.075]);q.anim=t=>w.forEach(m=>m.rotation.z=t*3)});
 piece('thermostat',[-1.62,.75,.1],{v:[-1.1,.3]},(a,q)=>{a(mix([C(.03,.03,32,.036),at(C(.017,.05),[0,.035,0])]),'gl',[0,.025,0],[0,0,0],'Boîtier',[0,.06,0]);const v=a(mix([C(.024,.004),at(C(.007,.03),[0,-.016,0])]),'cu',[0,.004,0],[0,0,0],'Clapet et capsule de cire');a(helix(.017,.036,5,.0018),'st',[0,-.04,0],[0,0,0],'Ressort',[0,-.03,0]);a(TO(.031,.003),'rb',[0,0,0],[H,0,0],'Joint',[0,.03,0]);q.anim=t=>v.position.y=v.userData.p0.y+v.userData.off+.005*(1+Math.sin(t*1.2))});
 piece('reservoir',[.85,.34,0],{v:[-.5,.4]},a=>{a(B(.5,.16,.85),'gl',[0,0,0],[0,0,0],'Réservoir');a(B(.48,.08,.83),'gz',[0,-.035,0],[0,0,0],'Gazole');a(mix([C(.045,.12),at(C(.06,.012),[0,.066,0])]),'pl',[-.05,.01,.12],[0,0,0],'Pompe et jauge',[0,.16,0]);a(tube([[.2,.05,-.35],[.42,.2,-.6],[.62,.42,-.78]],.024),'pl',[0,0,0],[0,0,0],'Goulotte')});
 piece('filtregazole',[-1.13,.75,-.27],{v:[.5,.3]},a=>{cart(a,.034,.09);a(tube([[0,-.05,0],[.03,-.18,.1],[.1,-.42,.4],[1.6,-.48,.4]],.006),'st',[0,0,0],[0,0,0],'Arrivée du réservoir')});P.filtregazole.f=[-1.13,.78,-.27];P.filtregazole.r=.1;P.filtregazole.x=[-1.13,.88,-.27,.19];
 piece('pompehp',[-1.36,.77,-.12],{v:[.6,.4]},a=>{a(mix([C(.035,.07),at(C(.02,.05),[0,.05,0]),at(C(.02,.05),[.045,0,0],[0,0,H])]),'fe',[.02,-.04,-.2],[H,0,0],'Pompe haute pression',[.05,0,-.08]);a(mix([at(C(.014,.36),[0,0,0],[H,0,0]),...ZC.map(z=>at(C(.009,.03,6),[-.02,0,z],[0,0,H]))]),'st',[0,.05,.02],[0,0,0],'Rampe commune',[0,.05,0]);ZC.forEach((z,i)=>a(tube([[-.03,.05,z+.02],[-.07,.09,z+.01],[-.1,.06,z]],.0035,20),'st',[0,0,0],[0,0,0],i===3?'Tuyaux haute pression':''));a(mix([C(.013,.03),at(B(.02,.018,.018),[0,.02,0])]),'pl',[0,.05,.22],[H,0,0],'Capteur de pression',[0,.05,.07])});
 piece('injecteurs',[-1.48,.79,-.1],{v:[-1.2,.15]},(a,q)=>{const c=[];ZC.forEach((z,i)=>{a(mix([C(.011,.075),at(C(.006,.07),[0,-.07,0])]),'st',[0,0,z],[0,0,0],i===1?'Corps':'');a(mix([C(.015,.03),at(B(.03,.014,.014),[.015,.005,0])]),'pl',[0,.052,z],[0,0,0],i===0?'Commande électrique':'',[0,.05,0]);a(TO(.009,.002),'cu',[0,-.05,z],[H,0,0],i===3?'Joint cuivre':'',[0,-.02,0]);c.push(a(new T.ConeGeometry(.028,.04,24,1,true),'gz',[0,-.128,z],[0,0,0],i===2?'Gazole pulvérisé':''))});q.anim=t=>c.forEach((m,i)=>{const s=Math.max(.05,Math.sin(t*3-[0,3,1,2][i]*H));m.scale.set(s,s,s);m.position.y=-.108-.02*s+m.userData.off})});
 const can=(a,r,h,brick,l)=>{const C2=(q,g,s=0,th=2*Math.PI)=>new T.CylinderGeometry(q,q,g,44,1,true,s,th);a(C2(r,h,1.9,4.4),'st',[0,0,0],[0,0,0],l[0]);a(C(r*.9,h*.86,44),brick,[0,0,0],[0,0,0],l[1],[0,0,0]);for(const s of[1,-1])a(C(r,h*.28,44,r*.35),'fe',[0,s*h*.64,0],[s>0?0:Math.PI,0,0],s>0?l[2]:l[3],[0,s*h*.45,0])};
 piece('fap',[-1.12,.5,-.08],{v:[.9,.5]},a=>{can(a,.085,.2,'nid',['Enveloppe','Céramique en canaux','Entrée des gaz','Sortie filtrée']);a(mix([C(.008,.05,6),at(tube([[0,.03,0],[.03,.09,.03],[.02,.14,.08]],.003,20))]),'cu',[.05,.09,.075],[.9,0,0],'Capteur de température',[.02,.03,.08])});
 piece('scr',[-.35,.27,0],{v:[.5,.55]},a=>{a(new T.CylinderGeometry(.075,.075,.34,44,1,true,1.2,4.6),'st',[0,0,0],[0,0,H],'Enveloppe');for(const x of[-.075,.085])a(C(.067,.13,44),'nid',[x,0,0],[0,0,H],x<0?'Catalyseur':'',[0,x<0?.12:.12,0]);for(const s of[1,-1])a(C(.075,.08,44,.028),'fe',[s*.21,0,0],[0,0,s>0?-H:H],s<0?'Entrée des gaz':'Sortie traitée',[s*.09,0,0]);a(mix([C(.012,.05),at(B(.03,.02,.025),[0,.03,0])]),'pl',[-.26,.055,0],[0,0,.5],"Injecteur d'AdBlue",[-.03,.09,0])});
 piece('adblue',[1.62,.42,-.36],{v:[2.2,.4],f:[1.62,.44,-.36],r:.2},a=>{a(B(.24,.18,.28),'gl',[0,0,0],[0,0,0],'Réservoir');a(B(.225,.1,.265),'ad',[0,-.035,0],[0,0,0],'AdBlue');a(mix([C(.035,.1),at(C(.045,.012),[0,.055,0])]),'pl',[0,.03,.05],[0,0,0],'Pompe et niveau',[0,.13,0]);a(mix([C(.02,.05),at(C(.028,.02),[0,.03,0])]),'yl',[.06,.11,-.09],[0,0,0],'Bouchon',[0,.1,0]);a(tube([[-.1,-.08,.1],[-.4,-.13,.2],[-1.5,-.12,.26],[-2.2,-.1,.33]],.006),'pl',[0,0,0],[0,0,0],'Conduite')});
 piece('nox',[0,0,0],{v:[.8,.4],f:[-1,.36,.02],r:.13},a=>[[-1.02,.34,-.04,1],[-.02,.29,.02,0]].forEach(([x,y,z,n])=>{a(mix([C(.012,.024,6),at(C(.008,.05),[0,.035,0])]),'st',[x,y,z],[.7,0,0],n?'Corps':'');a(mix([C(.0065,.025)]),'ce',[x,y-.018,z-.015],[.7,0,0],n?'Pointe dans les gaz':'',[0,-.03,-.025]);a(tube([[x,y+.045,z+.038],[x+.03,y+.08,z+.08],[x+.06,y+.03,z+.12]],.004,24),'rb',[0,0,0],[0,0,0],n?'Faisceau':'');a(B(.06,.02,.045),'pl',[x+.06,y+.02,z+.14],[0,0,0],n?'Calculateur du capteur':'',[.03,0,.05])}));
 piece('ligne',[0,0,0],{v:[.9,.5]},a=>{a(tube([[-1.12,.37,-.08],[-.95,.28,-.05],[-.56,.27,0]],.026,30),'st',[0,0,0],[0,0,0],'Tuyau avant');a(tube([[-.14,.27,0],[.6,.25,.05],[1.35,.27,.1],[1.72,.32,.3]],.026),'st',[0,0,0],[0,0,0],'Tube intermédiaire');a(C(.09,.46),'al',[1.85,.33,.42],[H,0,0],'Silencieux');for(const x of[.3,1.2])a(B(.02,.06,.02),'rb',[x,.31,.06],[0,0,0],x<1?'Suspension caoutchouc':'');a(tube([[1.93,.33,.55],[2.05,.31,.56],[2.2,.3,.56]],.024,20),'st',[0,0,0],[0,0,0],'Sortie')});
 piece('batterie',[-1.12,.8,.45],{v:[-.7,.45]},a=>{a(B(.18,.16,.27),'gl',[0,0,0],[0,0,0],'Bac');for(let i=0;i<6;i++)a(times(7,j=>at(B(.14,.11,.0025),[0,0,(j-3)*.0052])),i%2?'fe':'al',[0,-.015,-.108+i*.043],[0,0,0],i===2?'Six éléments de 2 V':'',[0,0,(i-2.5)*.012]);a(B(.185,.018,.275),'pl',[0,.088,0],[0,0,0],'Couvercle',[0,.1,0]);for(const s of[1,-1])a(mix([C(.011,.03),at(B(.035,.012,.03),[0,0,0])]),s>0?'rd':'st',[.05,.11,s*.09],[0,0,0],s>0?'Borne +':'Borne −',[0,.14,0])});
 piece('alternateur',[-1.66,.67,-.33],{v:[-2.3,.25]},(a,q)=>{a(ring(.045,.055,.05),'al',[0,0,0],[0,0,0],'Stator');a(times(18,(i,w)=>at(TO(.008,.0025),[.045*Math.cos(w),.045*Math.sin(w),0],[H,0,w])),'cu',[0,0,0],[0,0,0],'Bobinages');const r=[a(mix([at(C(.033,.045),[0,0,0],[H,0,0]),...Array.from({length:8},(_,i)=>at(B(.012,.012,.052),[.031*Math.cos(i*Math.PI/4),.031*Math.sin(i*Math.PI/4),0]))]),'fe',[0,0,0],[0,0,0],'Rotor',[0,0,-.08]),a(ring(.008,.03,.018),'st',[0,0,-.055],[0,0,0],'Poulie',[0,0,-.13])];a(C(.007,.13),'st',[0,0,-.01],[H,0,0]);a(ring(.02,.054,.012),'pl',[0,0,.035],[0,0,0],'Régulateur',[0,0,.05]);q.anim=t=>r.forEach(m=>m.rotation.z=t*4)});
 piece('demarreur',[-1.69,.45,.13],{v:[-1.3,.3]},(a,q)=>{a(C(.038,.12),'fe',[0,0,0],[H,0,0],'Moteur électrique');a(C(.022,.08),'pl',[0,.055,0],[H,0,0],'Solénoïde',[0,.05,0]);const g=a(gear(.022,10,.025),'st',[0,0,.085],[0,0,0],'Pignon lanceur',[0,0,.05]);a(C(.007,.06),'st',[0,0,.075],[H,0,0]);a(C(.006,.025),'cu',[0,.055,-.05],[H,0,0],'Borne',[0,.05,-.03]);q.anim=t=>g.rotation.z=t*4});
 piece('boite',[-1.47,.49,.36],{v:[-1.0,.3]},(a,q)=>{a(C(.165,.13,44),'gl',[0,0,-.1],[H,0,0],"Carter d'embrayage");a(B(.28,.26,.24),'gl',[.02,-.01,.1],[0,0,0],'Carter de boîte');const r=[];r.push([a(mix([ring(.11,.145,.01),ring(.02,.03,.01),...[0,1,2,3].map(i=>at(B(.18,.012,.006),[0,0,0],[0,0,i*Math.PI/4]))]),'cu',[0,0,-.12],[0,0,0],'Embrayage 1, rapports impairs',[0,0,-.14]),2],[a(mix([ring(.065,.1,.01),...[0,1,2].map(i=>at(B(.13,.012,.006),[0,0,0],[0,0,i*Math.PI/3]))]),'ce',[0,0,-.085],[0,0,0],'Embrayage 2, rapports pairs',[0,0,-.06]),2.6]);
  for(const[x,y,n,s]of[[-.05,.04,"Arbre d'entrée",2],[.07,-.03,'Arbre de sortie',-1.6]])r.push([a(mix([at(C(.011,.27),[0,0,.02],[H,0,0]),...[0,1,2,3,4].map(i=>at(gear(s>0?.035+i*.008:.085-i*.008,s>0?14+i*3:32-i*3,.018,.009),[0,0,-.01+i*.038]))]),'st',[x,y,.03],[0,0,0],n,[0,s>0?.1:0,.06]),s]);a(B(.26,.05,.22),'oil',[.02,-.105,.1],[0,0,0],'Huile de boîte');q.anim=t=>r.forEach(([m,s])=>m.rotation.z=t*s)});
 const bel=(l,n=6)=>new T.LatheGeometry(Array.from({length:n*2+1},(_,i)=>new T.Vector2((i%2?.03:.04)*(1-.4*i/(n*2)),l*i/(n*2))),28);
 piece('cardans',[XF,RW,0],{v:[-.4,.35],f:[XF,RW,.55],r:.17},(a,q)=>{const r=[];for(const s of[1,-1]){const z=s>0?.52:.12;r.push(a(at(C(.013,s>0?.24:.62),[0,0,0],[H,0,0]),'st',[0,0,s*(s>0?.53:.36)],[0,0,0],s>0?'Arbre':''));a(bel(.08),'rb',[0,0,s*.65],[-s*H,0,0],s>0?'Soufflet côté roue':'',[0,.07*(s>0),0]);a(bel(.08),'rb',[0,0,s*(s>0?.44:.05)],[s*H,0,0],s>0?'Soufflet côté boîte':'',[0,.07*(s>0),0]);r.push(a(mix([at(SP(.024)),...times6()]),'cu',[0,0,s*.67],[0,0,0],s>0?'Joint à billes':'',[0,0,.05*s]))}q.anim=t=>r.forEach(m=>m.rotation.z=t*2);function times6(){return[0,1,2,3,4,5].map(i=>at(SP(.008,12),[.027*Math.cos(i*Math.PI/3),.027*Math.sin(i*Math.PI/3),0]))}});
 for(const[ax,x,r]of[['av',XF,.16],['ar',XR,.15]]){const d=ax==='av'?1:-1,f=[x,RW,.72],v=[x<0?-.55:.55,.25];
  piece('disq'+ax,[x,RW,0],{v,f,r:.18},(a,q)=>{const w=[];for(const s of[1,-1]){const L=s>0;if(ax==='av'){w.push(a(mix([ring(.082,r,.007),...Array.from({length:14},(_,i)=>at(C(.0035,.0085,10),[(r-.025)*Math.cos(i*Math.PI/7),(r-.025)*Math.sin(i*Math.PI/7),0],[H,0,0]))]),'st',[0,0,s*.708],[0,0,0],L?'Face extérieure':'',[0,0,s*.06]),a(times(30,(i,u)=>at(B(.066,.005,.009),[.12*Math.cos(u),.12*Math.sin(u),0],[0,0,u])),'fe',[0,0,s*.7],[0,0,0],L?'Canaux de ventilation':''),a(ring(.082,r,.007),'st',[0,0,s*.692],[0,0,0],L?'Face intérieure':'',[0,0,-s*.06]))}else w.push(a(ring(.075,r,.012),'st',[0,0,s*.7],[0,0,0],L?'Piste de freinage':''));w.push(a(mix([at(new T.CylinderGeometry(.083,.083,.035,40,1,true),[0,0,0],[H,0,0]),at(ring(.03,.083,.005),[0,0,s*.017]),...[0,1,2,3,4].map(i=>at(C(.007,.03,6),[.056*Math.cos(i*1.2566),.056*Math.sin(i*1.2566),s*.022],[H,0,0]))]),'fe',[0,0,s*.725],[0,0,0],L?'Bol et fixation':'',[0,0,s*.13]))}q.anim=t=>w.forEach(m=>m.rotation.z=t*1.2)});
  piece('plaq'+ax,[x,RW,0],{v,f:[x+d*.12,RW,.72],r:.12},a=>{const c=d>0?0:Math.PI;for(const s of[1,-1]){const L=s>0;for(const e of[1,-1]){a(sector(.098,r-.006,c-.36,c+.36,.012),'rb',[0,0,s*(.7+e*.018)],[0,0,0],L&&e>0?"Garniture : c'est elle qui s'use":'',[0,0,s*e*.05]);a(sector(.094,r,c-.42,c+.42,.006),'fe',[0,0,s*(.7+e*.027)],[0,0,0],L&&e>0?'Support métallique':'',[0,0,s*e*.075])}
   a(mix([sector(.09,r+.012,c-.4,c+.4,.03),at(sector(r+.002,r+.022,c-.38,c+.38,.1),[0,0,-s*.045])]),'gl',[0,0,s*.75],[0,0,0],L?'Étrier':'',[0,.12,s*.06]);a(C(.024,.03),'st',[d*.125,0,s*.655],[H,0,0],L?'Piston':'',[0,0,-s*.11]);if(ax==='ar')a(C(.02,.06),'pl',[d*.125,-.03,s*.61],[H,0,0],L?'Moteur du frein de stationnement':'',[0,0,-s*.13])}});
  piece('pneu'+ax,[x,RW,0],{v:[x<0?-1.0:1.0,.2],f:[x,RW,.79],r:.36},a=>{const p=[[.225,-.1],[.24,-.112],[.3,-.114],[.322,-.098],[RW-.004,-.075]];for(const g of[-.045,-.015,.015,.045])p.push([RW,g-.0045],[RW-.009,g-.0035],[RW-.009,g+.0035],[RW,g+.0045]);p.push([RW-.004,.075],[.322,.098],[.3,.114],[.24,.112],[.225,.1]);const g=new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),72);
   for(const s of[1,-1]){const L=s>0;a(g,'rub',[0,0,s*.79],[H,0,0],'');a(times(6,(i,u)=>at(B(.004,.005,.07),[(RW-.0065)*Math.cos(u+.4),(RW-.0065)*Math.sin(u+.4),0],[0,0,u+.4])),'yl',[0,0,s*.79],[0,0,0],L?"Témoins d'usure dans les rainures":'');a(ring(.226,.232,.2),'st',[0,0,s*.79],[0,0,0],L?'Talon':'',[0,0,s*.16]);a(times(20,(i,u)=>at(B(.02,.006,.001),[.27*Math.cos(u),.27*Math.sin(u),0],[0,0,u])),'wh',[0,0,s*.905],[0,0,0],L?'Marquages du flanc':'')}});
  P['pneu'+ax].skin=1}
 piece('liqfrein',[-1.06,.87,.28],{v:[-.5,.4]},a=>{a(B(.09,.055,.07),'gl',[0,.01,0],[0,0,0],'Bocal');a(B(.082,.032,.062),'oil',[0,.002,0],[0,0,0],'Liquide');a(C(.022,.016,14),'yl',[0,.046,0],[0,0,0],'Bouchon',[0,.05,0]);a(at(C(.018,.13),[0,0,0],[0,0,H]),'al',[0,-.035,0],[0,0,0],'Maître-cylindre',[0,-.03,0]);for(const z of[.02,-.02])a(tube([[-.06,-.035,z],[-.14,-.12,z*3],[-.2,-.3,z*6]],.0035,24),'cu',[0,0,0],[0,0,0],z>0?'Conduites vers les roues':'')});P.liqfrein.f=[-1.06,.87,.28];P.liqfrein.r=.11;
 piece('amortisseurs',[0,0,0],{v:[-.35,.15],f:[XF,.63,.56],r:.26},a=>{for(const[x,y,h]of[[XF,.42,.4],[XR,.38,.34]])for(const s of[1,-1]){const L=s>0&&x<0,z=s*.57;a(C(.024,h*.55),'fe',[x,y+h*.27,z],[0,0,0],L?"Tube d'amortisseur":'');a(C(.009,h*.5),'st',[x,y+h*.72,z],[0,0,0],L?'Tige : doit rester sèche':'',[0,.06,0]);a(helix(.052,h*.55,5,.006),'rd',[x,y+h*.42,z],[0,0,0],L?'Ressort':'',[0,0,s*.13]);a(C(.045,.022),'rb',[x,y+h*1.0,z],[0,0,0],L?'Butée haute':'',[0,.12,0])}});
 piece('direction',[-1.17,.32,0],{v:[2.4,.45],r:.62},a=>{a(C(.026,.5),'al',[0,0,0],[H,0,0],'Crémaillère');for(const s of[1,-1]){a(C(.009,.34),'st',[-.03,0,s*.42],[H,0,0],s>0?'Biellette':'',[0,0,s*.05]);a(SP(.022),'cu',[-.05,0,s*.6],[0,0,0],s>0?'Rotule':'',[0,0,s*.12]);a(at(bel(.09),[0,0,0],[s*H,0,0]),'rb',[0,0,s*.25],[0,0,0],s>0?'Soufflet':'')}a(tube([[0,.02,.2],[.2,.2,.33],[.62,.52,.37]],.012,30),'fe',[0,0,0],[0,0,0],'Colonne');a(mix([TO(.17,.015),at(B(.3,.045,.02)),at(B(.035,.15,.02),[0,-.08,0])]),'pl',[.67,.55,.37],[0,H,0],'Volant')});
 piece('roulements',[0,0,0],{v:[-.5,.25],f:[XF,RW,.64],r:.085},(a,q)=>{const w=[];for(const x of[XF,XR])for(const s of[1,-1]){const L=s>0&&x<0;a(ring(.041,.05,.034),'st',[x,RW,s*.64],[0,0,0],L?'Bague extérieure':'',[0,0,-s*.05]);w.push(a(times(12,(i,u)=>at(SP(.008,12),[.034*Math.cos(u),.034*Math.sin(u),0])),'cu',[x,RW,s*.64],[0,0,0],L?'Billes':''));w.push(a(ring(.016,.027,.036),'al',[x,RW,s*.64],[0,0,0],L?'Bague intérieure':'',[0,0,s*.05]))}q.anim=t=>w.forEach((m,i)=>m.rotation.z=t*(i%2?2:1))});
 piece('airbags',[0,0,0],{v:[2.6,.45],f:[-.2,.8,.3],r:.5},a=>{for(const[x,z]of[[-.05,.37],[-.05,-.37],[.85,.37],[.85,-.37]]){const L=x<0&&z>0;a(mix([at(B(.46,.11,.44),[x,.5,z]),at(B(.1,.52,.42),[x+.27,.78,z],[0,0,-.2]),at(B(.07,.13,.22),[x+.35,1.1,z])]),'pl',[0,0,0],[0,0,0],L?'Siège':'');a(tube([[x+.3,1.03,z+Math.sign(z)*.2],[x+.12,.86,z+Math.sign(z)*.06],[x+.08,.62,z-Math.sign(z)*.19]],.012,24),'rd',[0,0,0],[0,0,0],L?'Ceinture':'')}const b=a(SP(.17),'wh',[-.42,.88,.37],[0,0,0],'Airbag conducteur');b.scale.set(.45,1,1);b.userData.sc=1;a(B(.09,.09,.3),'wh',[-.62,.88,-.37],[0,0,0],'Airbag passager')});
 piece('filtrehab',[-.8,.79,-.3],{v:[2.5,.45]},a=>{a(mix([at(B(.03,.012,.24),[0,.1,0]),at(B(.03,.012,.24),[0,-.1,0]),at(B(.03,.2,.012),[0,0,.114]),at(B(.03,.2,.012),[0,0,-.114])]),'pl',[0,0,0],[0,0,0],'Cadre',[.05,0,0]);a(at(pleat(.21,.185,.026,30),[0,0,0],[0,H,0]),'pa',[0,0,0],[0,0,0],'Filtre plissé');a(times(3,i=>at(new T.ConeGeometry(.012,.04,12),[-.07,-.05+i*.05,0],[0,0,-H])),'eau',[0,0,0],[0,0,0],"Air extérieur",[-.05,0,0])});
 piece('clim',[0,0,0],{v:[-2.2,.35],r:.62,f:[-1.55,.55,-.2]},(a,q)=>{a(C(.05,.14),'al',[-1.66,.42,-.35],[H,0,0],'Compresseur');const w=a(ring(.01,.048,.018),'fe',[-1.66,.42,-.435],[0,0,0],'Poulie',[0,0,-.06]);a(mix([at(B(.01,.3,.6)),at(pleat(.6,.3,.018,40),[0,0,0],[0,H,0])]),'al',[-2.08,.55,0],[0,0,0],'Condenseur',[-.08,0,0]);a(at(pleat(.24,.2,.05,24),[0,0,0],[0,H,0]),'al',[-.86,.74,-.05],[0,0,0],'Évaporateur',[.08,0,0]);a(tube([[-1.66,.46,-.32],[-1.85,.6,-.4],[-2.06,.66,-.28]],.008,30),'cu',[0,0,0],[0,0,0],'Gaz chaud');a(tube([[-2.06,.42,-.28],[-1.6,.36,-.46],[-1.05,.6,-.4],[-.88,.7,-.12]],.007,40),'eau',[0,0,0],[0,0,0],'Gaz froid');q.anim=t=>w.rotation.z=t*3});
 piece('essuie',[0,0,0],{v:[-1.35,.55],f:[-.86,1.04,.05],r:.5,skin:1},a=>{for(const[z,l]of[[.3,.62],[-.36,.5]]){const L=z>0;a(C(.018,.03),'pl',[-.97,1.0,z+l/2],[0,0,0],L?'Axe':'');a(B(.012,.012,l*.62),'pl',[-.93,1.035,z+l*.2],[0,-.1,0],L?'Bras':'',[-.05,.06,0]);a(B(.006,.022,l),'rb',[-.9,1.05,z],[0,0,.5],L?'Lame en caoutchouc':'')}});
 piece('feux',[0,0,0],{v:[-1.05,.15],f:[-2.05,.72,.35],r:.55,skin:1},(a,q)=>{for(const m of car.children){const k=Array.isArray(m.material)?m.material[0]:m.material;if(k===lamp||k===tail)reg(q,m,k,'',null)}for(const s of[1,-1]){a(SP(.035),'wh',[-2.03,.715,s*.62],[0,0,0],s>0?'Feu de croisement':'');a(SP(.026),'wh',[-1.93,.71,s*.71],[0,0,0],s>0?'Clignotant':'')}for(const s of[1,-1])a(B(.02,.03,.09),'tail',[2.2,.83,s*.55],[0,0,0],'')});
 piece('calculateurs',[0,0,0],{v:[-2.2,.45],f:[-.72,.74,-.35],r:.15},a=>{for(const[x,y,z]of[[-.72,.74,-.35],[1.7,.68,.45],[-1.05,.86,-.1]]){const L=z<-.3;a(B(.13,.014,.18),'pl',[x,y-.018,z],[0,0,0],L?'Boîtier':'',[0,-.05,0]);a(B(.115,.004,.165),'pcb',[x,y,z],[0,0,0],L?'Carte électronique':'');a(mix([at(B(.035,.007,.035),[0,.005,-.02]),at(B(.02,.006,.03),[.03,.005,.04]),at(B(.018,.006,.018),[-.03,.005,.04])]),'rb',[x,y,z],[0,0,0],L?'Processeur et mémoire':'');a(B(.13,.012,.18),'al',[x,y+.02,z],[0,0,0],L?'Couvercle':'',[0,.09,0]);a(B(.03,.03,.1),'yl',[x+.075,y,z],[0,0,0],L?'Connecteur':'',[.05,0,0])}a(tube([[-.64,.74,-.35],[-.55,.42,-.6],[.4,.34,-.64],[1.3,.6,-.58],[1.7,.68,.36]],.008),'cu',[0,0,0],[0,0,0],'Réseau CAN')});
 piece('prise',[-.62,.58,.4],{v:[2.4,.1]},a=>{const s=new T.Shape([[-.026,-.011],[.026,-.011],[.032,.011],[-.032,.011]].map(p=>new T.Vector2(...p)));a(at(ext(s,.03),[0,0,0],[0,H,0]),'pl',[0,0,0],[0,0,0],'Prise 16 broches');a(times(16,i=>at(B(.014,.0016,.0026),[.012,i<8?.005:-.005,-.021+(i%8)*.006])),'cu',[.006,0,0],[0,0,0],'Broches',[.014,0,0]);a(B(.045,.03,.05),'rb',[.06,0,0],[0,0,0],'iCar Pro 2S',[.05,0,0])});

 const PT={moteur:[-1.5,.62,-.1],distri:[-1.49,.6,-.42],huile:[-1.62,.34,-.1],turbo:[-1.24,.7,-.05],froid:[-2,.62,.3],gazole:[.85,.38,.2],echap:[-.35,.26,0],batterie:[-1.12,.88,.45],boite:[-1.46,.5,.55],freins:[XF,RW,.8],habitacle:[-.05,.85,.37],reseau:[1.7,.7,.45]};
 const ZV={moteur:[-1.1,.35],distri:[-2.6,.3],huile:[-1.3,.25],turbo:[-2.1,.45],froid:[-1.9,.35],gazole:[-.7,.45],echap:[.8,.5],batterie:[-.9,.4],boite:[-.9,.35],freins:[-.8,.3],habitacle:[-.7,.4],reseau:[-2.2,.45]};
 const v=new T.Vector3(),bx=new T.Box3(),sph=new T.Sphere();
 for(const k in P){const q=P[k];q.zone=opt.pieces[k].z;q.g.updateMatrixWorld(true);bx.makeEmpty();for(const m of q.parts)bx.expandByObject(m);bx.getBoundingSphere(sph);q.fix=!!q.f;q.f??=sph.center.toArray();q.r??=sph.radius;q.c=new T.Vector3(...q.f);if(!q.fix){bx.makeEmpty();for(const m of q.parts){const e=m.userData.e;if(e)m.position.add(v.set(...e));m.updateMatrixWorld(true);bx.expandByObject(m);m.position.copy(m.userData.p0);m.updateMatrixWorld(true)}bx.getBoundingSphere(sph);q.x??=[...sph.center.toArray(),sph.radius]}q.x??=[...q.f,q.r*1.4];
  for(const m of q.parts){m.geometry.computeBoundingBox();m.userData.c=m.geometry.boundingBox.getCenter(new T.Vector3());m.userData.off=0}}
 // Repère sur le bord de la pièce, pas en son centre quand elle est creuse.
 const anchor=(m,o)=>{const u=m.userData;if(u.an===undefined){const p=m.geometry.attributes.position,c=u.c,b=m.geometry.boundingBox;u.an=c.clone();if(p.count>200){let best=1e9;const w=new T.Vector3(c.x,b.max.y,c.z);for(let i=0;i<p.count;i+=3){v.fromBufferAttribute(p,i);const d=v.distanceToSquared(w);if(d<best){best=d;u.an.copy(v)}}}}return o.copy(u.an).applyMatrix4(m.matrixWorld)};

 // Sol : ombre douce.
 const floor=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,8,64,64,63);g.addColorStop(0,'rgba(0,0,0,.6)');g.addColorStop(.6,'rgba(0,0,0,.35)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const m=new T.Mesh(new T.PlaneGeometry(5.6,2.9),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-H;m.position.y=.002;S.add(m);return m})();

 // Repères cliquables et légendes.
 const pins={},lay=document.createElement('div');lay.className='pins';box.append(lay);
 const pin=(id,n,pick)=>{const b=document.createElement('button');b.type='button';b.className='pin';b.innerHTML='<i></i><span></span>';b.lastChild.textContent=n;b.onclick=pick;b.hidden=true;lay.append(b);return b};
 for(const k in opt.zones)pins[k]={b:pin(k,opt.zones[k].n,()=>opt.onZone?.(k)),p:PT[k]};
 for(const k in P)pins['p:'+k]={b:pin(k,opt.pieces[k].n,()=>opt.onPiece?.(k)),p:P[k].f,z:P[k].zone};
 const tags=document.createElement('div');tags.className='tags';tags.innerHTML='<svg aria-hidden="true"></svg>';box.append(tags);const lines=tags.firstChild;let T0=[];

 let az=-2.45,el=.3,dist=6.5,W=0,Hh=0,raf=0,xr=true,zsel=null,psel=null,ex=0,exGoal=0,base=6.5,seen=true,last=0,clock=0,st={zones:{},pieces:{}};
 const tgt=new T.Vector3(0,.62,0),goal={az:null,el:null,dist:null,tgt:new T.Vector3(0,.62,0)},still=matchMedia('(prefers-reduced-motion:reduce)').matches,w1=new T.Vector3();
 const mats=[...new Set([paint,glass,black,gap,chrome,lamp,tail,rim,...car.children.flatMap(m=>m.isMesh&&!m.userData.k?m.material:[])])],HOME={az:-2.45,el:.3};
 function skin(){// matières et transparence selon ce qui est regardé
  const k=psel?.22:zsel?.6:1;
  for(const m of mats){if(m===lamp||m===tail){m.transparent=false;m.opacity=1;continue}m.transparent=xr;m.opacity=xr?(m===glass?.16:m===paint?.13:.2)*k:1;m.depthWrite=!xr;m.needsUpdate=true}
  for(const id in P){const q=P[id],foc=psel===id,near=!psel&&(!zsel||q.zone===zsel),nat=foc||(!xr&&q.skin);
   q.m.opacity=nat?1:near?.92:psel&&q.zone===P[psel].zone?.1:psel?.025:.12;q.m.depthWrite=near;q.g.visible=xr||foc||!!q.skin||/^(disq|plaq|airbags)/.test(id);
   for(const m of q.parts){const t=nat?m.userData.nat:q.m;m.material=m.userData.arr?[t]:t;m.renderOrder=nat&&t.transparent?3:0;if(m.parent===car)m.visible=!xr||nat||near||!psel}}
  floor.visible=!psel;lay.hidden=!xr;for(const i in pins){const p=pins[i];p.b.hidden=psel?true:zsel?p.z!==zsel:!!p.z}
  tags.hidden=!psel;for(const t of T0)t.el.remove();lines.innerHTML='';T0=[];
  if(psel)for(const m of P[psel].parts)if(m.userData.n){const e=document.createElement('span');e.textContent=m.userData.n;tags.append(e);const l=document.createElementNS('http://www.w3.org/2000/svg','path');lines.append(l);T0.push({m,el:e,l})}
  ask()}
 const near=(a,b,k)=>Math.abs(b-a)<1e-3?b:a+(b-a)*k;
 function draw(now=performance.now()){raf=0;if(!W||!seen)return;const dt=Math.min(.05,(now-last)/1000||0);last=now;const k=still?1:1-Math.exp(-dt*6);let more=false;
  if(goal.az!=null){const d=Math.atan2(Math.sin(goal.az-az),Math.cos(goal.az-az));if(still||Math.abs(d)<.004){az=goal.az;goal.az=null}else{az+=d*k;more=true}}
  if(goal.el!=null){el=near(el,goal.el,k);if(el===goal.el)goal.el=null;else more=true}
  if(goal.dist!=null){const r=goal.dist/dist;if(still||Math.abs(r-1)<.003){dist=goal.dist;goal.dist=null}else{dist*=r**k;more=true}}
  if(tgt.distanceToSquared(goal.tgt)>1e-7){still?tgt.copy(goal.tgt):tgt.lerp(goal.tgt,k);more=true}
  if(ex!==exGoal){ex=still?exGoal:near(ex,exGoal,k);more=true}
  const q=P[psel];
  if(q){for(const m of q.parts){const e=m.userData.e;if(!e)continue;m.position.set(m.userData.p0.x+e[0]*ex,m.userData.p0.y+e[1]*ex,m.userData.p0.z+e[2]*ex);m.userData.off=e[1]*ex}if(q.anim&&!still){clock+=dt;q.anim(clock);for(const m of q.parts){const e=m.userData.e;if(e&&e[2])m.position.z=m.userData.p0.z+e[2]*ex}more=true}}
  const D=dist*(psel?Math.max(1,1.25/(W/Hh)):Math.max(1,1.5/(W/Hh)));cam.near=Math.max(.01,D*.05);cam.aspect=W/Hh;cam.updateProjectionMatrix();cam.position.set(tgt.x+Math.sin(az)*Math.cos(el)*D,Math.max(.03,tgt.y+Math.sin(el)*D),tgt.z+Math.cos(az)*Math.cos(el)*D);cam.lookAt(tgt);R.render(S,cam);
  if(!psel)for(const i in pins){const p=pins[i];if(p.b.hidden)continue;v.set(...p.p).project(cam);p.b.style.transform=`translate(${(v.x+1)/2*W}px,${(1-v.y)/2*Hh}px)`}
  else label();
  if(more)ask()}
 function label(){// légendes en deux colonnes, reliées à leur élément
  const L=[[],[]];for(const t of T0){anchor(t.m,w1).project(cam);t.x=(w1.x+1)/2*W;t.y=(1-w1.y)/2*Hh}
  const S0=[...T0].sort((a,b)=>a.x-b.x);S0.forEach((t,i)=>L[i<S0.length/2?0:1].push(t));
  L.forEach((c,s)=>{c.sort((a,b)=>a.y-b.y);const h=c.map(t=>t.h||=t.el.offsetHeight),tot=h.reduce((a,b)=>a+b,0)+8*(c.length-1);let y=0;const ys=c.map((t,i)=>{y=Math.max(y+(i?8:52),t.y-h[i]/2);const r=y;y+=h[i];return r});let over=y-(Hh-12);for(let i=c.length-1;i>=0&&over>0;i--){const lim=i===c.length-1?Hh-12-h[i]:ys[i+1]-8-h[i];ys[i]=Math.min(ys[i],Math.max(8,lim))}
   c.forEach((t,i)=>{const w=t.w||=t.el.offsetWidth,u=Math.min(W/2-10,Hh*.8),x=s?W/2+u-w:W/2-u;t.el.style.transform=`translate(${x}px,${ys[i]}px)`;const a=s?x-3:x+w+3,b=ys[i]+h[i]/2;t.l.setAttribute('d',`M${a} ${b}L${t.x} ${t.y}m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0`)})})}
 const ask=()=>{if(!raf)raf=requestAnimationFrame(draw)};
 new ResizeObserver(()=>{W=box.clientWidth;Hh=box.clientHeight;for(const t of T0)t.w=t.h=0;if(W&&Hh){R.setSize(W,Hh,false);ask()}}).observe(box);
 new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen)ask()}).observe(box);
 const ptr=new Map();let moved=0,pinch=0;const cv=R.domElement;
 cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);moved=0;goal.az=goal.el=null};
 cv.onpointermove=e=>{const p=ptr.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);
  if(ptr.size===2){const[a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch){goal.dist=null;dist=lim(dist*pinch/d)}pinch=d}else{az-=dx*.008;el=Math.max(-.1,Math.min(1.4,el+dy*.006))}ask()};
 cv.onpointerup=cv.onpointercancel=e=>{ptr.delete(e.pointerId);pinch=0;if(e.type==='pointerup'&&moved<6&&xr&&!psel){const r=cv.getBoundingClientRect(),q=new T.Raycaster();q.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
   const h=q.intersectObjects(Object.values(P).filter(p=>(!zsel||p.zone===zsel)&&p.k!=='feux').flatMap(p=>p.parts),false)[0];if(h)opt.onPiece?.(h.object.userData.k)}};
 const lim=d=>Math.max(base*.3,Math.min(base*1.8,d)),zoom=f=>{goal.dist=lim((goal.dist??dist)*f);ask()};
 cv.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();goal.dist=null;dist=lim(dist*(1+e.deltaY*.004));ask()}},{passive:false});
 const reset=q=>{for(const m of q.parts){m.position.copy(m.userData.p0);m.userData.off=0}};
 const fly=(c,d,a,e)=>{goal.tgt.set(...c);goal.dist=base=d;goal.az=a;goal.el=e;ask()};
 const api={draw:ask,zoom,turn:d=>{goal.az=(goal.az??az)+d;ask()},
  set(s){st=s;for(const k in P){const c=COL[s.pieces?.[k]||'none'],m=P[k].m;m.color.setHex(c);m.emissive.setHex(c);m.emissiveIntensity=c===COL.none?.08:.38}for(const i in pins)pins[i].b.dataset.s=(i.startsWith('p:')?s.pieces?.[i.slice(2)]:s.zones?.[i])||'none';ask()},
  // Va vers une zone, une pièce, ou revient à la voiture entière.
  focus(z,p){if(p===psel&&z===zsel)return;if(psel&&psel!==p)reset(P[psel]);zsel=z||null;psel=P[p]?p:null;ex=exGoal=0;
   if(psel){const q=P[psel];fly(q.f,q.r*4.6,...q.v)}
   else if(zsel){bx.makeEmpty();for(const k in P)if(P[k].zone===zsel)bx.expandByPoint(v.copy(P[k].c).addScalar(Math.min(.3,P[k].r))),bx.expandByPoint(v.copy(P[k].c).addScalar(-Math.min(.3,P[k].r)));bx.getBoundingSphere(sph);const d=Math.min(6.5,Math.max(1.6,sph.radius*4.2));fly(d>=6.4?[0,.62,0]:sph.center.toArray(),d,...ZV[zsel])}
   else fly([0,.62,0],6.5,HOME.az,HOME.el);skin()},
  explode(on){exGoal=on?1:0;if(psel){const q=P[psel],c=on?q.x:[...q.f,q.r];goal.tgt.set(c[0],c[1],c[2]);goal.dist=base=c[3]*4.6}ask()},
  canExplode:k=>!!P[k]?.parts.some(m=>m.userData.e?.some(Boolean)),
  xray(on){xr=on;skin()},paint(c){paint.color.set(c);ask()},view(a,e){az=a;el=e;goal.az=goal.el=null;ask()},settle(){tgt.copy(goal.tgt);for(const k of['az','el','dist'])if(goal[k]!=null){k==='az'?az=goal.az:k==='el'?el=goal.el:dist=goal.dist;goal[k]=null}ex=exGoal;draw()},ids:Object.keys(P)};
 api.set({});skin();return api};
})();
