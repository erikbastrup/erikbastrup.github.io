// Alla modeller byggs av enkla former med färg per hörn och slås ihop, så att varje sak blir högst två ritanrop.
import * as T from './three.min.js';

export const rnd=(a,b)=>a+Math.random()*(b-a), TAU=Math.PI*2;
export const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.82});
export const glow=new T.MeshBasicMaterial({vertexColors:true});
const m4=new T.Matrix4(), q=new T.Quaternion(), e=new T.Euler(), v=new T.Vector3(), s3=new T.Vector3(), col=new T.Color();

export class Kit{
  constructor(){ this.solid=[]; this.glow=[]; }
  /** o: r=[x,y,z] rotation, s=[x,y,z] skala, g=lysstyrka (glöd), j=färgvariation */
  add(geo,color,x=0,y=0,z=0,o={}){
    let g=geo.index?geo.toNonIndexed():geo.clone();
    g.deleteAttribute('uv');
    g.computeBoundingBox();
    const {min,max}=g.boundingBox, n=g.attributes.position.count, c=new Float32Array(n*3), P=g.attributes.position;
    col.set(color); const j=1+rnd(-1,1)*(o.j??.07);
    for(let i=0;i<n;i++){
      const k=o.g?o.g:j*(.72+.36*(P.getY(i)-min.y)/(max.y-min.y||1)); // mörkare nertill = billig skuggning
      c[i*3]=col.r*k; c[i*3+1]=col.g*k; c[i*3+2]=col.b*k;
    }
    g.setAttribute('color',new T.BufferAttribute(c,3));
    q.setFromEuler(e.set(...(o.r||[0,0,0]),'YXZ'));
    g.applyMatrix4(m4.compose(v.set(x,y,z),q,s3.set(...(o.s||[1,1,1]))));
    (o.g?this.glow:this.solid).push(g); return this;
  }
  /** Lägger samma del runt mitten, n gånger. f(vinkel) får ändra. */
  ring(n,rad,y,geo,color,o={},a0=0){
    for(let i=0;i<n;i++){ const a=a0+i/n*TAU; this.add(geo,color,Math.sin(a)*rad,y,Math.cos(a)*rad,{...o,r:[o.r?.[0]||0,a+(o.r?.[1]||0),o.r?.[2]||0]}); }
    return this;
  }
  geos(){ return [this.solid,this.glow].map(l=>l.length?T.mergeGeometries(l):null); }
  build(shadow=true){
    const g=new T.Group(), [a,b]=this.geos();
    if(a){ const m=new T.Mesh(a,solid); m.castShadow=shadow; m.receiveShadow=true; g.add(m); }
    if(b) g.add(new T.Mesh(b,glow));
    return g;
  }
}
export const box=(w,h,d,r=.06)=>r?new T.RoundedBoxGeometry(w,h,d,2,Math.min(r,w/2.1,h/2.1,d/2.1)):new T.BoxGeometry(w,h,d);
export const cyl=(a,b,h,n=20,open=false)=>new T.CylinderGeometry(a,b,h,n,1,open);
export const cone=(r,h,n=8)=>new T.ConeGeometry(r,h,n);
export const ball=(r,n=12)=>new T.SphereGeometry(r,n,Math.max(6,n*.7|0));
export const rock=r=>new T.IcosahedronGeometry(r,0);
const torus=(r,t,n=28)=>new T.TorusGeometry(r,t,6,n);

const WIN='#ffb650', GOLD='#e8b04a', WOOD='#6e4128', DARK='#4a2b20', CREAM='#f0d9b0';

/** Tak i spånrader. n sidor, svängd profil. */
function shingles(k,n,rad,h,y,cols,rows=9,pow=1.35,top=0){
  const R=t=>top+(rad-top)*Math.pow(1-t,pow);
  for(let i=0;i<rows;i++){
    const a=i/rows,b=(i+1)/rows;
    k.add(cyl(R(b)+.03,R(a)+.1,h/rows+.06,n),cols[i%cols.length],0,y+h*(a+b)/2,0,{r:[0,n===4?Math.PI/4:Math.PI/n,0],j:.1});
  }
}
const lantern=(k,x,y,z)=>{ k.add(box(.05,.16,.05,0),DARK,x,y+.17,z); k.add(ball(.12,8),WIN,x,y,z,{g:2.6}); k.add(cone(.15,.12,6),DARK,x,y+.13,z); };

