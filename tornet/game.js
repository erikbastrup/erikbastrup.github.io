import * as T from './three.min.js';
import {cottage,cottageRoof,spire,floorModel,imp,troll,crown,dragon,FH,rnd,TAU,solid,glow} from './models.js?v=6';
import {makeWorld,pathAt,PATHS,SPAWN,WALL} from './world.js?v=6';

const $=id=>document.getElementById(id), cl=(x,a,b)=>Math.max(a,Math.min(b,x)), pick=a=>a[Math.random()*a.length|0];
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}}};
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Speldata ---------- */
const GOAL=20, MAXL=8, BAL={pow:1.65,lin:.22,grow:1.16}; // skada per nivå, monstrens hälsa per våg
const lv=l=>Math.pow(BAL.pow,l-1);
const TYPES={
  arrow:{name:'Jägarloft',desc:'Snabba pilar',skill:'Pilregn',cd:20,rate:.42,dmg:6,range:16},
  cannon:{name:'Kanondäck',desc:'Träffar grupper',skill:'Jättebomb',cd:26,rate:1.9,dmg:15,range:15},
  magic:{name:'Trollkarlstorn',desc:'Hoppande blixtar',skill:'Åskväder',cd:32,rate:1.25,dmg:9,range:13},
  ice:{name:'Isveranda',desc:'Saktar monstren',skill:'Frys alla',cd:28,rate:1.5,dmg:3.5,range:10},
  dragon:{name:'Drakpagod',desc:'Eld på nära håll',skill:'Eldring',cd:30,rate:.24,dmg:3,range:8.5},
  bell:{name:'Klockstuga',desc:'Allt skjuter fortare',skill:'Laga huset',cd:36,rate:9,dmg:0,range:0},
  garden:{name:'Växthus',desc:'Förgiftar monster',rate:1.3,dmg:4,range:14},
  star:{name:'Stjärntorn',desc:'Hårt mot de största',rate:3.2,dmg:42,range:22},
  mill:{name:'Väderkvarn',desc:'Blåser bort monster',rate:3.4,dmg:1.5,range:8.5}
};
const FOE={imp:{hp:13,spd:2.4,dmg:3,s:.95,y:1.75,gold:2},troll:{hp:75,spd:1.15,dmg:7,s:1,y:2.9,gold:6},boss:{hp:160,spd:.85,dmg:11,s:1.75,y:5,gold:35},king:{hp:340,spd:.7,dmg:13,s:2.5,y:7.4,gold:200}};
const foeHp=w=>BAL.lin*(w-1)+Math.pow(BAL.grow,w-1)+(w>GOAL?Math.pow(1.3,w-GOAL)-1:0); // efter målet blir det snabbt svårare
function waveList(w){
  const l=[], n=Math.round(6+w*1.9); for(let i=0;i<Math.min(n,55);i++) l.push('imp');
  if(w>2) for(let i=0;i<Math.min(Math.floor((w-1)*.6),24);i++) l.splice(Math.random()*l.length|0,0,'troll');
  if(w===GOAL) l.splice(l.length*.6|0,0,'king'); else if(w%5===0) for(let i=0;i<Math.min(Math.ceil(w/15),4);i++) l.push('boss');
  return l;
}
/* Allt guld läggs på huset. Har man redan våningen blir köpet en uppgradering. */
const own=t=>G.floors.find(f=>f.type===t), level=t=>t==='base'?G.base:own(t)?.l||0;
const cost=t=>Math.round(t==='base'?35*Math.pow(1.4,G.base-1):own(t)?38*Math.pow(1.55,own(t).l-1):45*Math.pow(1.19,G.floors.length));

/* ---------- Rendering ---------- */
const cv=$('c'), R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
R.toneMapping=T.ACESFilmicToneMapping; R.toneMappingExposure=1.02; R.shadowMap.enabled=true; R.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(), cam=new T.PerspectiveCamera(50,1,.5,600), world=makeWorld(scene);
const V=()=>new T.Vector3(), M=new T.Matrix4(), Q=new T.Quaternion(), E=new T.Euler(), C=new T.Color(), a3=V(), b3=V(), c3=V(), FWD=new T.Vector3(0,0,1);
let comp=null, bloom, quality=+(store.get('tornQ')??2); // 2 = allt, 1 = lägre upplösning, 0 = utan glöd
function resize(){
  const w=innerWidth,h=innerHeight, pr=Math.min(devicePixelRatio||1,[1,1.4,2][quality]);
  R.setPixelRatio(pr); R.setSize(w,h,false); cam.aspect=w/h; cam.fov=w<h?58:46; cam.updateProjectionMatrix();
  if(quality&&!comp){ comp=new T.EffectComposer(R,new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,samples:4})); comp.addPass(new T.RenderPass(scene,cam)); bloom=new T.UnrealBloomPass(new T.Vector2(w/2,h/2),.42,.55,.92); comp.addPass(bloom); comp.addPass(new T.OutputPass()); }
  if(comp){ comp.setPixelRatio(pr); comp.setSize(w,h); bloom.setSize(w*pr/2,h*pr/2); }
}
addEventListener('resize',resize);

/* Kamera: dra för att snurra, nyp eller scrolla för att zooma */
const view={yaw:.42,pitch:.36,zoom:1,h:5,shake:0}, ptr=new Map(); let pinch=0, press=null;
cv.addEventListener('pointerdown',e=>{ ptr.set(e.pointerId,[e.clientX,e.clientY]); press=ptr.size===1?{x:e.clientX,y:e.clientY,t:e.timeStamp}:null; try{cv.setPointerCapture(e.pointerId)}catch{} pinch=0; });
cv.addEventListener('pointermove',e=>{ const o=ptr.get(e.pointerId); if(!o) return; const dx=e.clientX-o[0], dy=e.clientY-o[1]; o[0]=e.clientX; o[1]=e.clientY;
  if(ptr.size===1){ if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<8) return; view.yaw-=dx*.007; view.pitch=cl(view.pitch+dy*.005,.1,1.25); }
  else{ const [p,q]=[...ptr.values()], d=Math.hypot(p[0]-q[0],p[1]-q[1]); if(pinch) view.zoom=cl(view.zoom*pinch/d,.5,1.6); pinch=d; } });
for(const t of ['pointerup','pointercancel']) cv.addEventListener(t,e=>{ ptr.delete(e.pointerId); pinch=0; if(t==='pointerup'&&press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<12&&e.timeStamp-press.t<500) tap(e.clientX,e.clientY); press=null; });
cv.addEventListener('wheel',e=>{ e.preventDefault(); view.zoom=cl(view.zoom*Math.exp(e.deltaY*.001),.5,1.6); },{passive:false});
function camera(dt){
  view.h+=((coll?Math.max(5,towerH()-coll.drop):towerH())-view.h)*Math.min(1,dt*2);
  const port=innerWidth<innerHeight, h=view.h, build=G.state==='pick', full=Math.tan(cam.fov*Math.PI/360)*2;
  const low=G.menu&&port, wd=(low?(h+5)/(.3*full):build?Math.max(port?19:15,h+(port?7:6))/full:port?25+h*.95:21+h*1.05)*view.zoom; // med menyn öppen får tornet plats ovanför den
  const ty=h*.5+(low?-wd*full*.262:build?-.6:port?-.6:.3), e=Math.min(1,dt*3.5);
  view.d=view.d===undefined?wd:view.d+(wd-view.d)*e; view.ty=view.ty===undefined?ty:view.ty+(ty-view.ty)*e; const d=view.d;
  if(G.state==='menu'&&!calm&&!ptr.size) view.yaw+=dt*.06;
  const s=calm?0:view.shake; view.shake*=Math.exp(-dt*6);
  cam.position.set(Math.sin(view.yaw)*Math.cos(view.pitch)*d+rnd(-s,s),view.ty+Math.sin(view.pitch)*d+rnd(-s,s),Math.cos(view.yaw)*Math.cos(view.pitch)*d+rnd(-s,s));
  cam.lookAt(0,view.ty,0);
}

