// Omgivningen: himmel, hav, berg, ön med stigar, by och träd.
import * as T from './three.min.js';
import {Kit,rnd,TAU,hut,tree,rock,solid,glow,cyl,box,ball} from './models.js?v=5';

export const PATHS=5, SPAWN=21, WALL=3.5, ISLE=29;
const HORIZON='#d99a9c', SUN=new T.Vector3(-.62,.3,-.72).normalize();
/** Punkt på stig i, avstånd r från huset, off åt sidan. */
export function pathAt(i,r,off,out){
  const a=i/PATHS*TAU+.32+.2*Math.sin(r*.21+i*1.7)+off/Math.max(r,1);
  out.x=Math.sin(a)*r; out.z=Math.cos(a)*r; return out;
}
const NOISE=`float h2(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.1;a*=.5;}return s;}`;
const END='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Klippa: kon med veckade sidor och trasiga avsatser, platta ytor. */
function crag(w,h){
  const n=13, m=9, g=new T.CylinderGeometry(.01,1,1,n,m,true), P=g.attributes.position, f=Array.from({length:n},()=>rnd(.6,1.3)), lx=rnd(-.3,.3), lz=rnd(-.3,.3);
  const j=Array.from({length:(n+1)*(m+1)},()=>[rnd(.84,1.16),rnd(-.045,.045)]);
  for(let i=0;i<P.count;i++){ const a=i%(n+1)%n, row=i/(n+1)|0, t=1-row/m, [k,dy]=j[row*(n+1)+a], R=w*(Math.pow(1-t,.8)*(1+(f[a]-1)*(.4+t))*k+.03), b=a/n*TAU;
    P.setXYZ(i,Math.sin(b)*R+lx*w*t*t,(t+(row<m?dy*(1.2-t):0))*h,Math.cos(b)*R+lz*w*t*t); }
  const o=g.toNonIndexed(); o.computeVertexNormals(); return o;
}
export function makeWorld(scene){
  const time={value:0}, storm={value:0}, colr=c=>({value:new T.Color(c)});
  scene.fog=new T.Fog(HORIZON,48,260);

  const sky=new T.Mesh(new T.SphereGeometry(400,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{time,storm,sun:{value:SUN},hor:colr(HORIZON)},
    vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform float time,storm;uniform vec3 sun,hor;${NOISE}
    void main(){vec3 n=normalize(d);float y=max(n.y,0.);float s=max(dot(n,sun),0.);
      vec3 c=mix(hor,vec3(.30,.20,.42),smoothstep(0.,.32,y));c=mix(c,vec3(.07,.07,.20),smoothstep(.25,.9,y));
      c+=vec3(1.,.42,.14)*pow(s,5.)*.55+vec3(1.,.7,.35)*pow(s,60.)*1.1;
      vec2 u=n.xz/(n.y+.22);float f=fbm(u*1.7+time*.012);float m=smoothstep(.42,.78,f)*smoothstep(.0,.12,y);
      vec3 cl=mix(vec3(.50,.32,.50),vec3(1.05,.62,.48),clamp(s*.9+(f-.5)*.9,0.,1.));c=mix(c,cl,m*.75);
      c=mix(c,vec3(.07,.07,.14)*(.6+f),storm*.8);gl_FragColor=vec4(c,1.);${END}}`}));
  scene.add(sky);

  const sea=new T.Mesh(new T.CircleGeometry(390,64).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{time,storm,sun:{value:SUN},hor:colr(HORIZON)},
    vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:`varying vec3 w;uniform float time,storm;uniform vec3 sun,hor;${NOISE}
    void main(){vec3 v=normalize(cameraPosition-w);float D=length(cameraPosition-w);
      vec2 p=w.xz*.55;float a=ns(p+time*.5),b=ns(p*2.3-time*.7);float k=1./(1.+D*.012);
      vec3 n=normalize(vec3((a-.5)*.55*k,1.,(b-.5)*.55*k));
      float fr=pow(1.-max(dot(v,n),0.),3.);vec3 c=mix(vec3(.05,.10,.20),mix(vec3(.42,.28,.46),hor,.55),clamp(fr*1.1+.1,0.,1.));
      float sp=pow(max(dot(reflect(-v,n),sun),0.),90.);c+=vec3(1.,.6,.3)*sp*.75;
      float r=length(w.xz),e=${ISLE.toFixed(1)}+ns(w.xz*.35)*2.6;float foam=smoothstep(.55,.0,abs(r-e-.4-sin(time*.8+a*3.)*.5))+.5*smoothstep(.25,.0,abs(r-e-2.2-sin(time*.6+b*2.)*.6));
      c=mix(c,vec3(.95,.82,.82),clamp(foam,0.,1.)*.7);c*=1.-storm*.55;
      c=mix(c,hor*(1.-storm*.7),smoothstep(60.,300.,D)*.85);gl_FragColor=vec4(c,1.);${END}}`}));
  sea.position.y=-.75; scene.add(sea);

  const hemi=new T.HemisphereLight('#b9a5e6','#7a5a55',1.75); scene.add(hemi);
  const sun=new T.DirectionalLight('#ffbf85',3.6); sun.position.set(-26,27,16); sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-27,right:27,top:30,bottom:-27,near:1,far:95}); sun.shadow.bias=-.0006; sun.shadow.normalBias=.05; sun.shadow.radius=3;
  scene.add(sun);
  const rim=new T.DirectionalLight('#ff8a5c',1.1); rim.position.copy(SUN).multiplyScalar(50); scene.add(rim);

  // Marken målas i en textur: gräs, stigar och grus
  const N=1536, cv=document.createElement('canvas'); cv.width=cv.height=N; const g=cv.getContext('2d'), S=N/64, X=x=>N/2+x*S;
  g.fillStyle='#6f9150'; g.fillRect(0,0,N,N);
  for(let i=0;i<2600;i++){ const r=rnd(8,70); g.globalAlpha=.10; g.fillStyle=['#8fae58','#547a48','#a8b45e','#4a6e4c'][i&3]; g.beginPath(); g.ellipse(rnd(0,N),rnd(0,N),r,r*rnd(.4,1),rnd(0,3),0,TAU); g.fill(); }
  g.globalAlpha=1; g.lineCap=g.lineJoin='round'; const p={};
  const line=(i,w,c,al)=>{ g.strokeStyle=c; g.lineWidth=w*S; g.globalAlpha=al; g.beginPath(); for(let r=0;r<=SPAWN+1;r+=.5){ pathAt(i,r,0,p); g.lineTo(X(p.x),X(p.z)); } g.stroke(); };
  for(const [w,c,al] of [[4.1,'#5f7a45',.5],[3.5,'#a5855c',.75],[2.9,'#c6a274',.9]]){ for(let i=0;i<PATHS;i++) line(i,w,c,al); g.fillStyle=c; g.beginPath(); g.arc(N/2,N/2,(w+2.4)*S,0,TAU); g.fill(); }
  for(let i=0;i<2600;i++){ const r=rnd(2,SPAWN), o=rnd(-1.6,1.6); pathAt(i%PATHS,r,o,p); g.globalAlpha=rnd(.25,.7); g.fillStyle=['#dcc096','#9a7a58','#b9977a','#8a7a78'][i&3]; g.beginPath(); g.ellipse(X(p.x),X(p.z),rnd(1.5,6),rnd(1.5,4),rnd(0,3),0,TAU); g.fill(); }
  g.globalAlpha=1;
  const sand=g.createRadialGradient(N/2,N/2,(ISLE-3.5)*S,N/2,N/2,(ISLE+1)*S); sand.addColorStop(0,'rgba(226,190,140,0)'); sand.addColorStop(.55,'rgba(226,190,140,.95)'); g.fillStyle=sand; g.fillRect(0,0,N,N);
  const tex=new T.CanvasTexture(cv); tex.colorSpace=T.SRGBColorSpace; tex.anisotropy=4;
  const isle=new T.CircleGeometry(32,72).rotateX(-Math.PI/2); // ring av hörn räcker, kanten sluttar ned i havet
  const ground=new T.PlaneGeometry(64,64,72,72).rotateX(-Math.PI/2), P=ground.attributes.position, uv=ground.attributes.uv; isle.dispose();
  for(let i=0;i<P.count;i++){ const x=P.getX(i),z=P.getZ(i),r=Math.hypot(x,z), n=Math.sin(x*.5)*Math.cos(z*.43); uv.setXY(i,(x+32)/64,1-(z+32)/64);
    P.setY(i,(r>7?n*.12:0)-Math.pow(Math.max(0,r-(ISLE-4)+n*1.4),1.6)*.2); }
  ground.computeVertexNormals();
  const gm=new T.Mesh(ground,new T.MeshStandardMaterial({map:tex,roughness:.95})); gm.receiveShadow=true; scene.add(gm);

  // By och träd mellan stigarna
  const near=new Kit(), far=new Kit(), used=[];
  const free=(x,z,d)=>{ for(let r=2;r<SPAWN+1;r+=1) for(let i=0;i<PATHS;i++){ pathAt(i,r,0,p); if(Math.hypot(p.x-x,p.z-z)<d+1.2) return false; } return used.every(u=>Math.hypot(u[0]-x,u[1]-z)>d+u[2]); };
  const scatter=(n,r0,r1,d,f)=>{ for(let i=0,k=0;i<n&&k<n*30;k++){ const a=rnd(0,TAU), r=Math.sqrt(rnd(r0*r0,r1*r1)), x=Math.sin(a)*r, z=Math.cos(a)*r; if(!free(x,z,d)) continue; used.push([x,z,d]); f(x,z,r,a); i++; } };
  const lights=[];
  scatter(15,10,24.5,1.4,(x,z,r,a)=>hut(near,x,-.05,z,a+Math.PI+rnd(-.5,.5),rnd(.75,.95)));
  scatter(36,8,25.5,.8,(x,z)=>tree(near,x,-.05,z,rnd(.75,1.2)));
  scatter(26,6.5,27,.35,(x,z)=>near.add(rock(rnd(.2,.55)),'#8b8398',x,.05,z,{r:[rnd(0,6),rnd(0,6),0]}));
  scatter(10,6,20,.3,(x,z)=>{ near.add(cyl(.05,.07,1.3,6),'#4a2b20',x,.6,z); near.add(ball(.15,8),'#ffb650',x,1.32,z,{g:2.6}); lights.push([x,z]); });
  // Portaler där monstren kliver ut
  const swirlM=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{time},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 u;uniform float time;void main(){float r=length(u),a=atan(u.y,u.x);float s=.5+.5*sin(a*3.+r*9.-time*4.);gl_FragColor=vec4(mix(vec3(.35,.08,.8),vec3(1.1,.45,1.7),s)*(1.4-r*.6),smoothstep(1.,.75,r)*.95);${END}}`});
  for(let i=0;i<PATHS;i++){ pathAt(i,SPAWN+.4,0,p); const a=Math.atan2(p.x,p.z);
    for(let j=0;j<11;j++){ const b=-.35+j/10*(Math.PI+.7), u=Math.cos(b)*1.95, y=1.5+Math.sin(b)*1.95; near.add(box(.75,.62,.8,.1),['#6d6284','#7d7294','#5c5274'][j%3],p.x+Math.cos(a)*u,y,p.z-Math.sin(a)*u,{r:[0,a,b+Math.PI/2],j:.12}); }
    const s=new T.Mesh(new T.CircleGeometry(1.75,32),swirlM); s.position.set(p.x,1.5,p.z); s.rotation.y=a; scene.add(s); }
  // Klippor och små samhällen på andra sidan vattnet
  for(let i=0;i<46;i++){ const a=i/46*TAU+rnd(-.05,.05), r=rnd(120,185), h=rnd(20,50), w=rnd(15,26);
    far.add(crag(w,h),['#6d5c86','#7b6590','#5f5480'][i%3],Math.sin(a)*r,-3,Math.cos(a)*r,{r:[0,rnd(0,6),0],j:.12});
    far.add(new T.CylinderGeometry(w*.8,w*1.5,7,9),'#5d6f62',Math.sin(a)*r*.93,-1,Math.cos(a)*r*.93); }
  for(let i=0;i<9;i++){ const a=i/9*TAU+.4, r=rnd(62,88), w=rnd(8,13), x=Math.sin(a)*r, z=Math.cos(a)*r; far.add(new T.CylinderGeometry(w*.85,w,2.4,14),'#66805a',x,-.6,z);
    for(let j=0;j<7;j++) hut(far,x+rnd(-.6,.6)*w,.5,z+rnd(-.6,.6)*w,rnd(0,6),rnd(1.1,1.7)); for(let j=0;j<4;j++) tree(far,x+rnd(-.6,.6)*w,.5,z+rnd(-.6,.6)*w,rnd(1.2,2)); }
  for(let i=0;i<14;i++){ const a=rnd(0,TAU), r=rnd(36,58), x=Math.sin(a)*r, z=Math.cos(a)*r, b=rnd(0,6); far.add(box(1,.5,2.6,.2),'#7a4a30',x,-.55,z,{r:[0,b,0]}); far.add(cyl(.05,.05,2.8,5),'#4a2b20',x,.8,z); far.add(new T.ConeGeometry(1,2.3,3),'#f5dcc0',x,1.1,z,{r:[0,b,0],s:[.2,1,1]}); }
  const ng=near.build(); scene.add(ng); const fg=far.build(false); fg.children[0].receiveShadow=false; scene.add(fg);

  // Grästuvor
  const bl=new T.ConeGeometry(.06,.36,3).translate(0,.15,0); for(let i=0;i<bl.attributes.normal.count;i++) bl.attributes.normal.setXYZ(i,0,1,0); // samma ljus som marken
  const grass=new T.InstancedMesh(bl,new T.MeshStandardMaterial({roughness:1}),2600), M=new T.Matrix4(), Q=new T.Quaternion(), E=new T.Euler(), c=new T.Color(); let n=0;
  for(let k=0;n<2600&&k<20000;k++){ const a=rnd(0,TAU), r=Math.sqrt(rnd(36,640)), x=Math.sin(a)*r, z=Math.cos(a)*r; let ok=true;
    for(let i=0;i<PATHS&&ok;i++){ pathAt(i,r,0,p); if(Math.hypot(p.x-x,p.z-z)<1.9) ok=false; } if(!ok) continue;
    const s=rnd(.7,1.5); grass.setMatrixAt(n,M.compose(new T.Vector3(x,0,z),Q.setFromEuler(E.set(rnd(-.4,.4),rnd(0,6),rnd(-.4,.4))),new T.Vector3(s,s,s))); grass.setColorAt(n++,c.set(Math.random()<.05?['#ffd6e0','#ffe08a','#fff'][n%3]:['#8fb85c','#a5c466','#7ba656'][n%3])); }
  grass.count=n; grass.receiveShadow=true; scene.add(grass);

  // Fåglar
  const wing=new T.BufferGeometry(); wing.setAttribute('position',new T.BufferAttribute(new Float32Array([0,0,.3,0,0,-.2,1,.35,-.1, 0,0,-.2,0,0,.3,-1,.35,-.1]),3));
  const birds=new T.InstancedMesh(wing,new T.MeshBasicMaterial({color:'#4b3558',side:T.DoubleSide}),18); birds.frustumCulled=false; scene.add(birds);
  const bo=Array.from({length:18},()=>[rnd(-6,6),rnd(-3,3),rnd(-6,6),rnd(0,6)]);

  return {sun,hemi,rim,storm,update(t){
    time.value=t; const ST=storm.value; sun.intensity=3.6*(1-ST*.75); hemi.intensity=1.75*(1-ST*.35); rim.intensity=1.1*(1-ST);
    for(let i=0;i<18;i++){ const b=bo[i], a=t*.07+(i>9?2.6:0), R=34; Q.setFromEuler(E.set(0,a+Math.PI/2,0)); birds.setMatrixAt(i,M.compose(new T.Vector3(Math.sin(a)*R+b[0],19+b[1],Math.cos(a)*R+b[2]),Q,new T.Vector3(.7,.7*(.4+1.5*Math.sin(t*7+b[3])),.7))); }
    birds.instanceMatrix.needsUpdate=true;
  }};
}