/** Stugan får stenfot, guldband, stödpelare och till sist lysande ring när den förstärks. */
export function cottage(l=1){
  const k=new Kit(), W=1.95;
  k.add(cyl(2.2,2.35,.6,32),'#8d8595',0,.2,0);
  for(let i=0;i<46;i++){ const a=rnd(.32,TAU-.32); k.add(rock(rnd(.17,.3)),pickC(['#9b93a4','#80788c','#aaa0a8']),Math.sin(a)*2.27,rnd(.05,.45),Math.cos(a)*2.27,{r:[rnd(0,6),rnd(0,6),0]}); }
  k.add(cyl(W,W,2.2,32),CREAM,0,1.5,0);
  for(const y of [.56,2.5]) k.add(cyl(W+.09,W+.09,.18,32),WOOD,0,y,0);
  k.ring(8,W,1.5,box(.2,2,.2),WOOD,{},Math.PI/8);
  for(let s=0;s<8;s++){
    const a=s*Math.PI/4, at=(geo,c,x,y,z,o={})=>k.add(geo,c,x*Math.cos(a)+z*Math.sin(a),y,-x*Math.sin(a)+z*Math.cos(a),{...o,r:[o.r?.[0]||0,a,o.r?.[2]||0]});
    if(s===0){
      at(box(1.02,1.5,.2,.1),'#8a4a2c',0,1.1,1.95); at(cyl(.51,.51,.2,20),'#8a4a2c',0,1.8,1.95,{r:[Math.PI/2,0,0]});
      for(const x of [-.25,0,.25]) at(box(.04,1.4,.05,0),DARK,x,1.1,2.06);
      at(ball(.07,8),GOLD,.34,1.1,2.08); at(box(1.5,.18,.7),'#a59aa6',0,.42,2.45); at(box(1.8,.18,.7),'#958b98',0,.2,2.8);
      for(const x of [-.74,.74]) lantern(k,x,1.75,2.02);
    }else if(s%2===0){
      at(box(.92,1.05,.16),DARK,0,1.62,1.9); at(box(.74,.86,.16,0),WIN,0,1.62,1.94,{g:1.9});
      at(box(.07,.9,.1,0),WOOD,0,1.62,2.01); at(box(.8,.07,.1,0),WOOD,0,1.62,2.01);
      for(const x of [-.62,.62]) at(box(.26,1.05,.09),'#4d8a86',x,1.62,1.92);
      at(box(1.15,.24,.32),WOOD,0,.95,2.06);
      for(let i=0;i<9;i++) at(ball(rnd(.09,.15),7),pickC(['#ff7fa0','#ffb3c4','#ffe08a','#5f9a55']),rnd(-.5,.5),rnd(1.08,1.2),2.08+rnd(-.08,.12));
    }else{ // korsvirke
      at(box(1.4,.14,.1),WOOD,0,1.45,1.9); for(const x of [-.36,.36]) at(box(.12,1.1,.1),WOOD,x,1.98,1.88,{r:[0,0,x>0?.5:-.5]});
    }
  }
  for(let i=0;i<26;i++){ const a=rnd(.5,TAU-.5); k.add(ball(rnd(.2,.4),8),pickC(['#4f8a55','#6aa05a','#e58aa6','#3f7550']),Math.sin(a)*rnd(2.5,2.8),rnd(0,.15),Math.cos(a)*rnd(2.5,2.8)); }
  if(l>1) for(let i=0;i<8;i++){ const a=(i+.5)*Math.PI/4, S=Math.sin(a), C=Math.cos(a); k.add(box(.62,1.15+Math.min(l-2,2)*.45,.6,.1),'#a79dac',S*2.2,.75+Math.min(l-2,2)*.22,C*2.2,{r:[0,a,0]}); k.add(box(.74,.16,.72,.05),l>2?GOLD:'#857a8c',S*2.2,1.38+Math.min(l-2,2)*.45,C*2.2,{r:[0,a,0]}); }
  if(l>3) k.add(torus(2.06,.07,36),GOLD,0,2.5,0,{r:[Math.PI/2,0,0]});
  if(l>4) k.add(torus(2.2,.05,40),'#7ff0ff',0,2.62,0,{r:[Math.PI/2,0,0],g:2.4});
  k.h=2.62; return k;
}
const pickC=a=>a[Math.random()*a.length|0];