/* ---------- Partiklar ---------- */
const PN=900, PA=[], pg=new T.BufferGeometry(), pp=new Float32Array(PN*3), pc=new Float32Array(PN*4), ps=new Float32Array(PN*2);
for(const [n,a,s] of [['position',pp,3],['c',pc,4],['s',ps,2]]) pg.setAttribute(n,new T.BufferAttribute(a,s).setUsage(T.DynamicDrawUsage));
const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{px:{value:800}},
  vertexShader:'attribute vec4 c;attribute vec2 s;varying vec4 k;varying float g;uniform float px;void main(){k=c;g=s.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=s.x*px/-p.z;}',
  fragmentShader:'varying vec4 k;varying float g;void main(){float r=length(gl_PointCoord-.5)*2.;float a=k.a*smoothstep(1.,.35,r);if(a<.01)discard;gl_FragColor=vec4(k.rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-g));}'});
const pts=new T.Points(pg,pm); pts.frustumCulled=false; scene.add(pts);
/** o: v fart, s storlek, s2 slutstorlek, t livslängd, g tyngd, add glöd, a täthet */
function puff(x,y,z,color,o){ if(PA.length>=PN) return; C.set(color); const v=o.v||0; PA.push({x,y,z,vx:rnd(-v,v)+(o.vx||0),vy:rnd(-v,v)*.6+(o.vy||0),vz:rnd(-v,v)+(o.vz||0),r:C.r*(o.b||1),g:C.g*(o.b||1),b:C.b*(o.b||1),s:o.s||.3,s2:o.s2??0,t:0,T:(o.t||.6)*rnd(.7,1.3),gr:o.g||0,add:o.add||0,a:o.a??1}); }
function burst(x,y,z,color,n,o){ for(let i=0;i<n;i++) puff(x,y,z,color,o); }
function particles(dt){
  let n=0; for(let i=PA.length-1;i>=0;i--){ const p=PA[i]; p.t+=dt; if(p.t>=p.T){ PA[i]=PA[PA.length-1]; PA.pop(); continue; }
    p.vy-=p.gr*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.z+=p.vz*dt; if(p.gr&&p.y<.08){ p.y=.08; p.vy*=-.35; p.vx*=.6; p.vz*=.6; } }
  for(const p of PA){ const k=p.t/p.T; pp.set([p.x,p.y,p.z],n*3); pc.set([p.r,p.g,p.b,p.a*(1-k*k)],n*4); ps.set([p.s+(p.s2-p.s)*k,p.add],n*2); n++; }
  pg.setDrawRange(0,n); for(const a of Object.values(pg.attributes)) a.needsUpdate=true;
  pm.uniforms.px.value=R.domElement.height/(2*Math.tan(cam.fov*Math.PI/360));
}

/* ---------- Instanser: fiender, projektiler, livmätare ---------- */
const inst=(g,m,n,sh)=>{ const i=new T.InstancedMesh(g,m,n); i.count=0; i.frustumCulled=false; i.castShadow=!!sh; i.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(i); return i; };
const [ig,ie]=imp(), [tg,te]=troll(), FN=140, kingCrown=crown().map((g,i)=>inst(g,i?glow:solid,2,!i));
const im={imp:[inst(ig,solid,FN,1),inst(ie,glow,FN)],troll:[inst(tg,solid,FN,1),inst(te,glow,FN)]};
for(const k in im) for(let i=0;i<FN;i++) im[k][0].setColorAt(i,C.set('#fff'));
const arrowG=new T.CylinderGeometry(.035,.035,.9,5).rotateX(Math.PI/2), iArrow=inst(arrowG,new T.MeshBasicMaterial({color:new T.Color(2.2,1.5,.7)}),160), iBall=inst(new T.SphereGeometry(.24,12,9),new T.MeshStandardMaterial({color:'#2f2d3a',roughness:.4}),40,1);
const barG=new T.PlaneGeometry(1,1), iBack=inst(barG,new T.MeshBasicMaterial({color:'#2a1836'}),FN), iBar=inst(barG,new T.MeshBasicMaterial({color:'#ff7a5c'}),FN); iBar.renderOrder=1;
// Blixtar: band som alltid vänds mot kameran
const ZN=600, zg=new T.BufferGeometry(), zp=new Float32Array(ZN*18); zg.setAttribute('position',new T.BufferAttribute(zp,3).setUsage(T.DynamicDrawUsage));
const zm=new T.Mesh(zg,new T.MeshBasicMaterial({color:new T.Color(1.6,2.4,4),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})); zm.frustumCulled=false; scene.add(zm);
let bolts=[];
function bolt(a,b,w=.1){ const n=Math.max(4,a.distanceTo(b)*1.3|0), p=[]; for(let i=0;i<=n;i++){ const k=i/n, j=i&&i<n?.32+w:0; p.push(new T.Vector3().lerpVectors(a,b,k).add(new T.Vector3(rnd(-j,j),rnd(-j,j),rnd(-j,j)))); } bolts.push({p,w,t:.2}); }
function drawBolts(dt){ let n=0; bolts=bolts.filter(b=>(b.t-=dt)>0);
  for(const b of bolts) for(let i=0;i+1<b.p.length&&n<ZN;i++,n++){ const p=b.p[i],q=b.p[i+1]; a3.subVectors(q,p).cross(b3.subVectors(cam.position,p)).normalize().multiplyScalar(b.w*b.t*5);
    const s=a3; zp.set([p.x-s.x,p.y-s.y,p.z-s.z,p.x+s.x,p.y+s.y,p.z+s.z,q.x+s.x,q.y+s.y,q.z+s.z,p.x-s.x,p.y-s.y,p.z-s.z,q.x+s.x,q.y+s.y,q.z+s.z,q.x-s.x,q.y-s.y,q.z-s.z],n*18); }
  zg.setDrawRange(0,n*6); zg.attributes.position.needsUpdate=true; }

/* ---------- Huset ---------- */
const house=new T.Group(); scene.add(house);
const ck=cottage(), BH=ck.h, r1=cottageRoof(), r2=spire(), roofs=[r1.build(),r2.build()]; let base=ck.build(); house.add(base,...roofs);
const lamp=new T.PointLight('#ff9d4c',45,15,1.8); lamp.position.set(0,2.4,4.2); scene.add(lamp);
const drake=dragon(); drake.visible=false; scene.add(drake);
const roof={y:BH,vy:0}; let coll=null;
const slotY=i=>BH+i*FH, towerH=()=>slotY(G.floors.length)+3.4;
function settle(o,target,dt){ // fjädrar ned på plats
  o.vy-=(o.y>target+.02?34:0)*dt; o.y+=o.vy*dt; let hit=0; if(o.y<=target){ hit=-o.vy; o.y=target; o.vy=hit>4?hit*.18:0; } return hit; }
/* Raset: tornet skakar, lutar och störtar. Varje del krossas mot marken till skrot som blir en hög. */
const CN=560, chunks=[], iChunk=inst(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.9}),CN,1); iChunk.receiveShadow=true; for(let i=0;i<CN;i++) iChunk.setColorAt(i,C.set('#fff'));
const PAL={base:['#f0d9b0','#6e4128','#8d8595','#a79dac'],arrow:['#a8683c','#6e4128','#4f8d5a','#c98a4c'],cannon:['#b59a86','#8f7a78','#c4a990','#4a4a5c'],magic:['#cfc3e6','#a18fc9','#efe6fb','#ff6fc0'],ice:['#a9d4ec','#e8f6ff','#5d8fc0'],dragon:['#b83232','#3b3350','#e8b04a'],bell:['#f0d9b0','#8a5230','#e8b04a'],garden:['#6fae7a','#f1ead8','#3f8f52'],star:['#2f3f80','#c9a45c','#e8d9b8'],mill:['#f3e6cc','#6e4128','#e8705a'],roof:['#2f7f86','#39909a','#6e4128','#b9483f']};
function chunk(x,y,z,pal,a,k){ if(chunks.length>=CN) return; const plank=Math.random()<.35, s=rnd(.22,.55), o=rnd(-.9,.9)+a;
  iChunk.setColorAt(chunks.length,C.set(pick(pal)).multiplyScalar(rnd(.75,1.05))); iChunk.instanceColor.needsUpdate=true;
  chunks.push({x,y,z,vx:Math.sin(o)*k*rnd(.2,1),vy:rnd(-1,3.5),vz:Math.cos(o)*k*rnd(.2,1),r:[rnd(0,6),rnd(0,6),rnd(0,6)],w:[rnd(-7,7),rnd(-7,7)],s:plank?[s*.35,s*.35,s*rnd(2,3.6)]:[s,s*rnd(.5,.9),s*rnd(.7,1.3)],up:rnd(.15,1)}); }
function crush(p,x,y,z){ p.m.visible=false; p.gone=true; const n=p.k==='base'?50:42; for(let i=0;i<n;i++){ const a=rnd(0,TAU), r=Math.sqrt(Math.random())*2; chunk(x+Math.sin(a)*r,Math.max(.4,y+rnd(.2,FH)),z+Math.cos(a)*r,PAL[p.k],a,6.5); }
  for(let i=0;i<20;i++){ const a=rnd(0,TAU); puff(x+Math.sin(a)*1.8,rnd(.3,1.4),z+Math.cos(a)*1.8,pick(['#e6d2bd','#c9b2a6','#b7a3a8']),{vx:Math.sin(a)*rnd(3,7),vz:Math.cos(a)*rnd(3,7),vy:rnd(.3,1.6),s:1.1,s2:3.6,t:1.8,a:.5}); }
  view.shake=Math.max(view.shake,.55); snd('crash'); }
function collapse(dt){
  const c=coll; c.t+=dt; const t=c.t-.6, S=Math.sin(c.a), K=Math.cos(c.a), live=c.parts.filter(p=>!p.gone);
  if(t<0){ view.shake=Math.max(view.shake,.12); if(Math.random()<dt*45){ const p=pick(c.parts), a=rnd(0,TAU); puff(Math.sin(a)*2,p.y+rnd(0,2),Math.cos(a)*2,'#dcc8b6',{vx:Math.sin(a)*2,vz:Math.cos(a)*2,s:.4,s2:1.4,t:.8,a:.6}); chunk(Math.sin(a)*2,p.y+1,Math.cos(a)*2,PAL[p.k],a,2.5); } }
  else{ c.v=Math.min(17,c.v+11*dt); c.drop+=c.v*dt; c.lean=Math.min(.5,c.lean+dt*(.06+c.lean*1.1)); if(live.length>1&&Math.random()<dt*40){ const p=pick(live), a=rnd(0,TAU); chunk(p.x+Math.sin(a)*2,p.py+1,p.z+Math.cos(a)*2,PAL[p.k],a,3); } }
  Q.setFromAxisAngle(a3.set(K,0,-S),c.lean);
  for(const p of live){ const y=p.y-c.drop, b=c.lean*Math.max(0,y)*.75, j=t<0?.05*(1+p.y*.06):0; p.py=y; p.x=S*b+rnd(-j,j); p.z=K*b+rnd(-j,j);
    if(p.k==='roof'){ const g=1.1; if(y<g){ if(!p.land){ p.land=1; p.lx=p.x; p.lz=p.z; for(let i=0;i<34;i++) chunk(p.x,1.5,p.z,PAL.roof,rnd(0,TAU),6); for(let i=0;i<30;i++){ const a=rnd(0,TAU); puff(p.x,.8,p.z,'#d9c4b2',{vx:Math.sin(a)*6,vz:Math.cos(a)*6,vy:1,s:1.2,s2:3.8,t:2,a:.5}); } view.shake=.9; snd('big'); }
        p.land+=dt*2.6; const k=Math.min(1,p.land-1), e=k*k*(3-2*k); Q.setFromAxisAngle(a3.set(K,0,-S),c.lean+e*(1.25-c.lean)); p.m.position.set(p.lx+S*e*1.5,g+Math.sin(k*Math.PI)*.5+e*.35,p.lz+K*e*1.5); p.m.quaternion.copy(Q); continue; } }
    else if(y<-1.1){ crush(p,p.x,y,p.z); c.v*=.86; continue; }
    p.m.position.set(p.x,y,p.z); p.m.quaternion.copy(Q); }
}
function drawChunks(dt){ let i=0; const H=coll?1+coll.parts.length*.16:1;
  for(const c of chunks){ if(!c.still){ c.vy-=17*dt; c.x+=c.vx*dt; c.y+=c.vy*dt; c.z+=c.vz*dt; c.r[0]+=c.w[0]*dt; c.r[2]+=c.w[1]*dt; const g=.12+Math.max(0,1-Math.hypot(c.x,c.z)/4.6)*H*c.up;
      if(c.y<g&&c.vy<0){ c.y=g; c.vy*=-.28; c.vx*=.55; c.vz*=.55; c.w[0]*=.4; c.w[1]*=.4; if(c.vy<.7) c.still=true; } }
    put(iChunk,i++,c.x,c.y,c.z,Q.setFromEuler(E.set(...c.r,'YXZ')),...c.s); }
  iChunk.count=i; if(i) iChunk.instanceMatrix.needsUpdate=true; }
function tower(dt){
  drawChunks(dt); if(coll) return collapse(dt);
  G.floors.forEach((f,i)=>{ const hit=settle(f,slotY(i),dt); if(hit>7){ f.sq=1; view.shake=.25; snd('thud'); for(let k=0;k<22;k++){ const a=rnd(0,TAU); puff(Math.sin(a)*2.2,f.y+.1,Math.cos(a)*2.2,'#e8cdb0',{vx:Math.sin(a)*3,vz:Math.cos(a)*3,vy:.6,s:.5,s2:1.3,t:.7,a:.55}); } }
    f.sq*=Math.exp(-dt*7); f.pop=Math.max(0,f.pop-dt*1.6); const w=1-i*.018, q=Math.sin(f.sq*7)*f.sq*.13, p=1+Math.sin(f.pop*Math.PI)*.18; f.mesh.scale.set(w*p*(1+q),1-q,w*p*(1+q)); f.mesh.position.y=f.y; if(f.mesh.spin) f.mesh.spin.rotation.y+=dt*1.2; if(f.mesh.sails){ f.gust=(f.gust||0)*Math.exp(-dt*1.2); for(const s of f.mesh.sails) s.rotation.z-=dt*(1+f.gust*9); } });
  const n=G.floors.length, top=n?G.floors[n-1].y+FH:BH; if(roof.y<top){ roof.y=top; roof.vy=Math.max(0,roof.vy); } settle(roof,top,dt);
  roofs[0].visible=!n&&!coll; roofs[1].visible=!!n&&!coll; base.visible=!coll; for(const r of roofs) r.position.y=roof.y;
}
function addFloor(type,l=1){
  const f={type,l,mesh:floorModel(type,l),y:slotY(G.floors.length)+9,vy:0,sq:0,pop:0,cd:.5}; G.floors.push(f); house.add(f.mesh); roof.y=f.y+FH+1; roof.vy=0; }