export function cottageRoof(){
  const k=new Kit();
  k.add(cyl(2.45,2.3,.18,32),WOOD,0,.06,0); k.ring(12,2.2,.02,box(.14,.26,.7),DARK,{},.2);
  shingles(k,24,2.95,2.75,.1,['#b9483f','#c9574a','#a83e3d'],9,1.2);
  k.add(box(.62,1.7,.62),'#9b8f9c',1.05,1.6,-.5); k.add(box(.78,.2,.78),'#837789',1.05,2.45,-.5);
  k.add(box(1.05,.95,1),CREAM,0,.85,1.55); k.add(box(.6,.55,.1,0),WIN,0,.88,2.06,{g:1.9}); k.add(box(.06,.58,.14,0),WOOD,0,.88,2.07);
  for(const s of [-1,1]) k.add(box(.95,.12,1.3),'#a83e3d',s*.36,1.42,1.62,{r:[0,0,-s*.72]});
  k.add(cyl(.03,.05,.9,6),GOLD,0,3.1,0); k.add(ball(.13,10),GOLD,0,2.95,0); k.add(cone(.13,.5,4),GOLD,.2,3.4,0,{r:[0,0,-Math.PI/2]});
  k.chimney=[1.05,2.6,-.5]; return k;
}
export function spire(){
  const k=new Kit();
  k.add(cyl(2.2,2,.2,8),WOOD,0,.08,0,{r:[0,Math.PI/8,0]});
  k.ring(8,2.02,.02,box(.14,.3,.5),DARK,{},Math.PI/8);
  shingles(k,8,2.7,3.7,.15,['#2f7f86','#39909a','#2a6d7c'],12,1.7,.07);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2, S=Math.sin(a), C=Math.cos(a);
    k.add(box(.66,.8,.8),CREAM,S*1.5,.82,C*1.5,{r:[0,a,0]}); k.add(box(.38,.46,.1,0),WIN,S*1.91,.85,C*1.91,{r:[0,a,0],g:1.9});
    k.add(cone(.66,.6,4),'#2a6d7c',S*1.5,1.5,C*1.5,{r:[0,a+Math.PI/4,0]}); k.add(ball(.07,8),GOLD,S*1.5,1.84,C*1.5); }
  k.add(torus(.2,.05,14),GOLD,0,3.65,0,{r:[Math.PI/2,0,0]}); k.add(cyl(.03,.05,1,6),GOLD,0,4.2,0); k.add(ball(.16,12),GOLD,0,3.95,0);
  k.add(box(.9,.42,.04,0),'#e0574f',.48,4.45,0); k.add(cone(.21,.3,4),'#e0574f',1.05,4.45,0,{r:[0,0,-Math.PI/2],s:[1,1,.15]});
  k.chimney=[0,-9,0]; return k;
}