function sparkle(y,h){ for(let k=0;k<50;k++){ const a=rnd(0,TAU); puff(Math.sin(a)*2.3,y+rnd(0,h),Math.cos(a)*2.3,'#ffc860',{vx:Math.sin(a)*4,vz:Math.cos(a)*4,vy:2,s:.35,t:1,add:1,b:1.8,g:3}); } }
function upFloor(f){ house.remove(f.mesh); f.mesh.traverse(o=>o.geometry?.dispose()); f.l++; f.mesh=floorModel(f.type,f.l); house.add(f.mesh); f.pop=1; sparkle(f.y,FH); snd('merge'); }
function setBase(l){ house.remove(base); G.base=l; base=cottage(l).build(); house.add(base); }

/* ---------- Spelläge ---------- */
const G={state:'menu',wave:0,hp:100,max:100,floors:[],foes:[],shots:[],queue:[],spawn:0,cd:{},wait:0,fx:[],gold:0,base:1,menu:false};
let speed=1, best=+(store.get('tornBest')||0);
const pos=(f,h=.5)=>c3.set(f.x,FOE[f.k].y*h,f.z);
function reset(){ for(const f of G.floors) house.remove(f.mesh); coll=null; chunks.length=0; lamp.intensity=45; for(const m of [base,...roofs]){ m.position.set(0,0,0); m.rotation.set(0,0,0); m.visible=true; } Object.assign(G,{state:'wait',wave:0,hp:100,max:100,floors:[],foes:[],shots:[],queue:[],cd:{},fx:[],sling:0,gold:85,menu:false}); setBase(1); roof.y=BH; world.storm.value=0; $('hud').style.display=''; skills(); hud(); }
function startWave(){ G.wave++; G.queue=waveList(G.wave); G.spawn=0; G.gapT=Math.max(.16,Math.min(1,15/G.queue.length)); G.lanes=Math.min(PATHS,1+Math.ceil(G.wave/2)); G.lane0=Math.random()*PATHS|0; G.state='play'; hud(); say(G.wave===GOAL?'Trollkungen kommer!':G.wave%5?`Våg ${G.wave}`:`Våg ${G.wave}: Storttroll!`); snd('horn'); }
function spawnFoe(k){ const t=FOE[k], hp=t.hp*foeHp(G.wave), f={k,path:(G.lane0+(Math.random()*G.lanes|0)*2)%PATHS,off:rnd(-1.2,1.2),r:SPAWN,hp,max:hp,spd:t.spd*rnd(.9,1.1),ph:rnd(0,6),hit:0,atk:.4,die:0,x:0,z:0}; pathAt(f.path,f.r,f.off,f); G.foes.push(f); }
function earn(g){ G.gold+=g; hud(); }
function hurt(f,d){ if(f.die) return; f.hp-=d; f.hit=1; if(f.hp<=0){ f.die=.001; earn(FOE[f.k].gold); burst(f.x,1.2,f.z,'#ffd25a',Math.min(12,2+FOE[f.k].gold/3|0),{v:1.6,vy:5,s:.3,s2:.22,t:.8,g:13,b:1.7,add:.5}); const y=FOE[f.k].y*.5; burst(f.x,y,f.z,f.k==='imp'?'#a6e07a':'#b9b6d8',f.k==='imp'?7:16,{v:3,s:.5,s2:1.1,t:.6,a:.8}); burst(f.x,y,f.z,'#d9a0ff',6,{v:3,s:.22,t:.8,add:1,b:1.8,vy:2,g:5}); snd('pop'); } }
const alive=()=>G.foes.filter(f=>!f.die);
function nearest(rg,not){ let b=null; for(const f of G.foes) if(!f.die&&f.r<rg&&!(not&&not.has(f))&&(!b||f.r<b.r)) b=f; return b; }
function cluster(rg,rad){ let b=null,m=-1; for(const f of G.foes) if(!f.die&&f.r<rg){ let n=0; for(const o of G.foes) if(!o.die&&Math.hypot(o.x-f.x,o.z-f.z)<rad) n+=o.k==='imp'?1:4; if(n>m){m=n;b=f;} } return b; }
function blast(x,z,rad,d,big){ for(const f of G.foes) if(!f.die){ const q=Math.hypot(f.x-x,f.z-z); if(q<rad+.5) hurt(f,d*(q<rad*.5?1:.65)); }
  const n=big?70:16; burst(x,.5,z,'#ff9a3c',n,{v:rad*2.4,s:big?1:.55,t:.5,add:1,b:2.2,vy:2}); burst(x,.6,z,'#6b5a68',n*.7|0,{v:rad*1.3,s:.7,s2:big?3:1.7,t:1.1,a:.6,vy:1.4}); burst(x,.3,z,'#8a6a4a',n*.6|0,{v:rad*2,s:.22,s2:.15,t:.9,g:14,vy:6}); view.shake=Math.max(view.shake,big?.9:.12); snd(big?'big':'boom'); }
/** Var fienden är om t sekunder. */
const ahead=(f,t)=>pathAt(f.path,Math.max(WALL,f.r-pace(f)*t),f.off,{});
function shootArrow(y,f,d,rad=2){ const l=Math.hypot(f.x,f.z)||1; G.shots.push({k:'a',p:new T.Vector3(f.x/l*rad,y,f.z/l*rad),d:new T.Vector3(f.x,1,f.z).normalize(),f,dmg:d}); }
function ringFx(r,c,n){ for(let i=0;i<n;i++){ const a=i/n*TAU; puff(Math.sin(a)*2.6,.5,Math.cos(a)*2.6,c,{vx:Math.sin(a)*r*1.5,vz:Math.cos(a)*r*1.5,s:.5,s2:1,t:.5,a:.5,add:.6}); } }
const haste=()=>1+Math.min(.6,.08*level('bell'));
/** Fart just nu, med kyla och frysning. */
const pace=f=>f.frz>0?0:f.spd*(f.slowT>0?1-f.slowK:1);
/** Drakens läge: cirklar runt pagoden, vänder nosen mot färdriktningen. */
const dragonAt=fl=>({x:Math.sin(T0*.9)*4.4,y:Math.max(fl.y,3)+1.3+Math.sin(T0*1.7)*.4,z:Math.cos(T0*.9)*4.4});
function fire(fl,i){
  const t=TYPES[fl.type], y=fl.y+1.1, dmg=t.dmg*lv(fl.l);
  if(fl.type==='arrow'){ const f=nearest(t.range); if(!f) return false; shootArrow(y,f,dmg,2.4); snd('bow'); }
  else if(fl.type==='cannon'){ const f=cluster(t.range,2.6); if(!f) return false; const T0=.45+f.r*.035, p=ahead(f,T0), l=Math.hypot(p.x,p.z); G.shots.push({k:'b',a:new T.Vector3(p.x/l*2.8,y,p.z/l*2.8),b:new T.Vector3(p.x,.2,p.z),t:0,T:T0,dmg,rad:2.5+fl.l*.15}); burst(p.x/l*3,y,p.z/l*3,'#ffb060',6,{v:1.5,vx:p.x/l*4,vz:p.z/l*4,s:.45,t:.25,add:1,b:2}); burst(p.x/l*3,y,p.z/l*3,'#cfc0c8',5,{v:1,s:.5,s2:1.3,t:.8,a:.5}); fl.sq=.35; snd('cannon'); }
  else if(fl.type==='ice'){ let n=0; for(const f of G.foes) if(!f.die&&f.r<t.range){ n++; f.slowT=1.7; f.slowK=Math.min(.55,.27+.04*fl.l); hurt(f,dmg); burst(f.x,.5,f.z,'#d8f5ff',2,{v:1,s:.3,t:.6,a:.8}); } if(!n) return false; ringFx(t.range,'#bfefff',26); snd('ice'); }
  else if(fl.type==='dragon'){ const f=nearest(t.range); if(!f) return false; const h=dragonAt(fl), tx=f.x-h.x, tz=f.z-h.z, ty=.6-h.y; for(let n=0;n<5;n++) puff(h.x,h.y,h.z,n<2?'#ffd060':'#ff7a2c',{v:1,vx:tx*2.2,vy:ty*2.2,vz:tz*2.2,s:.3,s2:1.5,t:.42,add:1,b:1.8,a:.8}); for(const o of G.foes) if(!o.die&&Math.hypot(o.x-f.x,o.z-f.z)<2.2) hurt(o,dmg); snd('fire'); }
  else if(fl.type==='garden'){ let f=null; for(const o of G.foes) if(!o.die&&o.r<t.range&&(!f||(o.psT>0)-(f.psT>0)<0||((o.psT>0)===(f.psT>0)&&o.hp>f.hp))) f=o; if(!f) return false;
    const l=Math.hypot(f.x,f.z)||1; for(let n=0;n<9;n++){ const k=n/8; puff(f.x*k+f.x/l*2.4*(1-k),y+(.8-y)*k+Math.sin(k*Math.PI)*1.8,f.z*k+f.z/l*2.4*(1-k),'#a6f06a',{v:.2,s:.32,s2:.1,t:.3+k*.4,a:.9}); }
    burst(f.x,.7,f.z,'#8fe05a',9,{v:1.6,s:.6,s2:1.4,t:.9,a:.45}); for(const o of G.foes) if(!o.die&&Math.hypot(o.x-f.x,o.z-f.z)<1.9){ o.psT=4; o.psD=dmg; } snd('bow'); }
  else if(fl.type==='star'){ let f=null; for(const o of G.foes) if(!o.die&&o.r<t.range&&(!f||o.hp>f.hp)) f=o; if(!f) return false; const l=Math.hypot(f.x,f.z)||1, a=new T.Vector3(f.x/l*3,y+.3,f.z/l*3), b=pos(f).clone(); for(const w of [.42,.16]) bolts.push({p:[a,b],w,t:.3}); burst(b.x,b.y,b.z,'#fff0a8',14,{v:4,s:.35,t:.45,add:1,b:2.2}); hurt(f,dmg); snd('beam'); }
  else if(fl.type==='mill'){ let n=0; for(const f of G.foes) if(!f.die&&f.r<t.range){ n++; f.push=(1.2+.09*fl.l)*(f.k==='imp'?1:f.k==='troll'?.6:.15); hurt(f,dmg); } if(!n) return false; fl.gust=1; ringFx(t.range+2,'#f4f1ff',34); snd('wind'); }
  else if(fl.type==='bell'){ fl.sq=.4; ringFx(5,'#ffdf8a',18); snd('bell'); }
  else{ let f=nearest(t.range); if(!f) return false; const seen=new Set(), l=Math.hypot(f.x,f.z); let from=new T.Vector3(f.x/l*2.7,y,f.z/l*2.7);
    for(let n=0;n<2+fl.l&&f;n++){ seen.add(f); const to=pos(f).clone(); bolt(from,to,.09); burst(to.x,to.y,to.z,'#8fe4ff',4,{v:2.5,s:.25,t:.3,add:1,b:2}); hurt(f,dmg*Math.pow(.85,n)); from=to; let b=null,m=4.2; for(const o of G.foes) if(!o.die&&!seen.has(o)){ const q=Math.hypot(o.x-f.x,o.z-f.z); if(q<m){m=q;b=o;} } f=b; } snd('zap'); }
  return true;
}
/** Skills verkar med de sammanlagda nivåerna för våningstypen. */
const power=t=>G.floors.reduce((s,f)=>s+(f.type===t?lv(f.l):0),0);
function cast(t){
  if(G.state!=='play'||G.cd[t]>0||(t==='bell'?G.hp>=G.max:!alive().length)) return; const p=power(t); if(!p) return; G.cd[t]=TYPES[t].cd; snd('skill');
  if(t==='arrow') G.fx.push({k:t,t:2.4,n:0,p});
  if(t==='ice'){ for(const f of alive()) f.frz=(f.k==='boss'||f.k==='king'?1.8:3.2)+.2*level('ice'); ringFx(20,'#d8f6ff',60); snd('ice'); }
  if(t==='dragon') G.fx.push({k:t,t:1.1,n:0,p,r:2.5,hit:new Set()});
  if(t==='bell'){ G.hp=Math.min(G.max,G.hp+G.max*(.22+.04*level('bell'))); hud(); sparkle(0,towerH()); snd('bell'); }
  if(t==='magic') G.fx.push({k:t,t:3.2,n:.5,p});
  if(t==='cannon'){ const f=cluster(SPAWN,4.5), q=ahead(f,.95); G.shots.push({k:'b',big:1,a:new T.Vector3(0,towerH(),0),b:new T.Vector3(q.x,.2,q.z),t:0,T:.95,dmg:75*p,rad:5}); }
}
function effects(dt){
  let storm=0;
  for(const x of G.fx){ x.t-=dt; x.n-=dt;
    if(x.k==='arrow') while(x.n<=0&&x.t>0){ x.n+=.045; const f=pick(alive().length?alive():[null]); if(!f) break; const p=ahead(f,.4); p.x+=rnd(-.6,.6); p.z+=rnd(-.6,.6); G.shots.push({k:'r',p:new T.Vector3(p.x+3,15,p.z-3),b:new T.Vector3(p.x,0,p.z),d:new T.Vector3(-3,-15,3).normalize(),dmg:9*x.p}); }
    if(x.k==='dragon'){ x.r+=dt*15; for(const f of alive()) if(f.r<x.r&&!x.hit.has(f)){ x.hit.add(f); hurt(f,42*x.p); } for(let i=0;i<14;i++){ const a=rnd(0,TAU); puff(Math.sin(a)*x.r,.5,Math.cos(a)*x.r,i%3?'#ff7a2c':'#ffd060',{v:1,vy:2.5,s:.9,s2:.2,t:.5,add:1,b:1.9}); } }
    if(x.k==='magic'){ storm=Math.min(1,x.t*1.5); while(x.n<=0&&x.t>.4){ x.n+=.17; const f=pick(alive().length?alive():[null]); if(!f) break; bolt(new T.Vector3(f.x+rnd(-3,3),20,f.z+rnd(-3,3)),new T.Vector3(f.x,.1,f.z),.28); for(const o of alive()) if(Math.hypot(o.x-f.x,o.z-f.z)<1.8) hurt(o,26*x.p); burst(f.x,.4,f.z,'#8fdcff',12,{v:5,s:.4,t:.4,add:1,b:2.4}); view.shake=.22; snd('zap'); } } }
  G.fx=G.fx.filter(x=>x.t>0); world.storm.value+=(storm-world.storm.value)*Math.min(1,dt*6);
}
function shots(dt){
  G.shots=G.shots.filter(s=>{
    if(s.k==='a'){ if(s.f.die) s.gone=(s.gone||0)+dt; if(s.gone>.25) return false; a3.copy(pos(s.f)).sub(s.p); const l=a3.length(), st=34*dt; s.d.copy(a3).normalize(); if(l<=st){ if(!s.f.die){ hurt(s.f,s.dmg); burst(s.f.x,1,s.f.z,'#ffe0a0',3,{v:2,s:.18,t:.25,add:1,b:1.6}); } return false; } s.p.addScaledVector(s.d,st); return true; }
    if(s.k==='r'){ s.p.addScaledVector(s.d,38*dt); if(s.p.y>0) return true; for(const f of G.foes) if(!f.die&&Math.hypot(f.x-s.b.x,f.z-s.b.z)<1.1) hurt(f,s.dmg); burst(s.b.x,.15,s.b.z,'#ffd68a',3,{v:2.2,s:.25,t:.3,add:1,b:1.6}); return false; }
    s.t+=dt; if(s.t>=s.T){ blast(s.b.x,s.b.z,s.rad,s.dmg,s.big); return false; }
    const k=s.t/s.T; s.p=(s.p||V()).lerpVectors(s.a,s.b,k); s.p.y+=Math.sin(k*Math.PI)*(s.big?6:2.4); puff(s.p.x,s.p.y,s.p.z,s.big?'#ff9a4c':'#a898a8',{s:s.big?.9:.3,s2:.1,t:.35,a:.5,add:s.big?1:0,b:s.big?2:1}); return true; });
}
function step(dt){ // ett steg av spelregler, utan ritning
  for(const k in G.cd) G.cd[k]=Math.max(0,G.cd[k]-dt);
  if(G.state==='wait'&&(G.wait-=dt)<=0) startWave();
  if(G.state==='play'){
    if(G.queue.length&&(G.spawn-=dt)<=0){ G.spawn=G.gapT*rnd(.6,1.4); spawnFoe(G.queue.shift()); }
    for(const f of G.foes){ if(f.die) continue; f.slowT=(f.slowT||0)-dt;
      if(f.psT>0){ f.psT-=dt; if((f.psN=(f.psN||0)-dt)<=0){ f.psN=.5; puff(f.x,FOE[f.k].y,f.z,'#9be85e',{vy:1,s:.35,s2:.7,t:.6,a:.6}); hurt(f,f.psD*.5); if(f.die) continue; } }
      if(f.push>0){ const d=Math.min(f.push,dt*7); f.push-=d; f.r=Math.min(SPAWN-1,f.r+d); pathAt(f.path,f.r,f.off,f); continue; } if((f.frz=(f.frz||0)-dt)>0) continue; const t=FOE[f.k], v=pace(f), stop=WALL+(f.k==='king'?2:f.k==='boss'?1:0);
      if(f.r>stop){ f.r=Math.max(stop,f.r-v*dt); f.ph+=dt*v*(f.k==='imp'?5:3.4); pathAt(f.path,f.r,f.off,f); }
      else if((f.atk-=dt)<=0){ f.atk=1.3; f.lunge=1; damage(t.dmg*(1+.09*(G.wave-1))); if(G.state!=='play') return; } }
    if((G.sling-=dt)<=0){ const f=nearest(14); if(f){ shootArrow(1.8,f,6*(1+.05*G.wave),2); G.sling=.55/(1+1.6*(haste()-1)*2); snd('bow'); } }
    G.floors.forEach((f,i)=>{ if((f.cd-=dt)<=0) f.cd=fire(f,i)?TYPES[f.type].rate*rnd(.92,1.08)/(f.type==='bell'||f.type==='mill'?1:haste()):.12; });
    if(!G.queue.length&&!alive().length&&!G.shots.some(s=>s.k==='b')){ G.state='clear'; G.wait=1.1; if(G.wave>best){ best=G.wave; store.set('tornBest',best); } const b=15+G.wave*3; earn(b); say(`Vågen klarad! +${b} guld`); snd('win'); }
  }else if(G.state==='clear'&&(G.wait-=dt)<=0){ if(G.wave===GOAL) victory(); else shop(); }
  shots(dt); effects(dt); G.foes=G.foes.filter(f=>!f.die||(f.die+=dt)<.28);
}
function damage(d){ G.hp-=d; view.shake=Math.max(view.shake,.14); hud(); snd('hit'); if(G.hp<=0) fall(); }
function fall(){
  G.hp=0; G.state='over'; G.menu=false; drawMenu(); G.wait=4.4; G.fx=[]; hud(); skills(); snd('big');
  if(G.sim) return; lamp.intensity=0; const n=G.floors.length; coll={t:0,a:view.yaw+pick([-1,1])*rnd(.9,1.5),v:0,drop:0,lean:.01,parts:[{m:base,y:0,k:'base'},...G.floors.map((f,i)=>({m:f.mesh,y:slotY(i),k:f.type})),{m:roofs[n?1:0],y:slotY(n),k:'roof'}]};
}