export const FH=2.25; // våningshöjd
function trim(k,l,r){ // nivåmärken: guldband, vimplar och till sist lysande ring
  if(l>1){ for(let i=0;i<Math.min(l-1,3);i++) k.add(torus(r+.05,.055),GOLD,0,.2+i*.15,0,{r:[Math.PI/2,0,0]}); k.ring(8,r+.08,.27,ball(.1,8),GOLD); }
  if(l>2) for(let i=0;i<4;i++){ const a=(i+.5)*Math.PI/2, S=Math.sin(a), C=Math.cos(a); k.add(cyl(.03,.03,1.2,6),GOLD,S*(r+.4),1.7,C*(r+.4),{r:[.5,a,0]}); k.add(box(.42,.75,.03,0),'#e0574f',S*(r+.68),1.72,C*(r+.68),{r:[0,a,0]}); }
  if(l>3) k.add(torus(r+.12,.045,40),'#7ff0ff',0,2.12,0,{r:[Math.PI/2,0,0],g:2.4});
  if(l>4){ k.add(torus(r+.2,.05,40),'#ffb040',0,.1,0,{r:[Math.PI/2,0,0],g:2.6}); k.ring(8,r+.2,.45,new T.OctahedronGeometry(.17),'#ffb040',{g:2.2},Math.PI/8); }
}
const FL={
  arrow(k,l){
    k.add(cyl(1.75,1.75,FH,8),'#a8683c',0,FH/2,0,{r:[0,Math.PI/8,0]});
    for(let i=0;i<5;i++) k.add(cyl(1.79,1.79,.05,8),DARK,0,.35+i*.4,0,{r:[0,Math.PI/8,0]});
    k.ring(8,1.76,FH/2,box(.2,FH,.2),DARK,{},Math.PI/8);
    k.add(cyl(2.5,2.3,.16,8),WOOD,0,.12,0,{r:[0,Math.PI/8,0]});
    k.ring(16,2.34,.45,box(.07,.6,.07,0),WOOD); k.ring(8,2.27,.74,box(1.9,.1,.12),'#8a5230');
    k.ring(8,1.63,1.25,box(.55,.75,.1,0),WIN,{g:1.8}); k.ring(8,1.68,1.25,box(.06,.8,.1,0),DARK);
    shingles(k,8,2.75,.62,1.83,['#4f8d5a','#5e9e62','#437c54'],3,1,1.75);
    for(let i=0;i<4;i++){ const a=i*Math.PI/2, S=Math.sin(a), C=Math.cos(a), r=2.4; // armborst
      k.add(box(.13,.13,1),'#c98a4c',S*r,.98,C*r,{r:[0,a,0]}); k.add(torus(.42,.05,10),'#e6d3a8',S*(r+.35),.98,C*(r+.35),{r:[Math.PI/2,a,0],s:[1,.45,1]}); k.add(cone(.09,.3,6),'#dfe6ee',S*(r+.62),1.02,C*(r+.62),{r:[Math.PI/2,a,0]}); }
    for(let i=0;i<8;i++){ const a=(i+.5)/8*TAU; lantern(k,Math.sin(a)*2.62,1.55,Math.cos(a)*2.62); }
    trim(k,l,2.45);
  },
  cannon(k,l){
    k.add(cyl(1.85,2.05,FH,24),'#b59a86',0,FH/2,0);
    for(let y=0;y<5;y++) for(let i=0;i<15;i++) if(Math.random()<.62){ const a=(i+(y%2)/2)/15*TAU, r=2.03-y*.04; k.add(box(.68,.33,.14,.05),pickC(['#c4a990','#a58b7c','#bda18f','#99838a']),Math.sin(a)*r,.4+y*.38,Math.cos(a)*r,{r:[0,a,0],j:.1}); }
    k.add(cyl(2.35,2.1,.28,24),'#8f7a78',0,1.98,0); k.add(cyl(2.3,2.2,.22,24),'#8f7a78',0,.11,0);
    k.ring(12,2.22,2.24,box(.55,.4,.3,.05),'#b59a86');
    const n=l>2?8:6;
    for(let i=0;i<n;i++){ const a=i/n*TAU, S=Math.sin(a), C=Math.cos(a);
      k.add(cyl(.42,.42,.3,16),'#6b5a60',S*1.98,1.1,C*1.98,{r:[Math.PI/2,a,0]}); k.add(cyl(.33,.33,.34,16),'#ff7a35',S*1.98,1.1,C*1.98,{r:[Math.PI/2,a,0],g:1.2});
      k.add(cyl(.19,.27,1.15,14),'#4a4a5c',S*2.35,1.12,C*2.35,{r:[Math.PI/2-.08,a,0]}); k.add(torus(.21,.06,14),l>1?GOLD:'#6a6a7e',S*2.9,1.17,C*2.9,{r:[0,a,0]}); 
      const b=a+Math.PI/n, s=Math.sin(b), c=Math.cos(b); k.add(box(.46,1.05,.05,0),'#c23f49',s*2.17,1.25,c*2.17,{r:[-.04,b,0]}); k.add(ball(.1,8),GOLD,s*2.21,1.3,c*2.21); }
    trim(k,l,2.12);
  },
  magic(k,l){
    k.add(cyl(1.5,1.62,FH,16),'#cfc3e6',0,FH/2,0);
    k.add(cyl(2.15,1.95,.24,16),'#a18fc9',0,.12,0); k.add(cyl(2.2,1.85,.28,16),'#a18fc9',0,2.1,0);
    k.ring(8,1.9,1.1,cyl(.12,.15,1.85,10),'#efe6fb',{},Math.PI/8); k.ring(8,1.9,.32,ball(.19,10),GOLD,{},Math.PI/8); k.ring(8,1.9,1.92,ball(.17,10),GOLD,{},Math.PI/8);
    for(let i=0;i<8;i++){ const a=i/8*TAU, S=Math.sin(a), C=Math.cos(a), cs=['#ff6fc0','#61d8ff','#b07bff','#ffd166'];
      k.add(box(.68,1.45,.12),'#6f5a9c',S*1.55,1.12,C*1.55,{r:[0,a,0]});
      for(let y=0;y<4;y++) for(let x=0;x<2;x++){ const u=(x-.5)*.27; k.add(box(.23,.3,.1,0),cs[(x+y+i)%4],S*1.6+C*u,.6+y*.34,C*1.6-S*u,{r:[0,a,0],g:1.35}); } }
    trim(k,l,2);
  }
};
FL.ice=(k,l)=>{
  k.add(cyl(1.6,1.75,FH,24),'#a9d4ec',0,FH/2,0); k.add(cyl(2.35,2.15,.24,24),'#e8f6ff',0,.12,0); k.add(cyl(2.4,2,.26,24),'#d3ecfb',0,2.05,0);
  k.ring(8,1.62,1.15,box(.6,1.05,.14),'#5d8fc0'); k.ring(8,1.67,1.15,box(.46,.9,.14,0),'#9feaff',{g:1.5}); k.ring(8,1.73,1.15,box(.05,.95,.1,0),'#e8f6ff');
  k.ring(8,2.08,1.1,cone(.16,1.8,6),'#d9f3ff',{},Math.PI/8); k.ring(8,2.08,1.15,cone(.15,1.75,6),'#c2e8fb',{r:[Math.PI,0,0]},Math.PI/8);
  for(let i=0;i<30;i++){ const a=i/30*TAU; k.add(cone(.09,rnd(.3,.75),5),'#e6f8ff',Math.sin(a)*2.27,1.72,Math.cos(a)*2.27,{r:[Math.PI,0,0]}); }
  for(let i=0;i<18;i++){ const a=i/18*TAU; k.add(ball(rnd(.24,.36),8),'#ffffff',Math.sin(a)*2.12,2.14,Math.cos(a)*2.12,{s:[1,.55,1],j:.03}); }
  trim(k,l,2.2);
};
FL.dragon=(k,l)=>{
  k.add(cyl(1.6,1.7,FH,8),'#b83232',0,FH/2,0,{r:[0,Math.PI/8,0]}); k.add(cyl(2.25,2.1,.2,8),'#5a2530',0,.1,0,{r:[0,Math.PI/8,0]});
  k.ring(8,1.72,1.05,cyl(.1,.1,1.9,8),GOLD,{},Math.PI/8); k.ring(8,1.56,.95,box(.8,.85,.1,0),'#ff8a35',{g:1.7});
  for(const x of [-.2,0,.2]) k.ring(8,1.62,.95,box(.05,.9,.08,0),'#5a2530',{r:[0,x*.6,0]}); k.ring(8,1.63,.95,box(.85,.05,.08,0),'#5a2530');
  k.ring(16,2.12,.4,box(.07,.45,.07,0),GOLD); k.ring(8,2.02,.62,box(1.66,.08,.1),'#b83232');
  shingles(k,8,2.85,.7,1.6,['#3b3350','#463c5e','#32294a'],4,1.5,1.7);
  for(let i=0;i<8;i++){ const a=(i+.5)/8*TAU, S=Math.sin(a), C=Math.cos(a); k.add(cone(.1,.6,6),GOLD,S*2.92,1.82,C*2.92,{r:[.75,a,0]}); k.add(ball(.17,8),'#ff5a3c',S*2.78,1.33,C*2.78,{g:1.8,s:[1,1.25,1]}); k.add(box(.03,.2,.03,0),GOLD,S*2.78,1.62,C*2.78); }
  trim(k,l,2.15);
};
FL.bell=(k,l)=>{
  k.add(cyl(2.2,2.1,.22,16),WOOD,0,.11,0); k.add(cyl(2.2,1.95,.26,16),WOOD,0,2.1,0); k.add(cyl(.22,.26,2,10),DARK,0,1.1,0);
  k.ring(8,1.85,1.1,box(.24,1.9,.24),CREAM,{},Math.PI/8); k.ring(8,1.78,1.88,box(1.25,.16,.18),'#8a5230');
  for(const s of [-1,1]) k.ring(8,1.8,1.66,box(.5,.12,.14),'#8a5230',{r:[0,s*.28,s*.7]},s*.27);
  k.ring(16,1.98,.42,box(.08,.42,.08,0),CREAM); k.ring(8,1.92,.64,box(1.55,.09,.13),'#8a5230');
  for(let i=0;i<4;i++){ const a=(i+.5)*Math.PI/2, x=Math.sin(a)*1.02, z=Math.cos(a)*1.02; k.add(cyl(.2,.32,.4,16),GOLD,x,1.52,z,{j:0}); k.add(cyl(.32,.54,.42,16),GOLD,x,1.12,z,{j:0}); k.add(torus(.53,.07,18),'#c98a2c',x,.92,z,{r:[Math.PI/2,0,0],j:0}); k.add(ball(.13,8),'#7a5320',x,.84,z); k.add(ball(.18,8),GOLD,x,1.74,z); }
  k.ring(8,2.05,1.6,ball(.13,8),WIN,{g:2.4},Math.PI/8); trim(k,l,2.12);
};
FL.garden=(k,l)=>{
  k.add(cyl(1.7,1.8,FH,24),'#6fae7a',0,FH/2,0); k.add(cyl(2.3,2.15,.26,24),'#f1ead8',0,.13,0); k.add(cyl(2.2,1.9,.24,24),'#f1ead8',0,2.06,0);
  k.ring(8,1.72,1.1,box(1.12,1.45,.1,0),'#b9ff9a',{g:1.15}); for(const y of [.62,1.1,1.6]) k.ring(8,1.79,y,box(1.2,.06,.1,0),'#fbf6e8'); k.ring(16,1.8,1.1,box(.08,1.6,.12,0),'#fbf6e8',{},Math.PI/16);
  for(let i=0;i<34;i++){ const a=rnd(0,TAU); k.add(ball(rnd(.15,.32),7),pickC(['#3f8f52','#58a85e','#7cc06a']),Math.sin(a)*2.12,rnd(.25,.5),Math.cos(a)*2.12); }
  for(let i=0;i<14;i++){ const a=i/14*TAU, n=2+Math.random()*4|0; for(let j=0;j<n;j++) k.add(ball(.13,6),j===n-1?pickC(['#ff7fb0','#ffd35c','#c78bff']):'#4c9a58',Math.sin(a)*2.12,1.95-j*.2,Math.cos(a)*2.12); }
  for(let i=0;i<12;i++){ const a=rnd(0,TAU); k.add(ball(.13,7),pickC(['#ff7fb0','#ffd35c','#ffffff']),Math.sin(a)*2.36,rnd(.45,.62),Math.cos(a)*2.36); }
  trim(k,l,2.15);
};
FL.star=(k,l)=>{
  k.add(cyl(1.75,1.85,FH,24),'#2f3f80',0,FH/2,0); k.add(cyl(2.25,2.05,.24,24),'#c9a45c',0,.12,0); k.add(cyl(2.2,1.9,.24,24),'#c9a45c',0,2.08,0);
  for(let i=0;i<34;i++){ const a=rnd(0,TAU), y=rnd(.45,1.8); k.add(new T.OctahedronGeometry(rnd(.05,.12)),pickC(['#fff0b0','#bfe3ff']),Math.sin(a)*1.85,y,Math.cos(a)*1.85,{g:2}); }
  for(let i=0;i<3;i++){ const a=i/3*TAU, S=Math.sin(a), C=Math.cos(a), at=(r,y,g,c,o={})=>k.add(g,c,S*r,y,C*r,{...o,r:[Math.PI/2-.3,a,0]});
    k.add(cyl(.56,.56,.2,20),'#c9a45c',S*1.8,1.1,C*1.8,{r:[Math.PI/2,a,0]}); at(2.2,1.2,cyl(.27,.22,1,14),'#e8d9b8'); at(2.72,1.36,cyl(.36,.29,.55,14),GOLD); at(2.99,1.45,cyl(.29,.29,.06,14),'#a8e6ff',{g:2.2}); }
  k.ring(6,2.1,1.72,ball(.11,8),'#fff0b0',{g:2.2},Math.PI/6); trim(k,l,2.12);
};
FL.mill=(k,l)=>{
  k.add(cyl(1.75,1.95,FH,8),'#f3e6cc',0,FH/2,0,{r:[0,Math.PI/8,0]}); k.add(cyl(2.3,2.15,.2,8),WOOD,0,.1,0,{r:[0,Math.PI/8,0]}); k.add(cyl(2.15,1.85,.22,8),WOOD,0,2.1,0,{r:[0,Math.PI/8,0]});
  k.ring(8,1.83,FH/2,box(.17,FH-.2,.17),WOOD,{},Math.PI/8); k.ring(4,1.73,1.1,box(.55,.7,.12,0),WIN,{g:1.8},Math.PI/4); k.ring(4,1.78,1.1,box(.06,.75,.12,0),WOOD,{},Math.PI/4);
  k.ring(16,2.12,.4,box(.07,.5,.07,0),WOOD); k.ring(8,2.05,.64,box(1.68,.08,.1),'#8a5230'); for(const s of [0,Math.PI]) k.add(cyl(.2,.26,.9,12),DARK,0,1.2,Math.cos(s)*2.05,{r:[Math.PI/2,0,0]});
  trim(k,l,2.15);
};
function sails(){
  const k=new Kit(); k.add(ball(.24,10),GOLD,0,0,.1);
  for(let i=0;i<4;i++){ const a=i*Math.PI/2, S=Math.sin(a), C=Math.cos(a), at=(x,y,g,c,z)=>k.add(g,c,x*C+y*S,-x*S+y*C,z,{r:[0,0,-a]}); at(0,1.05,box(.1,2.1,.1,0),WOOD,0); at(.27,1.25,box(.46,1.55,.04,0),['#f6efe0','#e8705a'][i%2],-.02); for(const y of [.55,.95,1.35,1.75]) at(.27,y,box(.5,.05,.07,0),WOOD,.01); }
  return k.build();
}
/** Draken som flyger runt pagoden. Vingarna är egna delar så att de kan slå. */
export function dragon(){
  const g=new T.Group(), k=new Kit(), R='#d8483c', Y='#ffcf7a';
  for(let i=0;i<9;i++){ const t=i/8, z=.9-t*2.9, r=.36*(1-t*.82)+.03; k.add(ball(r,10),R,0,Math.sin(t*5)*.16,z,{s:[1,1,1.25],j:.03}); k.add(cone(r*.3,r*.85,5),Y,0,Math.sin(t*5)*.16+r*1.05,z); }
  k.add(ball(.36,12),R,0,.28,1.25,{s:[1,.9,1.15],j:0}); k.add(box(.36,.22,.42,.09),R,0,.2,1.62,{j:0}); k.add(cone(.26,.45,4),Y,0,0,-2.25,{r:[-Math.PI/2,0,0],s:[1,1,.3]});
  for(const s of [-1,1]){ k.add(cone(.07,.42,6),Y,s*.17,.62,1.08,{r:[-.6,0,-s*.25]}); k.add(ball(.085,8),'#fff27a',s*.22,.4,1.5,{g:2}); }
  g.add(k.build()); g.wings=[-1,1].map(s=>{ const w=new Kit(); for(let i=0;i<3;i++) w.add(cone(.5-i*.08,1.75-i*.3,3),['#f07a4a','#e8653f','#d8483c'][i],s*.85,0,.15-i*.38,{r:[0,s*i*.28,-s*Math.PI/2],s:[1,1,.12],j:.03}); const m=w.build(); m.position.set(s*.2,.2,.25); g.add(m); return m; });
  return g;
}
export function floorModel(type,l){
  const k=new Kit(); FL[type](k,l); const g=k.build();
  if(type==='mill') g.sails=[1,-1].map(d=>{ const s=sails(); s.position.set(0,1.2,d*2.55); if(d<0) s.rotation.y=Math.PI; g.add(s); return s; });
  if(type==='magic'){ // svävande kristaller
    const c=new Kit(), n=Math.min(2+l,7); c.ring(n,2.75,1.15,new T.OctahedronGeometry(.23),'#7fe9ff',{s:[1,1.9,1],g:1.7});
    g.spin=c.build(); g.add(g.spin);
  }
  return g;
}