/* ---------- Ritning av rörligt ---------- */
function put(m,i,x,y,z,q,sx,sy,sz){ m.setMatrixAt(i,M.compose(a3.set(x,y,z),q,b3.set(sx,sy,sz))); }
function draw(t,dt){
  const n={imp:0,troll:0}; let h=0, kn=0;
  for(const f of G.foes){ const k=f.k==='imp'?'imp':'troll'; if(n[k]>=FN) continue; const i=n[k]++, d=FOE[f.k], w=Math.sin(f.ph), hop=Math.abs(w)*(k==='imp'?.32:.12);
    f.hit*=Math.exp(-dt*9); f.lunge=(f.lunge||0)*Math.exp(-dt*7); const s=d.s*(f.die?Math.max(.01,1-f.die/.28):1)*Math.min(1,.2+(SPAWN-f.r)*1.2), q=1+(Math.abs(w)-.5)*.12;
    pathAt(f.path,Math.max(1,f.r-.4),f.off,b3); const yaw=Math.atan2(b3.x-f.x,b3.z-f.z); E.set(f.lunge*.5,yaw,Math.cos(f.ph)*.13,'YXZ'); Q.setFromEuler(E);
    const l=f.lunge*.6/Math.max(f.r,1); for(const m of im[k]) put(m,i,f.x*(1-l),hop*s,f.z*(1-l),Q,s/q,s*q,s/q);
    if(f.k==='king'&&kn<2){ for(const m of kingCrown) put(m,kn,f.x*(1-l),hop*s,f.z*(1-l),Q,s/q,s*q,s/q); kn++; }
    const c=1+f.hit*2.2; im[k][0].setColorAt(i,f.k==='king'?C.setRGB(1.5*c,.62*c,.6*c):f.k==='boss'?C.setRGB(1.25*c,.72*c,.85*c):C.setRGB(c,c,c)); if(f.psT>0){ C.setRGB(C.r*.75,C.g*1.35,C.b*.6); im[k][0].setColorAt(i,C); } if(f.frz>0||f.slowT>0){ const z=f.frz>0?1:.5; C.setRGB(C.r*(1-.55*z),C.g*(1+.15*z),C.b*(1+.9*z)); im[k][0].setColorAt(i,C); }
    if(!f.die&&f.hp<f.max&&h<FN){ const W=k==='imp'?.9:1.6*d.s, p=Math.max(0,f.hp/f.max), y=d.y+.45+hop; put(iBack,h,f.x,y,f.z,cam.quaternion,W+.1,.2,1);
      c3.set(-W*(1-p)/2,0,.03).applyQuaternion(cam.quaternion); put(iBar,h++,f.x+c3.x,y+c3.y,f.z+c3.z,cam.quaternion,W*p,.11,1); } }
  for(const k in im){ for(const m of im[k]){ m.count=n[k]; m.instanceMatrix.needsUpdate=true; } im[k][0].instanceColor.needsUpdate=true; }
  for(const m of kingCrown){ m.count=kn; m.instanceMatrix.needsUpdate=true; }
  iBack.count=iBar.count=h; let a=0,b=0;
  for(const s of G.shots){ if(s.k==='b'){ if(s.p&&b<40){ const z=s.big?3.4:1; put(iBall,b++,s.p.x,s.p.y,s.p.z,Q.identity(),z,z,z); } } else if(a<160){ Q.setFromUnitVectors(FWD,s.d); put(iArrow,a++,s.p.x,s.p.y,s.p.z,Q,1,1,1); } }
  iArrow.count=a; iBall.count=b; for(const m of [iBack,iBar,iArrow,iBall]) m.instanceMatrix.needsUpdate=true;
  drawBolts(dt);
  const dl=own('dragon'); const esc=coll?coll.t:0; drake.visible=!!dl&&esc<5; if(dl){ const h=dragonAt(dl), far=1+esc*esc*.45; drake.position.set(h.x*far,h.y+esc*2.5,h.z*far); // draken räddar sig när tornet rasar
    drake.rotation.set(0,T0*.9+Math.PI/2,-.25,'YXZ'); drake.wings.forEach((w,i)=>w.rotation.z=(i?1:-1)*(.15+Math.sin(T0*9)*.55)); }
  // stämning: rök, eldflugor och kronblad
  if(Math.random()<dt*5&&!coll){ const c=(G.floors.length?r2:r1).chimney; if(c[1]>0) puff(c[0],roof.y+c[1],c[2],'#cdbccb',{vx:.35,vy:.9,v:.12,s:.35,s2:1.5,t:3,a:.4}); }
  if(Math.random()<dt*9){ const r=rnd(6,24),o=rnd(0,TAU); puff(Math.sin(o)*r,rnd(.4,3),Math.cos(o)*r,'#ffd070',{v:.5,vy:.3,s:.14,s2:.1,t:3,add:1,b:1.8}); }
  if(Math.random()<dt*7){ const r=rnd(3,24),o=rnd(0,TAU); puff(Math.sin(o)*r,rnd(4,9),Math.cos(o)*r,'#ffb3cb',{v:.4,vx:.9,vy:-.7,s:.16,s2:.16,t:5}); }
}

/* ---------- Gränssnitt ---------- */
const ov=$('ov'), thumbs={}; let sayT;
function say(t){ const m=$('msg'); m.textContent=t; m.style.opacity=1; clearTimeout(sayT); sayT=setTimeout(()=>m.style.opacity=0,1500); }
function hud(){ $('wave').textContent=`Våg ${G.wave||1}${G.wave>GOAL?'':'/'+GOAL}`; $('gold').textContent=`🪙 ${Math.floor(G.gold)}`; $('hp').style.transform=`scaleX(${G.hp/G.max})`; $('hpt').textContent=`${Math.ceil(G.hp)} / ${G.max}`; }
function skills(){ const box=$('skills'); box.replaceChildren(); if(G.state==='over'||G.state==='menu') return;
  box.className=G.floors.filter(f=>TYPES[f.type].skill).length>4?'many':''; for(const t in TYPES) if(TYPES[t].skill&&power(t)){ const b=document.createElement('button'); b.className='skill'; b.dataset.t=t; b.innerHTML=`<i style="background-image:url(${thumbs[t+1]})"></i>${TYPES[t].skill}`; b.onclick=()=>cast(t); box.append(b); } }
function tickSkills(){ for(const b of $('skills').children){ const c=(G.cd[b.dataset.t]||0)/TYPES[b.dataset.t].cd; b.firstChild.style.setProperty('--c',c); b.classList.toggle('wait',c>0); } $('skills').style.visibility=G.state==='pick'||G.state==='won'||G.menu?'hidden':''; }
function panel(cls,...els){ ov.className=cls; ov.replaceChildren(...els); }
function el(h){ const d=document.createElement('div'); d.innerHTML=h; return d.firstElementChild; }
const canBuild=()=>['pick','play','wait','clear'].includes(G.state);
function buy(t){
  const p=cost(t), f=own(t); if(!canBuild()||G.gold<p||level(t)>=MAXL) return false; G.gold-=p;
  if(t==='base'){ G.max+=45; G.hp=G.max; setBase(G.base+1); sparkle(0,BH); snd('merge'); }
  else if(f)upFloor(f); else{ addFloor(t); snd('skill'); }
  hud(); skills(); drawMenu(); return true;
}
function next(){ if(G.state!=='pick') return; G.state='wait'; G.menu=false; G.wait=G.floors.some((f,i)=>f.y>slotY(i)+.1)?1.2:.5; ov.classList.add('off'); drawMenu(); skills(); }
/* Tryck var som helst på huset för att öppna menyn */
function openMenu(on){ G.menu=on; if(on) store.set('tornTip',1); drawMenu(); }
function drawMenu(){
  const m=$('menu'); m.hidden=!G.menu; m.className=G.state==='pick'?'':'low'; if(G.menu) document.querySelector('.tip')?.remove(); m.replaceChildren(); if(!G.menu) return;
  const x=el('<div class="mt"><h2>Bygg på huset</h2><button aria-label="Stäng">✕</button></div>'), g=el('<div class="grid"></div>'); x.lastChild.onclick=()=>openMenu(false);
  for(const t of [...Object.keys(TYPES),'base']){ const l=level(t), b=document.createElement('button'), T0=TYPES[t], top=l>=MAXL; b.dataset.t=t; b.className=t==='base'?'item wide':l?'item own':'item';
    b.innerHTML=(T0?`<img alt="" src="${thumb(t,Math.max(1,l))}"><b>${T0.name}</b><span>${l?`Nivå ${l}${top?'':` → ${l+1}`}`:T0.desc}</span>`:`<i>🏠</i><span><b>Stugan</b>Lagar huset och ger 45 mer hälsa</span>`)+`<em>${top?'Högsta nivån':`${T0?(l?'⬆':'＋'):''} 🪙 ${cost(t)}`}</em>`; b.onclick=()=>buy(t); g.append(b); }
  m.append(x,g); tickMenu();
}
const can=t=>level(t)<MAXL&&G.gold>=cost(t);
function tickMenu(){ for(const b of $('menu').querySelectorAll('.item')) b.disabled=!can(b.dataset.t); $('gold').classList.toggle('on',canBuild()&&[...Object.keys(TYPES),'base'].some(can)); }
function hitTower(x,y){
  cam.updateMatrixWorld(); const sy=v=>(1-a3.set(0,v,0).project(cam).y)/2*innerHeight;
  a3.set(Math.cos(view.yaw)*2.7,towerH()*.4,-Math.sin(view.yaw)*2.7).project(cam); return Math.abs(x-innerWidth/2)<Math.max(44,Math.abs(a3.x)*innerWidth/2)&&y<sy(-.6)+14&&y>sy(towerH()+1);
}
function tap(x,y){ if(!canBuild()) return; if(G.menu) openMenu(false); else if(hitTower(x,y)) openMenu(true); }
function shop(){
  G.state='pick';
  const go=el(`<button class="play">Starta våg ${G.wave+1}</button>`); go.onclick=next;
  panel('pick',...(G.menu||(store.get('tornTip')&&G.floors.length)?[]:[el('<div class="sub tip">Tryck på huset för att bygga</div>')]),go); drawMenu(); skills();
}
function victory(){ G.state='won'; G.menu=false; drawMenu(); snd('merge'); const top=el(`<div><h1>Du vann!</h1><div class="sub">Trollkungen är besegrad och huset står kvar.<br>Hur långt når du i oändligt läge?</div></div>`), bot=el('<div><button class="play">Fortsätt</button><br><button class="again">Börja om</button></div>');
  bot.querySelector('.play').onclick=shop; bot.querySelector('.again').onclick=begin; panel('menu',top,bot);
  for(let i=0;i<160;i++) puff(rnd(-7,7),rnd(5,16),rnd(-7,7),pick(['#ffd25a','#ff7fa0','#7fe9ff','#a6e07a']),{v:2,vy:3,s:.35,s2:.3,t:3.5,g:2.5,b:1.5}); }