/** Trollkungens krona, i trollets koordinater. */
export function crown(){
  const k=new Kit(); k.add(cyl(.46,.42,.22,16),GOLD,0,2.55,.3,{j:0}); k.ring(7,.42,.1,cone(.12,.36,4),GOLD,{j:0}); for(const g of k.solid.slice(1)) g.translate(0,2.72,.3);
  k.add(ball(.09,8),'#ff4d6a',0,2.56,.75,{g:2}); return k.geos();
}
export function imp(){
  const k=new Kit(), G='#5fae6a', D='#3f8557';
  k.add(ball(.42,14),G,0,.5,0,{s:[1,.95,.9],j:0}); k.add(ball(.28,10),'#a9d88a',0,.42,.2,{j:0}); k.add(ball(.4,14),G,0,1,.05,{s:[1.1,.9,.95],j:0});
  for(const s of [-1,1]){
    k.add(cone(.15,.62,6),G,s*.58,1.12,0,{r:[0,0,-s*1.25],j:0}); k.add(cone(.07,.28,6),'#f2e3c0',s*.18,1.42,.05,{r:[0,0,-s*.25],j:0});
    k.add(ball(.14,8),D,s*.2,.1,.08,{s:[1,.7,1.4],j:0}); k.add(ball(.12,8),D,s*.44,.55,.15,{j:0});
    k.add(ball(.105,8),'#ffe45c',s*.17,1.06,.39,{g:1.9});
    k.add(cone(.04,.12,5),'#fff',s*.1,.86,.4,{r:[Math.PI,0,0],j:0});
  }
  k.add(ball(.08,8),D,0,.96,.45,{j:0}); k.add(box(.7,.16,.62),'#8a4a2c',0,.3,0,{j:0});
  k.add(cyl(.12,.06,.75,7),'#7b4c2e',.5,.85,.3,{r:[.5,0,-.2],j:0}); return k.geos();
}
export function troll(){
  const k=new Kit(), G='#7b7f9e', D='#5b5d7e';
  k.add(ball(.95,14),G,0,1.15,0,{s:[1.05,1,.85],j:0}); k.add(ball(.6,12),'#9a9bb4',0,.98,.42,{j:0}); k.add(ball(.52,12),G,0,2.05,.35,{s:[1.1,.9,1],j:0});
  k.add(box(.95,.2,.3,.1),D,0,2.2,.72,{j:0});
  for(const s of [-1,1]){
    k.add(ball(.42,10),G,s*.95,1.65,0,{j:0}); k.add(cyl(.22,.3,1,10),G,s*1.13,1.05,.2,{r:[-.25,0,s*.15],j:0}); k.add(ball(.35,10),D,s*1.18,.52,.35,{j:0});
    k.add(cyl(.32,.36,.5,10),D,s*.45,.25,0,{j:0}); k.add(ball(.3,8),D,s*.45,.12,.2,{s:[1,.6,1.3],j:0});
    k.add(ball(.1,8),'#ff9a3c',s*.22,2.07,.83,{g:2.3}); k.add(cone(.09,.36,6),'#f5e6c4',s*.27,1.92,.82,{r:[-.1,0,-s*.15],j:0});
    for(let i=0;i<4;i++) k.add(ball(rnd(.16,.28),7),pickC(['#5c8f58','#6fa262']),s*rnd(.5,1.1),rnd(1.88,2.02),rnd(-.35,.15));
  }
  k.add(ball(.16,8),D,0,1.98,.87,{j:0}); for(let i=0;i<6;i++) k.add(rock(rnd(.2,.32)),D,rnd(-.6,.6),rnd(1.1,1.9),-.68,{r:[rnd(0,6),0,0]});
  k.add(box(1.5,.28,1.35,.1),'#7a4230',0,.55,0,{j:0}); return k.geos();
}