function menu(){ G.state='menu'; const top=el(`<div><h1>Towern</h1><div class="sub">Samla guld, bygg stugan högre<br>och besegra Trollkungen på våg ${GOAL}.${best?`<br>Rekord: våg ${best}`:''}</div></div>`), bot=el('<div><button class="play">Spela</button><a class="back" href="/">Till Spelhörnan</a></div>'); bot.querySelector('button').onclick=begin; panel('menu',top,bot); }
function begin(){ audio(); reset(); shop(); }
function gameOver(){ G.state='done'; const w=G.wave-1, top=el(`<div><h1>Huset föll</h1><div class="sub">Du klarade ${w} ${w===1?'våg':'vågor'}.<br>Rekord: ${best}</div></div>`), bot=el('<div><button class="play">Spela igen</button><a class="back" href="/">Till Spelhörnan</a></div>'); bot.querySelector('button').onclick=begin; panel('menu',top,bot); }
$('speed').onclick=()=>{ speed=speed===1?2:1; $('speed').textContent=speed+'×'; };
addEventListener('keydown',e=>{ if(e.key==='b'||e.key==='B'){ if(canBuild()) openMenu(!G.menu); return; } const i='123456'.indexOf(e.key); if(i<0||!e.key) return; $('skills').children[i]?.click(); });

/* Kortens bilder ritas av samma 3D-modeller */
const ts=new T.Scene(), tc=new T.PerspectiveCamera(30,1,.1,50); ts.add(new T.HemisphereLight('#cdbcff','#8a6a60',2.2)); { const l=new T.DirectionalLight('#ffd0a0',3.4); l.position.set(-4,6,5); ts.add(l); } tc.position.set(5,5.2,9.5); tc.lookAt(0,1.05,0);
function thumb(t,l){ const key=t+l; if(thumbs[key]) return thumbs[key]; const m=floorModel(t,l), rt=R.getPixelRatio(), sz=R.getSize(new T.Vector2()); ts.add(m);
  R.setPixelRatio(1); R.setSize(256,256,false); R.setRenderTarget(null); R.setClearColor(0,0); R.render(ts,tc); const c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d'); g.drawImage(cv,0,0); thumbs[key]=c.toDataURL(); ts.remove(m); m.traverse(o=>o.geometry?.dispose()); R.setPixelRatio(rt); R.setSize(sz.x,sz.y,false); if(running) render(); return thumbs[key]; }

/* ---------- Ljud ---------- */
let ac, out, muted=store.get('tornMute')==='1'; const last={};
$('mute').textContent=muted?'🔇':'🔊'; $('mute').onclick=()=>{ muted=!muted; store.set('tornMute',muted?1:0); $('mute').textContent=muted?'🔇':'🔊'; if(out) out.gain.value=muted?0:.5; };
let nb; function audio(){ if(ac){ ac.resume(); return; } try{ ac=new AudioContext(); out=ac.createGain(); out.gain.value=muted?0:.5; const c=ac.createDynamicsCompressor(); out.connect(c).connect(ac.destination); nb=ac.createBuffer(1,ac.sampleRate,ac.sampleRate); const d=nb.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }catch{ ac=null; } }
function tone(f,f2,t,v,type='sine',w=0){ const o=ac.createOscillator(), g=ac.createGain(), n=ac.currentTime+w; o.type=type; o.frequency.setValueAtTime(f,n); o.frequency.exponentialRampToValueAtTime(f2,n+t); g.gain.setValueAtTime(.0001,n); g.gain.exponentialRampToValueAtTime(v,n+.008); g.gain.exponentialRampToValueAtTime(.0001,n+t); o.connect(g).connect(out); o.start(n); o.stop(n+t+.02); }
function noise(f,t,v,type='lowpass'){ const s=ac.createBufferSource(), b=ac.createBiquadFilter(), g=ac.createGain(), n=ac.currentTime; s.buffer=nb; b.type=type; b.frequency.setValueAtTime(f,n); b.frequency.exponentialRampToValueAtTime(f*.25,n+t); g.gain.setValueAtTime(v,n); g.gain.exponentialRampToValueAtTime(.0001,n+t); s.connect(b).connect(g).connect(out); s.start(n,Math.random()*.5,t); }
const SND={bow:[70,()=>noise(3200*rnd(.8,1.2),.07,.1,'bandpass')],pop:[45,()=>tone(rnd(420,620),150,.12,.12,'triangle')],zap:[80,()=>{noise(6000,.16,.16,'highpass');tone(1300,180,.13,.05,'sawtooth')}],cannon:[80,()=>{noise(900,.25,.4);tone(140,45,.22,.45)}],boom:[80,()=>noise(700,.4,.4)],big:[200,()=>{noise(500,1.4,1);tone(90,28,1,.9)}],crash:[110,()=>{noise(1100,.7,.55);tone(75,32,.5,.5)}],thud:[80,()=>{noise(400,.22,.6);tone(110,40,.2,.6)}],hit:[110,()=>{noise(500,.12,.35);tone(170,80,.1,.2,'square')}],
  merge:[0,()=>[523,659,784,1047].forEach((f,i)=>tone(f,f,.4,.2,'triangle',i*.07))],win:[0,()=>[392,523,659].forEach((f,i)=>tone(f,f,.5,.18,'triangle',i*.1))],skill:[0,()=>tone(300,900,.25,.2,'triangle')],ice:[200,()=>{noise(7000,.4,.09,'highpass');tone(1900,900,.35,.05,'triangle')}],fire:[150,()=>noise(900,.3,.16)],bell:[300,()=>{tone(523,520,1.8,.2);tone(1318,1310,1.1,.07)}],beam:[150,()=>{tone(1500,240,.4,.12,'sawtooth');tone(2400,1200,.3,.06)}],wind:[300,()=>noise(1500,.7,.22,'bandpass')],horn:[0,()=>{tone(147,147,.7,.2,'sawtooth');tone(220,220,.7,.1,'sawtooth',.12)}]};
function snd(k){ if(!ac||muted||G.sim) return; const n=performance.now(); if(n-(last[k]||-1e9)<SND[k][0]) return; last[k]=n; SND[k][1](); }

/* ---------- Loop ---------- */
let running=false, prev=0, T0=0, slowT=0, frames=0, acc=0;
function render(){ comp&&quality?comp.render():R.render(scene,cam); }
function frame(now){
  requestAnimationFrame(frame); const real=(now-prev)/1000; prev=now; if(document.hidden) return; const dt=Math.min(real,.05);
  // sänk kvaliteten om telefonen inte hinner med
  if(real<.5&&!window.noAuto){ acc+=real; if(++frames===90){ if(acc/90>.026&&quality>0&&++slowT>1){ quality--; store.set('tornQ',quality); slowT=0; resize(); } acc=frames=0; } }
  tick(dt,speed);
}
function tick(dt,sp=1){ T0+=dt; for(let i=0;i<sp;i++) step(dt); if(G.state==='over'&&(G.wait-=dt)<=0) gameOver(); tower(dt); world.update(T0); camera(dt); draw(T0,dt*sp); particles(dt*sp); tickSkills(); tickMenu(); render(); }
document.addEventListener('visibilitychange',()=>{ if(ac) document.hidden?ac.suspend():ac.resume(); prev=performance.now(); });

resize(); for(const t in TYPES) thumb(t,1); running=true; menu(); requestAnimationFrame(t=>{ prev=t; frame(t); });
if(new URLSearchParams(location.search).has('test')) window.TT={fall,FOE,BAL,G,R,step,tick,cast,addFloor,reset,shop,buy,next,cost,view,MAXL,TYPES,own,level,get best(){return best}};