/** Byhus till omgivningen, läggs in i ett gemensamt Kit. */
export function hut(k,x,y,z,a,s){
  const S=Math.sin(a), C=Math.cos(a), at=(geo,c,X,Y,Z,o={})=>k.add(geo,c,x+(X*C+Z*S)*s,y+Y*s,z+(-X*S+Z*C)*s,{...o,s:[s,s,s],r:[0,a+(o.ry||0),o.r?.[2]||0]});
  const w=rnd(1.5,2.1), h=rnd(1.3,2.2), R=pickC(['#c65a4c','#d07054','#a94a52','#b5605f']);
  at(box(w,h,1.6,0),pickC(['#ecd2ae','#dfc0a4','#e8dac4']),0,h/2,0); at(cone(w*.88,1.35,4),R,0,h+.6,0,{ry:Math.PI/4});
  at(box(.36,.4,.06,0),WIN,-w*.22,h*.6,.81,{g:1.6}); at(box(.36,.4,.06,0),WIN,w*.22,h*.6,.81,{g:1.6}); at(box(.06,.4,.36,0),WIN,w/2,h*.6,0,{g:1.6}); at(box(.3,.8,.3,0),'#93858f',w*.28,h+.8,-.2);
}
export function tree(k,x,y,z,s){
  if(Math.random()<.55){ // körsbärsträd
    k.add(cyl(.1,.18,1.3,6),'#5d3b35',x,y+.65*s,z,{s:[s,s,s]});
    for(let i=0;i<6;i++) k.add(ball(rnd(.45,.75),7),pickC(['#f19ab4','#e67f9f','#f7b8c6','#dd7295']),x+rnd(-.6,.6)*s,y+rnd(1.3,2.1)*s,z+rnd(-.6,.6)*s,{s:[s,s*.85,s]});
  }else{
    k.add(cyl(.1,.16,.7,6),'#5d3b35',x,y+.35*s,z,{s:[s,s,s]});
    for(let i=0;i<4;i++) k.add(cone(1-i*.2,1,7),pickC(['#3f7a63','#35695c','#4b8a68']),x,y+(.9+i*.6)*s,z,{s:[s,s,s],r:[0,rnd(0,3),0]});
  }
}
