{
// ---------- settings you can safely play with ----------
const DAY_SECONDS=600, WALK=4.2, RUN=7.5, REACH=3.2, ROAM=125;
const HOW_MANY={wood:24,stone:14,grass:22};
const WATER_MINUTES=14, FOOD_MINUTES=22;                        // how long a full bar lasts
const HITS={palm:4,tree:5,rock:4}, DROPS={palm:{log:3,wood:1,leaf:4,coconut:1},tree:{log:4,wood:2},rock:{stone:3}};   // swings needed, and what you get
const $=id=>document.getElementById(id), calm=matchMedia('(prefers-reduced-motion:reduce)').matches, touch=matchMedia('(pointer:coarse)').matches;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const V3=THREE.Vector3, C=c=>new THREE.Color(c);
let seed=21;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647, between=(a,b)=>a+rnd()*(b-a);

// ---------- the shape of the beach ----------
const N=WORLD.n,CELL=WORLD.cell,HALF=(N-1)*CELL/2;
const H=new Int16Array(Uint8Array.from(atob(WORLD.beach),c=>c.charCodeAt(0)).buffer);
for(let i=0;i<H.length;i++)if(H[i]<-100)H[i]=Math.max(-1150,-100+(H[i]+100)*1.8);   // a deeper bay, so there is room to dive
const ground=(x,z)=>{const a=clamp((x+HALF)/CELL,0,N-1.01),b=clamp((z+HALF)/CELL,0,N-1.01),i=a|0,j=b|0,s=a-i,t=b-j,q=j*N+i;
  return((H[q]*(1-s)+H[q+1]*s)*(1-t)+(H[q+N]*(1-s)+H[q+N+1]*s)*t)/100};
let SX=0,SZ=0;while(ground(SX,SZ)>1.5){SX-=.6;SZ-=.8}      // walk from the middle towards the sea to find the waking spot
const VOLCANO=Math.atan2(-287,111);                          // the direction to face to see it

// ---------- the game's memory (its "state") ----------
// three save files. File 1 keeps the old names, so games saved before this still open
const keyOf=(n,what='save')=>'first-fire-'+what+(n>1?'-'+n:'');
let fileNo=1;try{fileNo=clamp(+localStorage.getItem('first-fire-slot')||1,1,3)}catch{}
const readFile=n=>{try{const o=JSON.parse(localStorage.getItem(keyOf(n)));return o?.slots&&!(o.mode==='end'&&!o.lit)&&(o.taken.length||o.made.length||o.lit||o.build?.length||o.saved&&o.played>5)?o:null}catch{return null}};
const notesOf=n=>{const old={'stone+stone':'flake','grass+grass':'cord','flake+wood':'drill','cord+wood':'bow','bow+drill':'bowdrill','flake+grass':'tinder'};   // older notebooks used other names
 try{return(JSON.parse(localStorage.getItem(keyOf(n,'notebook')))||[]).map(k=>old[k]||k).filter(k=>RECIPES.some(r=>r.id===k))}catch{return[]}};
const freshMe=()=>({name:'',skin:3,style:0,hair:0,outfit:1,cloth:1,trim:0});
const fresh=()=>({slots:Array(24).fill(null),sel:0,made:[],felled:[],benches:[],chests:[],torches:[],camp:null,build:[],beds:[],cook:[],did:{},lizards:[],wasps:[],nestGone:[],sting:0,warm:0,lungs:0,picked:[],loose:[],boat:null,aboard:0,me:freshMe(),saved:0,played:0,chart:'',finds:[],noddies:[],flies:[],glow:0,frogs:[],sung:0,fish:{},top:0,wake:null,friend:null,day:1,hp:100,water:90,food:90,t:0,x:SX,z:SZ,yaw:VOLCANO-.12,pitch:.05,taken:[],lit:null,mode:'start'});
let G=fresh();
const has=Craft.count;

// ---------- 3D set-up ----------
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:!touch})}catch(e){$('play').textContent='This device cannot draw 3D (WebGL is off)';throw e}
let ratio=Math.min(devicePixelRatio,touch?1.5:2);renderer.setPixelRatio(ratio);renderer.autoClear=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);const canvas=renderer.domElement;
const near=new THREE.Scene(),far=new THREE.Scene(),cam=new THREE.PerspectiveCamera(68,1,.08,900),farCam=new THREE.PerspectiveCamera(68,1,40,40000);
near.add(cam);near.fog=new THREE.Fog('#fff',60,1500);
const sun=new THREE.DirectionalLight('#fff',3),fill=new THREE.HemisphereLight('#bcd','#765',1);near.add(sun,sun.target,fill);
const dim=new THREE.AmbientLight('#8ea4d8',0);near.add(dim);      // so night is dark, but never pitch black
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:260});sun.shadow.bias=-.0008;sun.shadow.normalBias=.06;
const U={time:{value:0},sunDir:{value:new V3(0,1,0)},sunCol:{value:C('#fff')},top:{value:C('#fff')},low:{value:C('#fff')},night:{value:0},dusk:{value:0},under:{value:0},swim:{value:0},water:{value:new V3(.02,.17,.21)}};
const NOISE=`float hs(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
`;
const OUT=`
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
// sky: colours, sun, stars, drifting cloud
const sky=new THREE.Mesh(new THREE.SphereGeometry(30000,32,20),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:U,
 vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:NOISE+`varying vec3 d;uniform vec3 sunDir,sunCol,top,low;uniform float time,night,dusk,under;uniform vec3 water;void main(){vec3 v=normalize(d);
 if(under>.5){gl_FragColor=vec4(water*(1.+.7*max(v.y,0.)-.45*max(-v.y,0.)),1.);${OUT}
 return;}
 float h=max(v.y,0.),s=max(dot(v,sunDir),0.);
 vec3 c=mix(low,top,pow(h,.55));c+=sunCol*(pow(s,700.)*3.+pow(s,14.)*.22)*(1.-night);
 // sunset, matched to real photos: orange near the sun and grey-green away from it
 float q=atan(v.z,v.x*(sunDir.x<0.?-1.:1.)),q0=atan(sunDir.z,abs(sunDir.x)),dq=q-q0,near_=exp(-dq*dq*.9);
 c=mix(c,mix(vec3(.27,.15,.10),vec3(.12,.135,.13),smoothstep(.0,.45,h)),dusk*(1.-near_)*.75);c=mix(c,c*vec3(.74,.60,.36),dusk);c+=vec3(.95,.30,.012)*dusk*exp(-dq*dq*2.2-h*3.6)*.36;
 // sunrays fanning out from behind the clouds
 float dh=v.y-sunDir.y+.03,rr=length(vec2(dq,dh)),an=atan(dh,dq);float ray=smoothstep(.25,.75,ns(vec2(an*3.1+3.6,time*.03))*.85+ns(vec2(an*8.,time*.05+9.))*.15);
 c*=1.+dusk*(ray-.55)*.55*smoothstep(-.06,.05,sunDir.y)*smoothstep(.05,.22,rr)*smoothstep(1.25,.3,rr)*smoothstep(.0,.08,dh);
 vec2 p=v.xz/(h+.16)*2.2+time*.004;float k=ns(p)*.55+ns(p*2.3)*.28+ns(p*5.1)*.17;k=smoothstep(.52,.78,k)*smoothstep(.02,.2,h);c=mix(c,mix(mix(low*1.15+sunCol*.10,top*1.3,.25),mix(vec3(.05,.036,.036),vec3(.62,.20,.05),near_*.75*(1.-k)+.06),dusk),k*mix(.65,.8,dusk));
 // a bank of heavy clouds low over the sea, dark inside with burning gold edges
 vec2 b=vec2(q*7.+time*.006,h*17.);float puff=ns(b)*.5+ns(b*2.1+5.)*.27+ns(b*4.6+11.)*.15+ns(b*10.+3.)*.08,big=ns(vec2(q*2.3+4.2,1.7));
 float den=puff+big*.62-h*(4.6-big*1.5)-.66,open_=smoothstep(3.1,2.6,abs(q))*smoothstep(-.005,.012,v.y)*dusk;
 float body=smoothstep(.0,.035,den),rim=body*smoothstep(.13,.02,den),lit=exp(-rr*rr*3.2);vec3 cl=mix(vec3(.052,.034,.034),vec3(.20,.065,.018),lit*.6)*(.6+.8*puff);
 c=mix(c,cl,body*open_*.93);c+=vec3(1.5,.50,.06)*rim*open_*(lit*.95+.03);
 vec2 g=v.xz/(1.+v.y)*170.;vec2 id=floor(g);float st=step(.985,hs(id))*smoothstep(.42,.05,length(fract(g)-.5));c+=st*night*(1.-k)*vec3(.9,.95,1.)*smoothstep(.0,.25,h);
 gl_FragColor=vec4(c,1.);${OUT}}`}));far.add(sky);

// ---------- the sea (one near piece, one that reaches the horizon) ----------
const depthTex=(()=>{const d=new Uint8Array(N*N*4);for(let i=0;i<N*N;i++){d[i*4]=clamp(128+H[i]/100*14,0,255);d[i*4+3]=255}const t=new THREE.DataTexture(d,N,N);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t})();
const seaMat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,uniforms:{...U,dm:{value:depthTex},half_:{value:HALF}},
 vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:NOISE+`varying vec3 w;uniform sampler2D dm;uniform float half_,time,night,dusk,under,swim;uniform vec3 water;uniform vec3 sunDir,sunCol,top,low;
 void main(){vec2 uv=(w.xz+half_)/(2.*half_);float in_=step(abs(uv.x-.5),.5)*step(abs(uv.y-.5),.5);float dep=mix(9.,(.502-texture2D(dm,uv).r)*18.2,in_);
 vec3 view=normalize(cameraPosition-w);float dist=length(cameraPosition-w),f=1./(1.+dist*.012);
 vec2 p=w.xz;vec2 g=vec2(ns(p*.35+time*.5)-ns(p*.35+7.-time*.4),ns(p*.33+31.+time*.45)-ns(p*.33+90.-time*.5))*.35+vec2(ns(p*1.7+time)-.5,ns(p*1.7+50.-time)-.5)*.22;
 if(under>.5){vec3 dir=-view;float up=dir.y+(g.x+g.y)*.22;vec3 u=mix(water*(1.15+g.x*.9),mix(low,top,.6)*vec3(.35,.72,.75)*mix(.85,.12,night)*(1.+g.x*.8)+vec3(.0,.05,.06),smoothstep(.55,.95,up));
  u+=sunCol*pow(max(dot(normalize(dir+vec3(g.x,0.,g.y)*.35),sunDir),0.),46.)*1.1*(1.-night);u+=water*pow(1.-abs(g.x-g.y),18.)*.5;gl_FragColor=vec4(mix(u,water,smoothstep(3.,25.,dist)),1.);${OUT}
  return;}
 vec3 n=normalize(vec3(g.x*f,1.,g.y*f));float fr=pow(1.-max(dot(n,view),0.),4.);
 float light=mix(1.,.10,night)*(1.-.86*dusk);vec3 deep=vec3(.012,.085,.12)*light,shal=vec3(.05,.24,.24)*light;vec3 c=mix(shal,deep,smoothstep(0.,4.5,dep));
 vec3 r=reflect(-view,n);float al=max(dot(normalize(-view.xz),normalize(sunDir.xz)),0.);vec3 mir=mix(low,top,pow(max(r.y,0.),.5));mir=mix(mir,mix(vec3(.05,.042,.052),vec3(.26,.105,.032),pow(al,5.)*.75),dusk*.92);c=mix(c,mir,.08+.75*fr);
 c+=vec3(1.,.48,.12)*dusk*pow(al,150.)*smoothstep(.45,.8,ns(p*vec2(.9)+time*.8)*.6+ns(p*.21-time*.3)*.4)*1.7;c+=sunCol*pow(max(dot(r,sunDir),0.),220.)*2.2*(1.-night)*(1.-.6*dusk);
 float swash=sin(time*.7+ns(p*.06)*6.)*.13;float e=dep+swash;float foam=smoothstep(.34,.04,e)*step(.0,e)+smoothstep(.10,.0,abs(fract(dep*.55+time*.10+ns(p*.12)*.7)-.5))*smoothstep(2.4,.4,dep)*.55;
 foam*=.45+.75*ns(p*2.6+time*.3);c=mix(c,(low*.55+vec3(.4))*mix(1.,.16,night)*(1.-.45*dusk),clamp(foam,0.,1.)*in_);
 c=mix(c,mix(low,mir,dusk*.8),1.-exp(-dist*.00012));
 gl_FragColor=vec4(c,smoothstep(-.02,.05,e)*mix(1.,.72+.28*smoothstep(0.,1.6,dep),in_)*(1.-.5*swim*smoothstep(13.,2.,dist)*(1.-fr)));${OUT}}`});
const seaPiece=(size,scene)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),seaMat);m.rotation.x=-Math.PI/2;m.frustumCulled=false;scene.add(m);return m};
seaPiece(HALF*2-2,near).renderOrder=2;seaPiece(60000,far).renderOrder=1;

// ---------- bump pictures, drawn by code: red and green say which way the surface leans, blue says how high it is ----------
const TEX=256,relief=(seed,power,high)=>{const rd=(x,y)=>{const v=Math.sin(x*127.1+y*311.7+seed*74.7)*43758.5453;return v-Math.floor(v)},
  // smooth noise that repeats without a seam: a and b are how many bumps fit across and down
  T_=new Map(),nz=(u,v,a,b,o=0)=>{const K=a*4096+b*16+o;let L=T_.get(K);if(!L){L=new Float32Array(a*b);for(let y=0;y<b;y++)for(let x=0;x<a;x++)L[y*a+x]=rd(x+o*17,y+o*31);T_.set(K,L)}
   const X=u*a,Y=v*b,i=Math.floor(X),j=Math.floor(Y),f=X-i,g=Y-j,p=f*f*(3-2*f),q=g*g*(3-2*g),x0=((i%a)+a)%a,x1=x0+1===a?0:x0+1,y0=(((j%b)+b)%b)*a,y1=y0+a===a*b?0:y0+a;return(L[y0+x0]*(1-p)+L[y0+x1]*p)*(1-q)+(L[y1+x0]*(1-p)+L[y1+x1]*p)*q},
  E=new Float32Array(TEX*TEX),D=new Uint8Array(TEX*TEX*4);for(let y=0;y<TEX;y++)for(let x=0;x<TEX;x++)E[y*TEX+x]=high(x/TEX,y/TEX,nz);
  let lo=9,hi=-9;for(const e of E){lo=Math.min(lo,e);hi=Math.max(hi,e)}
  const Q=TEX-1;for(let y=0;y<TEX;y++)for(let x=0;x<TEX;x++){const e=(a,b)=>E[((y+b)&Q)*TEX+((x+a)&Q)],k=(y*TEX+x)*4;D[k]=Math.max(0,Math.min(255,128+(e(-1,0)-e(1,0))*power*127));D[k+1]=Math.max(0,Math.min(255,128+(e(0,-1)-e(0,1))*power*127));D[k+2]=(e(0,0)-lo)/(hi-lo)*255;D[k+3]=255}
  const t=new THREE.DataTexture(D,TEX,TEX);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;return{value:t}},
 ridge=v=>1-Math.abs(v*2-1),
 BUMP={sand:relief(1,2.4,(u,v,n)=>.22*n(u,v,90,90)+.2*n(u,v,128,128,1)+.55*n(u,v,7,7,2)+.8*Math.pow(ridge(n(u+.05*n(u,v,4,4,3),v,3,9,4)),1.5)+.45*Math.pow(n(u,v,40,40,5),9)),
  turf:relief(2,1.7,(u,v,n)=>.7*n(u,v,12,12)+.6*n(u,v,30,24,1)+.5*n(u,v,60,34,2)+.3*n(u,v,110,70,3)),
  rock:relief(3,2.6,(u,v,n)=>1.1*n(u,v,4,4)+.7*n(u,v,9,9,1)+.4*n(u,v,22,22,2)+.22*n(u,v,60,60,3)-.75*Math.pow(ridge(n(u,v,5,5,4)),9)-.35*Math.pow(ridge(n(u,v,11,11,5)),7)),
  bark:relief(4,1.9,(u,v,n)=>1.1*Math.pow(ridge(n(u+.04*n(u,v,6,5,1),v,13,3)),.8)+.4*n(u,v,34,8,2)+.25*n(u,v,70,30,3)-.4*Math.pow(ridge(n(u,v,7,16,4)),8))};
// the big soft patches of colour on the ground never change, so they are worked out once and kept in a small picture
BUMP.patch=(()=>{const f=v=>v-Math.floor(v),hs=(a,b)=>{let x=f(a*.1031),y=f(b*.1137);const d=x*(y+33.33)+y*(x+33.33);x+=d;y+=d;return f((x+y)*x*7.7)},ns=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);return(hs(i,j)*(1-a)+hs(i+1,j)*a)*(1-b)+(hs(i,j+1)*(1-a)+hs(i+1,j+1)*a)*b},D=new Uint8Array(TEX*TEX*4);
 for(let y=0;y<TEX;y++)for(let x=0;x<TEX;x++){const X=((x+.5)/TEX-.5)*HALF*2,Z=((y+.5)/TEX-.5)*HALF*2,k=(y*TEX+x)*4;D[k]=ns(X*.09,Z*.09)*255;D[k+1]=ns(X*.05+40,Z*.05+40)*255;D[k+3]=255}
 const t=new THREE.DataTexture(D,TEX,TEX);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return{value:t}})();
// sand and grass share one picture: red and green for the sand, blue and see-through for the grass
{const a=BUMP.sand.value.image.data,b=BUMP.turf.value.image.data,D=new Uint8Array(a.length);for(let i=0;i<a.length;i+=4){D[i]=a[i];D[i+1]=a[i+1];D[i+2]=b[i];D[i+3]=b[i+1]}const t=new THREE.DataTexture(D,TEX,TEX),q=BUMP.sand.value;for(const k of['wrapS','wrapT','magFilter','minFilter','generateMipmaps','anisotropy'])t[k]=q[k];t.needsUpdate=true;BUMP.floor={value:t}}
const LEAN='vec3 lean=vec3(0.);vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz);',TILT='normal=normalize((viewMatrix*vec4(normalize(wN+lean),0.)).xyz);';
// a boulder with rounded edges: points that touch share one direction
const boulderG=col=>{const g=join([[blob(1,2,.28),col]]),p=g.attributes.position,n=g.attributes.normal,M=new Map(),key=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join();for(let i=0;i<p.count;i++){const k=key(i),v=M.get(k)||new V3();v.x+=n.getX(i);v.y+=n.getY(i);v.z+=n.getZ(i);M.set(k,v)}for(let i=0;i<p.count;i++){const v=M.get(key(i)),l=v.length()||1,q=.72;n.setXYZ(i,v.x/l*q+n.getX(i)*(1-q),v.y/l*q+n.getY(i)*(1-q),v.z/l*q+n.getZ(i)*(1-q))}
 const c=g.attributes.color,k=C(col);for(let i=0;i<c.count;i++)c.setXYZ(i,k.r,k.g,k.b);return g};
// rock: the bump picture is laid on from three sides and blended
const stoneMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});stoneMat.onBeforeCompile=s=>{s.uniforms.bp=BUMP.rock;s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec4 q=vec4(position,1.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;
 #endif
 vW=(modelMatrix*q).xyz;}`);s.fragmentShader='varying vec3 vW;uniform sampler2D bp;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',LEAN+`vec3 w3=pow(abs(wN),vec3(4.));w3/=w3.x+w3.y+w3.z;vec3 tx=texture2D(bp,vW.zy*.62).xyz,ty=texture2D(bp,vW.xz*.62).xyz,tz=texture2D(bp,vW.xy*.62).xyz;
 vec2 ax=tx.xy*2.-1.,ay=ty.xy*2.-1.,az=tz.xy*2.-1.;lean=(vec3(0.,ax.y,ax.x)*w3.x+vec3(ay.x,0.,ay.y)*w3.y+vec3(az.xy,0.)*w3.z)*1.25;float hi_=dot(vec3(tx.z,ty.z,tz.z),w3);
 diffuseColor.rgb*=.55+1.35*hi_;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.135,.06),smoothstep(.62,.95,wN.y+hi_*.5-.22)*.5);`+TILT)};
// ---------- the beach itself ----------
let landG;
{const g=landG=new THREE.PlaneGeometry(HALF*2,HALF*2,N-1,N-1).rotateX(-Math.PI/2),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,H[i]/100);g.computeVertexNormals();
 const m=new THREE.MeshLambertMaterial();m.onBeforeCompile=s=>{s.uniforms.time=U.time;s.uniforms.night=U.night;s.uniforms.sandB=BUMP.sand;s.uniforms.floorB=BUMP.floor;s.uniforms.patchB=BUMP.patch;s.vertexShader='varying vec3 vP;varying float up;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;up=normal.y;');
  s.fragmentShader='uniform float time,night;uniform sampler2D sandB,floorB,patchB;varying vec3 vP;varying float up;\n'+NOISE+s.fragmentShader.replace('#include <color_fragment>',`
   vec2 pt=texture2D(patchB,vP.xz/600.+.5).xy;float big=pt.x,mid=ns(vP.xz*.6);float g=smoothstep(2.05,3.0,vP.y+big*1.5+mid*.9-.8);
   vec4 fT=texture2D(floorB,vP.xz*.64)*2.-1.,sU=texture2D(sandB,mat2(.8,.6,-.6,.8)*vP.xz*.21+.3);float gr=clamp(.5+fT.x*.55+fT.y*.4+(sU.b-.5)*.5,0.,1.),fin=mix(gr,clamp(.5+fT.z*.5+fT.w*.35+(sU.b-.5)*.4,0.,1.),g);fin=mix(fin,.35*fin+.65*smoothstep(.2,.8,sU.b),g*.8);
   float rip=sin((vP.y*22.)+mid*5.)*.5+.5;
   vec3 sand=mix(vec3(.105,.095,.092),vec3(.165,.145,.13),mid*.6+fin*.3)*(.8+.42*gr)*(.92+.12*rip);
   sand=mix(vec3(.035,.036,.042),sand,smoothstep(.25,.95,vP.y+mid*.25));
   vec3 turf=mix(vec3(.065,.145,.030),vec3(.175,.265,.062),big*.7+mid*.4)*(.5+.95*fin);
   vec3 ash=vec3(.33,.30,.28)*(.8+.3*fin);
   vec3 col=mix(sand,turf,g);col=mix(col,ash,smoothstep(.62,.78,pt.y+mid*.12)*.45*smoothstep(1.2,2.,vP.y));
   col=mix(col,vec3(.15,.135,.125)*(.7+.6*fin),smoothstep(.86,.74,up));
   if(vP.y<.0){float deep_=smoothstep(-.3,-1.6,vP.y);vec3 bed=mix(vec3(.10,.095,.085),vec3(.42,.37,.27),smoothstep(.3,.7,big*.6+mid*.4))*(.8+.3*fin)*(.92+.1*sin(vP.x*3.+mid*7.+vP.z*2.));col=mix(col,bed,deep_);
    float a1=ns(vP.xz*1.1+time*.32),a2=ns(vP.xz*1.25+vec2(5.,9.)-time*.27);col*=1.+pow(1.-abs(a1-a2),16.)*1.5*deep_*smoothstep(-10.,-3.,vP.y)*(1.-night);}
   diffuseColor.rgb=col;`).replace('#include <normal_fragment_maps>',LEAN+`{vec2 a=fT.xy*.62+(sU.yx*2.-1.)*.4,b=fT.zw*.5;a=mix(a,b,g)*mix(.25,1.,smoothstep(45.,7.,length(vViewPosition)));lean=vec3(a.x,0.,a.y);}`+TILT)};
 const mesh=new THREE.Mesh(g,m);mesh.receiveShadow=true;near.add(mesh)}

// ---------- the volcano and the rest of the island, far away ----------
const picture=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
const puff=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');for(let i=0;i<46;i++){const a=rnd()*6.28,b=rnd()*30,q=14+rnd()*20,X=64+Math.cos(a)*b,Y=64+Math.sin(a)*b,g=x.createRadialGradient(X,Y,0,X,Y,q);g.addColorStop(0,'rgba(255,255,255,.17)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128)}return new THREE.CanvasTexture(c)})();
const steam=[];
async function backdrop(){
 const [a,b,h]=await Promise.all([picture(WORLD.color),picture(WORLD.normal),picture(WORLD.height)]);
 const M=WORLD.grid,c=document.createElement('canvas');c.width=c.height=M;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(h,0,0);const d=x.getImageData(0,0,M,M).data;
 const m=(M-1)/2+1,g=new THREE.PlaneGeometry(1,1,m-1,m-1),p=g.attributes.position;let top=0;
 for(let j=0;j<m;j++)for(let i=0;i<m;i++){const e=(j*2*M+i*2)*4,X=(i/(m-1)-.5)*WORLD.size-WORLD.ox,Z=(j/(m-1)-.5)*WORLD.size-WORLD.oz;let y=(d[e]*256+d[e+1])/16-200;
  if(Math.abs(X)<HALF-8&&Math.abs(Z)<HALF-8)y=-60;else if(y<0)y=-40;p.setXYZ(j*m+i,X,y,Z)}
 const t=(i,s)=>{const q=new THREE.Texture(i);if(s)q.colorSpace=THREE.SRGBColorSpace;q.anisotropy=8;q.needsUpdate=true;return q};
 const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:{...U,map:{value:t(a,1)},nm:{value:t(b)}},
  vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:NOISE+`varying vec2 u;varying vec3 w;uniform sampler2D map,nm;uniform vec3 sunDir,sunCol,top,low;uniform float night;void main(){vec3 n=normalize(texture2D(nm,u).xyz*2.-1.);
  vec3 c=texture2D(map,u).rgb*(.72+.36*ns(w.xz*.05)+.3*ns(w.xz*.16));c*=(low*.35+top*.45)*(.55+.45*n.y)+sunCol*max(dot(n,sunDir),0.)*.75;float D=length(cameraPosition-w);c=mix(c,mix(low,top,.25),1.-exp(-D*.00009));gl_FragColor=vec4(c,1.);${OUT}}`}));
 mesh.frustumCulled=false;far.add(mesh);
 for(let i=0;i<22;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:0}));s.renderOrder=3;far.add(s);steam.push(s)}
}

// ---------- making things out of simple shapes ----------
const join=parts=>{const P=[],Nn=[],K=[];for(let[g,c,m]of parts){g=g.index?g.toNonIndexed():g.clone();if(m)g.applyMatrix4(m);g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,k=C(c);for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));Nn.push(n.getX(i),n.getY(i),n.getZ(i));const v=.9+.2*Math.abs(Math.sin((i/3|0)*12.9));K.push(k.r*v,k.g*v,k.b*v)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));return g};
const at=(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new V3(sx,sy,sz));
const cyl=(a,b,h,n=6)=>new THREE.CylinderGeometry(a,b,h,n), blob=(r,d=1,w=.2)=>{const g=new THREE.IcosahedronGeometry(r,d),p=g.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),f=1+w*Math.sin(X/r*4.1+Z/r*3)*Math.cos(Y/r*3.7+X/r);p.setXYZ(i,X*f,Y*f,Z*f)}return g};
const plain=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
const sway=(k,round,bark)=>{const m=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});m.customProgramCacheKey=()=>k+(round?'r':'')+(bark||'');m.onBeforeCompile=s=>{s.uniforms.time=U.time;if(round)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec3 o=instanceMatrix[3].xyz;float a=time*1.5+o.x*.3+o.z*.25;transformed.x+=(sin(a)+.4*sin(a*2.7))*${calm?'0.':k}*position.y*position.y;}`);
 // trunks are brown and leaves are green, so the colour tells where the bark goes
 if(bark){s.uniforms.bp=BUMP.bark;s.vertexShader='varying vec3 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(instanceMatrix*vec4(position,1.)).xyz;');s.fragmentShader='varying vec3 vW;uniform sampler2D bp;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`if(vColor.r>vColor.g*1.12){`+LEAN+`float wx=wN.x*wN.x,wz=wN.z*wN.z;wx/=wx+wz+.0001;`+(bark==='rings'?'vec3 tx=texture2D(bp,vW.yz*vec2(.75,1.1)).yxz,tz=texture2D(bp,vW.yx*vec2(.75,1.1)).yxz;':'vec3 tx=texture2D(bp,vW.zy*vec2(1.3,.55)).xyz,tz=texture2D(bp,vW.xy*vec2(1.3,.55)).xyz;')+`
  vec2 ax=tx.xy*2.-1.,az=tz.xy*2.-1.;lean=(vec3(0.,ax.y,ax.x)*wx+vec3(az.xy,0.)*(1.-wx))*1.9;diffuseColor.rgb*=.42+1.2*mix(tz.z,tx.z,wx);`+TILT+'}')}};return m};
const crowds=[];const crowd=(geo,mat,list,shadow=true)=>{const m=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((e,i)=>m.setMatrixAt(i,e));m.castShadow=shadow;m.receiveShadow=true;m.frustumCulled=false;near.add(m);crowds.push(m);return m};
const plants=[];                                              // grass and bushes, cleared away where you lay a floor
const targets=[], still_=new THREE.Matrix4();                   // trees and boulders you can hit
const hittable=(kind,mesh,l,ms)=>l.forEach((p,i)=>targets.push({type:'target',kind,mesh,i,m:ms[i],...p,hp:HITS[kind],fall:0,id:targets.length}));
const solid=[];                                               // round things you cannot walk through: [x, z, radius]
const toVolcano=(x,z)=>{const a=Math.atan2(-(x-SX),-(z-SZ));let d=a-VOLCANO;d=Math.atan2(Math.sin(d),Math.cos(d));return Math.abs(d)};
// pick random spots that fit a height range
const spots=(n,lo,hi,r0,r1,gap,extra=()=>true)=>{const o=[];for(let i=0;i<n*400&&o.length<n;i++){const a=rnd()*6.283,r=Math.sqrt(between(r0*r0,r1*r1)),x=SX+Math.cos(a)*r,z=SZ+Math.sin(a)*r,y=ground(x,z);
  if(Math.abs(x)>HALF-6||Math.abs(z)>HALF-6||y<lo||y>hi||!extra(x,z)||o.some(p=>Math.hypot(p.x-x,p.z-z)<gap)||solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+.7))continue;o.push({x,y,z})}return o};
// ---------- leaves, shaped after real photos from the island ----------
// "chance" gives repeatable random numbers of its own, so the layout of the island (and old saves) never shifts
const chance=(i,k=0)=>{const v=Math.sin(i*127.1+k*311.7+1.3)*43758.5453;return v-Math.floor(v)};
// a feather-shaped palm leaf: a spine with a row of thin leaflets on each side
const frond=(len,lift,drop,n=15,wide=.8)=>{if(touch){n=Math.round(n*.62);wide*=1.1}const P=[],sp=t=>[0,lift*Math.sin(t*2.1)-drop*t*t,len*t*(1-.12*t)];
 for(let i=0;i<5;i++){const a=sp(i/5),b=sp((i+1)/5),w=.035*(1-i/6);P.push(-w,a[1],a[2],w,a[1],a[2],0,b[1],b[2])}
 for(let i=0;i<n;i++){const t=.1+.88*i/n,a=sp(t),b=sp(t+(touch?.085:.055)),L=len*.27*wide*Math.sin(3.14*(.16+.76*t))*(.9+.2*chance(i,7));for(const q of[-1,1])P.push(0,a[1],a[2],0,b[1],b[2],q*L,a[1]-L*(.28+.3*t),a[2]+L*.62)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));return g};
// a leafy crown: dark balls inside, covered with leaves. Light falls on it as on one round shape
const crown=(balls,count,len,wid,dark,light,seed=1)=>{const P=[],N=[],K=[],c0=new V3();balls.forEach(b=>c0.add(new V3(b[0],b[1],b[2])));c0.divideScalar(balls.length);c0.y-=.35*balls[0][3];const D=C(dark),Lc=C(light),k=new THREE.Color(),lo=Math.min(...balls.map(b=>b[1]-b[3])),hi=Math.max(...balls.map(b=>b[1]+b[3]));
 const put=(v,n,shade)=>{P.push(v.x,v.y,v.z);N.push(n.x,n.y,n.z);k.copy(D).lerp(Lc,clamp(shade,0,1));K.push(k.r,k.g,k.b)};
 for(const b of balls){const g=blob(b[3]*.9,1,.1).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++){const v=new V3(p.getX(i)+b[0],p.getY(i)+b[1],p.getZ(i)+b[2]);put(v,v.clone().sub(c0).normalize(),(v.y-lo)/(hi-lo)*.3)}}
 const tot=balls.reduce((a,b)=>a+b[3]*b[3],0);let id=seed*1000;for(const b of balls){const m=Math.round(count*b[3]*b[3]/tot);for(let i=0;i<m;i++){id++;const y=1-2*(i+.5)/m,a=i*2.39996+chance(id)*.7,q=Math.sqrt(1-y*y),n=new V3(Math.cos(a)*q,y,Math.sin(a)*q),v=n.clone().multiplyScalar(b[3]*(.86+.2*chance(id,1))).add(new V3(b[0],b[1],b[2]));
  if(balls.some(o=>o!==b&&Math.hypot(v.x-o[0],v.y-o[1],v.z-o[2])<o[3]*.82))continue;
  const side=new V3(chance(id,2)-.5,chance(id,3)-.5,chance(id,4)-.5).cross(n).normalize(),out=side.clone().cross(n).multiplyScalar(chance(id,5)>.5?1:-1).addScaledVector(n,.55).add(new V3(0,-.25,0)).normalize(),L=len*(.75+.5*chance(id,6)),W=wid*(.8+.4*chance(id,7)),nn=v.clone().sub(c0).normalize().lerp(n,.45).add(new V3((chance(id,8)-.5)*.5,.1,(chance(id,9)-.5)*.5)).normalize();
  const A=v.clone(),B=v.clone().addScaledVector(out,L*.45).addScaledVector(side,W),E=v.clone().addScaledVector(out,L),F=v.clone().addScaledVector(out,L*.45).addScaledVector(side,-W),sh=.18+.5*(v.y-lo)/(hi-lo)+.3*n.y*.5+(chance(id,10)-.5)*.4;
  put(A,nn,sh-.25);put(B,nn,sh);put(E,nn,sh+.12);put(A,nn,sh-.25);put(E,nn,sh+.12);put(F,nn,sh)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));return g};
const fuse=(...gs)=>{const g=new THREE.BufferGeometry();for(const k of['position','normal','color'])g.setAttribute(k,new THREE.Float32BufferAttribute(gs.flatMap(q=>Array.from(q.attributes[k].array)),3));return g};
const LEAFY=touch?.36:.72;                                      // fewer leaves on phones and handhelds
// palms
{const parts=[];let x=0;for(let i=0;i<6;i++){parts.push([cyl(.13-.008*i,.16-.008*i,1.2),i%2?'#6b5540':'#7a6148',at(x,.55+i*1.12,0,0,0,-.06*i*.7)]);x+=.035*i*1.6}
 for(let f=0;f<17;f++){const old=f<10,g=old?frond(3.5,1.05+.3*(f%3),1.75+.55*(f%2),17):frond(2.9,1.9+.2*(f%2),.45,15,.85);parts.push([g,old?['#48702f','#56803a','#3f652b','#7d9440'][f%4]:['#6f9a3e','#5c8a38'][f%2],at(x,6.72,0,0,f*(old?.628:.9)+(old?0:.3),0)])}
 for(let f=0;f<3;f++)parts.push([frond(1.9,.1,2.1,20,.42),'#8a6a3c',at(x,6.6,0,0,f*2.2+.4,0)]);
 for(let i=0;i<4;i++)parts.push([blob(.15,0,0),'#6a4a28',at(x+Math.cos(i*1.6)*.2,6.55,Math.sin(i*1.6)*.2)]);
 const l=spots(46,2.1,14,9,150,5,(x,z)=>toVolcano(x,z)>.2);l.forEach(p=>solid.push(p.solid=[p.x,p.z,.32]));const ms=l.map(p=>at(p.x,p.y-.15,p.z,between(-.1,.1),rnd()*6.3,between(-.1,.1),between(.8,1.25)));hittable('palm',crowd(join(parts),sway('.0035',0,'rings'),ms),l,ms)}
// broad trees and bushes
{const t=fuse(crown([[0,4.75,0,1.75],[1.35,4.2,.35,1.25],[.35,4.1,1.4,1.2],[-1.2,4.15,.75,1.2],[-1.1,4.2,-.85,1.25],[.55,4.15,-1.35,1.2],[.45,5.7,.3,1.15],[-.6,5.5,-.35,1.1]],760*LEAFY,.62/Math.sqrt(LEAFY),.17/Math.sqrt(LEAFY),'#2c4d20','#79a349',1),join([[cyl(.16,.3,3),'#5d4a38',at(0,1.4,0)],[cyl(.08,.13,1.8),'#5d4a38',at(.5,2.9,0,0,0,-.7)]]));
 const l=spots(120,4.5,60,22,210,4,(x,z)=>toVolcano(x,z)>.13||Math.hypot(x-SX,z-SZ)>120);l.forEach(p=>solid.push(p.solid=[p.x,p.z,.45]));const ms=l.map(p=>at(p.x,p.y-.1,p.z,0,rnd()*6.3,0,between(.8,1.7),between(.8,1.6)));hittable('tree',crowd(t,sway('.002',1,'furrows'),ms),l,ms);
 const b=crown([[0,.4,0,.68],[.58,.3,.2,.46],[-.5,.28,-.3,.44],[-.1,.25,.55,.38]],210*LEAFY,.34,.085,'#31551f','#85ad4c',2);
 const bl=spots(130,3,60,12,200,2.4),bm=bl.map(p=>at(p.x,p.y-.05,p.z,0,rnd()*6.3,0,between(.6,1.6),between(.5,1.3)));plants.push({l:bl,ms:bm,m:crowd(b,sway('.01',1),bm),wide:.6})}
// boulders
{const l=spots(34,-.5,9,7,140,3);const s=l.map(p=>{const r=between(.4,1.7);solid.push(p.solid=[p.x,p.z,r*.95]);return at(p.x,p.y+r*.15,p.z,rnd()*3,rnd()*6,rnd()*3,r,r*.75,r)});hittable('rock',crowd(boulderG('#5a5557'),stoneMat,s),l,s)}
// green grass: bent blades, dark at the roots and bright at the tips, so a field looks deep
const tuft=(n,tall,far_)=>{const P=[],N=[],K=[],c=['#1d3512','#56832f','#a9c25c'].map(C);for(let i=0;i<n;i++){const a=i*2.4,h=tall*(.62+.38*((i*5%n)/n)),b=.03+.05*(i%3),x=Math.cos(a)*b,z=Math.sin(a)*b,t=a+.9*(i%2),l=h*(.22+.2*(i%3)),w=.017,sx=-Math.sin(t)*w,sz=Math.cos(t)*w,dx=Math.cos(t)*l,dz=Math.sin(t)*l;
  const v=(f,q,k)=>{P.push(x+dx*f*f+sx*q,h*f,z+dz*f*f+sz*q);N.push(dx*.5,1,dz*.5);const m=c[k];K.push(m.r,m.g,m.b)};if(far_){v(0,-1.3,0);v(0,1.3,0);v(1,0,2);continue}v(0,-1,0);v(0,1,0);v(.55,.8,1);v(0,-1,0);v(.55,.8,1);v(.55,-.8,1);v(.55,-.8,1);v(.55,.8,1);v(1,0,2)}
 const g=new THREE.BufferGeometry();for(const[k,A]of[['position',P],['normal',N],['color',K]])g.setAttribute(k,new THREE.Float32BufferAttribute(A,3));return g};
{const l=spots(touch?2500:8000,3.0,30,2,62,0),ms=l.map(p=>at(p.x,p.y-.02,p.z,0,rnd()*6.3,0,between(.7,1.7)));plants.push({l,ms,m:crowd(tuft(5,.4,1),sway('.5',1),ms,false)})}
// tall grass that travels with you: tufts left behind are planted again in front, so you always walk through a field
const FIELD=touch?16:24,meadow=(()=>{const n=touch?1300:3600,m=sway('.3',1),old=m.onBeforeCompile;m.customProgramCacheKey=()=>'meadow';m.onBeforeCompile=s=>{old(s);s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
 {vec3 o=instanceMatrix[3].xyz;vec2 q=o.xz-cameraPosition.xz;float d=length(q),b=transformed.y*transformed.y;mvPosition.xyz=mix(o,mvPosition.xyz,1.-smoothstep(${(FIELD*.36).toFixed(1)},${(FIELD*.49).toFixed(1)},d));
 if(cameraPosition.y-o.y<2.2)mvPosition.xz+=q/max(d,.05)*b*2.2*(1.-smoothstep(.1,1.15,d));}
 mvPosition=viewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`)};
 const M=crowd(tuft(touch?5:6,.62),m,Array.from({length:n},()=>new THREE.Matrix4().makeScale(0,0,0)),false),L=Array.from({length:n},(_,i)=>({a:chance(i,101)*FIELD,b:chance(i,102)*FIELD,t:chance(i,103)*6.3,s:.65+.6*chance(i,104),x:1e9,z:1e9})),none=new THREE.Matrix4().makeScale(0,0,0),pd=BUMP.patch.value.image.data;
 let px=1e9,pz=1e9;
 const grows=(x,z)=>{const y=ground(x,z),k=((Math.floor((z/HALF/2+.5)*TEX)*TEX+Math.floor((x/HALF/2+.5)*TEX))*4),big=pd[k]/255,ash=pd[k+1]/255;if(!(y>2.2)||y+big*1.5-.35<2.75)return 0;if(Math.abs(ground(x+.5,z)-y)>.42||Math.abs(ground(x,z+.5)-y)>.42)return 0;
  if(FL.size&&FL.has(kk(cellOf(x),cellOf(z))))return 0;for(const s of solid)if(s[2]>0&&Math.abs(s[0]-x)<s[2]+.25&&Math.abs(s[1]-z)<s[2]+.25)return 0;for(const t of things)if(Math.abs(t.x-x)<.55&&Math.abs(t.z-z)<.55)return 0;for(const l of lizards)if(!l.tree&&Math.abs(l.x-x)<.7&&Math.abs(l.z-z)<.7)return 0;for(const l of loose)if(Math.abs(l.x-x)<.5&&Math.abs(l.z-z)<.5)return 0;for(const b of G.beds)if(Math.hypot(b[0]-x,b[2]-z)<1.2)return 0;
  return clamp(.45+big*.95-(ash>.66?.35:0),.3,1.25)};
 return{mesh:M,again(){px=1e9;for(const p of L)p.x=1e9},step(){if(Math.abs(G.x-px)<.4&&Math.abs(G.z-pz)<.4)return;px=G.x;pz=G.z;let some=false;L.forEach((p,i)=>{const x=p.a+FIELD*Math.round((px-p.a)/FIELD),z=p.b+FIELD*Math.round((pz-p.b)/FIELD);if(x===p.x&&z===p.z)return;p.x=x;p.z=z;some=true;const h=Math.abs(x)<HALF-2&&Math.abs(z)<HALF-2?grows(x,z):0;M.setMatrixAt(i,h?at(x,ground(x,z)-.03,z,0,p.t,0,p.s,p.s*h,p.s):none)});if(some)M.instanceMatrix.needsUpdate=true}}})();
// the sleepers: people still inside their shells of ash
const sleepers=[];let sleepMesh,sleepM;
const SKIN='#6f5343',HAIR='#1f1613',CLOTH='#3d7f88',TRIM='#d9a441',ASH='#8f8781';
// people get smooth shading: rounded shapes instead of flat facets
const soft=parts=>{const P=[],N=[],K=[];for(let[g,c,m]of parts){g=g.index?g.toNonIndexed():g.clone();if(m)g.applyMatrix4(m);const p=g.attributes.position,n=g.attributes.normal,k=C(c);for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));K.push(k.r,k.g,k.b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));return g};
const ball=(r=1)=>new THREE.SphereGeometry(r,16,12), egg=(x,y,z,a,b,c,col,rx=0,rz=0)=>[ball(),col,at(x,y,z,rx,0,rz,a,b,c)];
const bone=(a,b,r1,r2,col)=>{const p=new V3(...a),q=new V3(...b),d=q.clone().sub(p),m=new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),d.clone().normalize()),new V3(1,1,1));return[[new THREE.CylinderGeometry(r2,r1,d.length(),12,1,true),col,m],[ball(r1),col,at(...a)],[ball(r2),col,at(...b)]]};
const turned=(pts,col,m)=>[new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),18),col,m];
const both=f=>[-1,1].flatMap(f);
// a seated person. fat = how thick the ash is; ash = one colour for everything
const seated=(fat,ash)=>{const k=ash||SKIN,c=ash||CLOTH;return{
 legs:both(q=>[...bone([q*.1,.2,.02],[q*.13,.5,.4],.105*fat,.08*fat,c),...bone([q*.13,.49,.4],[q*.12,.09,.55],.062*fat,.045*fat,k),egg(q*.125,.05,.62,.05*fat,.04*fat,.105*fat,k)]),
 body:[egg(0,.2,0,.2*fat,.14*fat,.18*fat,c),turned([[.17*fat,.15],[.15*fat,.35],[.135*fat,.5],[.155*fat,.68],[.15*fat,.8],[.09*fat,.88],[.03,.9]],c,at(0,0,0,.08,0,0,1,1,.78)),...bone([0,.85,.05],[0,1.0,.07],.05*fat,.045*fat,k),...both(q=>[...bone([q*.155,.8,.05],[q*.25,.55,.13],.058*fat,.042*fat,c),...bone([q*.25,.55,.13],[q*.16,.585,.38],.04*fat,.032*fat,k),egg(q*.15,.585,.43,.035*fat,.025*fat,.055*fat,k)])]}};
{const f=seated(1.22,ASH),sit=soft([...f.legs,...f.body,egg(0,1.13,.07,.15,.18,.165,ASH),egg(0,1.3,.02,.1,.09,.1,ASH),[blob(.5,1,.2),'#79716c',at(0,0,.25,0,0,0,1,.16,1.2)]]);
 const l=spots(5,1.3,4,7,38,6);sleepM=l.map(p=>at(p.x,p.y-.03,p.z,0,VOLCANO+Math.PI+between(-.5,.5),0,between(.95,1.1)));sleepMesh=crowd(sit,plain,sleepM);l.forEach((p,i)=>{solid.push(p.solid=[p.x,p.z,.6]);p.i=i;p.yaw=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().extractRotation(sleepM[i]),'YXZ').y;sleepers.push(p)})}
// cracked ash shell where you woke up
{const l=[];for(let i=0;i<16;i++){const a=i*.4,r=between(.8,1.4);l.push(at(SX+Math.cos(a)*r,ground(SX+Math.cos(a)*r,SZ+Math.sin(a)*r)+.03,SZ+Math.sin(a)*r,rnd()*3,rnd()*3,rnd(),between(.08,.24),.05,between(.1,.2)))}crowd(join([[blob(1,0,.1),'#a39b94']]),plain,l)}

// ---------- things to gather ----------
const LOOK={
 wood:join([[cyl(.045,.065,1.15),'#a98058',at(0,.07,0,0,0,1.5)],[cyl(.025,.035,.45),'#94704c',at(.2,.12,.12,1.1,0,.8)],[cyl(.03,.05,.8),'#b8926a',at(-.05,.07,.17,0,.25,1.55)]]),
 stone:join([[blob(.15,1,.22),'#8b8790',at(0,.09,0,0,0,0,1.2,.8,1)],[blob(.1,1,.2),'#6f6b74',at(.2,.06,.1)]]),
 grass:join(Array.from({length:22},(_,i)=>{const g=new THREE.BufferGeometry(),h=.55+.35*((i*7%5)/5),l=.12+.16*((i*3%4)/4);g.setAttribute('position',new THREE.Float32BufferAttribute([-.018,0,0,.018,0,0,l,h,0],3));return[g,i%2?'#e0b850':'#c4953a',at(Math.cos(i*2.4)*.1,0,Math.sin(i*2.4)*.1,0,i*2.4,0)]}))};
const things=[];
const RULES={wood:[.5,3.2,4,55,5],stone:[.7,7,5,60,6],grass:[2.6,9,8,62,5]};
for(const k in HOW_MANY)for(const p of spots(HOW_MANY[k],...RULES[k])){const m=new THREE.Mesh(LOOK[k],plain);m.position.set(p.x,p.y,p.z);m.rotation.y=rnd()*6.3;m.scale.setScalar(k==='stone'?1.35:1.15);m.castShadow=m.receiveShadow=true;near.add(m);things.push({type:'thing',k,m,...p,i:things.length})}
const glint=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,color:'#ffd98a',transparent:true,depthWrite:false,opacity:.0}));near.add(glint);

// ---------- the fire ----------
const camp=new THREE.Group();camp.visible=false;near.add(camp);
{const logs=[],ring=[];for(let i=0;i<5;i++)logs.push([cyl(.045,.06,.85),i%2?'#6d4a30':'#80593a',at(Math.cos(i*1.257)*.17,.26,-Math.sin(i*1.257)*.17,0,i*1.257,.62)]);for(let i=0;i<10;i++)ring.push([blob(.13,1,.25),'#575259',at(Math.cos(i*.628)*.58,.05,Math.sin(i*.628)*.58,i,i)]);
 for(const g of[logs,ring]){const m=new THREE.Mesh(join(g),plain);m.castShadow=true;camp.add(m)}}
const flameMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:U.time,k:{value:0},off:{value:.32}},
 vertexShader:'uniform float off;varying vec2 u;void main(){u=uv;vec4 p=modelViewMatrix*vec4(0.,position.y,0.,1.);p.x+=position.x;p.z+=off;gl_Position=projectionMatrix*p;}',
 fragmentShader:NOISE+`varying vec2 u;uniform float time,k;void main(){float y=u.y,x=(u.x-.5)*2.;x+=(ns(vec2(y*2.5-time*2.2,time*.6))-.5)*y*.55;
 float n=ns(vec2(x*3.4+9.,y*2.6-time*2.6))*.65+ns(vec2(x*8.,y*6.-time*4.6))*.35;                    // rising noise tears the flame into tongues
 float wide=.62*pow(max(1.-y,0.),.75)*smoothstep(-.12,.14,y)+.03;float d=abs(x)/wide+(n-.32)*(.25+y*2.3);
 float a=smoothstep(1.,.78,d);vec3 c=mix(vec3(1.,.93,.55),vec3(1.,.62,.10),smoothstep(.05,.5,d+y*.35));c=mix(c,vec3(.93,.25,.03),smoothstep(.5,1.02,d+y*.22));
 gl_FragColor=vec4(c,a*k*smoothstep(1.,.85,y));}`});
const flame=new THREE.Mesh(new THREE.PlaneGeometry(1.25,1.75).translate(0,.93,0),flameMat);flame.renderOrder=5;camp.add(flame);
const glow=new THREE.PointLight('#ff8a35',0,34,1.6);near.add(glow);
const smoke=Array.from({length:14},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,transparent:true,depthWrite:false,opacity:0,color:'#cfc6bd'}));s.renderOrder=4;near.add(s);return s});
const sparks=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(40*3),3)),new THREE.PointsMaterial({color:'#ffb04a',size:.035,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));sparks.frustumCulled=false;camp.add(sparks);
// the bow drill you use
const rig=new THREE.Group(),bowG=new THREE.Group();rig.visible=false;near.add(rig);
const spindle=new THREE.Mesh(join([[cyl(.022,.018,.42,7),'#c79560',at(0,.26,0)],[blob(.055,1,.1),'#77727a',at(0,.49,0,0,0,0,1.2,.7,1.2)],[new THREE.BoxGeometry(.012,.1,.02),'#8a5a34',at(.02,.27,0)]]),plain);
{const bend=new THREE.CatmullRomCurve3([new V3(-.42,0,-.02),new V3(-.2,.0,.13),new V3(.15,0,.15),new V3(.42,0,-.02)]);bowG.add(new THREE.Mesh(join([[new THREE.TubeGeometry(bend,16,.015,6),'#7d5534'],[cyl(.005,.005,.84,4),'#e0b765',at(0,0,-.02,0,0,Math.PI/2)]]),plain));bowG.position.set(0,.28,.04)}
const lamp=new THREE.PointLight('#ffb27a',0,7,1.5);near.add(lamp);
const nest=new THREE.Mesh(join([[new THREE.TorusGeometry(.13,.05,6,14),'#d6ab4e',at(0,.04,0,1.57)],[blob(.1,1,.2),'#b98a35',at(0,.02,0,0,0,0,1,.3,1)]]),plain);nest.position.set(.27,0,.13);
const ember=new THREE.Mesh(blob(.028,1,.2),new THREE.MeshBasicMaterial({color:'#ff5a14',toneMapped:false}));ember.position.set(.27,.07,.13);
rig.add(new THREE.Mesh(join([[new THREE.BoxGeometry(.5,.035,.13),'#9a6a3e',at(0,.02,0)],[cyl(.028,.028,.005,8),'#1d1411',at(0,.04,0)]]),plain),spindle,bowG,nest,ember);

// ---------- tools and things you can place ----------
const stick=(h,x=0,y=0,z=0,...q)=>[cyl(.018,.022,h,6),'#8a5a34',at(x,y,z,...q)], wrap=(y,z=0)=>[cyl(.034,.034,.07,7),'#c99a35',at(0,y,z)];
const slab=(w,h,d,c,x,y,z)=>[new THREE.BoxGeometry(w,h,d),c,at(x,y,z)];
Object.assign(LOOK,{
 log:join([[cyl(.13,.14,.7,9),'#6b4a30',at(0,.14,0,0,0,1.57)],[cyl(.115,.115,.71,9),'#d9b382',at(0,.14,0,0,0,1.57)]]),
 flake:join([[blob(.11,0,.2),'#8d8892',at(0,.05,0,.3,0,.4,.45,1.5,1)]]),
 cord:join([[new THREE.TorusGeometry(.1,.028,6,14),'#c99a35',at(0,.05,0,1.57)],[new THREE.TorusGeometry(.085,.028,6,14),'#b0822b',at(0,.1,0,1.5)]]),
 axe:join([stick(.62),[new THREE.ExtrudeGeometry(new THREE.Shape([[-.07,.04],[.05,.05],[.15,.1],[.185,.05],[.195,-.01],[.17,-.1],[.05,-.055],[-.07,-.04]].map(p=>new THREE.Vector2(...p))),{depth:.03,bevelSize:.012,bevelThickness:.012,bevelSegments:1}),'#827d87',at(.02,.24,0,0,Math.PI/2)],wrap(.29),wrap(.19),[new THREE.BoxGeometry(.012,.17,.07),'#c99a35',at(.03,.24,0)]]),
 pick:join([stick(.66),wrap(.27),[new THREE.ConeGeometry(.05,.3,6),'#837e87',at(0,.27,-.17,-1.8)],[new THREE.ConeGeometry(.05,.26,6),'#837e87',at(0,.27,.15,1.8)]]),
 bench:join([slab(1.15,.09,.7,'#c79560',0,.78,0),slab(1.17,.03,.2,'#dcb07c',0,.83,.12),slab(.1,.75,.1,'#7d5534',-.48,.37,-.26),slab(.1,.75,.1,'#7d5534',.48,.37,-.26),slab(.1,.75,.1,'#7d5534',-.48,.37,.26),slab(.1,.75,.1,'#7d5534',.48,.37,.26),slab(.9,.07,.07,'#8a5a34',0,.3,-.26),[blob(.1,1,.2),'#77727b',at(.35,.87,-.1)],[cyl(.02,.02,.4,6),'#8a5a34',at(-.2,.85,.0,0,.5,1.57)]]),
 chest:join([slab(.92,.06,.56,'#7d5534',0,.06,0),slab(.92,.36,.05,'#a5713f',0,.25,.26),slab(.92,.36,.05,'#a5713f',0,.25,-.26),slab(.05,.36,.5,'#94643a',-.435,.25,0),slab(.05,.36,.5,'#94643a',.435,.25,0),slab(.98,.05,.62,'#c08c5a',0,.455,0),slab(.98,.05,.44,'#cf9c68',0,.5,0),slab(.98,.04,.22,'#dcb07c',0,.54,0),...[-.28,.28].flatMap(x=>[slab(.07,.42,.6,'#c99a35',x,.25,0),slab(.07,.03,.64,'#c99a35',x,.485,0),slab(.07,.03,.46,'#c99a35',x,.53,0)]),slab(.12,.12,.05,'#e0b765',0,.4,.3)]),
 bow:join([[new THREE.TorusGeometry(.33,.014,6,16,2.4),'#8a5a34',at(0,-.12,0,0,0,.37)],[cyl(.004,.004,.62,4),'#e0b765',at(0,0,0,0,0,1.57)]]),
 drill:join([stick(.5,0,.2),slab(.36,.03,.1,'#9a6a3e',0,-.05,0)]),
 tinder:join([[new THREE.TorusGeometry(.12,.05,6,12),'#d6ab4e',at(0,.05,0,1.57)]]),
 torch:join([stick(.55),[cyl(.06,.035,.17,7),'#c99a35',at(0,.3,0)],[cyl(.064,.05,.03,7),'#86601c',at(0,.28,0)]]),
});
LOOK.lit=LOOK.torch;LOOK.bowdrill=join([[LOOK.bow,'#a87343',at(0,.05,.05)],[LOOK.drill,'#c79560',new THREE.Matrix4()]]);
{const kit=[];for(let i=0;i<5;i++)kit.push([cyl(.045,.06,.85),i%2?'#6d4a30':'#80593a',at(Math.cos(i*1.257)*.17,.26,-Math.sin(i*1.257)*.17,0,i*1.257,.62)]);LOOK.campfire=join(kit)}
const makeFlame=size=>{const m=flameMat.clone();m.uniforms.time=U.time;m.uniforms.k.value=1;m.uniforms.off.value=.02;const f=new THREE.Mesh(new THREE.PlaneGeometry(1.25*size,1.75*size).translate(0,.8*size,0),m);f.renderOrder=5;f.frustumCulled=false;return f};
// what you hold, attached to the camera
const hand=new THREE.Group(),arm=new THREE.Mesh(join([[cyl(.05,.065,.5,8),'#7a4d33',at(0,-.2,.2,1.05)],[blob(.055,2,.05),'#845539',at(0,-.06,-.02)]]),plain),grip=new THREE.Mesh(LOOK.wood,plain),handFlame=makeFlame(.24),torchLight=new THREE.PointLight('#ff9440',0,20,1.5);
handFlame.position.set(0,.36,0);grip.add(handFlame);hand.add(arm,grip);cam.add(hand,torchLight);torchLight.position.set(.3,.1,-.6);
const GRIP={dasheen:[-.2,.4,0,1.2],greens:[.4,.4,0,1.1],callaloo:[.35,0,0,1.1],canoelog:[0,.6,0,.11],paddle:[-.25,.25,.12,.62],sap:[.35,0,0,1.1],seagrape:[.3,.4,0,1.1],mahi:[.2,.9,.2,.9],tuna:[.2,.9,.2,.9],steak:[.4,.4,0,1.1],sling:[-.1,-.12,0,1],pebble:[.4,.3,0,.9],moss:[.4,.3,0,.9],lettuce:[.4,.3,0,.9],weed:[.5,.3,0,.7],conch:[.3,.6,.2,.9],gel:[.35,0,0,1.1],mossdrink:[.35,0,0,1.1],broth:[.35,0,0,1.1],soda:[.5,.4,0,1],soap:[.4,.5,.1,1],rod:[-.75,.12,-.1,1],jack:[.2,.9,.2,1.2],robin:[.2,.9,.2,1.2],ballyhoo:[.2,.9,.2,1.2],hind:[.2,.9,.2,1],snapper:[.2,.9,.2,1],lionfish:[.2,.9,.2,1.1],jackfood:[.2,.9,.2,1.2],roastfish:[.2,.9,.2,1.2],redfood:[.2,.9,.2,1],plate:[.4,.4,0,1],bait:[.3,.3,0,1],fishhook:[.2,.4,0,1.2],paper:[.4,.3,0,.9],lantern:[0,.3,0,1.1],thyme:[.3,.3,0,.9],aloe:[.3,.3,0,.7],tonic:[.35,0,0,1.1],salve:[.5,.4,0,1],rope:[.5,.3,0,.9],grapple:[0,.5,.15,.8],oil:[.35,0,0,1.1],wrap:[.4,.4,0,.9],wall:[.1,.5,0,.13],window:[.1,.5,0,.13],door:[.1,.5,0,.13],floor:[.5,.4,0,.13],roof:[.2,.4,0,.13],bed:[.3,.7,0,.2],leaf:[.6,.2,0,.8],shell:[.35,0,0,1.1],raw:[.35,0,0,1.1],sea:[.35,0,0,1.1],clean:[.35,0,0,1.1],feast:[.35,0,0,1],coconut:[0,0,0,.5],bread:[0,0,0,.5],crab:[.4,2.6,0,1],crabfood:[.4,2.6,0,1],wood:[.42,.2,0,1.3],log:[.2,.5,0,.6],stone:[0,0,0,.9],grass:[0,0,0,.55],bench:[.1,.5,0,.19],chest:[.2,.5,0,.24],campfire:[0,.4,0,.4],axe:[-.3,.75,.05,1],pick:[-.3,.8,.05,1]};
let shown='';const showHeld=()=>{const k=Craft.held();if(k===shown)return;shown=k;grip.visible=!!k;handFlame.visible=k==='lit';handShade.visible=k==='lantern';if(k){grip.geometry=LOOK[k]||LOOK.stone;const g=GRIP[k]||[-.2,0,-.1,.9];grip.rotation.set(g[0],g[1],g[2]);grip.scale.setScalar(g[3])}};
// placing things on the ground
const PLACE={canoelog:{r:1,far:3.4,sea:1},bench:{r:.65,far:1.9},chest:{r:.5,far:1.7},bed:{r:.45,far:1.5},campfire:{r:.55,far:1.7},lit:{r:.1,far:1.5},lantern:{r:.12,far:1.5}};
const phantom=new THREE.Mesh(LOOK.bench,new THREE.MeshBasicMaterial({transparent:true,opacity:.45,depthWrite:false}));phantom.visible=false;near.add(phantom);
const benchMeshes=[0,1,2,3].map(()=>{const m=new THREE.Mesh(LOOK.bench,plain);m.visible=false;m.castShadow=m.receiveShadow=true;near.add(m);return m});
const torchMeshes=Array.from({length:16},()=>{const m=new THREE.Mesh(LOOK.torch,plain),f=makeFlame(.24);f.position.y=.36;m.add(f);m.scale.setScalar(1.7);m.visible=false;near.add(m);return m});
const torchLights=[0,1].map(()=>{const l=new THREE.PointLight('#ff9440',0,16,1.5);near.add(l);return l});
const rebuild=()=>{meadow.again();showBigTree();showGlades();solid.length=wild;raise();benchMeshes.forEach((m,i)=>{const b=G.benches[i];m.visible=!!b;if(b){m.position.set(b[0],b[1],b[2]);m.rotation.y=b[3];solid.push([b[0],b[2],.6])}});
 torchMeshes.forEach((m,i)=>{const b=G.torches[i];m.visible=!!b;if(b){const l=!!b[3];m.geometry=l?LOOK.lantern:LOOK.torch;m.children[0].visible=!l;m.shade.visible=l;m.position.set(b[0],b[1]+(l?.0:.42),b[2])}});camp.visible=!!G.camp;if(G.camp){camp.position.set(...G.camp);solid.push([G.camp[0],G.camp[2],.55])}for(const c of G.chests)solid.push([c[0],c[2],.5]);
 torchLights.forEach((l,i)=>{const b=G.torches[G.torches.length-1-i];l.intensity=b?b[3]?6:9:0;if(b)l.position.set(b[0],b[1]+(b[3]?.75:1.1),b[2])})};
// flying chips when you hit something
const chips=Array.from({length:14},()=>{const m=new THREE.Mesh(new THREE.TetrahedronGeometry(.05),new THREE.MeshLambertMaterial());m.visible=false;m.userData=new V3();near.add(m);return m});let chipT=0;
const burst=(x,y,z,c)=>{chipT=.8;chips.forEach(m=>{m.visible=true;m.position.set(x,y,z);m.material.color.set(c);m.userData.set(Math.random()*3-1.5,1+Math.random()*2.2,Math.random()*3-1.5)})};
const stumps=crowd(join([[cyl(.19,.26,.32,8),'#6b4a30',at(0,.14,0)],[cyl(.17,.17,.02,8),'#d9b382',at(0,.31,0)]]),plain,Array.from({length:166},()=>new THREE.Matrix4().makeScale(0,0,0)));
const setTree=(t,how)=>{if(how==='up'){t.hp=HITS[t.kind];t.fall=0;t.solid[2]=t.r0??=t.solid[2];t.mesh.setMatrixAt(t.i,t.m)}else{t.r0??=t.solid[2];t.solid[2]=-9;t.mesh.setMatrixAt(t.i,new THREE.Matrix4().makeScale(0,0,0));t.hp=0}t.mesh.instanceMatrix.needsUpdate=true;
 if(t.kind!=='rock'){stumps.setMatrixAt(t.id,how==='up'?new THREE.Matrix4().makeScale(0,0,0):at(t.x,t.y,t.z));stumps.instanceMatrix.needsUpdate=true}};
const tilt=(t,ang)=>{const ax=new V3(Math.cos(t.dir),0,-Math.sin(t.dir)),M_=new THREE.Matrix4().makeTranslation(t.x,t.y,t.z).multiply(still_.makeRotationAxis(ax,ang)).multiply(new THREE.Matrix4().makeTranslation(-t.x,-t.y,-t.z)).multiply(t.m);t.mesh.setMatrixAt(t.i,M_);t.mesh.instanceMatrix.needsUpdate=true};

// ---------- building: pieces that snap to a grid ----------
const B=2.4, FL=new Map(),ED=new Map(),RF=new Map(), BUILD={floor:1,wall:1,window:1,door:1,roof:1};      // B = size of one square, in metres
const beam=(len,x,y,z,i)=>[cyl(.145,.15,len,7),['#8a6040','#7a5236','#94694a'][i%3],at(x,y,z,i*.7,0,Math.PI/2)];
const board=(w,h,d,x,y,z,c)=>[new THREE.BoxGeometry(w,h,d),c,at(x,y,z)];
const rowsOf=f=>{const o=[];for(let i=0;i<8;i++)o.push(...f(i,.15+i*.3));return o};
LOOK.wall=join(rowsOf((i,y)=>[beam(B+.24,0,y,0,i)]));
LOOK.window=join(rowsOf((i,y)=>i>2&&i<6?[beam(.82,-.91,y,0,i),beam(.82,.91,y,0,i+1)]:[beam(B+.24,0,y,0,i)]).concat([board(.1,.95,.34,-.5,1.35,0,'#5d4128'),board(.1,.95,.34,.5,1.35,0,'#5d4128')]));
const doorParts=rowsOf((i,y)=>i<7?[beam(.7,-.97,y,0,i),beam(.7,.97,y,0,i+1)]:[beam(B+.24,0,y,0,i)]).concat([board(.1,2.1,.36,-.6,1.05,0,'#5d4128'),board(.1,2.1,.36,.6,1.05,0,'#5d4128')]);
const doorFrame=join(doorParts), leafParts=[0,1,2,3].map(i=>board(.27,2.04,.07,.14+i*.28,1.03,0,i%2?'#c79560':'#b98656')).concat([board(1.1,.1,.11,.56,.5,0,'#8a5a34'),board(1.1,.1,.11,.56,1.6,0,'#8a5a34'),[blob(.05,1,0),'#2a211c',at(.98,1.05,.07)]]),doorLeaf=join(leafParts);
LOOK.door=join([...doorParts,[doorLeaf,'#c08c5a',at(-.56,0,0)]]);
LOOK.floor=join([0,1,2,3,4].map(i=>board(B-.01,.09,B/5-.025,0,-.045,(i-2)*B/5,i%2?'#b98656':'#a97a4c')).concat([[-1,-1],[1,-1],[-1,1],[1,1]].map(p=>[cyl(.09,.1,1.7),'#6b4a30',at(p[0]*1.05,-.9,p[1]*1.05)])));
LOOK.roof=join([[1.0,.80,0,'#a98238'],[.80,.54,.32,'#c39a48'],[.56,.05,.62,'#d2ab58']].map(([a,b,y,c])=>[new THREE.CylinderGeometry((B/2+.3)*1.414*b,(B/2+.3)*1.414*a,.42,4),c,at(0,y+.2,0,0,Math.PI/4)]));
LOOK.bed=join([board(.95,.12,1.95,0,.3,0,'#8a5a34'),board(.86,.14,1.85,0,.42,0,'#7fa04a'),board(.6,.12,.32,0,.53,-.7,'#e7d7ae'),...[[-1,-1],[1,-1],[-1,1],[1,1]].map(p=>[cyl(.05,.05,.35),'#6b4a30',at(p[0]*.42,.15,p[1]*.9)])]);
const homeG=new THREE.Group();near.add(homeG);
const cellOf=v=>Math.floor(v/B), kk=(...a)=>a.join();
const stand=(x,z)=>FL.get(kk(cellOf(x),cellOf(z)))?.y??(inTop(x,z)?TOWER.y:ground(x,z));        // the height of whatever you are standing on
const edgePos=(i,j,e)=>e?[i*B,(j+.5)*B]:[(i+.5)*B,j*B];
const sides=(i,j)=>[[i,j,0,i,j-1],[i,j,1,i-1,j],[i,j+1,0,i,j+1],[i+1,j,1,i+1,j]];   // four edges of a square, and the square beyond each
const poseP=(m,p)=>{const[i,j]=p.c;if(p.k==='floor'||p.k==='roof')m.position.set((i+.5)*B,p.y,(j+.5)*B),m.rotation.y=0;else{const q=edgePos(i,j,p.e);m.position.set(q[0],p.y,q[1]);m.rotation.y=p.e?Math.PI/2:0}};
const raise=()=>{FL.clear();ED.clear();RF.clear();homeG.clear();for(const p of G.build){(p.k==='floor'?FL:p.k==='roof'?RF:ED).set(kk(...p.c,...(p.e===undefined?[]:[p.e])),p);const m=new THREE.Mesh(p.k==='door'?doorFrame:LOOK[p.k],plain);poseP(m,p);
  if(p.k==='door'){const l=new THREE.Mesh(doorLeaf,plain);l.position.x=-.56;l.rotation.y=p.open?-1.9:0;l.castShadow=l.receiveShadow=true;m.add(l)}m.castShadow=m.receiveShadow=true;homeG.add(m)}
 const gone=new THREE.Matrix4().makeScale(0,0,0);for(const P of plants){P.l.forEach((q,i)=>{const w=P.wide||.12,hide=FL.size&&[[-w,-w],[w,-w],[-w,w],[w,w]].some(o=>FL.has(kk(cellOf(q.x+o[0]),cellOf(q.z+o[1]))));if(hide!==!!q.hid){q.hid=hide;P.m.setMatrixAt(i,hide?gone:P.ms[i]);P.m.instanceMatrix.needsUpdate=true}})}
 for(const b of G.chests){const m=new THREE.Mesh(LOOK.chest,plain);m.position.set(b[0],b[1],b[2]);m.rotation.y=b[3];m.castShadow=m.receiveShadow=true;homeG.add(m)}
 for(const b of G.beds){const m=new THREE.Mesh(LOOK.bed,plain);m.position.set(b[0],b[1],b[2]);m.rotation.y=b[3];m.castShadow=m.receiveShadow=true;homeG.add(m)}};
const reachPoint=(a,b)=>{const d=clamp(1.62/Math.tan(Math.max(-G.pitch,.01)),a,b);return[G.x-Math.sin(G.yaw)*d,G.z-Math.cos(G.yaw)*d]};
// where would this piece snap to?
const snap=k=>{if(k==='floor'){const[x,z]=reachPoint(1.2,3.6),i=cellOf(x),j=cellOf(z),c=[[0,0],[1,0],[0,1],[1,1],[.5,.5]].map(p=>ground((i+p[0])*B,(j+p[1])*B)),hi=Math.max(...c),lo=Math.min(...c);
   const nb=sides(i,j).map(q=>FL.get(kk(q[3],q[4]))).find(Boolean);let y=hi+.12;if(nb&&hi<nb.y+.05&&nb.y-lo<1.25)y=nb.y;
   const hitX=p=>Math.hypot(p[0]-clamp(p[0],i*B,i*B+B),p[1]-clamp(p[1],j*B,j*B+B))<p[2];
   return{k,c:[i,j],y,why:FL.has(kk(i,j))?'There is already a floor here.':lo<.6?'Too close to the sea. High tide would flood it.':y-lo>1.25?'Too steep. Find flatter ground.':solid.some(p=>p[2]>0&&hitX(p))?'Something is in the way. Clear it first.':''}}
 if(k==='roof'){const d=G.pitch>.3?.3:1.7,i=cellOf(G.x-Math.sin(G.yaw)*d),j=cellOf(G.z-Math.cos(G.yaw)*d),f=FL.get(kk(i,j)),held_=sides(i,j).some(q=>ED.has(kk(q[0],q[1],q[2]))||RF.has(kk(q[3],q[4])));
   return{k,c:[i,j],y:(f?f.y:ground((i+.5)*B,(j+.5)*B))+B,why:!f?'A roof needs a floor below it.':RF.has(kk(i,j))?'There is already a roof here.':!held_?'A roof needs a wall to rest on.':''}}
 const[x,z]=reachPoint(.9,2.3),ci=cellOf(x),cj=cellOf(z);let best=null,bd=1.9;for(let i=ci-1;i<=ci+2;i++)for(let j=cj-1;j<=cj+2;j++)for(const e of[0,1]){const q=edgePos(i,j,e),d=Math.hypot(q[0]-x,q[1]-z),f=FL.get(kk(i,j))||FL.get(e?kk(i-1,j):kk(i,j-1));if(f&&d<bd&&!ED.has(kk(i,j,e))){bd=d;best={k,c:[i,j],e,y:f.y,why:''}}}
 return best||{k,c:[ci,cj],e:0,y:ground(x,z),why:'Walls and doors go along the edge of a floor.'}};
// is the player inside a closed room? Returns '' if yes, or what is missing
const shelter=()=>{const seen=new Set(),todo=[[cellOf(G.x),cellOf(G.z)]];while(todo.length){const[i,j]=todo.pop(),k=kk(i,j);if(seen.has(k))continue;seen.add(k);if(!FL.has(k))return seen.size===1?'You are outside.':'There is a gap in the walls.';if(!RF.has(k))return'Part of the roof is missing.';if(seen.size>40)return'The room is too big to keep warm.';
  for(const q of sides(i,j)){const w=ED.get(kk(q[0],q[1],q[2]));if(w?.k==='door'&&w.open)return'The door is open.';if(!w)todo.push([q[3],q[4]])}}return''};
const wallPush=(x,z)=>{const ci=cellOf(x),cj=cellOf(z);for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++)for(const e of[0,1]){const w=ED.get(kk(i,j,e));if(!w)continue;const parts=w.k==='door'&&w.open?[[0,.62],[1.78,B]]:[[0,B]];for(const[a,b]of parts){const px=e?i*B:clamp(x,i*B+a,i*B+b),pz=e?clamp(z,j*B+a,j*B+b):j*B,dx=x-px,dz=z-pz,d=Math.hypot(dx,dz);if(d<.42&&d>0){x=px+dx/d*.42;z=pz+dz/d*.42}}}return[x,z]};

// ---------- food, water and the creatures that carry it ----------
const bowlOf=c=>join([[new THREE.SphereGeometry(.1,10,6,0,6.3,1.57,1.57),'#6b4528',at(0,.1,0)],[new THREE.CylinderGeometry(.09,.09,.01,12),c,at(0,.085,0)]]);
Object.assign(LOOK,{leaf:join([[new THREE.PlaneGeometry(.22,.8,1,1),'#5f8a3a',at(0,.04,0,-1.4)],[new THREE.PlaneGeometry(.22,.8,1,1),'#4d7434',at(.1,.06,0,-1.45,.6)]]),coconut:join([[blob(.13,2,.03),'#6b4528',at(0,.12,0)]]),
 shell:bowlOf('#f3e9d6'),raw:bowlOf('#5fa9b8'),sea:bowlOf('#2f7f8c'),clean:bowlOf('#9fe0f0'),meat:join([[blob(.09,1,.15),'#fff6e2',at(0,.05,0,0,0,0,1.2,.5,1)]]),salt:join([[new THREE.ConeGeometry(.09,.1,7),'#f7f5f0',at(0,.05,0)]]),
 bread:join([[blob(.15,2,.04),'#86a043',at(0,.14,0)],[cyl(.012,.012,.1),'#5d4a38',at(0,.32,0)]]),breadfood:join([[blob(.14,2,.03),'#3b2c20',at(0,.08,0,0,0,0,1,.6,1)],[cyl(.12,.12,.02,12),'#f5dd9a',at(0,.14,0)]]),
 feast:join([[LOOK.log,'#6b4528',new THREE.Matrix4().makeScale(0,0,0)],[new THREE.SphereGeometry(.13,10,6,0,6.3,1.57,1.57),'#6b4528',at(0,.13,0)],[blob(.06,1,.1),'#e8622c',at(-.04,.13,0)],[blob(.06,1,.1),'#f5dd9a',at(.05,.13,.02)]])});
const crabShape=c=>{const o=[[blob(.09,1,.05),c,at(0,.08,0,0,0,0,1.25,.55,.9)]];for(const s_ of[-1,1]){for(let i=0;i<3;i++)o.push([cyl(.009,.012,.15,4),c,at(s_*.14,.05,-.05+i*.05,0,0,s_*.95)]);o.push([blob(.035,0,0),c,at(s_*.11,.08,-.12)],[blob(.012,0,0),'#1b1210',at(s_*.03,.14,-.06)])}return join(o)};
LOOK.rope=join([0,1,2,3].map(i=>[new THREE.TorusGeometry(.13-.008*i,.024,6,16),i%2?'#c9a063':'#b58a4e',at(0,.05+i*.04,0,1.571)]));
LOOK.grapple=join([[cyl(.022,.028,.5),'#9a7048',at(0,.3,0)],...[-1,1].flatMap(q=>[[cyl(.02,.024,.24),'#9a7048',at(q*.09,.47,0,0,0,q*-1.0)],[new THREE.ConeGeometry(.035,.15,4),'#57606b',at(q*.19,.58,0,0,0,q*.25)]]),[new THREE.ConeGeometry(.035,.15,4),'#57606b',at(0,.62,0)],[new THREE.TorusGeometry(.09,.02,6,14),'#c9a063',at(0,.08,0,1.3)]]);
LOOK.oil=bowlOf('#f2c94c');LOOK.wrap=join([[new THREE.BoxGeometry(.3,.05,.2),'#5f8a3a',at(0,.05,0)],[new THREE.BoxGeometry(.05,.07,.21),'#e0b850',at(-.07,.05,0)],[new THREE.BoxGeometry(.05,.07,.21),'#e0b850',at(.07,.05,0)]]);
LOOK.crab=crabShape('#b3502f');LOOK.crabfood=crabShape('#f0682c');
const scatter=(k,n,...rule)=>{for(const p of spots(n,...rule)){const m=new THREE.Mesh(LOOK[k],plain);m.position.set(p.x,p.y,p.z);m.rotation.y=rnd()*6.3;m.scale.setScalar(k==='crab'?1.5:1.35);m.castShadow=m.receiveShadow=true;near.add(m);things.push({type:'thing',k,m,...p,hx:p.x,hz:p.z,i:things.length})}};
scatter('coconut',9,1.2,6,6,60,6);scatter('bread',9,4.5,18,18,85,7);scatter('crab',8,.35,1.5,8,70,7);
const crabWalk=dt=>{for(const t of things)if(t.k==='crab'&&t.m.visible){const dx=t.x-G.x,dz=t.z-G.z,d=Math.hypot(dx,dz);let a,v=0;if(d<4.5&&G.mode==='play'){a=Math.atan2(dx,dz)+Math.sin(U.time.value*2+t.i)*.7;v=2.9}else if(Math.sin(U.time.value*.5+t.i*2)>.55){a=t.i+Math.floor(U.time.value*.08+t.i)*2.4;v=.5}
  if(v){const x=t.x+Math.sin(a)*v*dt,z=t.z+Math.cos(a)*v*dt,h=ground(x,z);if(h>.12&&h<2.3&&Math.hypot(x-t.hx,z-t.hz)<13&&!solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2])){t.x=x;t.z=z;t.y=h}t.m.rotation.y=a+1.57}t.m.position.set(t.x,t.y+(v&&!calm?Math.abs(Math.sin(U.time.value*22))*.02:0),t.z)}};
// the spring: fresh water coming out of the rocks
const spring=(()=>{const l=spots(1,4.6,24,42,95,0,(x,z)=>{for(let i=0;i<8;i++)if(solid.some(p=>Math.hypot(p[0]-x-Math.cos(i)*1.5,p[1]-z-Math.sin(i)*1.5)<p[2]+.6))return false;return true}),p=l[0]||{x:SX+40,z:SZ+40,y:ground(SX+40,SZ+40)};
 let up=0,hi=-99;for(let a=0;a<6.28;a+=.2){const h=ground(p.x+Math.sin(a)*3,p.z+Math.cos(a)*3);if(h>hi){hi=h;up=a}}
 const ux=Math.sin(up),uz=Math.cos(up),y=ground(p.x,p.z)+.12,R_=[];for(let i=0;i<13;i++){const a=i*.483,b=.95+.2*(i%3);R_.push([blob(.36+.1*(i%4),1,.22),i%3?'#4b4a49':'#53603f',at(Math.sin(a)*b*1.15,-.05,Math.cos(a)*b*1.15,i,i*2,i)])}
 for(let i=0;i<7;i++)R_.push([blob(.75-.05*i,1,.22),i%2?'#474645':'#56643f',at(ux*(1.5+.1*i)+Math.cos(up)*(i%2?.7:-.7)*(1-i*.06),.25+i*.24,uz*(1.5+.1*i)-Math.sin(up)*(i%2?.7:-.7)*(1-i*.06),i,i*3,i)]);
 for(let i=0;i<16;i++){const a=i*.9,g=new THREE.PlaneGeometry(.12,.8).translate(0,.4,0);R_.push([g,i%2?'#4f8038':'#6d9a42',at(Math.sin(a)*1.75,-.1,Math.cos(a)*1.75,.6*Math.cos(a),a,.4)])}
 const g=new THREE.Mesh(join(R_),plain);g.position.set(p.x,y,p.z);g.castShadow=g.receiveShadow=true;near.add(g);
 const wet=(geo,flow)=>{const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,uniforms:U,vertexShader:'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader:NOISE+`varying vec2 u;varying vec3 w;uniform float time,night;uniform vec3 top,low;void main(){${flow?'float n=ns(vec2(u.x*9.,u.y*3.+time*3.4))*.6+ns(vec2(u.x*22.,u.y*6.+time*5.))*.4;float a=smoothstep(.0,.25,u.x)*smoothstep(1.,.75,u.x);vec3 c=mix(top*.8,vec3(.9),n*.8)*mix(1.,.2,night);gl_FragColor=vec4(c,a*(.45+n*.5));':'float n=ns(w.xz*5.+time*.6)*.5+ns(w.xz*11.-time)*.5;float d=length(u-.5);vec3 c=mix(vec3(.05,.2,.2),top,.35+.35*n)*mix(1.,.3,night);c+=smoothstep(.72,.9,n)*.25*(1.-night);gl_FragColor=vec4(c,.88);'}${OUT}}`}));near.add(m);return m};
 const pool=wet(new THREE.CircleGeometry(1.15,22).rotateX(-1.571),false);pool.position.set(p.x,y+.08,p.z);const fall=wet(new THREE.PlaneGeometry(.5,1.35),true);fall.position.set(p.x+ux*.86,y+.7,p.z+uz*.86);fall.rotation.y=up;
 solid.push([p.x,p.z,1.15],[p.x+ux*1.7,p.z+uz*1.7,1.1]);return{x:p.x,z:p.z,y}})();
// ---------- the rock tower and the listening station ----------
const TOWER=(()=>{const x=110,z=165,y=ground(x,z)+15,d=Math.hypot(SX-x,SZ-z),ux=(SX-x)/d,uz=(SZ-z)/d,s=[x,z,8.3];solid.push(s);     // u points from the tower to the beach
 const on=(a,b)=>[x+ux*a-uz*b,z+uz*a+ux*b],foot=on(8.95,0);return{x,z,y,ux,uz,s,on,foot,fy:ground(...foot),yaw:Math.atan2(-ux,-uz),desk:on(-3.2,0),fire:on(.6,-3.7)}})();
const inTop=(x,z)=>Math.hypot(x-TOWER.x,z-TOWER.z)<7;
for(const t of targets)if(Math.hypot(t.x-TOWER.x,t.z-TOWER.z)<14){t.m=new THREE.Matrix4().makeScale(0,0,0);t.solid[2]=t.r0=-9;t.x=9999;t.mesh.setMatrixAt(t.i,t.m)}
for(const P of plants)P.l.forEach((p,i)=>{if(Math.hypot(p.x-TOWER.x,p.z-TOWER.z)<9.5){P.ms[i]=new THREE.Matrix4().makeScale(0,0,0);P.m.setMatrixAt(i,P.ms[i])}});
const thrown=new THREE.Group(),beacon=makeBeacon();function makeBeacon(){const T=TOWER,q=.92,cols=[],h_=n=>{const v=Math.sin(n*127.1+31.7)*43758.5;return v-Math.floor(v)};let n=0;
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const a=(i+(j&1)*.5)*1.732*q,b=j*1.5*q,d=Math.hypot(a,b);if(d>7.9)continue;n++;const face=(a*T.ux+b*T.uz)/(d||1)>.86,top=d<6.4||face?-h_(n)*.05:-1.2-h_(n)*6.5*(d-6)/1.4,len=19+top;
  cols.push([cyl(q*.985,q*.985,len),['#5c5653','#4e4a49','#6a625c','#575050'][n%4],at(T.x+a,T.y+top-len/2,T.z+b)])}
 for(let i=0;i<16;i++){const a=i*.41+.5,p=T.on(Math.cos(a)*(9.1+h_(i)),Math.sin(a)*(9.1+h_(i)));if(Math.abs(Math.sin(a))<.42&&Math.cos(a)>0)continue;cols.push([cyl(.5+.3*h_(i),.55,1.6),'#5c5653',at(p[0],ground(...p)+.1,p[1],1.3+h_(i)*.5,i,0)])}
 const add=(parts,g=near)=>{const m=new THREE.Mesh(join(parts),plain);m.castShadow=m.receiveShadow=true;g.add(m);return m};add(cols);
 // the ruin on top: broken walls, a bent mast and the desk with the recorder
 const st=new THREE.Group();st.position.set(T.x,T.y,T.z);st.rotation.y=Math.atan2(T.ux,T.uz);near.add(st);
 const b_=(w,h,d,c,...p)=>[new THREE.BoxGeometry(w,h,d),c,at(...p)],R=[];for(const[px,hh,w]of[[-2.6,1.9,1.5],[-1.2,1.2,1.3],[.2,2.3,1.5],[1.7,1.6,1.5],[2.8,.7,.9]])R.push(b_(w,hh,.32,'#9a9189',px,hh/2,-5.5));for(const[pz,hh]of[[-4.7,1.7],[-3.6,.9]])R.push(b_(.32,hh,1.2,'#8d857e',-3.3,hh/2,pz));for(const[pz,hh]of[[-4.7,.8]])R.push(b_(.32,hh,1.2,'#8d857e',3.2,hh/2,pz));
 R.push([cyl(.05,.08,4.2),'#7d5a48',at(2.6,2,-4.7,0,0,-.12)],[cyl(.03,.05,1.8),'#7d5a48',at(3.4,4.5,-4.7,0,0,-1.0)],b_(1.7,.14,.8,'#8f8781',0,.86,-3.2),b_(.22,.8,.6,'#7d766f',-.6,.4,-3.2),b_(.22,.8,.6,'#7d766f',.6,.4,-3.2));
 for(let i=0;i<9;i++)R.push([blob(.16+.1*(i%3),1,.25),'#8f8781',at(Math.sin(i*2.1)*3.2,.05,-4.3+Math.cos(i*1.7)*.8,i,i,i)]);add(R,st);
 const drum=add([[new THREE.CylinderGeometry(.24,.24,.8,20).rotateZ(Math.PI/2),'#2a2422'],[new THREE.CylinderGeometry(.27,.27,.05,20).rotateZ(Math.PI/2),'#b98a3a',at(.42,0,0)],[new THREE.CylinderGeometry(.27,.27,.05,20).rotateZ(Math.PI/2),'#b98a3a',at(-.42,0,0)],...[-.25,-.1,.05,.2].map(v=>[new THREE.TorusGeometry(.242,.004,4,24).rotateY(Math.PI/2),'#e9e0d2',at(v,0,0)])],st);drum.position.set(0,1.24,-3.2);
 add([b_(.06,.34,.06,'#b98a3a',-.52,1.08,-3.2),b_(.06,.34,.06,'#b98a3a',.52,1.08,-3.2),[cyl(.012,.012,.5),'#d9b26a',at(.1,1.38,-2.98,1.0)],b_(.1,.5,.1,'#7d5a48',.1,1.16,-2.75)],st);
 // the signal fire
 const F=new THREE.Group();F.position.set(T.fire[0],T.y,T.fire[1]);near.add(F);add(Array.from({length:12},(_,i)=>[blob(.2,1,.25),'#575259',at(Math.cos(i*.524)*.95,.08,Math.sin(i*.524)*.95,i,i)]),F);
 const wood=add(Array.from({length:7},(_,i)=>[cyl(.09,.11,1.7),i%2?'#6d4a30':'#80593a',at(Math.cos(i*.9)*.36,.62,-Math.sin(i*.9)*.36,0,i*.9,.55)]),F),fl=makeFlame(1.9);fl.position.y=.35;F.add(fl);const light=new THREE.PointLight('#ff9440',0,34,1.3);light.position.set(0,2,0);F.add(light);
 // rope and hook on the cliff
 const f0=T.on(8.32,0),len=T.y-T.fy+.3;add([[cyl(.028,.028,len),'#c9a063',at(f0[0],T.fy+len/2,f0[1])],...Array.from({length:Math.floor(len/1.1)},(_,i)=>[blob(.06,1,0),'#a98048',at(f0[0],T.fy+.7+i*1.1,f0[1])]),...[-.18,0,.18].map(o=>{const p=T.on(7.9,o);return[cyl(.03,.03,.7),'#9a7048',at(p[0],T.y+.06,p[1],1.2,T.yaw+o*2,0)]})],thrown);near.add(thrown);
 return{drum,wood,fl,light}}
// the light that answers, far out at sea
const reply=new THREE.Sprite(new THREE.SpriteMaterial({map:(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'#fff');q.addColorStop(.08,'#fff8dc');q.addColorStop(.2,'#ffd98066');q.addColorStop(1,'#ffb84000');g.fillStyle=q;g.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})(),color:'#fff3c8',transparent:true,depthWrite:false,opacity:0,blending:THREE.AdditiveBlending,fog:false}));reply.position.set(TOWER.x+TOWER.ux*690,40,TOWER.z+TOWER.uz*720);reply.scale.setScalar(120);near.add(reply);
const boat=new THREE.Mesh(join([[blob(3.2,1,.05),'#2d2622',at(0,.2,0,0,0,0,2.2,.45,.8)],[cyl(.12,.16,9),'#2d2622',at(0,5,0)],[new THREE.ConeGeometry(3,7,3),'#d9cdb8',at(1.2,5.2,0,0,0,0,1,1,.08)]]),plain);boat.position.set(TOWER.x+TOWER.ux*715,.5,TOWER.z+TOWER.uz*715);boat.scale.setScalar(1.6);boat.rotation.y=TOWER.yaw;near.add(boat);
const mittG=(SKIN,trim)=>soft([...bone([0,-.42,.12],[0,-.06,0],.055,.042,SKIN),...(trim?[[new THREE.TorusGeometry(.046,.012,8,16),trim,at(0,-.1,.015,1.25)]]:[]),egg(0,0,-.02,.05,.055,.05,SKIN),...[-.03,-.01,.01,.03].map(o=>egg(o*1.1,.012,-.062,.012,.02,.03,SKIN))]);
const mitts=[-1,1].map(q=>{const m=new THREE.Mesh(mittG(SKIN),plain);m.visible=false;cam.add(m);return m});

// ---------- lizards and healing plants ----------
const lf=(x,y,z,rx,ry,w,l,c)=>[new THREE.SphereGeometry(1,7,5).translate(0,0,1),c,at(x,y,z,rx,ry,0,w,.012,l)];
LOOK.thyme=soft([0,1,2,3,4].flatMap(i=>{const a=i*1.9,R=i?.11:0,x=Math.cos(a)*R,z=Math.sin(a)*R,h=.17+.05*(i%3);return[...bone([x,0,z],[x*1.3,h,z*1.3],.009,.007,'#7d9a58'),...[0,1,2].flatMap(k=>[0,1].map(q=>lf(x*1.15,h*(.45+k*.28),z*1.15,-.25-k*.2,a+k*1.57+q*3.14,.042-.007*k,.055-.009*k,['#4f8a45','#639c52','#86b96a'][k])))]}));
LOOK.aloe=soft([...Array(11)].flatMap((_,i)=>{const a=i*2.4,o=i<4?.35:.95,l=i<4?.36:.3,x=Math.sin(a),z=Math.cos(a),m=[x*l*o*.45,l*.55,z*l*o*.45];return[...bone([x*.02,0,z*.02],m,.036,.026,i%2?'#6c9f6c':'#7fae78'),...bone(m,[x*l*o,l*(i<4?1.05:.85),z*l*o],.026,.004,'#8dbb84')]}));
LOOK.tonic=bowlOf('#9db94f');LOOK.salve=soft([egg(0,.05,0,.05,.025,.13,'#6fa36a'),egg(0,.065,0,.038,.02,.11,'#d3efd8')]);
scatter('thyme',9,3,14,9,75,6);scatter('aloe',6,2,9,12,80,8);
// colours taken from real St Vincent lizards. The body points along +z
const lizardLook=(o)=>{const B_=o.back,L=[[-1,.085],[1,.085],[-1,-.1],[1,-.1]].flatMap(([q,z])=>[...bone([q*.035,.07,z],[q*.115,.075,z+(z>0?.03:-.035)],.02,.014,o.leg),...bone([q*.115,.075,z+(z>0?.03:-.035)],[q*.13,.012,z+(z>0?.085:.03)],.014,.009,o.leg),...[-.5,0,.5].flatMap(a=>bone([q*.13,.01,z+(z>0?.085:.03)],[q*(.14+.02*Math.abs(a))+a*.03,.006,z+(z>0?.13:.08)],.006,.003,o.leg))]);
 return[egg(0,.078,-.1,.045,.04,.07,B_),egg(0,.08,0,.052,.043,.13,B_),egg(0,.062,.01,.046,.035,.13,o.belly),...bone([0,.085,.1],[0,.1,.16],.037,.03,B_),egg(0,.108,.2,.033,.029,.052,o.face),egg(0,.1,.238,.02,.017,.032,o.face),...[-1,1].flatMap(q=>[egg(q*.027,.117,.208,.008,.009,.011,'#1a130e'),
  ...[...Array(8)].flatMap((_,i)=>[egg(q*.046,.086,-.1+i*.03,.009,.013,.017,o.side),egg(q*.043,.105,-.095+i*.03,.006,.006,.007,o.spot),egg(q*.049,.064,-.085+i*.03,.006,.007,.007,o.spot2)])]),...L]};
const lizardTail=o=>[...bone([0,0,0],[0,-.012,-.16],.034,.023,o.back),...bone([0,-.012,-.16],[.012,-.035,-.32],.023,.012,o.tail),...bone([.012,-.035,-.32],[.03,-.045,-.5],.012,.003,o.tail)];
const GROUND_={back:'#726749',side:'#2c241d',spot:'#e2d698',spot2:'#62b7a6',face:'#5da38f',belly:'#6fb3a2',leg:'#5c6f5c',tail:'#6b6350'},DARK_={back:'#4a4137',side:'#231d18',spot:'#cfe0b4',spot2:'#8a8468',face:'#4d453a',belly:'#8d8770',leg:'#453c32',tail:'#3b332a'},GREEN_={back:'#6d713f',side:'#8f8238',spot:'#a59a4c',spot2:'#c0a83a',face:'#8a8a45',belly:'#b7a94c',leg:'#8d6540',tail:'#6d5a35'};
const ashMat=new THREE.MeshLambertMaterial({color:ASH});
const lizards=[];
const addLizard=(o,x,y,z,yaw,size,tree)=>{const g=new THREE.Group(),b=new THREE.Mesh(soft(lizardLook(o)),plain),t=new THREE.Mesh(soft(lizardTail(o)),plain);t.position.set(0,.08,-.15);g.add(b,t);const crust=new THREE.Mesh(join([[blob(.09,1,.3),ASH,at(0,.05,-.02,0,0,0,1.1,.75,1.7)],[blob(.05,1,.3),ASH,at(.09,.02,.1)],[blob(.05,1,.3),ASH,at(-.1,.02,-.12)]]),plain);g.add(crust);
 let throat;if(tree){throat=new THREE.Mesh(soft([egg(0,-.03,0,.007,.075,.07,'#f2b61e'),egg(0,-.03,.004,.0085,.05,.045,'#f7cf4a')]),plain);throat.position.set(0,.09,.165);g.add(throat)}g.scale.setScalar(size);g.position.set(x,y,z);g.traverse(m=>m.castShadow=true);near.add(g);lizards.push({type:'lizard',id:lizards.length,g,b,t,crust,throat,tree,x,z,y,hx:x,hz:z,yaw,wait:1,run:0})};
for(const p of spots(4,1.6,6,9,45,9))addLizard(GROUND_,p.x,p.y,p.z,rnd()*6.3,1.5);
// measure each trunk from two sides so that the lizard sits exactly on the bark
{const l=targets.filter(t=>t.kind!=='rock'&&t.x<9000&&Math.hypot(t.x-SX,t.z-SZ)<75&&Math.hypot(t.x-SX,t.z-SZ)>8).sort((a,b)=>Math.hypot(a.x-SX,a.z-SZ)-Math.hypot(b.x-SX,b.z-SZ)).filter((t,i)=>i%2===0);let n=0;
 for(const t of l){if(n>=9)break;const a=Math.atan2(SX-t.x,SZ-t.z)+(n%3-1)*.5,y=t.y+1.35+.1*(n%3),ax=new V3(0,1.4/new V3().setFromMatrixScale(t.m).y,0).applyMatrix4(t.m),dir=new V3(Math.sin(a),0,Math.cos(a)),ray=q=>new THREE.Raycaster(new V3(ax.x+dir.x*q*3,y,ax.z+dir.z*q*3),dir.clone().multiplyScalar(-q),0,4).intersectObject(t.mesh).find(h=>h.instanceId===t.i),h1=ray(1),h2=ray(-1);if(!h1||!h2)continue;
  const R=h1.point.distanceTo(h2.point)/2;if(R>.6)continue;const c=h1.point.clone().add(h2.point).multiplyScalar(.5);addLizard(n%2?GREEN_:DARK_,h1.point.x,y,h1.point.z,a,.85,t);Object.assign(lizards.at(-1),{cx:c.x,cz:c.z,R,ang:a});n++}}
// ---------- jackspana: red paper wasps ----------
LOOK.paper=soft([egg(0,.05,0,.13,.035,.1,'#b3a58f'),egg(.03,.075,.02,.07,.02,.06,'#9a8c77')]);
const comb=dead=>{const P=[bone([0,.16,0],[0,.05,0],.008,.012,'#4d4238')].flat(),c=dead?['#b8ab97','#a89a86']:['#9b8a72','#877760'];P.push([new THREE.CylinderGeometry(.13,.15,.025,14),c[1],at(0,.045,0)]);let i=0;for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){const x=(a+(b&1)*.5)*.036,z=b*.031;if(Math.hypot(x,z)>.142)continue;const h=.055+.02*(1-Math.hypot(x,z)/.142);P.push([new THREE.CylinderGeometry(.0195,.017,h,6,1,true),c[++i%2],at(x,.035-h/2,z)],[new THREE.CircleGeometry(.017,6).rotateX(Math.PI/2),'#3f352b',at(x,.028,z)])}return join(P)};
// one wasp, coloured from the photo: rusty body, thin waist, amber wings
const waspG=soft([egg(0,0,.034,.011,.011,.01,'#7a3324'),egg(0,0,.012,.013,.013,.016,'#8f4430'),...bone([0,0,-.004],[0,-.002,-.016],.003,.004,'#8f4430'),egg(0,-.004,-.04,.0125,.0125,.027,'#a04a33'),...both(q=>[[ball(),'#c98a4c',at(q*.022,.012,-.026,.1,q*.45,0,.0085,.0015,.036)],...bone([q*.004,.006,.042],[q*.016,.014,.064],.0018,.0012,'#7a3324'),...[0,1,2].flatMap(k=>[...bone([q*.009,-.006,.018-k*.012],[q*.03,.002,.026-k*.026],.0026,.002,'#c98f45'),...bone([q*.03,.002,.026-k*.026],[q*.036,-.024,.03-k*.034],.002,.0012,'#c98f45')])])]);
const nests=[],PER=6,waspAsh=new THREE.InstancedMesh(waspG,ashMat,18),waspLive=new THREE.InstancedMesh(waspG,plain,18);for(const m of[waspAsh,waspLive]){m.frustumCulled=false;near.add(m)}
{const used=new Set(lizards.map(l=>l.tree)),l=targets.filter(t=>t.kind!=='rock'&&t.x<9000&&!used.has(t)&&Math.hypot(t.x-SX,t.z-SZ)<110&&Math.hypot(t.x-SX,t.z-SZ)>14).sort((a,b)=>Math.hypot(a.x-SX,a.z-SZ)-Math.hypot(b.x-SX,b.z-SZ));let last=[];
 for(const t of l){if(nests.length>=7)break;if(last.some(q=>Math.hypot(q.x-t.x,q.z-t.z)<13))continue;const a=Math.atan2(SX-t.x,SZ-t.z)+.5,y=t.y+2.0,dir=new V3(Math.sin(a),0,Math.cos(a)),h=new THREE.Raycaster(new V3(t.x+dir.x*3,y,t.z+dir.z*3),dir.clone().negate(),0,4).intersectObject(t.mesh).find(h=>h.instanceId===t.i);if(!h||Math.hypot(h.point.x-t.x,h.point.z-t.z)>.9)continue;last.push(t);
  const id=nests.length,live=id%2===1,g=new THREE.Group(),n={id,live,tree:t,g,x:h.point.x+dir.x*.42,z:h.point.z+dir.z*.42,y:y+.02,anger:0,calm:0};
  const twig=new THREE.Mesh(soft([...bone([h.point.x-dir.x*.05-n.x,.1,h.point.z-dir.z*.05-n.z],[dir.x*.12,.19,dir.z*.12],.028,.014,'#5d4a38')]),plain);n.comb=new THREE.Mesh(comb(!live),plain);n.ash=new THREE.Mesh(n.comb.geometry,ashMat);g.add(twig,n.comb,n.ash);g.scale.setScalar(1);n.comb.scale.setScalar(1.35);n.ash.scale.setScalar(1.36);g.position.set(n.x,n.y,n.z);g.traverse(m=>m.castShadow=true);near.add(g);nests.push(n)}}
const hives=nests.filter(n=>n.live).slice(0,3),awake=n=>G.wasps.includes(n.id),standing=n=>!G.felled.includes(n.tree.id);
const showNests=()=>{nests.forEach(n=>{n.g.visible=standing(n);n.comb.visible=n.live?awake(n):!G.nestGone.includes(n.id);n.ash.visible=n.live&&!awake(n)});};
const nestPlan=n=>()=>{if(!n.live)return['Take the empty nest',()=>{G.nestGone.push(n.id);showNests();gain('paper',2);scrape(2600,.3,.3);say(G.did.paper?'Dry paper, light as a leaf.':'Paper! Jackspana scrape wood with their jaws, chew it and spread it thin. They were making paper long before people did.',8);G.did.paper=1;save()}];
 if(!awake(n))return has('wrap')?['Lay on a warm wrap',()=>{Craft.remove('wrap');G.wasps.push(n.id);n.calm=9;n.anger=0;showNests();burst(n.x,n.y,n.z,ASH);[180,220,260].forEach((f,i)=>setTimeout(()=>tick(f,.5,.12,'sawtooth'),i*160));say('Rust-red wings shiver and dry. The jackspana are awake! They are slow for a moment. Step away calmly: fast movement makes them sting.',9);save()}]:['Look closer',()=>say('Jackspana, frozen around their nest. They sting, but they also hunt the caterpillars that eat your plants. A warm wrap would free them.',9)];
 return['Watch the jackspana',()=>say(Craft.held()==='lit'?'The smoke makes them quiet. They cannot smell each other\'s alarm.':'They pass chewed food to each other and tap the paper with their feelers. They do not mind you, as long as you move slowly.',7)]};
let attack=0,stingT=0,buzzT=0,lastP=null,attacker=null,warnT=0;
const angerFrom=(t,much)=>{for(const n of hives)if(awake(n)&&n.tree===t){n.anger=much;n.calm=0}};
const waspStep=dt=>{const T=U.time.value,v=lastP?Math.hypot(G.x-lastP[0],G.z-lastP[1])/dt:0;lastP=[G.x,G.z];let ia=0,il=0,close=99;G.sting=Math.max(0,G.sting-dt);warnT-=dt;attack=Math.max(0,attack-dt);
 for(const n of hives){const on=awake(n),up=standing(n)||n.anger>=1;if(on&&up){const d=Math.hypot(n.x-G.x,n.z-G.z),smoke=Craft.held()==='lit';if(d<close)close=d;n.calm=Math.max(0,n.calm-dt);
   if(d<5&&!n.calm&&!G.top)n.anger+=dt*(smoke?-1:v>5&&v<20?1.1:v>2.6&&v<20&&d<3.2?.45:d<1.05?.3:-.35);else n.anger-=dt*.3;n.anger=clamp(n.anger,0,1.2);
   if(n.anger>.35&&warnT<=0&&attack<=0){warnT=7;say('The buzzing gets louder. Slow down and back away!',4)}
   if(n.anger>=1&&attack<=0){attack=6;stingT=.7;attacker=n;n.anger=.2;n.calm=8;say('You startled the jackspana! Run!',4)}}
  for(let i=0;i<PER;i++){const a=i*1.047+n.id,q=i*17.3+n.id*5;if(!up){(on?waspLive:waspAsh).setMatrixAt(on?il++:ia++,new THREE.Matrix4().makeScale(0,0,0));continue}
   const sitX=n.x+Math.sin(a)*.12,sitZ=n.z+Math.cos(a)*.12,sitY=n.y-.055-.02*(i%2);
   if(!on){waspAsh.setMatrixAt(ia++,at(sitX,sitY,sitZ,Math.PI,a+1,0,1.5));continue}
   const chase=attacker===n&&attack>0,fly=chase||n.anger>.3||((T*.13+i*.29)%1)>.55;n.p??=[];const p=n.p[i]??=[sitX,sitY,sitZ,a];let tx=sitX,ty=sitY,tz=sitZ;
   if(chase){tx=cam.position.x+Math.sin(T*5+q)*.55;ty=cam.position.y-.1+Math.sin(T*7+q)*.3;tz=cam.position.z+Math.cos(T*4.3+q)*.55}else if(fly){const R=.45+.35*Math.sin(q)+n.anger*.5;tx=n.x+Math.sin(T*1.6+q)*R;ty=n.y-.1+Math.sin(T*2.3+q)*.28;tz=n.z+Math.cos(T*1.9+q*1.3)*R}
   const k=Math.min(1,dt*(chase?3.2:3)),ox=p[0],oz=p[2];p[0]+=(tx-p[0])*k;p[1]+=(ty-p[1])*k;p[2]+=(tz-p[2])*k;const mv=Math.hypot(p[0]-ox,p[2]-oz)>dt*.08;if(mv)p[3]=Math.atan2(p[0]-ox,p[2]-oz);waspLive.setMatrixAt(il++,at(p[0],p[1]+(fly&&!calm?Math.sin(T*60+q)*.004:0),p[2],fly?-.25:Math.PI,p[3],0,1.5))}}
 for(const n of nests)n.g.visible=standing(n);
 waspAsh.count=ia;waspLive.count=il;waspAsh.instanceMatrix.needsUpdate=waspLive.instanceMatrix.needsUpdate=true;
 if(attack>0&&attacker){const d=Math.hypot(attacker.x-G.x,attacker.z-G.z);if(d>13||G.top){attack=0;say('They turn back. Jackspana only guard their home.',5)}else if((stingT-=dt)<=0){stingT=1.5;G.hp=Math.max(12,G.hp-7);G.sting=45;tick(130,.25,.3,'sawtooth');vitals();if(!G.did.stung){G.did.stung=1;later.push(['Ouch! Your skin burns. Aloe gel would cool the sting.',6])}}}
 if(close<6&&(buzzT-=dt)<=0){buzzT=.16;tick(150+Math.random()*40+(attack>0?60:0),.2,.035*(1-close/6)*(attack>0?2.5:1),'sawtooth')}
 if(!G.did.nest&&nests.some(n=>standing(n)&&Math.hypot(n.x-G.x,n.z-G.z)<5)){G.did.nest=1;later.push(['A paper nest hangs from a twig on that tree. Some are empty, and some still have jackspana frozen around them.',7])}};
// ---------- fish, all of them caught around St Vincent ----------
const fin=(pts,col)=>{const g=new THREE.BufferGeometry(),P=[];for(let i=1;i<pts.length-1;i++)P.push(...pts[0],...pts[i],...pts[i+1]);g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return[g,col]};
// L = half length, H = half height, w = half width; the head points along +z
const fishShape=o=>{const{L,H,w,back,side,belly,fins}=o,band=(a,b,c)=>[new THREE.SphereGeometry(1,28,7,0,6.2832,a,b-a),c,at(0,0,0,0,0,0,w,H,L)],f=[band(0,1.22,back),band(1.22,1.86,side),band(1.86,3.1416,belly),egg(0,0,-L*.86,w*.35,H*.3,L*.28,side),
 fin([[0,0,-L*.95],[0,H*1.05,-L*1.42],[0,H*.12,-L*1.2],[0,-H*1.05,-L*1.42]],fins),fin([[0,H*.75,L*.35],[0,H*1.42,L*.12],[0,H*1.18,-L*.5],[0,H*.55,-L*.6]],fins),fin([[0,-H*.7,-L*.1],[0,-H*1.3,-L*.3],[0,-H*.5,-L*.6]],fins),
 ...both(q=>[fin([[q*w*.9,-H*.1,L*.42],[q*w*2.1,-H*.45,L*.12],[q*w*1.5,-H*.6,L*.05]],fins),egg(q*w*.62,H*.22,L*.72,w*.2,H*.13+.003,H*.13+.003,'#f1ead0'),egg(q*w*.75,H*.22,L*.725,w*.14,H*.075+.002,H*.075+.002,'#141414')])];
 for(const[x,y,r,c]of o.dots||[])f.push(...both(q=>[egg(q*w*Math.sqrt(Math.max(0,1-x*x-y*y))*.96,y*H,x*L,.004,r,r,c)]));
 for(const[x,c]of o.bars||[]){const k=Math.sqrt(1-x*x);f.push(egg(0,0,x*L,w*k*1.05,H*k*1.03,L*.045,c))}
 return[...f,...(o.more||[])]};
{const F={jack:{L:.17,H:.055,w:.027,back:'#3f6f88',side:'#a9bcc2',belly:'#dfe5e2',fins:'#c9a23c',dots:[[.45,.12,.007,'#1c2a30']]},
 robin:{L:.18,H:.036,w:.023,back:'#3f7f78',side:'#b9c9b4',belly:'#e6e8dd',fins:'#93a566',more:both(q=>[egg(q*.02,.004,-.01,.004,.005,.13,'#dcc04a')])},
 ballyhoo:{L:.19,H:.023,w:.017,back:'#4f8884',side:'#ccd8d6',belly:'#eef1ee',fins:'#a5b8b0',more:[...bone([0,-.006,.17],[0,-.012,.265],.005,.002,'#5b6b66'),egg(0,-.012,.268,.004,.004,.012,'#e2583a')]},
 hind:{L:.2,H:.075,w:.045,back:'#cf9a80',side:'#e0b69c',belly:'#f0dac6',fins:'#7a4636',dots:[[.5,.3,.008,'#a83a2a'],[.3,.5,.008,'#a83a2a'],[.3,.05,.008,'#a83a2a'],[.1,.3,.009,'#a83a2a'],[.05,-.3,.008,'#a83a2a'],[-.1,.55,.008,'#a83a2a'],[-.15,.05,.009,'#a83a2a'],[-.35,.35,.008,'#a83a2a'],[-.35,-.25,.008,'#a83a2a'],[-.55,.1,.008,'#a83a2a'],[.5,-.2,.007,'#a83a2a']]},
 snapper:{L:.22,H:.088,w:.045,back:'#b8402f',side:'#d26a55',belly:'#ecb3a0',fins:'#a33527'},
 parrot:{L:.22,H:.082,w:.048,back:'#2b8f92',side:'#3fa99a',belly:'#6fc0a0',fins:'#e08a6a',dots:[[-.62,.05,.018,'#ecd24a'],[.55,-.1,.014,'#e58aa0'],[.4,.4,.012,'#e58aa0']],more:[egg(0,-.004,.215,.014,.014,.014,'#efe9d8')]},
 lionfish:{L:.15,H:.052,w:.036,back:'#9a4634',side:'#a5503c',belly:'#caa08a',fins:'#8a3b2c',bars:[[.72,'#f0e2d4'],[.42,'#f0e2d4'],[.15,'#f0e2d4'],[-.12,'#f0e2d4'],[-.4,'#f0e2d4'],[-.66,'#f0e2d4']],more:[...Array.from({length:9},(_,i)=>bone([0,.04,.08-i*.02],[0,.15-.004*Math.abs(i-4)*3,.06-i*.026],.003,.0012,i%2?'#f0e2d4':'#8a3b2c')).flat(),...both(q=>[0,1,2,3,4,5].flatMap(i=>bone([q*.03,-.01,.06],[q*(.15-.008*i),.05-i*.035,.05-i*.03],.003,.0012,i%2?'#f0e2d4':'#8a3b2c')))]}};
 for(const k in F)LOOK[k]=soft(fishShape(F[k]).map(p=>[p[0],p[1],(p[2]?p[2].clone():new THREE.Matrix4()).premultiply(at(0,F[k].H,0))]));
 const done=(o,c)=>soft([...fishShape({...o,back:c[0],side:c[1],belly:c[2],fins:'#6f4322',dots:[],bars:[],more:[]}).map(p=>[p[0],p[1],(p[2]?p[2].clone():new THREE.Matrix4()).premultiply(at(0,o.H,0))])]);
 LOOK.jackfood=done(F.jack,['#8f5a2a','#b9803f','#dcae6c']);LOOK.roastfish=done(F.robin,['#8a5528','#b37a3c','#d8a865']);LOOK.redfood=done(F.hind,['#9a5230','#c07a46','#e0b07a']);
 LOOK.plate=soft([egg(0,.012,0,.19,.012,.13,'#4f8434'),egg(-.07,.04,0,.07,.035,.065,'#ecd28c')]);}
LOOK.fishhook=soft([...bone([0,.16,0],[0,.06,0],.009,.01,'#6b4528'),...Array.from({length:6},(_,i)=>{const p=a=>[.035-.035*Math.cos(a),.06-.035*Math.sin(a),0];return bone(p(i*.55),p((i+1)*.55),.01-i*.0008,.0095-i*.0012,'#6b4528')}).flat()]);
LOOK.bait=soft([egg(0,.03,0,.035,.025,.03,'#dc9474'),egg(.06,.025,.02,.03,.022,.035,'#e8ab8c'),egg(.02,.025,.065,.032,.02,.028,'#cf7f60')]);
const ROD=2.15;LOOK.rod=join([[cyl(.006,.021,ROD,7),'#a5713f',at(0,ROD/2-.25,0)],...[0,1,2,3].map(i=>[cyl(.026,.026,.02,7),'#d9b566',at(0,.02+i*.03,0)]),...[.6,1.1,1.5,1.86].map(y=>[new THREE.TorusGeometry(.015,.004,4,8),'#d9b566',at(0,y,-.02,1.57)])]);
// which fish bite depends on the time of day, the bait, and whether there is a light over the water
const SEA_LIFE={
 jack:{name:'A jackfish',pull:.75,odds:c=>c.dusk?6:c.night?1:2,tell:'Silver jacks gather near the shore at dawn and dusk. Fried, with roast breadfruit, they are the national dish.'},
 robin:{name:'A robin',pull:.6,odds:c=>c.night?1:4,tell:'Not a bird! It is a slim silver fish with a yellow stripe. Together with jacks, it fills more Vincentian nets than any other shore fish.'},
 ballyhoo:{name:'A ballyhoo',pull:.5,odds:c=>c.night&&c.light?9:.6,tell:'Its long lower jaw scoops food from the surface. At night, ballyhoo swim towards the light.'},
 hind:{name:'A red hind',pull:1.1,odds:c=>c.bait?2.2:0,tell:'A spotted hunter that hides among the rocks. Every red hind starts life female, and some become male when they grow large.'},
 snapper:{name:'A red snapper',pull:1.3,odds:c=>c.bait?c.night?3:1:0,tell:'It has come up from deep water to feed. Red light never reaches the deep, so down there this fish looks almost black.'},
 parrot:{name:'A parrotfish',pull:1,free:1,odds:c=>c.night?0:1.3,tell:'You slide the hook out and let it go. Parrotfish clean the reef with their beaks and turn dead coral into sand. St Vincent has protected them since 2019.'},
 mahi:{name:'A mahi mahi',pull:1.5,deep:1,odds:c=>c.shoal?8:.7,tell:'Gold, green and blue! People here call it dolphin, though it is a fish. The colours fade within minutes. It grows so fast that it is full size before its second birthday.'},
 tuna:{name:'A blackfin tuna',pull:1.7,deep:1,odds:c=>c.shoal?c.bait?7:3:.3,tell:'Pure muscle! It stops the line like a rock. Blackfin tuna hunt in schools and must keep swimming all their lives, or they cannot breathe.'},
 lionfish:{name:'A lionfish',pull:.8,odds:c=>c.bait?1.2:.4,tell:'Careful, those spines are venomous! Lionfish do not belong in the Caribbean, and they eat the baby fish of the reef. Catching them helps. Cook it well.'}};
const kinds=()=>Object.keys(G.fish).length,KINDS=Object.keys(SEA_LIFE).length;
let TRIP=null;                                                  // the fishing trip in progress
const floatM=new THREE.Mesh(soft([egg(0,.03,0,.07,.075,.07,'#f1e6d0'),egg(0,.075,0,.058,.05,.058,'#d0452c'),...bone([0,.1,0],[0,.2,0],.012,.008,'#4a3222')]),plain),shadowM=new THREE.Mesh(new THREE.CircleGeometry(.5,20).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#04141a',transparent:true,opacity:.0,depthWrite:false})),ringM=new THREE.Mesh(new THREE.RingGeometry(.42,.5,28).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#e8f4f4',transparent:true,opacity:0,depthWrite:false})),lineM=new THREE.Line(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(16*3),3)),new THREE.LineBasicMaterial({color:'#efe2c0'})),trophy=new THREE.Mesh(LOOK.jack,plain);floatM.scale.setScalar(1.5);
shadowM.scale.set(.35,1,1);shadowM.renderOrder=3;ringM.renderOrder=4;lineM.frustumCulled=false;for(const m of[floatM,shadowM,ringM,lineM]){m.visible=false;near.add(m)}trophy.visible=false;cam.add(trophy);
const castSpot=()=>{const fx=-Math.sin(G.yaw),fz=-Math.cos(G.yaw);for(const d of[11,9.5,8,13,15,17])if(ground(G.x+fx*d,G.z+fz*d)<-.3)return[G.x+fx*d,G.z+fz*d];return null};
const canCast=()=>!swim&&Craft.held()==='rod'&&!G.top&&(G.aboard||ground(G.x,G.z)<2.4)&&!!castSpot();
const HOLD='<button id="puff"><kbd data-p="A">Space</kbd>',STOP='<button data-x="1" style="flex:0 0 auto;min-height:60px"><kbd data-p="B">Esc</kbd>Stop</button>';
const startFish=()=>{const q=castSpot();if(!q)return say('Face the open sea.');openWork('The line flies out and the float settles.',HOLD+'Lift the rod</button>'+STOP);G.mode='fish';$('wb').hidden=true;
 const bait=has('bait');TRIP={x:q[0],z:q[1],phase:'wait',t:0,air:0,bait,at:bait?2.5+Math.random()*4:6+Math.random()*6,nib:1.5,dip:0,ang:0,lift:0};if(bait)Craft.remove('bait');else $('wt').textContent='You cast a bare hook. It works, but bait would bring more fish, and bigger ones.';
 // fishing takes a little time, but never skips past the morning
 G.t=Math.max(G.t,Math.min(G.t+.008,!G.lit?.97:G.t<1.45?1.44:G.t+.008));scrape(2600,.5,.25);swing=.9;setTimeout(()=>{if(G.mode==='fish')scrape(1500,.25,.3)},450)};
const stopFish=msg=>{closeWork();TRIP=null;G.mode='play';for(const m of[floatM,shadowM,ringM,lineM,trophy])m.visible=false;holding=false;vitals();save();lock();if(msg)say(msg,6)};
const pickFish=()=>{const el=daylight(),c={bait:TRIP.bait,dusk:Math.abs(el)<9,night:el<-6,light:(G.lit&&Math.hypot(G.camp[0]-G.x,G.camp[2]-G.z)<9)||!!G.glow||G.torches.some(t=>Math.hypot(t[0]-G.x,t[2]-G.z)<9)};c.deep=ground(TRIP.x,TRIP.z)<-8;c.shoal=Math.hypot(TRIP.x-shoal[0],TRIP.z-shoal[1])<20;const l=Object.entries(SEA_LIFE).map(([k,f])=>[k,f.deep?c.deep?f.odds(c):0:f.odds(c)*(c.deep?.2:1)]);let r=Math.random()*l.reduce((a,b)=>a+b[1],0);for(const[k,w]of l)if((r-=w)<=0)return k;return'robin'};
const tapFish=()=>{const f=TRIP;if(!f)return;
 if(f.phase==='wait'){if(f.t<.6)return;f.at=Math.max(f.at,f.t+2.5);$('wt').textContent='Too soon. Wait until the float goes right under.';tick(200,.1,.1);return}
 if(f.phase==='bite'){f.phase='fight';f.t=0;f.k=f.want||pickFish();f.pull=SEA_LIFE[f.k].pull;f.tens=.45;f.dist=1;f.slack=f.over=0;$('wb').hidden=false;$('wb').className='bar air';const u=$('wb').firstElementChild;u.hidden=false;u.style.left='22%';u.style.right='22%';$('wp').hidden=false;$('wr').innerHTML=HOLD+'Hold to pull</button>';$('wt').textContent='Fish on! Hold to pull, let go when the line gets tight';tick(330,.2,.25);burst(f.x,.1,f.z,'#cfe6ee');return}
 if(f.phase==='land'&&f.t>.9)Craft.held()==='rod'?(trophy.visible=false,startFish()):stopFish('Your fishing rod has worn out. Time to make a new one.')};
const landFish=()=>{const f=TRIP,s=SEA_LIFE[f.k],first=!G.fish[f.k];f.phase='land';f.t=0;G.fish[f.k]=(G.fish[f.k]||0)+1;if(!s.free)gain(f.k);const broke=Craft.wear();trophy.geometry=LOOK[f.k];trophy.visible=true;for(const m of[floatM,shadowM,ringM])m.visible=false;$('wb').hidden=true;$('wp').hidden=true;
 $('wt').innerHTML=`${s.name}!${first?` <small>Kind ${kinds()} of ${KINDS}</small>`:''}<br><span style="display:block;font-weight:400;padding:4px 0 10px">${s.tell}</span>`;$('wr').innerHTML=(broke?HOLD+'Put down the broken rod':HOLD+'Cast again')+'</button>'+STOP;[392,523,659].forEach((q,i)=>setTimeout(()=>tick(q,.4,.14,'sine'),i*110));burst(G.x+(f.x-G.x)*.25,.5,G.z+(f.z-G.z)*.25,'#cfe6ee');save();
 if(first&&kinds()===KINDS)later.push(['You have met all nine fish of this coast. Any fisher on the island would be proud of you.',9]);else if(first&&kinds()===KINDS-2&&!G.fish.mahi&&!G.fish.tuna)later.push(['You have met every fish of this shore. The big ones feed far out, where the water turns dark blue.',8])};
const fishStep=(dt,el)=>{const f=TRIP;if(!f)return;f.t+=dt;const T=U.time.value,yaw=Math.atan2(-(f.x-G.x),-(f.z-G.z));G.yaw+=Math.atan2(Math.sin(yaw-G.yaw),Math.cos(yaw-G.yaw))*Math.min(1,dt*3);G.pitch+=((f.phase==='land'?.02:-.13)-G.pitch)*Math.min(1,dt*3);
 let fx=f.x,fz=f.z,fy=Math.sin(T*1.7)*.035;f.dip=Math.max(0,f.dip-dt*3);
 if(f.phase==='wait'){if((f.nib-=dt)<0&&f.t>1){f.nib=1.2+Math.random()*2;if(f.at-f.t<3.5&&f.at-f.t>.5){f.dip=.6;tick(700,.05,.07);$('wt').textContent='A nibble… wait for it'}}
  if(f.t>f.at){f.phase='bite';f.t=0;$('wt').textContent='Now! Lift the rod!';tick(520,.1,.3,'square');scrape(1300,.3,.35)}}
 else if(f.phase==='bite'){f.dip=1.7;if(f.t>1.7){f.phase='wait';f.t=0;f.at=5+Math.random()*5;$('wt').textContent=f.bait?'It took the bait and left. The bare hook may still catch something.':'Too slow. It got away.';f.bait=false}}
 else if(f.phase==='fight'){const surge=Math.max(0,Math.sin(f.t*1.25+f.pull*3))*Math.max(0,Math.sin(f.t*.53+1))*f.pull;f.tens=clamp(f.tens+dt*(holding?.42+surge*.55:-.62+surge*.45),0,1);const ok=f.tens>.22&&f.tens<.78;f.dist=clamp(f.dist+dt*(holding&&ok?-.2/Math.sqrt(f.pull):holding?-.05:surge*.09),0,1.15);
  f.over=f.tens>.97?f.over+dt:0;f.slack=f.tens<.03?f.slack+dt:0;$('wb').lastElementChild.style.left=f.tens*100+'%';$('wp').firstElementChild.style.width=(1-f.dist)*100+'%';if(Math.random()<dt*7)scrape(900+f.tens*1500,.05,.08+f.tens*.1);
  $('wt').textContent=f.tens>.8?'Too tight! Let go!':surge>.45?'It is running! Ease off':f.tens<.2?'Too loose. Pull!':f.dist<.3?'Nearly there!':'Hold to pull, let go when the line gets tight';
  f.ang+=dt*(1+surge*1.6);const r=.7+surge*1.3,m=.14+.86*f.dist;fx=G.x+(f.x-G.x)*m+Math.sin(f.ang)*r;fz=G.z+(f.z-G.z)*m+Math.cos(f.ang*1.3)*r*.5;fy=-.05;if(surge>.6&&Math.random()<dt*2)burst(fx,.1,fz,'#cfe6ee');
  if(f.over>.45){Craft.wear();return stopFish('Snap! The line was too tight. Let go when the fish runs.')}if(f.slack>1.8)return stopFish('The line went loose and the fish shook off the hook.');if(f.dist<=.02)return landFish()}
 if(f.phase!=='land'){floatM.visible=lineM.visible=ringM.visible=shadowM.visible=true;floatM.position.set(fx,fy-f.dip*.12,fz);floatM.rotation.z=f.phase==='fight'?Math.sin(T*9)*.5:Math.sin(T*1.3)*.12;const rp=(T*.8)%1;ringM.position.set(fx,.03,fz);ringM.scale.setScalar(.3+rp*(f.phase==='wait'&&f.dip<.1?.7:2.4));ringM.material.opacity=(1-rp)*(f.phase==='wait'&&f.dip<.1?.18:.55);
  const near_=f.phase==='wait'?Math.max(.15,Math.min(1,(f.at-f.t)/4)):.12;shadowM.position.set(fx+Math.cos(T*1.1)*2.2*near_,.02,fz+Math.sin(T*1.1)*2.2*near_);shadowM.rotation.y=-T*1.1;shadowM.material.opacity=f.phase==='wait'?(1-near_)*.45:.45}
 else{lineM.visible=false;const w=1/(1+f.t*0),a=calm?0:Math.sin(f.t*(f.t<2?16:3))*(f.t<2?.16:.05);trophy.position.set(0,.02+Math.min(0,(f.t-.35))*.8,-.72);trophy.rotation.set(.1,-Math.PI/2+.25+a,0);trophy.scale.setScalar(innerWidth<innerHeight?.95:1.35)}};
// the line hangs from the tip of the rod to the float
const tip=new V3(),lineStep=()=>{if(!lineM.visible)return;cam.updateMatrixWorld(true);tip.set(0,ROD-.27,0);grip.localToWorld(tip);const p=lineM.geometry.attributes.position,q=floatM.position,sag=TRIP&&TRIP.phase==='fight'?.12:.9;for(let i=0;i<16;i++){const t=i/15;p.setXYZ(i,tip.x+(q.x-tip.x)*t,tip.y+(q.y+.18-tip.y)*t-Math.sin(t*3.14)*sag*.5,tip.z+(q.z-tip.z)*t)}p.needsUpdate=true};
// the paper lantern
LOOK.lantern=join([[cyl(.07,.08,.02,8),'#8a5a34',at(0,.02,0)],[cyl(.08,.07,.02,8),'#8a5a34',at(0,.24,0)],...[0,1,2,3].map(i=>[cyl(.006,.006,.22),'#6b4a30',at(Math.sin(i*1.571+.4)*.074,.13,Math.cos(i*1.571+.4)*.074)]),[cyl(.07,.07,.2,8),'#ffdf9c',at(0,.13,0)],[new THREE.TorusGeometry(.055,.007,5,12,Math.PI),'#6b4a30',at(0,.25,0)]]);
const shadeOf=()=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(.0715,.0715,.198,8),new THREE.MeshBasicMaterial({color:'#ffb040'}));m.position.y=.13;m.visible=false;return m},handShade=shadeOf();grip.add(handShade);torchMeshes.forEach(m=>{m.shade=shadeOf();m.add(m.shade)});
const isFree=l=>G.lizards.includes(l.id);
const M4=new THREE.Matrix4();
// a tree lizard clings to the bark with its head up or down. lift = how far it pushes its chest out
const poseTree=(l,lift)=>{const u=l.id%2?1:-1,sx=Math.sin(l.ang),cz=Math.cos(l.ang),cl=Math.cos(lift),sl=Math.sin(lift),Y=new V3(sx*cl,-u*sl,cz*cl),Z=new V3(sx*sl,u*cl,cz*sl);l.x=l.cx+sx*l.R;l.z=l.cz+cz*l.R;l.g.quaternion.setFromRotationMatrix(M4.makeBasis(new V3().crossVectors(Y,Z),Y,Z));l.g.position.set(l.x+sx*lift*.12,l.y,l.z+cz*lift*.12)};
const showLizards=()=>lizards.forEach(l=>{const f=isFree(l);l.b.material=l.t.material=f?plain:ashMat;l.crust.visible=!f;if(l.throat)l.throat.visible=f;l.g.visible=!l.tree||!G.felled.includes(l.tree.id);if(!f&&!l.tree){l.x=l.hx;l.z=l.hz}
 if(l.tree)poseTree(l,0);else l.g.rotation.set(0,l.yaw,0)});
const FRUIT={bread:'breadfruit',coconut:'a coconut',thyme:'wild thyme',aloe:'aloe'};
const lizardPlan=l=>{if(!isFree(l)){if(has('wrap'))return['Lay on a warm wrap',()=>{Craft.remove('wrap');G.lizards.push(l.id);showLizards();burst(l.x,l.g.position.y+.2,l.z,ASH);scrape(1100,.5,.35);[659,880,1175].forEach((f,i)=>setTimeout(()=>tick(f,.18,.12,'sine'),i*90));l.wait=1.2;const first=!G.did.lizard;G.did.lizard=1;save();
   say(l.tree?'The ash cracks and falls. A tree lizard blinks, bobs its head and flashes a bright yellow throat.':first?'The salt melts, the ash falls… and a turquoise face looks up at you! If a warm wrap can wake a lizard, it might wake a person.':'Another ground lizard shakes off the ash and darts away.',8)}];
   return['Look closer',()=>say(l.tree?'A tree lizard, turned to ash on the trunk. Look: morning dew has already softened one toe. Fresh water dissolves the salt.':'A ground lizard, frozen in mid-step. The ash is glued with salt, just like the sleepers. A warm wrap might free it.',8)]}
 if(l.tree)return['Watch the lizard',()=>{l.show=5;say('It pushes up and down and opens its yellow throat like a flag. It is saying: this tree is mine!',6)}];
 return['Follow the lizard',()=>{const t=things.filter(t=>FRUIT[t.k]&&t.m.visible&&Math.hypot(t.x-l.x,t.z-l.z)<90).sort((a,b)=>Math.hypot(a.x-l.x,a.z-l.z)-Math.hypot(b.x-l.x,b.z-l.z))[0];if(!t)return say('It tastes the air with its tongue, but finds nothing nearby.');l.guide=t;l.wait=0;tick(880,.1,.12,'sine');say('It tastes the air with its tongue. It smells something! Follow it.',5)}]};
const lizardStep=dt=>{const T=U.time.value;for(const l of lizards){if(!isFree(l)||!l.g.visible)continue;
  if(l.tree){const c=(T+l.id*3.7)%13,show=l.show>0,on=show||c<3;l.show=Math.max(0,(l.show||0)-dt);const ph=(show?5-l.show:c)*4.2,s=on?Math.max(0,Math.sin(ph)):0;l.throat.scale.set(1,.12+s*.95,.35+s*.65);
   // it slides around the trunk to show its side to whoever is watching
   if(show||Math.hypot(G.x-l.x,G.z-l.z)<5){const me=Math.atan2(G.x-l.cx,G.z-l.cz),d=Math.atan2(Math.sin(l.ang-me),Math.cos(l.ang-me)),want=(d<0?-1:1)*1.25;l.ang+=clamp(want-d,-1,1)*Math.min(1,dt*3)}
   l.lift=(l.lift||0)+((on?.42+(calm?0:s*.12):0)-(l.lift||0))*Math.min(1,dt*6);poseTree(l,l.lift);l.t.rotation.y=calm?0:Math.sin(T*1.1+l.id)*.18;continue}
  const c=G.camp&&Math.hypot(G.camp[0]-l.hx,G.camp[2]-l.hz)<90?G.camp:[l.hx,0,l.hz],pd=Math.hypot(G.x-l.x,G.z-l.z);let v=0;
  if(l.guide&&!l.guide.m.visible)l.guide=null;
  if((l.wait-=dt)<=0&&!l.to){if(l.guide){const g=l.guide,d=Math.hypot(g.x-l.x,g.z-l.z);if(d<.9){say(`It scratches at the ground beside ${FRUIT[g.k]}. Good nose!`,5);l.guide=null;l.wait=3}else if(pd<8){const q=Math.min(5,d-.5);l.to=[l.x+(g.x-l.x)/d*q,l.z+(g.z-l.z)/d*q]}else l.wait=.4}
    else{const far_=Math.hypot(l.x-c[0],l.z-c[2])>14,a=T*3.1+l.id*2;l.to=far_?[c[0]+Math.sin(l.id*1.6)*6,c[2]+Math.cos(l.id*1.6)*6]:[l.x+Math.sin(a)*3.5,l.z+Math.cos(a)*3.5]}l.left=l.guide?4:far__(l,c)?30:2.2}
  if(l.to){const dx=l.to[0]-l.x,dz=l.to[1]-l.z,d=Math.hypot(dx,dz);if(d<.15||(l.left-=dt)<0){l.to=null;l.wait=l.guide?.35:1+((T*7+l.id)%3.5)}else{v=l.guide?5:3.6;const step_=Math.min(d,v*dt);let x=l.x+dx/d*step_,z=l.z+dz/d*step_;for(const p of solid){if(p[2]<0)continue;const ax=x-p[0],az=z-p[1],q=Math.hypot(ax,az),R=p[2]+.18;if(q<R&&q>0){const s=az*dx-ax*dz>=0?1:-1;x=p[0]+ax/q*R+az/q*s*step_;z=p[1]+az/q*R-ax/q*s*step_}}[x,z]=wallPush(x,z);
     if(ground(x,z)>.25){const w=Math.atan2(dx,dz);l.yaw+=Math.atan2(Math.sin(w-l.yaw),Math.cos(w-l.yaw))*Math.min(1,dt*14);l.x=x;l.z=z}else l.to=null}}
  const y=stand(l.x,l.z),e=.25,n=tmp.set(ground(l.x-e,l.z)-ground(l.x+e,l.z),2*e,ground(l.x,l.z-e)-ground(l.x,l.z+e));l.g.position.set(l.x,y,l.z);l.g.rotation.set(Math.atan2(n.x*Math.sin(l.yaw)+n.z*Math.cos(l.yaw),n.y),l.yaw,v&&!calm?Math.sin(T*24)*.05:0,'YXZ');l.t.rotation.y=v?Math.sin(T*24)*.4:calm?0:Math.sin(T*.9+l.id)*.15}};
const far__=(l,c)=>Math.hypot(l.x-c[0],l.z-c[2])>14;
const lizardNear=()=>lizards.filter(l=>!l.tree&&!isFree(l)).sort((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)-Math.hypot(b.x-G.x,b.z-G.z))[0];

// ---------- greenery from the photos: ixora, sago palms, beach vines and the great round tree ----------
const bigTree=(()=>{const away=(x,z)=>solid.every(p=>Math.hypot(p[0]-x,p[1]-z)>p[2]+5.5)&&Math.hypot(x-TOWER.x,z-TOWER.z)>25&&toVolcano(x,z)>.3&&Math.hypot(x-spring.x,z-spring.z)>8;
 const p=spots(1,3.2,16,20,48,0,away)[0]||spots(1,3.2,25,20,90,0,(x,z)=>solid.every(q=>Math.hypot(q[0]-x,q[1]-z)>q[2]+3.5)&&Math.hypot(x-TOWER.x,z-TOWER.z)>25)[0];if(!p)return null;
 const B=[[0,7.2,0,3.1],[0,9.3,0,2.2]];for(let i=0;i<8;i++)B.push([Math.cos(i*.785)*3.3,5.6+.4*(i%2),Math.sin(i*.785)*3.3,2.05]);for(let i=0;i<6;i++)B.push([Math.cos(i*1.047+.4)*2.2,8.0+.4*(i%2),Math.sin(i*1.047+.4)*2.2,1.75]);
 const trunk=[[cyl(.5,.85,1.6,9),'#5a4a3c',at(0,.7,0)],[cyl(.42,.52,2.6,9),'#635242',at(0,2.6,0)]];for(let i=0;i<5;i++){trunk.push([cyl(.14,.3,3.4,6),'#5a4a3c',at(Math.cos(i*1.257)*1.1,4.2,Math.sin(i*1.257)*1.1,Math.sin(i*1.257)*.75,0,-Math.cos(i*1.257)*.75)],[cyl(.06,.3,1.7,5),'#524336',at(Math.cos(i*1.257+.5)*.85,.12,Math.sin(i*1.257+.5)*.85,-Math.sin(i*1.257+.5)*1.1,0,Math.cos(i*1.257+.5)*1.1)])}
 const mesh=crowd(fuse(crown(B,3000*LEAFY,.72/Math.sqrt(LEAFY),.2/Math.sqrt(LEAFY),'#254519','#63913f',5),join(trunk)),sway('.0006',1),[at(p.x,p.y-.15,p.z)]);p.solid=[p.x,p.z,.95];solid.push(p.solid);return{...p,mesh}})();
// it steps aside if you had already built on that spot
const showBigTree=()=>{if(!bigTree)return;const busy=[...G.build.map(b=>[b.c[0]*2.4,0,b.c[1]*2.4]),...G.benches,...G.beds,...G.torches,...(G.camp?[G.camp]:[])].some(b=>Math.hypot(b[0]-bigTree.x,b[2]-bigTree.z)<3.2);bigTree.mesh.visible=!busy;bigTree.solid[2]=busy?-9:.95};
{const clear=(x,z)=>Math.hypot(x-TOWER.x,z-TOWER.z)>10&&Math.hypot(x-spring.x,z-spring.z)>2.5&&things.every(t=>Math.hypot(t.x-x,t.z-z)>1.2);
 const plant=(geo,l,lo,hi,wide,k,round,shade=true)=>{const ms=l.map(p=>at(p.x,p.y-.04,p.z,0,rnd()*6.3,0,between(lo,hi)));plants.push({l,ms,m:crowd(geo,sway(k,round),ms,shade),wide})};
 // ixora: glossy leaves, and round heads of small red flowers
 const heads=[];for(let i=0;i<9;i++){const a=i*2.4,q=i<2?.16:.46,y=i<2?1.2:.72+.22*(i%3);heads.push([Math.cos(a)*q,y,Math.sin(a)*q,.13])}
 plant(fuse(crown([[0,.72,0,.5],[.24,.42,.16,.4],[-.26,.45,.1,.4],[.02,.42,-.3,.4]],250*LEAFY,.36,.085,'#28481c','#74a03e',3),...heads.map((h,i)=>crown([h],34,.1,.04,'#7d0f16','#d62a30',20+i))),spots(34,2.7,16,8,95,3.2,clear),.75,1.35,.6,'.012',1);
 // sago palms: a low fountain of stiff feathers
 const sago=[[cyl(.13,.17,.34,7),'#5a4632',at(0,.14,0)]];for(let i=0;i<18;i++){const inn=i>11;sago.push([frond(inn?.95:1.3,inn?.95:.62,inn?.15:.5,15,.62),i%3?'#4c7a30':'#6c9a3c',at(0,.28,0,0,i*(inn?1.05:.524),0)])}
 plant(join(sago),spots(24,2.6,18,7,100,4,clear),.75,1.3,.5,'.006');
 // beach vines: real ones like this creep over the sand and hold it in place
 const vine=[],leaf=(x,z,a,c,q=.1)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-q*.75,.03,q,0,.012,q*1.35,0,0,0,0,.012,q*1.35,q*.75,.03,q],3));vine.push([g,c,at(x,.05+.03*chance(vine.length,3),z,-.25,a,0)])};
 for(let r=0;r<7;r++){let a=r*.9,x=0,z=0;for(let i=0;i<17;i++){a+=(chance(r*20+i)-.5)*.7;x+=Math.cos(a)*.11;z+=Math.sin(a)*.11;leaf(x,z,a+(i%2?1.2:-1.2)+1.57,['#4f8434','#6b9c3f','#3f6e2c'][(r+i)%3],.075+.035*chance(i,r))}if(r%2)vine.push([new THREE.ConeGeometry(.055,.07,6,1,true),'#b76aa6',at(x*.7,.13,z*.7,Math.PI,0,0)])}
 plant(join(vine),spots(touch?70:130,1.75,3.6,5,95,1.4,clear),.8,1.7,.7,'0.',0,false)}
// ---------- under the sea ----------
LOOK.sling=soft([...bone([0,-.12,0],[0,.1,0],.016,.015,'#a5713f'),...bone([0,.09,0],[-.075,.25,0],.014,.01,'#a5713f'),...bone([0,.09,0],[.075,.25,0],.014,.01,'#a5713f'),...[0,1,2,3].map(i=>[cyl(.02,.02,.016,9),'#d9b566',at(0,-.06+i*.03,0)])]);
LOOK.pebble=soft([egg(-.035,.02,0,.035,.024,.03,'#77716e'),egg(.035,.02,.015,.034,.023,.028,'#5f5a58'),egg(0,.05,0,.032,.022,.028,'#8d8682')]);
LOOK.moss=soft(Array.from({length:9},(_,i)=>{const a=i*2.4,q=.05+.02*(i%3),c=i%3?'#7d4560':'#b98c48',c2=i%3?'#96586f':'#cfa75c',top=[Math.cos(a)*q*1.6,.13+.03*(i%4),Math.sin(a)*q*1.6];return[...bone([0,0,0],top,.011,.008,c),...bone(top,[top[0]*1.7,top[1]+.07,top[2]*1.2],.008,.004,c2),...bone(top,[top[0]*1.1,top[1]+.08,top[2]*1.8],.008,.004,c2)]}).flat());
LOOK.lettuce=soft(Array.from({length:7},(_,i)=>{const g=new THREE.PlaneGeometry(.16,.2,5,5),p=g.attributes.position;for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j)+.1;p.setXYZ(j,x*(.5+y*3.4),y,.03*Math.sin(x*60+i)*y*8+y*y*1.8)}g.computeVertexNormals();return[g,i%2?'#6d8a48':'#839f58',at(0,0,0,0,i*.9,0)]}));
LOOK.weed=soft(Array.from({length:8},(_,i)=>{const a=i*.8,e=[Math.cos(a)*.2,.03+.02*(i%2),Math.sin(a)*.2];return[...bone([0,.02,0],e,.009,.005,'#8a6a28'),egg(e[0],e[1]+.012,e[2],.02,.02,.02,'#c99c3e'),egg(e[0]*.6,.045,e[2]*.6,.017,.017,.017,'#bb8d34'),egg(e[0]*.8,.02,e[2]*.8,.05,.005,.02,'#9a7830',0,a)]}).flat());
LOOK.conch=soft([egg(0,.08,.02,.075,.075,.11,'#dcc39c'),egg(.045,.07,.03,.055,.06,.085,'#dd9686'),...[0,1,2,3].map(i=>egg(0,.09+.004*i,-.07-.032*i,.06-.014*i,.06-.014*i,.028,'#cfb189')),...[0,1,2,3,4].map(i=>egg(Math.cos(i*.8-.6)*.066,.09+Math.sin(i*.8-.6)*.066,-.045,.016,.016,.02,'#ecdcc0'))]);
LOOK.gel=bowlOf('#e3d1a0');LOOK.mossdrink=bowlOf('#d9bd90');LOOK.broth=bowlOf('#cf9a52');
LOOK.soda=soft([egg(0,.02,0,.1,.045,.09,'#c4beb2'),egg(.05,.02,.04,.05,.03,.05,'#dedad0')]);LOOK.soap=join([[new THREE.BoxGeometry(.13,.055,.085),'#d6c493',at(0,.03,0)],[new THREE.BoxGeometry(.115,.012,.07),'#e6d8ae',at(0,.062,0)]]);
scatter('moss',14,-6.5,-1.7,14,85,4);scatter('lettuce',10,-1.9,-1.05,12,85,4);scatter('weed',9,-.75,-.25,10,85,5);scatter('conch',6,-6,-2.2,16,85,8);
const seaThings=things.filter(t=>t.y<-.6);seaThings.forEach(t=>{t.m.castShadow=false;t.m.layers.set(5)});   // layer 5 is not drawn: these only appear once you swim
things.forEach(t=>{if(t.k==='weed'){t.m.castShadow=false;t.y=.02;t.m.position.y=.015}});
const reef=[],inSea=(geo,mat,l,lo,hi,sink=.03)=>{const m=crowd(geo,mat,l.map(p=>at(p.x,p.y-sink,p.z,0,rnd()*6.3,0,between(lo,hi))),false);reef.push(m);return m},few=touch?.5:1;
// sea grass: a true flowering plant that went back to the sea
{const P=[];for(let i=0;i<7;i++){const g=new THREE.BufferGeometry(),h=.26+.05*(i%3),w=.006;g.setAttribute('position',new THREE.Float32BufferAttribute([-w,0,0,w,0,0,.05,h,0,w,0,0,.05+w,h*.98,0,.05,h,0],3));P.push([g,['#6f7346','#868350','#5a6440'][i%3],at(Math.cos(i*2.4)*.08,0,Math.sin(i*2.4)*.08,0,i*2.4,0)])}
 inSea(join(P),sway('.35'),spots(Math.round(2600*few),-5.5,-1.5,12,85,0,(x,z)=>Math.sin(x*.21)+Math.cos(z*.19+x*.05)>.35),.8,1.7)}
// corals, sea fans and sponges
const coralAt=[];for(const g of spots(touch?13:18,-8,-2.4,18,92,9,(x,z)=>Math.sin(x*.21)+Math.cos(z*.19+x*.05)<.6))for(let i=0,n=touch?8:13;i<n;i++){const a=i*2.4,q=.75*Math.sqrt(i)+rnd()*.4,x=g.x+Math.cos(a)*q,z=g.z+Math.sin(a)*q,y=ground(x,z);if(y<-2&&!things.some(t=>Math.hypot(t.x-x,t.z-z)<1))coralAt.push({x,y,z})}
{const dome=(R,c,m)=>{const g=new THREE.SphereGeometry(R,touch?22:34,touch?14:20,0,6.2832,0,1.9),p=g.attributes.position,v=new V3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).normalize();const w=Math.sin(v.x*17+Math.sin(v.z*9)*2.2)*Math.sin(v.z*15+Math.sin(v.x*8+v.y*7)*2.2);v.multiplyScalar(R*(1+.045*w));p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return[g,c,m]},brain=soft([dome(.42,'#a08a56',at(0,.1,0,0,0,0,1,.78,1)),dome(.24,'#8b8a5c',at(.46,.05,.16))]),horn=soft(Array.from({length:9},(_,i)=>{const a=i*2.4,e=[Math.cos(a)*.26,.36+.09*(i%3),Math.sin(a)*.26];return[...bone([0,0,0],e,.045,.03,'#b8894f'),...bone(e,[e[0]*1.5,e[1]+.17,e[2]*1.1],.03,.014,'#d3b078'),...bone(e,[e[0]*1.05,e[1]+.2,e[2]*1.6],.028,.013,'#d3b078')]}).flat()),
 fanG=(()=>{const P=[];const go=(x,y,a,l,d)=>{const X=x+Math.sin(a)*l,Y=y+Math.cos(a)*l;P.push(...bone([x,y,0],[X,Y,0],.006+.003*d,.005+.002*d,d%2?'#8d5a8f':'#7a4a80'));if(d)for(const q of[-.42,0,.42])go(X,Y,a+q,l*.74,d-1)};go(0,0,0,.24,3);return soft(P)})(),
 tube=soft(Array.from({length:6},(_,i)=>turned([[.02,0],[.055,.03],[.06,.3+.07*(i%3)],[.045,.31+.07*(i%3)],[.03,.12]],i%2?'#c9a040':'#b98a3a',at(Math.cos(i*1.05)*.09*(i?1:0),0,Math.sin(i*1.05)*.09*(i?1:0),Math.sin(i*1.05)*.16,0,-Math.cos(i*1.05)*.16)))),part=k=>coralAt.filter((_,i)=>i%4===k);
 inSea(brain,plain,part(0),.7,1.9,.1);inSea(horn,plain,part(1),.7,1.5);inSea(fanG,sway('.03'),part(2),.8,1.4);inSea(tube,plain,part(3),.8,1.5)}
// long-spined urchins: look, but do not touch
const urchins=spots(16,-6,-1.5,14,85,3.5);{const P=[egg(0,.06,0,.055,.05,.055,'#1c1720')];for(let i=0;i<46;i++){const y=1-1.5*(i+.5)/46,q=Math.sqrt(1-y*y),a=i*2.4;P.push([cyl(.0012,.004,.2,4),'#2a2230',new THREE.Matrix4().compose(new V3(Math.cos(a)*q*.12,.06+y*.12,Math.sin(a)*q*.12),new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),new V3(Math.cos(a)*q,y,Math.sin(a)*q)),new V3(1,1,1))])}inSea(soft(P),plain,urchins,1.1,1.6,0)}
// schools of fish, and one old turtle
const schools=[['robin',9],['jack',9],['parrot',3],['lionfish',1],['ballyhoo',7]].map(([k,n],i)=>{const c=coralAt.filter(p=>p.y<-2.8&&Math.hypot(p.x-SX,p.z-SZ)<75)[i*3]||coralAt[i],m=new THREE.InstancedMesh(LOOK[k],plain,n);m.frustumCulled=false;near.add(m);reef.push(m);return{k,n,c,m,x:c.x,z:c.z,push:[0,0]}});
const turtle=(()=>{const g=new THREE.Group(),shell=new THREE.Mesh(soft([egg(0,0,0,.3,.11,.38,'#8f7146'),egg(0,.035,0,.27,.105,.35,'#b08c54'),...Array.from({length:9},(_,i)=>egg(((i%3)-1)*.14,.115-.03*Math.abs((i%3)-1)-.012*Math.abs((i/3|0)-1),((i/3|0)-1)*.17,.06,.022,.075,i%2?'#6e5432':'#d0a75c')),egg(0,-.035,0,.26,.07,.34,'#cbb98a'),egg(0,.02,.47,.07,.062,.095,'#b5a672'),egg(0,.0,.555,.03,.03,.035,'#5f5233'),...both(q=>egg(q*.052,.045,.5,.013,.013,.013,'#111')&&[egg(q*.052,.045,.5,.013,.013,.013,'#111'),egg(q*.2,-.01,-.36,.09,.016,.06,'#a89a68')])]),plain),f=both(q=>{const m=new THREE.Mesh(soft([egg(q*.2,0,-.05,.24,.018,.085,'#a89a68',0,0)]),plain);m.position.set(q*.22,0,.2);m.userData.q=q;return[m]});g.add(shell,...f);g.visible=false;near.add(g);const c=coralAt.filter(p=>p.y<-3.5&&Math.hypot(p.x-SX,p.z-SZ)<70)[2]||coralAt[0];return{g,f,c,x:c.x,z:c.z,y:-2}})();
const seaT={type:'plan',plan:()=>['Swim beside the turtle',()=>{G.did.turtle=1;say('A hawksbill turtle, older than your grandparents. She breathes air, just like you, but one breath can last her more than half an hour.',9)}]};
// bubbles from your mouth, and tiny drifting specks
const bubbles=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(90*3),3)),new THREE.PointsMaterial({color:'#dff6fa',map:(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),q=g.createRadialGradient(32,32,2,32,32,30);q.addColorStop(0,'rgba(255,255,255,.12)');q.addColorStop(.72,'rgba(255,255,255,.22)');q.addColorStop(.88,'rgba(255,255,255,.95)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);g.fillStyle='#fff';g.beginPath();g.arc(23,22,5,0,7);g.fill();return new THREE.CanvasTexture(c)})(),size:.032,transparent:true,opacity:.75,depthWrite:false}));bubbles.frustumCulled=false;bubbles.visible=false;near.add(bubbles);
let seaOn=false,deep=.22,breath=100,swim=false,swimMix=0,under=false,spike=0,farSeen=null;
const TOP=.22;
const shown_=c=>{const k=renderer.toneMappingExposure/.6,R=c.x*k,G_=c.y*k,B=c.z*k,q=v=>(v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081),a=q(.59719*R+.35458*G_+.04823*B),b=q(.076*R+.90834*G_+.01566*B),d=q(.0284*R+.13383*G_+.83777*B),g=v=>clamp(v,0,1);return[g(1.60475*a-.53108*b-.07367*d),g(-.10208*a+1.10813*b-.00605*d),g(-.00327*a-.07276*b+1.07602*d)]};
const swimStep=(dt,f)=>{const h=stand(G.x,G.z),was=swim;swim=!G.top&&!G.aboard&&h<(swim?-1.0:-1.15);swimMix=clamp(swimMix+(swim?dt:-dt)*3,0,1);spike-=dt;
 if(!swim){deep=TOP;breath=Math.min(100,breath+dt*45)}else{
  if(!was){scrape(900,.5,.4);if(!G.did.swim){G.did.swim=1;later.push([padOn||touch?'You can swim! Look down and push forward to dive. Look up to rise, or let go and you will float.':'You can swim! Look down and swim forward to dive. Look up to rise, or hold Space.',8])}}
  let v=0;if(deep<TOP-.05||G.pitch<-.28)v=Math.sin(G.pitch)*f*2.6;if(keys.Space)v+=1.7;else if(Math.abs(f)<.1&&deep<TOP)v+=.4;deep=clamp(deep+v*dt,h+.42,TOP);
  if(deep<-.1){breath-=dt*100/(G.lungs>0?76:38);if(breath<30&&breath+dt*3>=30)say('Your chest feels tight. Swim up for air!',3);
   if(breath<=0){breath=18;deep=TOP;G.hp=Math.max(12,G.hp-18);scrape(1200,.8,.5);say('You burst through the surface, gasping. That was too close!',5);vitals()}
   if(Craft.held()==='lit'){Craft.remove('lit');gain('torch');Craft.choose('torch');scrape(3000,.4,.3);say('Pssst! The sea puts out your torch.',4)}}
  else{if(breath<70&&breath>0&&under)scrape(1500,.3,.3);breath=Math.min(100,breath+dt*45)}
  if(spike<=0)for(const u of urchins)if(Math.hypot(u.x-G.x,u.z-G.z)<.62&&deep<u.y+.95){spike=2.5;G.hp=Math.max(12,G.hp-6);G.sting=35;tick(140,.2,.3,'sawtooth');vitals();say(G.did.urchin?'Ouch! Urchin spines.':'Ouch! A long-spined urchin. It means no harm: it keeps the coral clean of weeds. Aloe gel cools the sting.',7);G.did.urchin=1;break}}
 const e=$('v-air');e.hidden=breath>99.5;if(!e.hidden){e.querySelector('i').style.width=breath+'%';e.className=breath<30?'low':'';e.setAttribute('aria-label','Breath: '+Math.round(breath)+' out of 100')}};
const seaStep=(dt,el)=>{const T=U.time.value,on=(swimMix>0||!!G.aboard)&&!G.top,now=on&&cam.position.y<-.015;U.swim.value=on?Math.max(swimMix,G.aboard?.7:0):0;U.under.value=now?1:0;
 if(now!==under){under=now;scrape(now?500:1700,.5,.4);if(now){farSeen=far.children.filter(c=>c!==sky&&c.visible);farSeen.forEach(c=>c.visible=false)}else if(farSeen){farSeen.forEach(c=>c.visible=true);farSeen=null}if(!now){near.fog.near=60;near.fog.far=1500}}
 if(on!==seaOn){seaOn=on;seaThings.forEach(t=>t.m.layers.set(on?0:5))}
 for(const m of reef)m.visible=on;turtle.g.visible=on;bubbles.visible=now;if(!on)return;
 if(now){const lit=(1-.93*U.night.value)*(.55+.45*ease(-4,20,el))*(1+.055*cam.position.y);U.water.value.set(.022,.17,.205).multiplyScalar(Math.max(.05,lit));if(U.dusk.value)U.water.value.lerp(tmp.set(.06,.12,.14).multiplyScalar(lit),U.dusk.value*.5);near.fog.color.setRGB(...shown_(U.water.value));near.fog.near=2;near.fog.far=25;
  sun.color.multiply(C('#a5dcdc'));sun.intensity*=.8;fill.color.setRGB(.35,.75,.8);fill.intensity*=.85;
  const p=bubbles.geometry.attributes.position;for(let i=0;i<90;i++){if(i<24){const a=(T*.5+i/24)%1,puffs=Math.sin(T*1.1)>.1||i%3===0;p.setXYZ(i,cam.position.x-Math.sin(G.yaw)*.9+Math.cos(G.yaw)*.28*(i%2?1:-1)+Math.sin(i*7+a*9)*.08,puffs?cam.position.y-.55+a*1.8:-50,cam.position.z-Math.cos(G.yaw)*.9-Math.sin(G.yaw)*.28*(i%2?1:-1)+Math.cos(i*5+a*8)*.08)}else{const w=(k,c)=>c+((((i*k+T*.05)%9)+9-((c%9)+9)%9)%9)-4.5;p.setXYZ(i,w(1.37,cam.position.x),w(.83,cam.position.y),w(2.11,cam.position.z))}}p.needsUpdate=true}
 for(const s of schools){s.x=s.c.x+Math.sin(T*.11+s.n)*5;s.z=s.c.z+Math.cos(T*.13+s.n*2)*5;const base=Math.max(ground(s.x,s.z)+.7,Math.min(-.7,s.k==='ballyhoo'?-.5:s.c.y+1.3)),dx=s.x-G.x,dz=s.z-G.z,d=Math.hypot(dx,dz,base-deep)||1,want=d<3.2?(3.2-d)*1.3:0;s.push[0]+=((dx/d)*want-s.push[0])*Math.min(1,dt*3);s.push[1]+=((dz/d)*want-s.push[1])*Math.min(1,dt*3);
  const hx=Math.cos(T*.11+s.n)*.55,hz=-Math.sin(T*.13+s.n*2)*.65,yaw=Math.atan2(hx,hz);for(let i=0;i<s.n;i++){const a=i*2.4,q=s.n>1?.35+.2*(i%4):0;s.m.setMatrixAt(i,at(s.x+s.push[0]+Math.cos(a)*q*1.5+Math.sin(T*.9+i)*.12,base+Math.sin(a*1.7)*.3+Math.sin(T*.7+i*2)*.07,s.z+s.push[1]+Math.sin(a)*q*1.5,0,yaw+Math.sin(T*7+i*1.9)*.13,0,s.k==='parrot'?1.9:1.55))}s.m.instanceMatrix.needsUpdate=true}
 {const t=turtle,a=T*.075,x=t.c.x+Math.sin(a)*8,z=t.c.z+Math.cos(a)*8;t.x=x;t.z=z;t.y=Math.max(ground(x,z)+.5,-1.9+Math.sin(T*.2)*.6);t.g.position.set(x,t.y,z);t.g.rotation.set(-Math.cos(T*.2)*.1,Math.atan2(Math.cos(a),-Math.sin(a)),Math.sin(T*.5)*.06);t.f.forEach(m=>{const k=Math.sin(T*1.7);m.rotation.set(0,m.userData.q*(.35+k*.25),m.userData.q*k*.5)})}};
const blowConch=()=>{[196,196,233].forEach((f,i)=>setTimeout(()=>{tick(f*1.35,1.5,.22,'sawtooth');tick(f*.68,1.5,.2)},i*(i>1?650:600)));const f=G.friend;if(f?.food&&!f.top&&!G.top){f.to=[G.x,G.z];f.pickAt=25;still=0;say('A deep, round note rolls along the coast. Iola knows that call. She is on her way.',6)}else say('A deep, round note rolls along the coast. A conch shell can be heard from very far away.',6)};
// ---------- slingshot, and fruit that hangs out of reach ----------
// ---------- a small island beyond the current ----------
let cayRocks;const CAY={x:-190,z:-122,r:17},onCay=()=>Math.hypot(G.x-CAY.x,G.z-CAY.z)<34;
{const p=landG.attributes.position,px=depthTex.image.data;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*CELL-HALF,z=j*CELL-HALF,d=Math.hypot(x-CAY.x,(z-CAY.z)*1.25);if(d>46)continue;const q=j*N+i,a=Math.atan2(z-CAY.z,x-CAY.x),y=3.3-d*d/(88+16*Math.sin(a*3+1)+9*Math.sin(a*5));if(y*100>H[q]){H[q]=Math.round(y*100);p.setY(q,y);px[q*4]=clamp(128+y*14,0,255)}}p.needsUpdate=true;landG.computeVertexNormals();depthTex.needsUpdate=true}
const caySpot=(a,d)=>{const x=CAY.x+Math.cos(a)*d,z=CAY.z+Math.sin(a)*d/1.25;return{x,z,y:ground(x,z)}};
LOOK.seagrape=soft([...Array.from({length:9},(_,i)=>egg(Math.cos(i*2.4)*.035,.03+.02*(i%4),Math.sin(i*2.4)*.035,.024,.024,.024,i%2?'#7d3f66':'#92507a')),egg(.06,.09,0,.05,.004,.045,'#6f9a46',0,.3)]);
{const bush=crown([[0,.55,0,.8],[.8,.42,.2,.6],[-.7,.4,-.3,.6],[-.1,.4,.75,.55]],170*LEAFY,.42,.2,'#3a5a2a','#93a958',5),B=[[.4,5],[1.7,7.5],[2.9,4],[4.1,8],[5.3,6.5]].map(q=>caySpot(...q));crowd(bush,sway('.008',1),B.map((p,i)=>at(p.x,p.y-.05,p.z,0,i*1.9,0,1.1+.35*chance(i,40))));
 B.forEach(p=>solid.push([p.x,p.z,.7]));const rocks=[[.1,12],[1.1,13],[2.3,12.5],[3.5,13.5],[4.7,13],[5.7,10.5],[2.6,9]].map(q=>caySpot(...q));cayRocks=crowd(boulderG('#625d5a'),stoneMat,rocks.map((p,i)=>at(p.x,p.y+.1,p.z,i,i*2,i*3,.6+.5*chance(i,41),.5+.3*chance(i,42),.6+.4*chance(i,43))));rocks.forEach(p=>solid.push([p.x,p.z,.8]));
 for(let i=0;i<7;i++){const b=B[i%5],a=i*2.2,x=b.x+Math.cos(a)*1.5,z=b.z+Math.sin(a)*1.5,m=new THREE.Mesh(LOOK.seagrape,plain),y=ground(x,z);m.position.set(x,y,z);m.scale.setScalar(1.6);m.castShadow=true;near.add(m);things.push({type:'thing',k:'seagrape',m,x,y,z,hx:x,hz:z,i:things.length})}}
// brown noddies, the birds that fishers in the Grenadines trust to find fish
const noddySit=soft([egg(0,.12,0,.055,.06,.12,'#4a3a30'),egg(0,.19,.09,.035,.036,.042,'#5a483c'),egg(0,.215,.095,.028,.018,.034,'#c9c0b4'),...bone([0,.185,.125],[0,.175,.195],.008,.002,'#1d1a1a'),egg(0,.12,-.16,.03,.012,.1,'#3a2d26'),...both(q=>[egg(q*.05,.13,-.02,.014,.045,.12,'#3f3129'),egg(q*.03,.195,.115,.006,.006,.006,'#111'),...bone([q*.02,.07,0],[q*.02,0,.01],.006,.006,'#2a2220')])]),
 noddyFly=soft([egg(0,0,0,.045,.045,.15,'#4a3a30'),egg(0,.015,.14,.032,.032,.042,'#5a483c'),egg(0,.035,.145,.026,.016,.034,'#c9c0b4'),...bone([0,.01,.175],[0,0,.245],.007,.002,'#1d1a1a'),egg(0,0,-.2,.035,.01,.1,'#3a2d26')]),
 wingG=q=>soft([[(()=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.06,q*.22,.02,.07,0,0,-.07, q*.22,.02,.07,q*.2,.01,-.06,0,0,-.07, q*.22,.02,.07,q*.5,0,-.08,q*.2,.01,-.06],3));g.computeVertexNormals();return g})(),'#40322a']]);
const boatMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),noddies=[[2.6,9],[.1,12],[4.7,13]].map((q,id)=>{const p=caySpot(...q),g=new THREE.Group(),sit=new THREE.Mesh(noddySit,ashMat),fly=new THREE.Group(),ray=new THREE.Raycaster(new V3(p.x,p.y+6,p.z),new V3(0,-1,0)),y=(ray.intersectObject(cayRocks)[0]?.point.y??p.y+.6)-.01;fly.add(new THREE.Mesh(noddyFly,plain));const w=both(s=>{const m=new THREE.Mesh(wingG(s),boatMat);m.userData.q=s;return[m]});fly.add(...w);g.add(sit,fly);sit.scale.setScalar(2.2);fly.scale.setScalar(2.4);fly.visible=false;near.add(g);sit.castShadow=true;return{id,g,sit,fly,w,home:[p.x,y,p.z],x:p.x,z:p.z,p:[p.x,y,p.z]}});
const flies=n=>G.noddies.includes(n.id);
// every day the big fish gather in a different place
const shoalAt=()=>{for(let i=0;i<60;i++){const a=2.6+chance(G.day*7+i,50)*1.9,r=130+chance(G.day*7+i,51)*95,x=SX+Math.cos(a)*r,z=SZ+Math.sin(a)*r;if(Math.abs(x)<255&&Math.abs(z)<255&&ground(x,z)<-9.5&&Math.hypot(x-CAY.x,z-CAY.z)>55)return[x,z]}return[-150,-190]};
let shoalDay=0,shoal=[-150,-190];
const noddyPlan=n=>()=>has('wrap')?['Lay on a warm wrap',()=>{Craft.remove('wrap');const first=!G.noddies.length;G.noddies.push(n.id);burst(n.p[0],n.p[1]+.2,n.p[2],ASH);[740,880,740].forEach((f,i)=>setTimeout(()=>tick(f,.12,.12,'sawtooth'),i*130));say(first?`A brown noddy shakes off the ash, shouts at you, and flies off ${way(...shoal)}. Island fishers trust this bird above all others. Where noddies circle, big fish are feeding.`:'Another noddy joins the others over the sea. A bigger flock is easier to see from far away.',10);save()}]:['Look closer',()=>say('Sea birds, frozen on their rock with their beaks open. A warm wrap would free one.',7)];
// ---------- the canoe ----------
const HULL=2.15,hull=(w,open,deck)=>{const M=26,K=9,P=[],Q=[],a=t=>Math.pow(Math.max(0,1-Math.pow(Math.abs(t),2.6)),.6),rim=t=>.34+.2*t*t*t*t,pt=(t,th,k)=>{const A=a(t)*k,R=rim(t),d=k<1?R-.07:R+.2*Math.min(1,a(t)*1.3);return[w*A*Math.sin(th),R-d*Math.cos(th)*(k<1?Math.min(1,a(t)*1.2):1),t*HULL*(k<1?.88:1)]},quad=(L,a,b,c,d)=>L.push(...a,...b,...c,...b,...d,...c);
 for(let i=0;i<M;i++){const t=-1+2*i/M,u=-1+2*(i+1)/M;for(let j=0;j<K;j++){const h=-1.571+3.1416*j/K,v=-1.571+3.1416*(j+1)/K;quad(P,pt(t,h,1),pt(u,h,1),pt(t,v,1),pt(u,v,1));if(open)quad(Q,pt(t,h,.86),pt(t,v,.86),pt(u,h,.86),pt(u,v,.86))}
  if(open)for(const s of[-1.571,1.571])quad(P,pt(t,s,1),pt(u,s,1),pt(t,s,.86),pt(u,s,.86));else quad(P,pt(t,-1.571,1),pt(t,1.571,1),pt(u,-1.571,1),pt(u,1.571,1))}
 const mk=(L,c)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(L,3));g.computeVertexNormals();return[g,c]};return[mk(P,deck||'#9a6a3f'),...(open?[mk(Q,'#5d4630')]:[])]};
const BOAT=[soft([[cyl(.36,.4,4.3,14),'#6f523a',at(0,.12,0,1.5708)],...[-1,1].map(q=>[cyl(q>0?.345:.385,q>0?.345:.385,.01,14),'#c99a66',at(0,.12,q*2.155,1.5708)])]),soft(hull(.36,0)),soft([...hull(.36,0),egg(0,.345,0,.23,.02,1.5,'#1c1816')]),soft(hull(.37,1)),soft(hull(.55,1)),
 soft([...hull(.55,1,'#8a5f3a'),...[-1.05,.35].map(z=>[new THREE.BoxGeometry(.9,.035,.24),'#b98350',at(0,.27,z)])])];
LOOK.canoelog=BOAT[0];LOOK.paddle=soft([[cyl(.014,.016,1.0,8),'#a5713f',at(0,.25,0)],egg(0,.95,0,.09,.27,.014,'#b98350'),egg(0,-.26,0,.05,.018,.018,'#a5713f')]);LOOK.sap=bowlOf('#f4f1e2');LOOK.steak=soft([egg(0,.03,0,.1,.03,.08,'#c98a4e'),egg(0,.045,0,.075,.022,.058,'#ecc793')]);
{const F={mahi:{L:.33,H:.085,w:.042,back:'#2f8f86',side:'#c9bd4a',belly:'#e9e2b0',fins:'#2f6f9a',dots:[[.2,-.1,.007,'#2f8f86'],[0,.1,.007,'#2f8f86'],[-.2,-.05,.006,'#2f8f86'],[.35,-.35,.006,'#2f8f86'],[-.4,.1,.006,'#2f8f86']],more:[egg(0,.03,.24,.036,.075,.07,'#4fa07c'),fin([[0,.06,.27],[0,.15,.2],[0,.14,-.05],[0,.05,-.26]],'#2f6f9a')]},
 tuna:{L:.27,H:.09,w:.062,back:'#22344c',side:'#a9b6bf',belly:'#e4e8e8',fins:'#2c3b4c',more:[...both(q=>[egg(q*.052,.03,.02,.008,.009,.17,'#c2a24a')]),...[0,1,2,3,4].flatMap(i=>[fin([[0,.045-.007*i,-.12-.03*i],[0,.075-.008*i,-.145-.03*i],[0,.04-.007*i,-.14-.03*i]],'#d8b23c')])]}};
 for(const k in F)LOOK[k]=soft(fishShape(F[k]).map(p=>[p[0],p[1],(p[2]?p[2].clone():new THREE.Matrix4()).premultiply(at(0,F[k].H,0))]))}
const boatM=new THREE.Mesh(BOAT[0],boatMat);boatM.visible=false;boatM.castShadow=boatM.receiveShadow=true;near.add(boatM);
const jumpers=[0,1,2,3].map(i=>{const m=new THREE.Mesh(i%2?LOOK.tuna:LOOK.mahi,plain);m.scale.setScalar(2);m.visible=false;near.add(m);return m}),trail=new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.4).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#e8f4f4',map:puff,transparent:true,opacity:0,depthWrite:false}));trail.renderOrder=3;trail.visible=false;near.add(trail);
const oar=new THREE.Group();{const p=new THREE.Mesh(LOOK.paddle,plain);p.rotation.x=Math.PI;const h=new THREE.Mesh(soft([egg(0,.22,0,.055,.05,.06,'#7a4a30'),egg(0,-.12,0,.055,.05,.06,'#7a4a30')]),plain);oar.add(p,h);oar.visible=false;boatM.add(oar)}
let strokeT=0,landSeen=0;
const nearSea=(x,z)=>{for(let d=2;d<16;d+=1.5)for(let a=0;a<6.3;a+=.4)if(ground(x+Math.cos(a)*d,z+Math.sin(a)*d)<-.75)return[x+Math.cos(a)*d,z+Math.sin(a)*d];return null};
const boatOff=()=>{const b=G.boat;if(b&&!G.aboard&&!G.top){const dx=Math.sin(b.yaw),dz=Math.cos(b.yaw),t=clamp((G.x-b.x)*dx+(G.z-b.z)*dz,-1.9,1.9),px=b.x+dx*t,pz=b.z+dz*t,d=Math.hypot(G.x-px,G.z-pz);if(d<.8&&d>0&&(!swim||deep>-.7)){const x=px+(G.x-px)/d*.8,z=pz+(G.z-pz)/d*.8;if(!solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2]+.3)){G.x=x;G.z=z}}}};
const boatPlan=()=>{const b=G.boat,left=n=>` (${n-b.n} left)`,work=(n,next,snd)=>{b.n++;swing=1;burst(b.x,ground(b.x,b.z)+.6,b.z,b.s===2?'#2a2422':'#d9b382');scrape(snd,.12,.5);if(b.n>=n){b.s++;b.n=0;say(next,9);[440,554,659].forEach((f,i)=>setTimeout(()=>tick(f,.25,.12,'sine'),i*100))}save()},tool=(k,no)=>Craft.held()===k||Craft.choose(k)||(say(no,6),false),wearOut=k=>{if(Craft.wear())later.push([`Your ${ITEMS[k].name.toLowerCase()} shatters. You will have to make a new one.`,5])};
 if(b.s===0)return['Shape the canoe'+left(6),()=>{if(tool('axe','You need an axe to shape the log.')){wearOut('axe');work(6,'A bow, a stern and a smooth belly. Now the inside. Cutting it all out would take weeks, but fire can help. Bring a lit torch.',650)}}];
 if(b.s===1)return['Burn out the middle',()=>{if(tool('lit','Bring a lit torch. Charred wood is soft and easy to scrape away.')){burst(b.x,ground(b.x,b.z)+.7,b.z,'#ff9440');scrape(2600,.9,.5);b.s=2;b.n=0;say('The flames eat into the wood, and you stop them before they reach the sides. Now scrape out the black char with a sharp flake.',9);save()}}];
 if(b.s===2)return['Scrape out the char'+left(5),()=>{if(tool('flake','You need a sharp flake to scrape with.'))work(5,'Hollow at last, but too narrow to sit in. Builders here open the sides with water and hot stones. You need three stones, a shell of sea water, and your fire burning.',2200)}];
 if(b.s===3)return['Open it with steam',()=>{if(!G.lit)return say('You need a burning campfire to heat the stones.');if(has('stone')<3||!has('sea'))return say(`You need three stones and a shell of sea water. You have ${has('stone')} stone${has('stone')===1?'':'s'}${has('sea')?' and the sea water':' and no sea water yet'}.`,6);Craft.remove('stone',3);Craft.remove('sea');gain('shell');b.s=4;b.n=0;scrape(3600,1.4,.5);burst(b.x,ground(b.x,b.z)+.7,b.z,'#eef4f4');say('Hisss! Hot, wet wood bends without breaking, and the sides slowly open. Now seal it. Breadfruit trees bleed a sticky white sap: hold a sharp flake and carry a shell.',11);save()}];
 if(b.s===4)return['Seal it with sap',()=>{if(!has('sap'))return say('You need breadfruit sap. Hold a sharp flake, find a tree with breadfruit on it, and carry an empty shell.',7);Craft.remove('sap');gain('shell');b.s=5;scrape(500,.7,.4);G.did.canoe=1;[392,494,587,784].forEach((f,i)=>setTimeout(()=>tick(f,.4,.14,'sine'),i*130));say('The sap dries like rubber and closes every crack. Your canoe is ready! '+(has('paddle')?'Climb in.':'Now make a paddle: two sticks and a log, at the workbench.'),9);save()}];
 return[swim?'Climb into the canoe':'Get into the canoe',()=>{if(!has('paddle'))return say('You need a paddle: two sticks and a log, one below the other, at the workbench.',6);const w=ground(b.x,b.z)<-.55?[b.x,b.z]:nearSea(b.x,b.z);if(!w)return say('The water is too far away.');if(w[0]!==b.x){b.yaw=Math.atan2(-(w[0]-b.x),-(w[1]-b.z));G.yaw=b.yaw;[b.x,b.z]=w}b.v=0;G.aboard=1;swim=false;deep=TOP;breath=Math.max(breath,60);Craft.choose('paddle');takeSeat();scrape(900,.7,.4);if(!G.did.paddled){G.did.paddled=1;say('It floats! Push forward to paddle, and the canoe turns to where you look. The strong current cannot stop you now.',9);if(G.friend?.food)later.push(['Iola waves from the sand. “Go! I will keep the fire burning.”',6])}save()}]};
const takeSeat=()=>{const b=G.boat;G.x=b.x+Math.sin(b.yaw)*.6;G.z=b.z+Math.cos(b.yaw)*.6};
const shoreNear=()=>{const b=G.boat;for(let d=1;d<8;d+=.7)for(let i=0;i<16;i++){const a=G.yaw+(i%2?1:-1)*Math.ceil(i/2)*.393,x=b.x-Math.sin(a)*d,z=b.z-Math.cos(a)*d;if(ground(x,z)>.1&&!solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2]+.4))return[x,z]}return null};
const leavePlan=()=>{const s=landSeen;return[s?'Step onto the beach':'Slip into the water',()=>{const b=G.boat,q=shoreNear();G.aboard=0;b.v=0;if(q)[G.x,G.z]=q;else{G.x=b.x+Math.cos(G.yaw)*1.5;G.z=b.z-Math.sin(G.yaw)*1.5;deep=TOP}scrape(1100,.5,.4);save()}]};
const rowStep=(dt,f,s)=>{const b=G.boat,T=U.time.value,turn=-s*.95*dt;b.v??=0;b.yaw+=turn;G.yaw+=turn;if(f>.1){const w=Math.atan2(Math.sin(G.yaw-b.yaw),Math.cos(G.yaw-b.yaw));b.yaw+=clamp(w,-1,1)*Math.min(1,dt*1.1)}
 const fast=keys.ShiftLeft||keys.ShiftRight||((joy||padMove)&&f>.96);b.v+=((f>0?f*(fast?6.4:4.8):f*2)-b.v)*Math.min(1,dt*(Math.abs(f)>.05?.9:.5));const x=b.x-Math.sin(b.yaw)*b.v*dt,z=b.z-Math.cos(b.yaw)*b.v*dt,e=b.v>=0?1:-1,bx=x-Math.sin(b.yaw)*1.7*e,bz=z-Math.cos(b.yaw)*1.7*e;
 if(Math.abs(x)>284||Math.abs(z)>284){b.v=0;say('Nothing but open sea ahead, and the canoe is small. Better to turn back.',4)}else if(ground(x,z)>-.3||ground(bx,bz)>-.12){if(Math.abs(b.v)>1)scrape(400,.3,.4);b.v=0}else{b.x=x;b.z=z}
 if(Math.abs(f)>.1&&(strokeT-=dt)<=0){strokeT=fast?.95:1.25;scrape(1500,.35,.22)}takeSeat();landSeen=!!shoreNear();if(!G.did.cay&&Math.hypot(b.x-CAY.x,b.z-CAY.z)<60){G.did.cay=1;say('A little island, far from the beach. Something is sitting on the rocks.',7)}};
const boatStep=(dt,el)=>{const b=G.boat,T=U.time.value;if(shoalDay!==G.day){shoalDay=G.day;shoal=shoalAt()}
 boatM.visible=!!b;if(b){if(boatM.geometry!==BOAT[b.s])boatM.geometry=BOAT[b.s];const sn=Math.sin(b.yaw),cs=Math.cos(b.yaw),h=ground(b.x,b.z),lap=calm?0:1,float=.05+lap*(Math.sin(T*1.3)*.03+Math.sin(T*.8+1)*.02),afloat=h+.2<float,bow=ground(b.x-sn*1.6,b.z-cs*1.6),aft=ground(b.x+sn*1.6,b.z+cs*1.6);boatM.position.set(b.x,afloat?float:h+.2,b.z);boatM.rotation.set(afloat?lap*Math.sin(T*1.1)*.018:Math.atan2(Math.max(bow,-.3)-Math.max(aft,-.3),3.2),b.yaw,afloat?lap*Math.sin(T*.9+2)*.03:0,'YXZ');
  const v=G.aboard?b.v||0:0;trail.visible=v>.8;if(trail.visible){trail.position.set(b.x+sn*2.9,.03,b.z+cs*2.9);trail.rotation.y=b.yaw;trail.material.opacity=Math.min(.4,v*.07)*(1-.8*U.night.value)}
  const rowing=G.aboard&&G.mode==='play'&&Craft.held()==='paddle';oar.visible=!!rowing;if(rowing){hand.visible=false;const k=Math.min(1,Math.abs(v)/1.5),c=T*5.1;oar.position.set(.56,.72+.09*k*Math.cos(c),-.75-.22*k*Math.sin(c));oar.rotation.set(-.35+.5*k*Math.sin(c),0,.13)}}else oar.visible=false;
 const day=el>-3,D=Math.hypot(shoal[0]-G.x,shoal[1]-G.z);jumpers.forEach((m,i)=>{const p=(T*.33+i*.27)%1,q=Math.floor(T*.33+i*.27)*4+i;m.visible=day&&D<130&&p<.28;if(m.visible){const u=p/.28,a=chance(q,60)*6.28,r=chance(q,61)*11,y=chance(q,62)*6.28;m.position.set(shoal[0]+Math.cos(a)*r+Math.sin(y)*(u-.5)*2.4,-.35+Math.sin(u*3.14)*1.25,shoal[1]+Math.sin(a)*r+Math.cos(y)*(u-.5)*2.4);m.rotation.set((u-.5)*2.2,y,0,'YXZ')}});
 for(const n of noddies){const up=flies(n)&&day;n.sit.material=flies(n)?plain:ashMat;let tx=n.home[0],ty=n.home[1],tz=n.home[2];if(up){const a=T*.55+n.id*2.1,R=6+2*n.id;tx=shoal[0]+Math.cos(a)*R;tz=shoal[1]+Math.sin(a)*R;ty=7+n.id*1.5+Math.sin(T*.7+n.id)*2.2}
  const p=n.p,dx=tx-p[0],dy=ty-p[1],dz=tz-p[2],d=Math.hypot(dx,dy,dz),v=Math.min(d,(d>14?13:6)*dt);if(d>.02){if(Math.hypot(dx,dz)>.05)n.g.rotation.y=Math.atan2(dx,dz);p[0]+=dx/d*v;p[1]+=dy/d*v+(d>14&&p[1]<9?dt*3:0);p[2]+=dz/d*v}const air=up||d>.3;n.sit.visible=!air;n.fly.visible=air;n.g.position.set(...p);if(air)n.w.forEach(m=>m.rotation.z=m.userData.q*(Math.sin(T*(d>14?13:9)+n.id)*.55+.1))}};
const sapPlan=()=>['Collect sticky sap',()=>{if(!has('shell'))return say('White sap drips from the bark. Carry an empty shell to catch it.');Craft.remove('shell');gain('sap');scrape(1400,.4,.3);say('One small cut, and the tree bleeds white sap, thick as glue. The tree will close the cut by itself.',7)}],isBread=t=>t.kind==='tree'&&t.i%3===0&&t.m.elements[5]>1;
// ---------- fireflies and headlight beetles ----------
const flyLogG=soft([[cyl(.17,.21,1.7,10),'#5d4636',at(0,.13,0,0,0,1.5708)],[cyl(.165,.165,.01,10),'#a98560',at(-.855,.13,0,0,0,1.5708)],[cyl(.2,.2,.01,10),'#a98560',at(.855,.13,0,0,0,1.5708)],...bone([.3,.2,0],[.48,.5,.12],.05,.025,'#5d4636'),egg(-.35,.29,.02,.3,.045,.12,'#5f7d3a'),egg(.55,.31,-.03,.2,.04,.11,'#6b8a42'),egg(-.1,.1,.19,.35,.08,.05,'#5f7d3a')]),
 flyBugG=soft([0,1,2,3,4,5,6,7,8,9].flatMap(i=>{const x=-.68+i*.145,z=.09*Math.sin(i*2.7),y=.315+(i%3?.015:0),a=i*1.9,q=(f,s)=>[x+Math.sin(a)*f+Math.cos(a)*s,z+Math.cos(a)*f-Math.sin(a)*s],h=q(.045,0),l=q(-.045,0);return[egg(x,y,z,.022,.016,.048,'#3a2c22',0,a),egg(h[0],y,h[1],.02,.013,.016,'#d98a3a',0,a),egg(l[0],y-.003,l[1],.016,.012,.018,'#e8e29a',0,a)]})),
 glades=[],bulky=[];for(const m of crowds){m.geometry.computeBoundingBox();const b=m.geometry.boundingBox;if(b.max.y>.45&&b.max.x>.45&&m.count<600)for(let i=0;i<m.count;i++){const e=m.instanceMatrix.array,k=i*16;bulky.push([e[k+12],e[k+14],b.max.x*Math.hypot(e[k],e[k+2])])}}
for(let i=0;i<6000&&glades.length<3;i++){const a=chance(i,70)*6.283,d=20+chance(i,71)*55,x=SX+Math.cos(a)*d,z=SZ+Math.sin(a)*d,y=ground(x,z);if(y<2.9||y>16||Math.abs(ground(x+1,z)-y)>.22||Math.abs(ground(x,z+1)-y)>.22||Math.hypot(x-spring.x,z-spring.z)<9||glades.some(g=>Math.hypot(g.x-x,g.z-z)<26)||solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+1.7)||things.some(t=>Math.hypot(t.x-x,t.z-z)<1.1)||bulky.some(p=>Math.hypot(p[0]-x,p[1]-z)<Math.min(p[2],2)+1.3)||targets.filter(t=>Math.hypot(t.x-x,t.z-z)<9).length<3)continue;
 const id=glades.length,g=new THREE.Group(),log=new THREE.Mesh(flyLogG,plain),bugs=new THREE.Mesh(flyBugG,ashMat);g.add(log,bugs);g.position.set(x,y,z);g.rotation.set(Math.atan2(ground(x,z+.6)-ground(x,z-.6),1.2)*0,chance(i,72)*6.28,0);log.castShadow=log.receiveShadow=bugs.castShadow=true;near.add(g);const so=[x,z,.55];solid.push(so);glades.push({id,x,y,z,g,bugs,so})}
const FLY=80,BEET=5,MATES=11,flyN=glades.length*(FLY+BEET*2)+MATES,flyP=new Float32Array(flyN*3),flyC=new Float32Array(flyN*3),flyG=new THREE.BufferGeometry();flyG.setAttribute('position',new THREE.BufferAttribute(flyP,3));flyG.setAttribute('color',new THREE.BufferAttribute(flyC,3));
const flyDot=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.13,'rgba(255,255,255,1)');g.addColorStop(.24,'rgba(255,255,255,.3)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})(),
 flyPts=new THREE.Points(flyG,new THREE.PointsMaterial({size:.42,map:flyDot,vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,toneMapped:false}));flyPts.frustumCulled=false;flyPts.renderOrder=6;flyPts.visible=false;near.add(flyPts);
const hasFlies=g=>G.flies.includes(g.id),darkOut=()=>G.t>.86&&G.t<1.44;
const showGlades=()=>{for(const g of glades){const busy=[...G.build.map(b=>[b.c[0]*2.4,0,b.c[1]*2.4]),...G.benches,...G.beds,...G.torches,...(G.camp?[G.camp]:[])].some(b=>Math.hypot(b[0]-g.x,b[2]-g.z)<1.9);g.busy=busy;g.so[2]=busy?-9:.55;g.g.visible=!busy}};
// the answer game: count the flashes, then give the same number back with your own light
let TALK=null,spark=0,shine=0,flyFact=0;
const chirp=q=>tick(q,.09,.08,'sine');
const startTalk=g=>{if(!has('lit')&&!has('lantern'))return say('They are talking with light! To answer, you need a light of your own: a lantern or a burning torch.',7);if(Craft.held()!=='lit'&&Craft.held()!=='lantern')Craft.choose(has('lantern')?'lantern':'lit');openWork('Watch. Count their flashes.','<button id="puff"><kbd data-p="A">Space</kbd>Flash your light</button><button data-x="1" style="flex:0 0 auto;min-height:60px"><kbd data-p="B">Esc</kbd>Stop</button>');$('wb').hidden=true;G.mode='talk';TALK={g,round:0,n:2+Math.floor(Math.random()*2),phase:'show',t:-.9,mine:0,seen:0}};
const stopTalk=msg=>{closeWork();TALK=null;G.mode='play';holding=false;vitals();save();lock();if(msg)say(msg,10)};
const tapTalk=()=>{const k=TALK;if(!k)return;if(k.phase!=='answer'){if(k.phase==='show')$('wt').textContent='Wait until they finish.';return}k.mine++;k.t=0;spark=1;chirp(520);$('wt').textContent='You: '+'● '.repeat(Math.min(k.mine,9))};
const talkStep=dt=>{const k=TALK;if(!k)return;k.t+=dt;const yw=Math.atan2(-(k.g.x-G.x),-(k.g.z-G.z));G.yaw+=Math.atan2(Math.sin(yw-G.yaw),Math.cos(yw-G.yaw))*Math.min(1,dt*2.5);G.pitch+=(-.02-G.pitch)*Math.min(1,dt*2.5);
 if(k.phase==='show'){const i=Math.floor(k.t/.62);if(k.t>=0&&i<k.n&&i>=k.seen){k.seen=i+1;shine=1;chirp(880)}if(k.t>k.n*.62+.5){k.phase='answer';k.t=0;k.mine=0;$('wt').textContent='Your turn. Flash the same number back.'}}
 else if(k.phase==='answer'){if(k.mine?k.t>1.25:k.t>9){if(k.mine===k.n){k.round++;k.phase='yes';k.t=0;shine=1.6;[660,880,1109].forEach((f,i)=>setTimeout(()=>chirp(f),i*90));$('wt').textContent=k.round===3?'They understand you!':`Yes! They come closer. (${k.round} of 3)`}else{k.phase='no';k.t=0;$('wt').textContent=k.mine?`They flashed ${k.n}, you flashed ${k.mine}. Watch again.`:'Watch again.'}}}
 else if(k.t>1.7){if(k.round===3){const first=!G.did.talk;G.glow=1;G.did.talk=1;return stopTalk(first?'Fireflies drift around you like small stars. They will light your way until dawn, but their light is cold, so stay warm. Light can be a language… just like those three beats.':'The fireflies come along again. They will light your way until dawn.')}const last=k.n;if(k.phase==='yes')do k.n=2+Math.floor(Math.random()*(2+k.round));while(k.n===last);k.phase='show';k.t=-.7;k.seen=0;$('wt').textContent='Watch. Count their flashes.'}};
const FACTS=['Each flash is a message. A male flies and flashes, and a female in the grass answers him. Every kind of firefly has its own rhythm.','Their light is cold. A flame wastes most of its energy as heat, but a firefly turns nearly all of it into light.','The two green lamps that never blink are headlight beetles. Long ago, people of the Caribbean carried them to light their way.','They need dark nights, damp ground and old logs. Leave those alone and there will always be fireflies.'];
const gladePlan=g=>()=>{if(!hasFlies(g))return has('wrap')?['Lay on a warm wrap',()=>{Craft.remove('wrap');const first=!G.flies.length;G.flies.push(g.id);burst(g.x,g.y+.4,g.z,ASH);[1319,1568,2093].forEach((f,i)=>setTimeout(()=>chirp(f),i*110));say(darkOut()?'The ash falls away and a spark rises, then ten, then more than you can count. Fireflies!':first?'Ten tiny beetles shake off the ash and crawl under the bark. They look like nothing special. Come back when it is dark.':'More beetles wake and hide under the bark. Another dark corner will shine tonight.',9);save()}]:['Look closer',()=>say('Small beetles of stone, asleep on a mossy log. One warm wrap would wake them all.',7)];
 if(darkOut()&&!G.glow)return['Answer the flashes',()=>startTalk(g)];return darkOut()?['Watch the fireflies',()=>say(FACTS[flyFact++%FACTS.length],9)]:['Look under the bark',()=>say('The fireflies sleep here all day. They wake when the sky goes dark.',6)]};
const flyStep=(dt,el)=>{const T=U.time.value,night=clamp((-el-2)/5,0,1);shine=Math.max(0,shine-dt*3.4);spark=Math.max(0,spark-dt*4.5);
 if(G.glow&&!darkOut()&&G.mode==='play'){G.glow=0;say('The sky turns pale. The fireflies blink once more and fly home to sleep.',7)}
 for(const g of glades){const f=hasFlies(g),far_=Math.hypot(g.x-G.x,g.z-G.z);g.g.visible=!g.busy&&far_<55;g.bugs.material=f?plain:ashMat;g.bugs.visible=far_<25&&(!f||night<.3);if(!G.did.fly&&!g.busy&&G.mode==='play'&&!f&&Math.hypot(g.x-G.x,g.z-G.z)<5){G.did.fly=1;later.push(['Something small sits on that old log. Ten little beetles, all turned to stone.',6])}}
 flyPts.visible=night>0&&!under&&(G.flies.length>0||!!G.glow);if(!flyPts.visible)return;let i=0;const put=(x,y,z,cr,cg,cb,b)=>{flyP[i*3]=x;flyP[i*3+1]=y;flyP[i*3+2]=z;flyC[i*3]=cr*b;flyC[i*3+1]=cg*b;flyC[i*3+2]=cb*b;i++};
 for(const g of glades){const on=hasFlies(g)&&!g.busy&&Math.hypot(g.x-G.x,g.z-G.z)<130?night:0,mine=TALK&&TALK.g===g,near_=mine?TALK.round:0;
  for(let j=0;j<FLY;j++){if(!on){put(0,-99,0,0,0,0,0);continue}const a=chance(j,73+g.id)*6.283+T*.05*(j%2?1:-1),R=(1+chance(j,76)*9)*(1-near_*.16),h=.35+chance(j,77)*2.4,x=g.x+Math.cos(a)*R+Math.sin(T*.5+j)*.5,z=g.z+Math.sin(a)*R+Math.cos(T*.43+j*2)*.5,ph=(T/(3.4+chance(j,78)*2.6)+chance(j,79))%1,own=ph<.2?Math.sin(ph/.2*Math.PI):0,b=mine&&TALK.phase!=='answer'?Math.max(shine>.05?Math.min(1,shine):0,TALK.phase==='yes'?own:0):mine?0:own;
   put(x,ground(x,z)+h+Math.sin(T*.9+j*1.7)*.15+(own>0?own*.12:0),z,1,.86,.22,on*(b+.015))}
  for(let j=0;j<BEET;j++){if(!on){put(0,-99,0,0,0,0,0);put(0,-99,0,0,0,0,0);continue}const a=chance(j,81+g.id)*6.283+T*.11*(j%2?1:-1),R=2.5+chance(j,84)*5,x=g.x+Math.cos(a)*R,z=g.z+Math.sin(a)*R,y=ground(x,z)+.25+(.5+.5*Math.sin(T*.3+j*2))*1.1,dx=Math.cos(a)*.05,dz=Math.sin(a)*.05;put(x+dx,y,z+dz,.35,1,.42,on*.8);put(x-dx,y,z-dz,.35,1,.42,on*.8)}}
 for(let j=0;j<MATES;j++){if(!G.glow){put(0,-99,0,0,0,0,0);continue}const a=G.yaw+Math.PI+(j/(MATES-1)-.5)*2.1+Math.sin(T*.4+j*2)*.2,R=1.9+chance(j,86)*1.6,x=cam.position.x+Math.sin(a)*R,z=cam.position.z+Math.cos(a)*R,b=.35+.65*Math.max(0,Math.sin(T*1.3+j*2.4));put(x,cam.position.y-.45+chance(j,87)*1.15+Math.sin(T*.8+j)*.12,z,1,.86,.25,night*b*.8)}
 flyPts.material.size=.42+(TALK?.22*Math.min(1,shine):0);flyG.attributes.position.needsUpdate=flyG.attributes.color.needsUpdate=true};
// ---------- dasheen patches and whistling frogs ----------
const dashLeaf=(x,y,z,ry,tilt,sc,col)=>{const g=new THREE.BufferGeometry(),P=[],O=[[0,-.02,.12],[.1,.0,.2],[.2,-.02,.17],[.24,-.05,.03],[.2,-.06,-.14],[.11,-.08,-.31],[0,-.12,-.46]],R=[...O,...O.slice(1,-1).reverse().map(p=>[-p[0],p[1],p[2]])];for(let i=0;i<R.length;i++)P.push(0,.03,0,...R[i],...R[(i+1)%R.length]);g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return[g,col,at(x,y,z,tilt,ry,0,sc)]},
 stalk_=(x,h,z,r0,r1,col)=>{const L=Math.hypot(x,h,z),q=new THREE.Quaternion().setFromUnitVectors(new V3(0,1,0),new V3(x/L,h/L,z/L));return[new THREE.CylinderGeometry(r1,r0,L,5,1,true),col,new THREE.Matrix4().compose(new V3(x/2,h/2,z/2),q,new V3(1,1,1))]},
 dashG=join([0,1,2,3,4,5].flatMap(i=>{const a=i*1.05,h=.42+.13*(i%3),R=.2+.09*(i%2),x=Math.sin(a)*R,z=Math.cos(a)*R;return[stalk_(x,h,z,.018,.01,'#6f8f4a'),dashLeaf(x,h,z,a+Math.PI,.35,.95-.1*(i%3),i%2?'#3f7a36':'#569148')]})),
 throneG=join([stalk_(.02,.86,0,.024,.014,'#6f8f4a'),dashLeaf(.02,.86,0,.4,.08,1.35,'#6aa857')]),
 frogG=soft([egg(0,.035,0,.042,.032,.06,'#8a6a48'),egg(0,.022,.01,.036,.022,.05,'#c9b58c'),egg(0,.048,.05,.032,.022,.032,'#94734e'),...both(q=>[egg(q*.022,.068,.056,.0125,.0125,.0125,'#c98a35'),egg(q*.026,.069,.06,.0075,.009,.0085,'#0e0c0a'),egg(q*.029,.052,.05,.006,.006,.024,'#4a3525'),egg(q*.018,.064,-.01,.005,.004,.045,'#d8c39a'),...bone([q*.035,.03,-.035],[q*.068,.035,-.005],.014,.011,'#8a6a48'),...bone([q*.068,.035,-.005],[q*.055,.006,-.05],.01,.007,'#7d5f40'),...bone([q*.03,.025,.035],[q*.048,.005,.06],.009,.006,'#8a6a48'),...[-.5,0,.5].flatMap(o=>[...bone([q*.048,.004,.06],[q*(.05+o*.022),.003,.085],.003,.0025,'#8a6a48'),egg(q*(.05+o*.022),.003,.087,.0055,.003,.0055,'#c9b58c'),...bone([q*.055,.004,-.05],[q*(.062+o*.024),.003,-.02],.0032,.0025,'#7d5f40'),egg(q*(.062+o*.024),.003,-.018,.0055,.003,.0055,'#c9b58c')])])]),
 throatG=soft([egg(0,0,0,.021,.019,.018,'#e2d3ab')]);
const newFrog=()=>{const g=new THREE.Group(),b=new THREE.Mesh(frogG,plain),t=new THREE.Mesh(throatG,plain);t.position.set(0,.028,.066);g.add(b,t);g.scale.setScalar(1.9);g.body=b;g.throat=t;return g};
LOOK.dasheen=soft([stalk_(0,.16,0,.009,.006,'#6f8f4a'),dashLeaf(0,.16,0,0,1.1,.62,'#569148'),dashLeaf(0,.16,0,Math.PI,-1.1+3.1416,.62,'#4a8540')]);LOOK.greens=soft([egg(0,.03,0,.09,.03,.075,'#3c6328'),egg(.03,.05,.01,.05,.02,.045,'#527d38'),egg(-.035,.048,-.01,.045,.02,.04,'#466f30')]);LOOK.callaloo=bowlOf('#4f7a32');
const patches=[];{const ok=(x,z,y)=>y>2.6&&y<17&&Math.abs(ground(x+1,z)-y)<.4&&Math.abs(ground(x,z+1)-y)<.4&&!patches.some(p=>Math.hypot(p.x-x,p.z-z)<20)&&!glades.some(p=>Math.hypot(p.x-x,p.z-z)<8)&&!solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+1.3)&&!bulky.some(p=>Math.hypot(p[0]-x,p[1]-z)<Math.min(p[2],2)+1);
 for(let i=0;i<6000&&patches.length<4;i++){const near_=i<300&&!patches.length,a=chance(i,90)*6.283,d=near_?4+chance(i,91)*7:14+chance(i,91)*52,x=(near_?spring.x:SX)+Math.cos(a)*d,z=(near_?spring.z:SZ)+Math.sin(a)*d,y=ground(x,z);if((i<300&&patches.length)||!ok(x,z,y))continue;patches.push({id:patches.length,x,y,z})}
 const l=[];for(const p of patches){const g=new THREE.Group(),fr=newFrog();fr.position.set(.03,.888,-.02);fr.rotation.y=chance(p.id,92)*6.28;g.add(new THREE.Mesh(throneG,boatMat),fr);g.position.set(p.x,p.y,p.z);near.add(g);g.children[0].castShadow=true;p.g=g;p.fr=fr;p.t=chance(p.id,93)*3;for(let j=0;j<5;j++){const a=j*1.257+p.id,d=.7+.4*chance(p.id*5+j,94),x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;l.push({x,z,y:ground(x,z)})}
  for(let j=0;j<2;j++){const a=p.id*2+j*2.9+.6,x=p.x+Math.cos(a)*1.75,z=p.z+Math.sin(a)*1.75,y=ground(x,z),m=new THREE.Mesh(LOOK.dasheen,boatMat);m.position.set(x,y,z);m.scale.setScalar(2);m.rotation.y=a;m.castShadow=true;near.add(m);things.push({type:'thing',k:'dasheen',m,x,y,z,hx:x,hz:z,i:things.length})}}
 const ms=l.map((p,i)=>at(p.x,p.y-.02,p.z,0,i*1.7,0,.72+.28*chance(i,95)));plants.push({l,ms,m:crowd(dashG,boatMat,ms),wide:.4})}
const frogUp=p=>G.frogs.includes(p.id),solo=new THREE.Group(),soloFrog=newFrog(),ringA=new THREE.Mesh(new THREE.RingGeometry(.88,1,44),new THREE.MeshBasicMaterial({color:'#fff2b8',transparent:true,opacity:0,depthTest:false,depthWrite:false,fog:false})),ringB=ringA.clone();ringB.material=ringA.material.clone();
soloFrog.position.set(.03,.888,-.02);soloFrog.body.material=soloFrog.throat.material=new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#3a3020'});solo.add(new THREE.Mesh(throneG,boatMat),soloFrog);solo.visible=false;near.add(solo);for(const m of[ringA,ringB]){m.renderOrder=9;m.visible=false;near.add(m)}
// a whistle that comes from a real direction: quieter far away, and to the left or right ear
const whistle=(x,z,loud,pitch=1)=>{if(!ac)return;const dx=x-G.x,dz=z-G.z,d=Math.max(.5,Math.hypot(dx,dz)),side=(dx*Math.cos(G.yaw)-dz*Math.sin(G.yaw))/d,back=(-dx*Math.sin(G.yaw)-dz*Math.cos(G.yaw))/d<0?.6:1,v=loud*back*Math.pow(clamp(1-d/65,0,1),2),t=ac.currentTime;if(v<.002)return;const p=ac.createStereoPanner?.(),o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(1950*pitch,t);o.frequency.setValueAtTime(1990*pitch,t+.1);o.frequency.setValueAtTime(3050*pitch,t+.14);o.frequency.exponentialRampToValueAtTime(3500*pitch,t+.34);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.7,t+.02);g.gain.setValueAtTime(v*.7,t+.09);g.gain.linearRampToValueAtTime(0,t+.12);g.gain.setValueAtTime(0,t+.14);g.gain.linearRampToValueAtTime(v,t+.18);g.gain.setValueAtTime(v,t+.28);g.gain.linearRampToValueAtTime(0,t+.37);o.connect(g);if(p){p.pan.value=clamp(side*.95,-1,1);g.connect(p).connect(master)}else g.connect(master);o.start(t);o.stop(t+.4)};
let singer=null,singT=1,hush=0,ringT=9,frogP=null,songN=0;
const singerSpot=()=>{const c=G.camp||[SX,0,SZ];for(let i=0;i<400;i++){const a=chance(G.day*17+i,96)*6.283,d=20+chance(G.day*17+i,97)*26,x=c[0]+Math.cos(a)*d,z=c[2]+Math.sin(a)*d,y=ground(x,z);if(y>2.4&&y<20&&!FL.has(kk(cellOf(x),cellOf(z)))&&!solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2]+.8)&&!bulky.some(p=>Math.hypot(p[0]-x,p[1]-z)<Math.min(p[2],2)+.5)&&[...G.benches,...G.beds,...G.torches].every(b=>Math.hypot(b[0]-x,b[2]-z)>1.5))return{x,y,z,day:G.day}}return null};
const SONGS=['Such a big voice from a frog no longer than your thumb! Only the males whistle, and each one is saying: this leaf is mine.','These frogs never were tadpoles. A tiny, finished frog climbs straight out of the egg, so they need no pond, only damp leaves.','A frog drinks through its skin. That is why they sing loudest after rain, when the air is wet.','You sit still and just listen. One frog, then ten, then the whole hillside.'];
const frogPlan=p=>()=>{if(!frogUp(p))return has('wrap')?['Lay on a warm wrap',()=>{Craft.remove('wrap');const first=!G.frogs.length;G.frogs.push(p.id);burst(p.x,p.y+.6,p.z,ASH);p.t=.5;whistle(p.x,p.z,.3);say(first?'The ash cracks, and two golden eyes blink at you. A whistling frog! It looks around, then slips under a leaf. Listen for it when it is dark.':'Another frog blinks, stretches one leg at a time, and slips under a leaf.',9);save()}]:['Look closer',()=>say('A frog of stone, no longer than your thumb, holding on to a big leaf. A warm wrap would free it.',7)];
 return darkOut()?['Watch the frog',()=>say('It hunts from leaf to leaf. The insects that chew holes in the dasheen do not last long here.',7)]:['Look under the leaves',()=>say('A damp, cool place. The frog sleeps here until dark.',5)]};
const singerPlan=()=>['Listen to the frog',()=>{const first=!G.did.song,new_=G.sung!==G.day;G.did.song=1;G.sung=G.day;hush=0;singT=.4;if(new_)G.hp=Math.min(100,G.hp+15);vitals();say((first?'Found you! ':'')+SONGS[songN++%SONGS.length]+(new_&&!first?' You feel rested.':''),10);save()}];
const frogStep=dt=>{const T=U.time.value,v=frogP?Math.hypot(G.x-frogP[0],G.z-frogP[1])/dt:0;frogP=[G.x,G.z];const dark=darkOut();hush=Math.max(0,hush-dt);ringT+=dt;
 for(const p of patches){const up=frogUp(p),d=Math.hypot(p.x-G.x,p.z-G.z),busy=[-1,0,1].some(i=>[-1,0,1].some(j=>FL.has(kk(cellOf(p.x+i*.7),cellOf(p.z+j*.7)))));p.busy=busy;p.g.visible=!busy&&d<60;p.fr.visible=d<16&&(!up||dark);p.fr.body.material=p.fr.throat.material=up?plain:ashMat;
  if(up&&dark&&!busy&&G.mode==='play'&&d<16&&hush<=0&&(p.t-=dt)<0){p.t=2.4+chance(p.id,98)*2;p.sing=.4;whistle(p.x,p.z,.07,.93+.05*p.id)}p.sing=Math.max(0,(p.sing||0)-dt);p.fr.throat.scale.setScalar(1+(p.sing>0?.8*Math.sin(p.sing/.4*3.14):0));
  if(!G.did.frogs&&!up&&!busy&&G.mode==='play'&&d<4.5){G.did.frogs=1;later.push(['Dasheen, with leaves as wide as your chest. On the biggest leaf sits a frog, turned to stone.',7])}}
 if(!dark||!G.frogs.length||G.top){singer=null}else if(!singer||singer.day!==G.day){singer=singerSpot();singT=2}
 const s=singer;solo.visible=!!s;let ro=0;if(s){solo.position.set(s.x,s.y-.02,s.z);const d=Math.hypot(s.x-G.x,s.z-G.z);solo.visible=d<60;soloFrog.visible=d<18;soloFrog.rotation.y=Math.atan2(G.x-s.x,G.z-s.z);
  if(G.mode==='play'&&d<12&&v>5.2&&v<20&&hush<=0&&G.sung!==G.day){hush=5;say('The whistling stops. Frogs feel heavy feet. Walk, do not run.',5)}
  if(hush<=0&&(G.mode==='play'||G.mode==='fish')&&(singT-=dt)<=0){singT=d<4?1.5:2.1;ringT=0;whistle(s.x,s.z,.34);if(!G.did.heard&&G.mode==='play'){G.did.heard=1;later.push([`Listen… a clear whistle in the dark, ${way(s.x,s.z)}. Follow it. It grows louder as you come closer.`,9])}}
  soloFrog.throat.scale.setScalar(1+(ringT<.4?.9*Math.sin(ringT/.4*3.14):0));ro=ringT<1.1&&G.mode==='play'&&d<48?1-ringT/1.1:0;if(ro>0)[ringA,ringB].forEach((m,i)=>{const u=Math.max(0,ringT-i*.17);m.position.set(s.x,s.y+1.0,s.z);m.quaternion.copy(cam.quaternion);m.scale.setScalar((.2+u*1.15)*(.5+d*.085));m.material.opacity=u>0?.75*ro:0})}
 ringA.visible=ringB.visible=ro>0};
// ---------- hidden things from the old world, one in each part of the island ----------
const relicParts={
 pan:['Steelpan','A steelpan! The skin is rusted, but one note still rings. Someone on this island made music with it.',[[cyl(.3,.27,.2,18),'#7c8790'],[new THREE.SphereGeometry(.29,16,6,0,6.3,0,.95),'#aab4ba',at(0,-.1,0,0,0,0,1,.5,1)],[new THREE.TorusGeometry(.3,.018,6,24),'#c9d1d4',at(0,.1,0,1.57)]]],
 ball:['Cricket ball','A cricket ball, hard as stone. You can still feel the seam. Somebody hit this one a very long way.',[[new THREE.SphereGeometry(.09,14,10),'#8c2f28'],[new THREE.TorusGeometry(.09,.008,6,20),'#e8dcc4',at(0,0,0,.4)]]],
 bell:['School bell','A brass hand bell. You lift it, and it rings. For a second you expect to hear children running.',[[new THREE.LatheGeometry([[.13,0],[.11,.05],[.075,.12],[.05,.17],[0,.19]].map(p=>new THREE.Vector2(...p)),16),'#c79a3a'],[cyl(.022,.026,.16),'#5d3f25',at(0,.26,0)]]],
 radio:['Pocket radio','A small radio. No battery lasts three thousand years, but you turn the dial anyway.',[[new THREE.BoxGeometry(.26,.16,.07),'#3f5a66'],[cyl(.055,.055,.01,14),'#22292c',at(-.06,0,.037,1.57)],[cyl(.02,.02,.02,10),'#d8d2c4',at(.08,.03,.04,1.57)],[cyl(.005,.005,.3,5),'#c4c8c8',at(.11,.2,0,0,0,-.3)]]],
 sign:['Ferry sign','A ferry sign with an arrow. One name is still readable: BEQUIA. So there were boats, once.',[[new THREE.BoxGeometry(.6,.26,.03),'#2f6f93'],[new THREE.BoxGeometry(.3,.04,.035),'#f1ead8',at(-.04,-.05,0)],[new THREE.ConeGeometry(.06,.1,3),'#f1ead8',at(.17,-.05,0,0,0,-1.57)],[new THREE.BoxGeometry(.4,.05,.035),'#f1ead8',at(0,.06,0)]]],
 key:['House key','A key on a ring. Whatever door it opened is dust, but someone kept it in their pocket until the end.',[[new THREE.TorusGeometry(.055,.016,6,16),'#b8a05a',at(-.1,0,0)],[new THREE.BoxGeometry(.2,.024,.016),'#b8a05a',at(.05,0,0)],[new THREE.BoxGeometry(.024,.06,.016),'#b8a05a',at(.13,-.03,0)],[new THREE.BoxGeometry(.024,.045,.016),'#b8a05a',at(.09,-.025,0)]]],
 bottle:['Glass bottle','A glass bottle, worn smooth and cloudy. Glass is only melted sand, and it outlived every house here.',[[cyl(.06,.06,.2,12),'#5f9a7c'],[cyl(.022,.055,.07,12),'#6fae8c',at(0,.135,0)],[cyl(.022,.022,.06,10),'#6fae8c',at(0,.2,0)]]],
 mug:['Enamel cup','A white enamel cup with a blue rim, full of ash. Your grandmother had one just like it.',[[cyl(.07,.06,.12,14),'#efece2'],[new THREE.TorusGeometry(.07,.008,6,18),'#2f5f93',at(0,.06,0,1.57)],[new THREE.TorusGeometry(.035,.009,6,12),'#efece2',at(.085,0,0)]]]};
const relics=Object.entries(relicParts).map(([id,[name,text,parts]],n)=>{let best=null;for(let i=0;i<500&&!best;i++){const a=n/8*6.283+(chance(i+n*600,111)-.5)*.75,r=30+62*((n*3%8)/8)+24*chance(i+n*600,112),x=SX+Math.cos(a)*r,z=SZ+Math.sin(a)*r,y=ground(x,z);if(y>1.2&&y<34&&Math.abs(x)<HALF-10&&Math.abs(z)<HALF-10&&Math.abs(ground(x+1,z)-y)<.55&&Math.abs(ground(x,z+1)-y)<.55&&!solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+1.2)&&!bulky.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+.8)&&!things.some(t=>Math.hypot(t.x-x,t.z-z)<2.5))best={x,y,z}}
 if(!best)for(let i=0;i<4000&&!best;i++){const a=chance(i+n*4000,113)*6.283,r=22+88*chance(i+n*4000,114),x=SX+Math.cos(a)*r,z=SZ+Math.sin(a)*r,y=ground(x,z);if(y>1.2&&y<34&&!solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+1.2))best={x,y,z}}
 const m=new THREE.Mesh(join(parts),plain);m.position.set(best.x,best.y+.07,best.z);m.rotation.set(.35,n*1.7,.3);m.scale.setScalar(1.25);m.castShadow=true;near.add(m);return{id,name,text,m,...best}});
const showRelics=()=>relics.forEach(r=>r.m.visible=!G.finds.includes(r.id));
const findRelic=r=>{G.finds.push(r.id);r.m.visible=false;swing=1;burst(r.x,r.y+.2,r.z,'#a39b94');[523,659,880].forEach((f,i)=>setTimeout(()=>tick(f,.5,.12,'sine'),i*130));wakeHud(5);say(`${r.text} (${G.finds.length} of ${relics.length})`,10);if(G.finds.length===relics.length)later.push(['That was the last one. Eight small things, and a whole island of people behind them. You will tell their story.',9]);save()};
let glintT=0;const relicStep=dt=>{const r=relics.find(r=>r.m.visible&&Math.hypot(r.x-G.x,r.z-G.z)<13);star.visible=!!r&&G.mode==='play';if(!r)return;glintT+=dt;const u=Math.max(0,Math.sin(glintT*2.6));star.position.set(r.x,r.y+.3,r.z);star.material.opacity=u*u*.95;star.scale.setScalar(.16+.3*u);if(!G.did.relic&&Math.hypot(r.x-G.x,r.z-G.z)<11){G.did.relic=1;later.push(['Something glints on the ground close by. It does not look like it grew here.',6])}};
const star=new THREE.Sprite(new THREE.SpriteMaterial({map:puff,color:'#fff6d0',transparent:true,depthWrite:false,opacity:0,blending:THREE.AdditiveBlending}));star.visible=false;near.add(star);
const fruits=[];for(const t of targets){const tall=t.m.elements[5];if(t.kind==='palm')for(const a of[.4,2.5,4.6])fruits.push({k:'coconut',t,p:new V3(.84+Math.cos(a)*.4,6.32,Math.sin(a)*.4)});
 else if(t.kind==='tree'&&t.i%3===0&&tall>1)for(const p of[[1.35,2.7,.35],[.35,2.62,1.45],[-1.2,2.68,.75],[-1.1,2.7,-.85]])fruits.push({k:'bread',t,p:new V3(...p)})}
fruits.forEach((f,i)=>{f.id=i;f.p.applyMatrix4(f.t.m)});
const orb=(x,y,z,c)=>[new THREE.SphereGeometry(1,9,6),c,at(0,0,0,0,0,0,x,y,z)];
const fruitM={coconut:crowd(soft([orb(.16,.2,.16,'#b98a3c')]),plain,fruits.filter(f=>f.k==='coconut').map(f=>at(f.p.x,f.p.y,f.p.z)),false),bread:crowd(soft([orb(.19,.22,.19,'#9cb04a'),[cyl(.014,.014,.26,4),'#5d4a38',at(0,.3,0)]]),plain,fruits.filter(f=>f.k==='bread').map(f=>at(f.p.x,f.p.y,f.p.z)),false)};
{const n={coconut:0,bread:0};for(const f of fruits)f.n=n[f.k]++}
const hangs=f=>f.t.hp>0&&!G.picked.includes(f.id);
let fruitSeen='',bent=0,pullT=0,pulling=false,flight=null;const falling=[],loose=[];
const showFruit=()=>{const k=G.day+'/'+G.felled.length+'/'+G.picked.length;if(k===fruitSeen)return;fruitSeen=k;for(const f of fruits){const o=hangs(f)?1:0;fruitM[f.k].setMatrixAt(f.n,at(f.p.x,f.p.y,f.p.z,0,f.id,0,o))}for(const m of Object.values(fruitM))m.instanceMatrix.needsUpdate=true};
const addLoose=(k,x,z,n=1,d)=>{const y=stand(x,z),m=new THREE.Mesh(LOOK[k],plain);m.position.set(x,y,z);m.rotation.y=x*7;m.scale.setScalar(({bench:.4,chest:.5,campfire:.6,wall:.22,window:.22,door:.22,floor:.22,roof:.2,bed:.35,canoelog:.3,torch:1.35})[k]||1.35);m.castShadow=true;near.add(m);loose.push({type:'thing',k,m,x,y,z,n,d,loose:1})};
// put things down in front of you. The same kind close by joins the pile
const dropIt=(k,n=1,d)=>{const pile=!ITEMS[k].tool&&loose.find(l=>l.k===k&&Math.hypot(l.x-G.x,l.z-G.z)<2.4);if(pile){pile.n+=n;return}let best=[G.x,G.z];for(let i=0;i<14;i++){const a=G.yaw+(i%2?1:-1)*Math.ceil(i/2)*.32,x=G.x-Math.sin(a)*1.35,z=G.z-Math.cos(a)*1.35;if(solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2]+.12)||loose.some(l=>Math.hypot(l.x-x,l.z-z)<.4)||Math.abs(stand(x,z)-stand(G.x,G.z))>.9)continue;best=[x,z];break}addLoose(k,...best,n,d);meadow.again()};
const showLoose=()=>{meadow.again();fruitSeen='';for(const l of loose.concat(falling))near.remove(l.m);loose.length=falling.length=0;for(const l of G.loose)addLoose(...l)};
const pebbleM=new THREE.Mesh(LOOK.stone&&soft([egg(0,0,0,.035,.03,.035,'#4c4745')]),plain);pebbleM.visible=false;near.add(pebbleM);
const arc=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array(26*3),3)),new THREE.PointsMaterial({color:'#fff',size:5,sizeAttenuation:false,transparent:true,opacity:.85,depthWrite:false,map:bubbles.material.map}));arc.frustumCulled=false;arc.visible=false;near.add(arc);
// follow the pebble step by step until it meets something. The dots you see and the real shot use the same sums
const flyPath=power=>{const pts=[],d=new V3(-Math.sin(G.yaw)*Math.cos(G.pitch),Math.sin(G.pitch),-Math.cos(G.yaw)*Math.cos(G.pitch)),p=cam.position.clone().addScaledVector(d,.5),v=d.clone().multiplyScalar(32*power),close=fruits.filter(f=>hangs(f)&&Math.hypot(f.p.x-G.x,f.p.z-G.z)<60),block=[];
 p.y-=.06;solid.forEach((q,i)=>{if(q[2]>0&&Math.hypot(q[0]-G.x,q[1]-G.z)<60)block.push(q)});const alive=[];if(G.friend)alive.push([G.friend.x,ground(G.friend.x,G.friend.z)+.9,G.friend.z,.95]);for(const l of lizards)if(l.g.visible)alive.push([l.x,l.g.position.y,l.z,.4]);for(const t of things)if(t.k==='crab'&&t.m.visible)alive.push([t.x,t.y+.1,t.z,.35]);for(const n of nests)if(standing(n)&&n.live)alive.push([n.x,n.y,n.z,.3]);
 const R=touch||padOn?.5:.38;for(let i=0;i<220;i++){v.y-=9.8*.02;p.addScaledVector(v,.02);pts.push(p.clone());
  for(const f of close)if(p.distanceToSquared(f.p)<R*R)return{pts,what:'fruit',f};
  for(const a of alive)if(Math.hypot(p.x-a[0],p.y-a[1],p.z-a[2])<a[3])return{pts,what:'alive'};
  const g=ground(p.x,p.z);if(p.y<Math.max(g,0))return{pts,what:g<0?'sea':'ground'};
  for(const q of block)if(Math.hypot(p.x-q[0],p.z-q[1])<Math.min(q[2],1.6)*.8&&p.y<ground(q[0],q[1])+(q[2]<.5?2.6:q[2]))return{pts,what:'hard'}}
 return{pts,what:'far'}};
const power=()=>.4+.6*ease(0,.75,pullT);
const startPull=()=>{if(pulling||G.mode!=='play')return;if(swim)return say('You need both feet on the ground for this.');if(!has('pebble'))return say(has('stone')?'You need pebbles. Put one stone in the crafting grid to break it up.':'You need pebbles. Find a stone and break it up in the crafting grid.',5);pulling=true;pullT=0;scrape(420,.25,.2)};
const letGo=()=>{if(!pulling)return;pulling=false;arc.visible=false;if(G.mode!=='play'||Craft.held()!=='sling')return;if(pullT<.14)return say('Hold to pull back, then let go.');const F=flyPath(power());if(F.what==='alive')return say('You lower the slingshot. Never at a living thing.');
 Craft.remove('pebble');flight={...F,t:0};tick(190,.12,.3,'triangle');scrape(2400,.12,.25);if(Craft.wear())later.push(['Your slingshot snaps. Two sticks for the arms, one for the handle, and a cord will make another.',6])};
const slingStep=dt=>{showFruit();const held=Craft.held()==='sling';if(pulling&&(!held||G.mode!=='play'||swim)){pulling=false;arc.visible=false}if(pulling)pullT+=dt;bent+=((pulling?power():0)-bent)*Math.min(1,dt*(pulling?12:26));
 if(pulling){const F=flyPath(power()),p=arc.geometry.attributes.position,q=F.pts.length;for(let i=0;i<26;i++){const e=F.pts[Math.min(q-1,Math.round((i+3)/28*(q-1)))];const k=Math.pow(1-i/25,2);p.setXYZ(i,e.x+Math.cos(G.yaw)*.22*k,e.y-.2*k,e.z-Math.sin(G.yaw)*.22*k)}p.needsUpdate=true;arc.visible=true;arc.material.color.set(F.what==='fruit'?'#ffd34d':F.what==='alive'?'#ff6a55':'#ffffff')}
 band.visible=held&&hand.visible;if(band.visible){const z=.015+bent*.2;[-1,1].forEach((q,i)=>{const a=tmp.set(q*(.075-bent*.018),.245,0),b=new V3(0,.225-bent*.03,z),m=band.children[i];m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(1,a.distanceTo(b),1);m.quaternion.setFromUnitVectors(new V3(0,1,0),b.sub(a).normalize())});band.children[2].position.set(0,.225-bent*.03,z);band.children[2].visible=has('pebble')}
 if(bent>.01){hand.position.x+=(.13-hand.position.x)*bent*.75;hand.position.y+=.05*bent}
 if(flight){const f=flight,i=Math.floor((f.t+=dt)/.02);pebbleM.visible=true;if(i<f.pts.length)pebbleM.position.copy(f.pts[i]);else{flight=null;pebbleM.visible=false;const e=f.pts[f.pts.length-1];
  if(f.what==='fruit'&&hangs(f.f))knock(f.f);else if(f.what==='hard'){tick(720,.06,.25,'square');burst(e.x,e.y,e.z,'#8a858c')}else if(f.what==='sea')scrape(1300,.3,.3);else if(f.what==='ground')scrape(700,.08,.2)}}
 for(let i=falling.length-1;i>=0;i--){const f=falling[i];f.v-=9.8*dt;f.m.position.y+=f.v*dt;f.m.position.x+=f.dx*dt;f.m.position.z+=f.dz*dt;f.m.rotation.x+=dt*4;const x=f.m.position.x,z=f.m.position.z,g=ground(x,z);
  if(!f.hurt&&f.m.position.y<ground(G.x,G.z)+1.7&&f.m.position.y>g+.8&&Math.hypot(x-G.x,z-G.z)<.45){f.hurt=1;f.dx*=-1;f.v=1.5;G.hp=Math.max(12,G.hp-5);vitals();tick(130,.15,.4);say('Bonk! Never stand under the fruit you are aiming at.',5)}
  if(f.m.position.y<=g){if(f.v<-2.5){f.m.position.y=g;f.v*=-.3;tick(110,.12,.4);scrape(260,.15,.35)}else{near.remove(f.m);falling.splice(i,1);addLoose(f.k,x,z)}}}};
const knock=f=>{G.picked.push(f.id);f.t.dir=Math.atan2(f.t.x-G.x,f.t.z-G.z);f.t.shake=.3;tick(260,.1,.4,'square');const m=new THREE.Mesh(LOOK[f.k],plain);m.scale.setScalar(1.35);m.position.copy(f.p);m.castShadow=true;near.add(m);const a=Math.atan2(f.p.x-f.t.x,f.p.z-f.t.z);const o={k:f.k,m,v:0,dx:Math.sin(a)*.6,dz:Math.cos(a)*.6};falling.push(o);
 if(!(G.did.shot??=[]).includes(f.k)){G.did.shot.push(f.k);say(f.k==='coconut'?'Thwack! Down it comes. No climbing, and the palm keeps growing. New ones will ripen by morning.':'Got it! A whole breadfruit. One tree can feed a family for generations, so knocking the fruit down beats cutting the tree.',7)}};
const band=new THREE.Group();[0,1].forEach(()=>band.add(new THREE.Mesh(soft([[cyl(.0035,.0035,1,5),'#d9b566']]),plain)));band.add(new THREE.Mesh(soft([egg(0,0,0,.02,.017,.02,'#4c4745')]),plain));grip.add(band);
const wild=solid.length;                                      // everything after this in the list was built by you
// the sleeper you are helping: a person underneath, with three pieces of crust on top
// what you look like. Each number is a place in one of these lists
const LOOKS={skin:['#3b2519','#54372a','#6f5343','#8a5a3c','#a9744f','#c58f66','#dfb18c','#f0cfb0'],style:['Short','Afro','Locs','Ponytail','Headwrap','None'],hair:['#1f1613','#3a2418','#6b3f22','#a8632c','#d2a45a','#9a9590'],outfit:['Tunic','Shirt and shorts'],cloth:['#3d7f88','#b5452c','#d29a2e','#4f7d3a','#6a4a86','#e8dcc4','#34495e','#c96a86'],trim:['#d9a441','#f4ead6','#c8481a','#2f6f73','#2a211c','#8fb35a']};
const headParts=(y,z,shut,o={})=>{const SKIN_=o.skin||SKIN,HAIR_=o.hair||HAIR,TRIM_=o.trim||TRIM,style=o.style||'Iola';return headOf(y,z,shut,SKIN_,HAIR_,TRIM_,style)};
const hairOf=(y,z,HAIR,TRIM,style)=>{const cap=(k=1)=>egg(0,y+.05,z-.03,.119*k,.118*k,.118*k,HAIR);
 if(style==='None')return[];if(style==='Short')return[cap(1.02)];if(style==='Afro')return[egg(0,y+.085,z-.05,.185,.165,.165,HAIR),egg(0,y+.02,z-.075,.165,.13,.13,HAIR)];
 if(style==='Locs')return[cap(1.03),...Array.from({length:19},(_,i)=>{const a=Math.PI/2+1.02+(i/18)*(Math.PI*2-2.04),l=.25+.05*(i%3);return[cyl(.017,.012,l,6),HAIR,at(Math.cos(a)*.118,y-l/2+.05,z-.03+Math.sin(a)*.112,0,0,0)]})];
 if(style==='Ponytail')return[cap(1.02),[new THREE.TorusGeometry(.032,.014,8,14),TRIM,at(0,y+.1,z-.145,.5)],egg(0,y+.05,z-.2,.05,.09,.05,HAIR,.35),egg(0,y-.06,z-.215,.04,.1,.04,HAIR,.05)];
 if(style==='Headwrap')return[egg(0,y+.075,z-.025,.128,.105,.128,TRIM),egg(0,y+.17,z-.055,.085,.055,.08,TRIM),[new THREE.TorusGeometry(.112,.02,8,20),TRIM,at(0,y+.055,z-.018,1.42)],egg(.03,y+.2,z+.0,.04,.035,.035,TRIM)];
 return[cap(),egg(0,y+.19,z-.05,.095,.085,.09,HAIR),[new THREE.TorusGeometry(.06,.018,8,16),TRIM,at(0,y+.135,z-.04,1.4)]]};
const headOf=(y,z,shut,SKIN,HAIR,TRIM,style)=>[egg(0,y,z,.108,.142,.12,SKIN),egg(0,y-.075,z+.03,.075,.06,.075,SKIN),...hairOf(y,z,HAIR,TRIM,style),
 egg(0,y-.018,z+.118,.017,.024,.02,SKIN),...both(q=>[egg(q*.108,y-.005,z,.014,.028,.018,SKIN),egg(q*.11,y-.045,z+.005,.01,.01,.01,'#d9b26a'),[new THREE.TorusGeometry(.022,.0035,5,8,2.2),HAIR,at(q*.042,y+.03,z+.112,-.12,q*.3,.47)],
  ...(shut?[[new THREE.TorusGeometry(.016,.003,5,8,Math.PI),HAIR,at(q*.042,y+.018,z+.112,0,q*.3,Math.PI)]]:[egg(q*.041,y+.012,z+.106,.019,.0105,.011,'#efe8dd'),egg(q*.040,y+.012,z+.1145,.0095,.0098,.005,'#24140e'),[new THREE.TorusGeometry(.019,.0035,5,8,Math.PI),HAIR,at(q*.041,y+.0125,z+.114,0,q*.3)]])]),
 egg(0,y-.071,z+.1,.026,.0085,.012,'#8a4a40'),[new THREE.TorusGeometry(.03,.0028,5,10,1.7),'#4a261f',at(0,y-.043,z+.112,.15,0,-2.42)]];
const restG=new THREE.Group();restG.visible=false;near.add(restG);
const dusty=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),mesh_=(parts,mat=plain)=>{const m=new THREE.Mesh(soft(parts),mat);m.castShadow=m.receiveShadow=true;return m};
const inner=seated(1),outer=seated(1.22,ASH),restLow=mesh_(inner.legs,dusty),restBody=mesh_(inner.body,dusty),restShut=mesh_(headParts(1.13,.075,true),dusty),restOpen=mesh_(headParts(1.13,.075,false),dusty);
const crusts=[outer.legs,outer.body,[egg(0,1.13,.07,.15,.18,.165,ASH),egg(0,1.31,.02,.13,.12,.125,ASH)]].map(p=>mesh_(p));restG.add(restLow,restBody,restShut,restOpen,...crusts);
// Iola standing: arms and legs are separate so that they can swing
const iola=new THREE.Group();iola.visible=false;near.add(iola);
iola.add(mesh_([turned([[.235,.46],[.2,.62],[.17,.82],[.13,1.0],[.135,1.08],[.155,1.2],[.15,1.29],[.09,1.36],[.04,1.375]],CLOTH,at(0,0,0,0,0,0,1,1,.76)),turned([[.238,.455],[.236,.49],[.23,.52]],TRIM,at(0,0,0,0,0,0,1,1,.77)),turned([[.137,.98],[.139,1.03]],TRIM,at(0,0,0,0,0,0,1.01,1,.8)),...bone([0,1.34,0],[0,1.45,.005],.047,.043,SKIN),...headParts(1.55,.01,false)]));
const limb=(x,y,parts)=>{const g=new THREE.Group();g.position.set(x,y,0);g.add(mesh_(parts));iola.add(g);return g};
const legs=[-1,1].map(q=>limb(q*.085,.78,[...bone([0,0,0],[0,-.36,.01],.075,.052,SKIN),...bone([0,-.36,.01],[0,-.71,-.01],.05,.034,SKIN),egg(0,-.745,.045,.043,.035,.1,SKIN)])),arms=[-1,1].map(q=>limb(q*.155,1.28,[...bone([0,0,0],[q*.045,-.25,0],.056,.042,CLOTH),...bone([q*.045,-.25,0],[q*.06,-.48,.03],.037,.028,SKIN),egg(q*.063,-.54,.035,.026,.05,.032,SKIN)]));
const pots=[0,1,2].map(i=>{const m=new THREE.Mesh(LOOK.raw,plain);m.visible=false;near.add(m);return m});

// ---------- sound, made from scratch (no recordings) ----------
let ac,master,seaG,fireG,nightG,muted=false;
const sound=()=>{if(ac)return ac.resume();try{ac=new(window.AudioContext||webkitAudioContext)}catch{return}
 master=ac.createGain();master.gain.value=muted?0:.8;master.connect(ac.destination);const b=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const loop=(type,f,q)=>{const s=ac.createBufferSource(),w=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;s.loop=true;w.type=type;w.frequency.value=f;w.Q.value=q;g.gain.value=0;s.connect(w).connect(g).connect(master);s.start(0,Math.random()*3);return g};
 seaG=loop('lowpass',480,.3);fireG=loop('bandpass',900,.5);const o=ac.createOscillator(),p=ac.createOscillator(),pg=ac.createGain(),am=ac.createGain();nightG=ac.createGain();nightG.gain.value=0;o.frequency.value=3900;p.type='square';p.frequency.value=9;pg.gain.value=.5;am.gain.value=.5;p.connect(pg).connect(am.gain);o.connect(am).connect(nightG).connect(master);o.start();p.start();sound.noise=b};
const tick=(f,len=.12,vol=.2,type='triangle')=>{if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.6,t+len);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(master);o.start(t);o.stop(t+len)};
const scrape=(f=1500,len=.12,vol=.25)=>{if(!ac)return;const s=ac.createBufferSource(),w=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;s.buffer=sound.noise;w.type='bandpass';w.frequency.value=f;w.Q.value=1.4;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(w).connect(g).connect(master);s.start(t,Math.random()*3,len)};

// ---------- on-screen words ----------
let sayT=0;const later=[];let padOn=false;
const say=(s,sec=4)=>{if(padOn)s=String(s).replace(/Press F\b/g,'Press X').replace(/Press H\b/g,'Press the left stick');$('say').textContent=s;$('say').style.opacity=1;sayT=sec};
const feed=(k,n)=>{const d=document.createElement('div');d.textContent=`+${n} ${ITEMS[k].name}`;$('feed').append(d);setTimeout(()=>d.remove(),2200)};
const gain=(k,n=1,d)=>{Craft.add(k,n,d);if(!G.did.quick&&Craft.slots.slice(8).some(Boolean)){G.did.quick=1;later.push([padOn?'Hold R1 to choose anything from your backpack without opening it.':touch?'Hold a finger on a hotbar place to choose anything from your backpack.':'Hold R to choose anything from your backpack without opening it.',7])}feed(k,n)};
const need=o=>{const m=Object.entries(o).filter(([k,n])=>has(k)<n).map(([k,n])=>`${n-has(k)} more ${ITEMS[k].name.toLowerCase()}`);return m.length?m.join(' and '):''};
const way=(x,z)=>{const d=Math.hypot(x-G.x,z-G.z),a=Math.atan2(-(x-G.x),-(z-G.z))-G.yaw,q=Math.atan2(Math.sin(a),Math.cos(a)),w=Math.abs(q)<.5?'straight ahead':Math.abs(q)>2.5?'behind you':q>0?'to your left':'to your right';return`about ${Math.max(5,Math.round(d/5)*5)} metres ${w}`};
const nearest=k=>things.filter(t=>t.k===k&&t.m.visible).sort((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)-Math.hypot(b.x-G.x,b.z-G.z))[0];
const whereIs=k=>{const t=nearest(k);return t?`The nearest one is ${way(t.x,t.z)}.`:'More will turn up tomorrow.'};
const GOALS=[['Make fire before night',()=>G.lit],['Split a coconut into two bowls',()=>G.made.includes('shell')],['Find the spring and fill a shell',()=>G.did.spring],['Boil water, then drink it',()=>G.did.clean],['Cook something and eat it',()=>G.did.meal],['Study one of the sleepers',()=>G.wake||G.friend],['Make a warm wrap and coconut oil',()=>G.friend||G.wake?.oil||G.made.includes('wrap')&&G.did.oil],['Free a lizard with a warm wrap',()=>G.friend||G.did.lizard],['Wake the sleeper',()=>G.friend],['Give her water and food',()=>G.friend?.food],['Hear what Iola remembers',()=>G.did.story],['Make a rope and a grappling hook',()=>G.did.rope||G.made.includes('grapple')],['Walk to the rock tower',()=>G.did.rope||G.did.tower],['Climb the rock tower',()=>G.did.top],['Read the old recorder',()=>G.did.record],['Light a signal fire on the tower',()=>G.did.signal],['Build a closed shelter',()=>G.did.shelter],['Sleep in your own bed',()=>G.did.slept],['Cook an island feast',()=>G.did.feast],['Build a canoe',()=>G.did.canoe],['Paddle out and free a sea bird',()=>G.noddies.length],['Catch a fish of the open sea',()=>G.fish.mahi||G.fish.tuna],['Wake the fireflies',()=>G.flies.length],['Answer the fireflies at night',()=>G.did.talk],['Wake a whistling frog',()=>G.frogs.length],['Find the singer in the dark',()=>G.did.song],['Cook callaloo soup',()=>G.made.includes('callaloo')]];
const goalNow=()=>GOALS.findIndex(g=>!g[1]());
const nextHint=()=>{const g=goalNow(),flake=has('flake')||has('axe');
 if(G.water<20&&g!==1&&g!==2)return`You are very thirsty. The spring is ${way(spring.x,spring.z)}.`;
 if(G.food<20&&g!==4)return`You are very hungry. Breadfruit and crabs can be roasted. ${whereIs('bread')}`;
 if(g===1)return has('coconut')?'Put a coconut in the crafting grid with a sharp flake.':'Coconuts lie near the palms, and fall when you chop one. '+whereIs('coconut');
 if(g===2)return`Listen for running water uphill. The spring is ${way(spring.x,spring.z)}.`;
 if(g===3)return has('clean')?`Hold the boiled water and ${F_.replace('Place','Drink')}.`:has('raw')?'Hold the spring water, go to the campfire and use it. Hot stones will boil it.':'Fill a shell at the spring, then take it to your campfire.';
 if(g===4)return has('crabfood')||has('breadfood')?`Hold the cooked food and ${F_.replace('Place','Eat')}.`:has('crab')||has('bread')?'Hold it and use the campfire to roast it.':'Breadfruit lies under the trees, and crabs run along the wet sand. '+whereIs('bread');
 if(g===5)return`Grey figures sit along the beach, sealed in ash. The nearest is ${way(...nearSleeper())}. Look closely.`;
 if(g===6)return!G.made.includes('wrap')?'A warm wrap is dry grass, a palm leaf and boiled water. Fresh water dissolves salt.':'Hold coconut flesh and use the campfire. The heat will turn it into oil.';
 if(g===7){const l=lizardNear();return(has('wrap')?'Try a warm wrap on something small first. ':'Make more warm wraps from dry grass, a palm leaf and boiled water. ')+(l?`A lizard frozen in ash is ${way(l.x,l.z)}.`:'')}
 if(g===8){const p=sleepers[G.wake.i];return sleeperNeeds()+` The sleeper is ${way(p.x,p.z)}.`}
 if(g===9)return!G.friend.water?'She is very weak. Bring her boiled water. Unboiled water could make her ill.':'She needs food. Bring something roasted, or coconut.';
 if(g===10)return`Talk to Iola. She is ${way(G.friend.x,G.friend.z)}.`;
 if(g===11)return!has('rope')?'A rope is three cords in a row at the workbench. Cord is two handfuls of dry grass.':'A grappling hook is a stick between two sharp flakes, with rope below it.';
 if(g===12)return`Iola\'s station stands on a tower of rock inland, ${way(TOWER.x,TOWER.z)}. ${G.friend?.follow?'':'Ask Iola to come with you. '}Take water, food and a torch.`;
 if(g===13)return G.did.rope?`Climb the rope on the side that faces the beach. It is ${way(...TOWER.foot)}.`:has('grapple')?`Throw the hook from the side that faces the beach, ${way(...TOWER.foot)}.`:'You need a grappling hook: a stick between two sharp flakes, with rope below it.';
 if(g===14)return G.top?'The recorder is the dark drum on the stone desk.':'The recorder is at the top of the rock tower.';
 if(g===15)return signalNeeds();
 if(g===16){const n=k=>G.build.filter(p=>p.k===k).length+has(k);if(!n('floor'))return'Start with a floor: three logs in a row at the workbench. One square is enough for a first hut.';if(n('wall')+n('window')<3)return'Walls take six logs for three. They snap to the edges of a floor.';if(!n('door'))return'You need a way in. A door is five logs and a cord.';if(!n('roof'))return'A roof is three palm leaves over three sticks. Leaves come from chopped palms.';return'Stand inside with the door closed. '+(shelter()||'That is it!')}
 if(g===17)return!has('bed')&&!G.beds.length?'A bed is three palm leaves on top of three logs.':!G.beds.length?`Choose the bed and ${F_} inside your shelter.`:'When it gets dark, close the door and use your bed.';
 if(g===19)return!G.boat?'A canoe starts as one big log: six logs with a rope above them, at the workbench. Place it near the water.':['Shape the log with your axe.','Use a lit torch on the log. Charred wood is easy to scrape.','Scrape out the char with a sharp flake.','Open the sides with steam: three stones, a shell of sea water, and a burning campfire.','Seal it with breadfruit sap. Hold a sharp flake at a tree with breadfruit on it, and carry a shell.','Get in!'][G.boat.s];
 if(g===24){const l=patches.filter(q=>!frogUp(q)&&!q.busy).sort((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)-Math.hypot(b.x-G.x,b.z-G.z))[0];return(has('wrap')?'':'Bring a warm wrap. ')+(l?`Big dasheen leaves grow ${way(l.x,l.z)}. Look closely at the largest one.`:'Look between the big dasheen leaves.')}
 if(g===25)return singer?`The whistle comes from ${way(singer.x,singer.z)}. Walk, do not run.`:'Wait until it is dark, then listen. Walk towards the whistle, and do not run.';
 if(g===26)return'Pick dasheen leaves, roast them over the campfire, then mix them with roast crab and boiled water.';
 if(g===22){const l=glades.filter(q=>!hasFlies(q)&&!q.busy).sort((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)-Math.hypot(b.x-G.x,b.z-G.z))[0];return(has('wrap')?'':'Bring a warm wrap. ')+(l?`An old log with stone beetles lies under the trees, ${way(l.x,l.z)}.`:'Look for an old log under the trees.')}
 if(g===23){const l=glades.find(q=>hasFlies(q)&&!q.busy);return'When it is dark, go to the fireflies with a lantern or a burning torch and flash the same number back.'+(l?` They are ${way(l.x,l.z)}.`:'')}
 if(g===20)return!has('paddle')?'You need a paddle: two sticks and a log, one below the other, at the workbench.':(has('wrap')?'':'Bring a warm wrap. ')+`A small island lies ${way(CAY.x,CAY.z)}.`;
 if(g===21)return`Hold your rod in the canoe and cast where the noddies circle. Today they are ${way(...shoal)}.`;
 if(g===18)return'A feast needs roast crab, roast breadfruit, sea salt and a shell. Boil sea water to get salt.';
 return'You have fire, water, food, a home and a friend. Four sleepers are still waiting, and a boat is out there in the dark.'};
const F_=touch?'tap Place':'press F';
const hintText=()=>{let m;if(G.lit)return nextHint();
 if(G.camp)return has('bowdrill')?'Everything is ready. Go to your campfire and use the bow drill.':'The campfire is built. Now you need a bow drill to light it.';
 if(!has('axe')){if(!has('flake'))return has('stone')>1?'You have two stones. What happens if you put them together?':'Tools need a sharp edge. Look for two stones on the beach.';
  if(!has('cord'))return has('grass')>1?'Dry grass is made of long fibres. Put two bundles together.':'You need cord to tie a tool together. Golden dry grass grows above the beach.';
  return has('wood')?'An axe: the blade goes on top of the stick, with the cord beside the blade.':'Find a stick for a handle. Driftwood washes up along the beach.'}
 if(!G.benches.length){if(has('bench'))return`Choose the workbench in your hotbar, then ${F_} to put it down.`;return has('log')>3?'Fill a 2 × 2 square with logs to make a workbench.':`Hold your axe and chop down a palm. You need ${4-has('log')} more logs for a workbench.`}
 if(!has('bowdrill')){if(!has('bow'))return(m=need({wood:3,cord:3}))?`A bow needs three sticks and three cords. Find ${m}. Two dry grass make two cords.`:'At the workbench, curve three sticks and run three cords down the side.';
  if(!has('drill'))return(m=need({wood:2,log:1,flake:1}))?`A drill needs two sticks, a log and a blade. Find ${m}.`:'At the workbench, stand two sticks on a log, with a blade beside them.';return'Put the bow and the drill together.'}
 if(!has('campfire')){if(!has('tinder'))return has('grass')&&has('flake')?'An ember is tiny. Shred some dry grass with a blade.':'You need something fluffy to catch an ember: dry grass and a sharp flake.';
  return(m=need({wood:3,log:2}))?`A campfire needs three sticks and two logs. Find ${m}.`:'At the workbench: tinder in the middle, sticks around it, logs under each side.'}
 return`Choose the campfire in your hotbar, then ${F_} on dry ground.`};
$('keys').innerHTML=(touch?['Left thumb: walk','Right thumb: look around','Tap the buttons to pick up and place. Hold to chop.','Hold a hotbar place: quick switch']:['<kbd>W A S D</kbd>walk','<kbd>Mouse</kbd>look around','<kbd>Shift</kbd>run','<kbd>Click</kbd>or <kbd>E</kbd>pick up, hold to chop','<kbd>F</kbd>place or use','<kbd>Q</kbd>craft','<kbd>1</kbd>to <kbd>8</kbd>choose an item','<kbd>R</kbd>hold: quick switch','<kbd>G</kbd>drop an item','<kbd>H</kbd>think of a hint','<kbd>M</kbd>map','<kbd>P</kbd>or <kbd>Esc</kbd>menu']).map(s=>`<div>${s}</div>`).join('');

// ---------- the crafting window ----------
Craft.known=notesOf(fileNo);
Craft.on.sound=()=>tick(500,.05,.1);
Craft.on.craft=(r,first)=>{if(r.id==='shell')G.water=clamp(G.water+12,0,100);if(!G.made.includes(r.id))G.made.push(r.id);scrape(r.makes==='flake'?2600:1500,.18,.4);if(first){[520,660,880].forEach((f,i)=>setTimeout(()=>tick(f,.25,.16),100+i*90));try{localStorage.setItem(keyOf(fileNo,'notebook'),JSON.stringify([...Craft.known]))}catch{}}else tick(620,.12,.15)};
Craft.on.drop=(k,n,d)=>{dropIt(k,n,d);tick(200,.1,.25);scrape(900,.1,.2)};
Craft.on.full=(k,n,d)=>{dropIt(k,n,d);later.push([`Your backpack is full, so ${ITEMS[k].name.toLowerCase()} fell on the ground. A chest would give you more room.`,6])};
Craft.on.change=()=>{wakeHud?.();G.slots=Craft.slots;G.sel=Craft.sel;showHeld()};
const lock=()=>{if(!touch&&canvas.requestPointerLock)try{canvas.requestPointerLock()?.catch?.(()=>{})}catch{}};
const unlock=()=>{if(document.pointerLockElement)document.exitPointerLock()};
const bench=(on,size=2,box)=>{if(on&&G.mode!=='play'||!on&&G.mode!=='bench')return;G.mode=on?'bench':'play';$('bench').hidden=!on;for(const k in keys)keys[k]=0;doing=false;if(on){unlock();Craft.open(size,box)}else{Craft.close();save();document.activeElement?.blur();lock()}};

// ---------- making the fire ----------
let heat=0,air=0,grow=0,side=0,strokes=[],holding=false,rigSpin=0,bowX=0,stage='';
const layFire=()=>{if(G.mode!=='play'||!G.camp||G.lit)return;G.mode='work';unlock();stage='drill';heat=air=grow=0;side=0;holding=false;doing=false;let dx=G.x-G.camp[0],dz=G.z-G.camp[2];const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;G.x=G.camp[0]+dx*2;G.z=G.camp[2]+dz*2;G.yaw=Math.atan2(dx,dz);const rx=G.camp[0]+dx*.85,rz=G.camp[2]+dz*.85;rig.position.set(rx,ground(rx,rz)+.01,rz);rig.rotation.y=G.yaw;lamp.position.set(rx+.3,rig.position.y+.75,rz+.5);rig.visible=true;ember.visible=false;
 $('hud').hidden=true;$('work').hidden=false;$('wt').textContent='Pull the bow left, then right, in a steady rhythm';$('wb').className='bar';$('wb').firstElementChild.hidden=true;$('wr').innerHTML='<button data-s="-1"><kbd>←</kbd>Pull left</button><button data-s="1"><kbd>→</kbd>Pull right</button>'};
const pull=s=>{if(stage!=='drill'||s===side)return;const now=performance.now();strokes=strokes.filter(t=>now-t<1000);strokes.push(now);side=s;if(strokes.length>9){$('wt').textContent='Too fast! The cord is slipping. Slow down.';scrape(400,.1,.2);return}
 heat=Math.min(100,heat+6.2);scrape(900+heat*9,.16,.3);$('wt').textContent=heat<35?'Left, then right. Keep a steady rhythm':heat<75?'Smoke! Keep going, do not stop':'The dust is turning black. Nearly there!';
 if(heat>=100){stage='blow';ember.visible=true;air=0;tick(300,.4,.2);$('wt').textContent='An ember! Hold to blow, and keep the marker in the green';$('wb').className='bar air';$('wb').firstElementChild.hidden=false;$('wr').innerHTML='<button id="puff"><kbd data-p="A">Space</kbd>Hold to blow gently</button>'}};
$('wr').addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;if(G.mode==='talk')return b.dataset.x?stopTalk():tapTalk();if(G.mode==='fish'){if(b.dataset.x)stopFish();else{tapFish();holding=true}return}if(b.dataset.x){stopWake();G.mode='play';lock();return}if(b.dataset.e)return closeDrum();if(b.dataset.m)return markIt();if(b.dataset.s){const q=+b.dataset.s;G.mode==='climb'?reachUp(q):G.mode==='read'?turnDir=q:pull(q)}else holding=true});
addEventListener('pointerup',()=>{holding=false;turnDir=0});addEventListener('pointercancel',()=>holding=false);
const lightUp=()=>{stage='';G.mode='won';G.lit=G.camp;G.usedTime=G.t;rig.visible=false;lamp.intensity=0;$('work').hidden=true;G.x+=Math.sin(G.yaw)*.7;G.z+=Math.cos(G.yaw)*.7;[392,523,659,784].forEach((f,i)=>setTimeout(()=>tick(f,.9,.15,'sine'),i*170));wonAt=0};
let wonAt=0;
let ending='';
const finish=how=>{unlock();ending=how===true?'fire':how===false?'cold':'down';G.mode='end';$('hud').hidden=true;$('work').hidden=true;rig.visible=false;$('end').hidden=false;const m=Math.max(1,Math.round((G.usedTime||0)*DAY_SECONDS/60));
 $('stay').hidden=ending==='cold';$('stay').textContent=ending==='fire'?'Keep surviving':'Wake up';$('stay').className='go';$('again').textContent=ending==='cold'?'Try again':'Start over';$('again').className=ending==='cold'?'go':'';
 $('et').textContent={fire:'You made fire',cold:'The cold came first',down:'You collapsed'}[ending];
 $('ex').innerHTML=ending==='fire'?`<p>Heat, fuel and air. Take one away and there is no fire. You brought all three together in about ${m} minute${m>1?'s':''}.</p><p>Out in the dark, light flickers on the faces of the sleepers. For a moment, one of them seems to turn towards the warmth.</p><p><b>But your mouth is dry, and you cannot drink the sea.</b> Fire was only the beginning.</p>`
 :ending==='cold'?`<p>Night fell before you had a fire. ${Craft.known.size?`But knowledge does not freeze: you still know <b>${Craft.known.size} of ${RECIPES.length}</b> recipes, so you will be faster next time.`:'Try again, and open the crafting grid as soon as you have a few things.'}</p><p><b>Where you were stuck:</b> ${hintText()}</p>`
 :`<p>${G.water<1?'Your body ran out of water. People can live weeks without food, but only days without water.':G.food<1?'Your body ran out of energy. Food is fuel, just as wood is for a fire.':'The night cold took your strength. Stay near a fire, or sleep inside a closed shelter.'}</p><p>You wake the next morning, weak but alive. Everything you made is still here.</p>`;ending==='cold'?forget():save();(ending==='cold'?$('again'):$('stay')).focus()};
const load=()=>{Craft.slots=G.slots;Craft.pickSlot(G.sel);things.forEach(t=>t.m.visible=!G.taken.includes(t.i));targets.forEach(t=>setTree(t,G.felled.includes(t.id)?'down':'up'));rebuild();poseRest();showMe();bits=null;chartAt='';showRelics();showStation();showLizards();showNests();showLoose();lastP=null;shown='-';showHeld();goalAt=goalNow();vitals()};
const save=()=>{G.loose=loose.concat(falling.map(f=>({k:f.k,x:f.m.position.x,z:f.m.position.z}))).slice(-90).map(l=>[l.k,l.x,l.z,l.n||1,l.d]);G.saved=Date.now();try{localStorage.setItem(keyOf(fileNo),JSON.stringify(G));return true}catch{return false}};
const forget=()=>{try{localStorage.removeItem(keyOf(fileNo))}catch{}};
const restart=()=>{forget();later.length=0;const me=G.me;G=fresh();G.me=me;G.mode='play';load();flameMat.uniforms.k.value=0;glow.intensity=0;$('end').hidden=true;$('hud').hidden=false;warned=0;lock()};
// ---------- health, water and food ----------
let goalAt=0,cold=false,clock=0;
const vitals=()=>{for(const[k,v,n]of[['health',G.hp,'Health'],['water',G.water,'Water'],['food',G.food,'Food']]){const e=$('v-'+k);e.querySelector('i').style.width=v+'%';e.className=v<25?'low':'';e.setAttribute('aria-label',`${n}: ${Math.round(v)} out of 100`)}$('aim').textContent=goalAt<0?`Day ${G.day}: keep building`:GOALS[goalAt][0]};
const body=(dt,el)=>{const w0=G.water,f0=G.food;G.water=Math.max(0,G.water-dt*100/60/WATER_MINUTES);G.food=Math.max(0,G.food-dt*100/60/FOOD_MINUTES);
 if(w0>=25&&G.water<25)say('Your mouth is dry. Find fresh water soon.',6);if(f0>=25&&G.food<25)say('Your stomach growls. Find something to eat.',6);
 if((clock+=dt)>1){clock=0;const inside=G.build.length&&!shelter();if(inside&&!G.did.shelter)G.did.shelter=1;const was=cold;cold=G.lit&&el<-8&&!inside&&Math.hypot(G.x-G.camp[0],G.z-G.camp[2])>9&&Craft.held()!=='lit'&&!G.torches.some(t=>!t[3]&&Math.hypot(t[0]-G.x,t[2]-G.z)<4)&&!(G.top&&G.did.signal)&&!(G.warm>0);if(cold&&!was)say('The night air bites. Stay near the fire, carry a torch, or shelter indoors.',6);vitals();
  const g=goalNow();if(g!==goalAt){wakeHud(7);const old=GOALS[goalAt];goalAt=g;vitals();[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tick(f,.3,.14,'sine'),i*110));if(old&&old!==GOALS[0]){const low=t=>t[0].toLowerCase()+t.slice(1);later.push(['Done: '+low(old[0])+'!'+(g>=0?' Next: '+low(GOALS[g][0])+'.':' You have everything you need to live here.'),6])}}}
 G.hp+=dt*((G.water<=0?-.7:0)+(G.food<=0?-.5:0)+(cold?-.3:0)+(G.water>35&&G.food>35&&!cold&&!(G.sting>0)?.6:0));G.hp=Math.min(100,G.hp);if(G.hp<=0){G.hp=0;finish('down')}};
let sinceSave=0;
$('again').onclick=restart;$('stay').onclick=()=>{$('end').hidden=true;$('hud').hidden=false;if(ending==='down'){G.top=0;G.aboard=0;G.glow=0;if(G.friend)G.friend.top=0;const h=G.beds[0]||G.camp||[SX,0,SZ];G.x=h[0]+(G.beds[0]?0:1.6);G.z=h[2]+(G.beds[0]?0:1);wake();G.hp=60;G.water=Math.max(45,G.water);G.food=Math.max(45,G.food)}G.mode='play';goalAt=goalNow();vitals();save();lock();if(ending==='fire')say(hintText(),9)};

// ---------- controls ----------
const keys={};let aim=null,doing=false,swing=0,spot=null;
const pickUp=t=>{if(!Craft.room(t.k)){doing=false;tick(150,.1,.2);return say('Your backpack is full. Drop something, or build a chest to keep things in.',6)}swing=.6;t.m.visible=false;if(t.loose){near.remove(t.m);loose.splice(loose.indexOf(t),1)}else G.taken.push(t.i);{const g=(t.k==='thyme'||t.k==='aloe')&&G.wasps.length;const fr=t.k==='dasheen'&&G.frogs.length;t.loose?gain(t.k,t.n,t.d):gain(t.k,g||fr?2:1);if(fr&&!G.did.froghelp){G.did.froghelp=1;later.push(['Big, whole leaves without one bite! The frogs have been eating the insects, so you get twice as many.',7])}if(g&&!G.did.helped){G.did.helped=1;later.push(['Not one hole in the leaves! The jackspana have been eating the caterpillars, so you get twice as many.',7])}}tick(t.k==='stone'?240:t.k==='wood'?330:620,.12,.22);if(t.k==='grass')scrape(3500,.15,.2);aim=null;
 if(!(G.did.seen??=[]).includes(t.k)&&G.did.seen.push(t.k))say({dasheen:'A dasheen leaf. Never eat it raw! Cook it well, and it becomes callaloo.',seagrape:'Sea grapes! They grow right on the beach and do not mind the salt.',moss:'Sea moss! Soft purple and gold branches. It melts into a gel when you heat it.',lettuce:'Sea lettuce, thin as paper and bright green. You can eat it fresh.',weed:'Sargassum. Little air-filled balls keep it floating. It drifts here from the open ocean, and there is plenty.',conch:'An empty conch shell, heavy and pink inside. Hold it and blow: it is a horn!',thyme:'Broad-leaf thyme. Soft, thick leaves with a strong smell. It makes a warming tonic.',aloe:'Aloe. The spiky leaf is full of cool gel.',coconut:'A coconut. Food, drink and a bowl, all in one.',bread:'Breadfruit. Starchy and filling once it is roasted.',crab:'Got one! Mind the claws.',wood:'A dry stick. Good for handles, and for burning.',stone:'Hard volcanic stone. Two of these could make something sharp.',grass:'Dry grass, full of long fibres.'}[t.k]);else if(G.taken.length===4&&!G.made.length)say(touch?'You have enough to start. Tap Craft.':'You have enough to start. Press Q to craft.',6)};
const cookable=()=>{const h=Craft.held();if(COOK[h])return h;return['bread','crab','raw'].find(k=>has(k))};
const campPlan=()=>{if(!G.lit)return['Light the fire',()=>has('bowdrill')?layFire():say('Cold wood. You need a bow drill to make heat.')];
 const done=G.cook.find(c=>c.t<=0),h=Craft.held();if(done)return['Take '+ITEMS[COOK[done.k].to].name.toLowerCase(),()=>{G.cook.splice(G.cook.indexOf(done),1);const c=COOK[done.k];gain(c.to);if(c.to==='oil')G.did.oil=1;if(c.back)gain(c.back);tick(700,.15,.2);say(c.why,8)}];
 if(has('torch')&&!COOK[h])return['Light torch',()=>{Craft.remove('torch');gain('lit');Craft.choose('lit');scrape(2400,.3,.4);say(touch?'The torch catches. Tap Place to stand it in the ground.':'The torch catches. Press F to stand it in the ground.',5)}];
 const k=cookable();if(k&&G.cook.length<3)return[(k==='raw'||k==='sea'?'Boil ':k==='meat'?'Melt oil from ':'Roast ')+ITEMS[k].name.toLowerCase(),()=>{Craft.remove(k);G.cook.push({k,t:COOK[k].s});scrape(3000,.5,.3)}];
 return[G.cook.length?'Cooking…':'Warm your hands',()=>say(G.cook.length?'Not ready yet. Give it a few seconds.':'Warmth. Bring food, water or a torch here.')]};
const sick=()=>{G.food=Math.max(0,G.food-18);G.hp=Math.max(5,G.hp-10);say('Your stomach cramps. Untreated water can carry germs. Boiling it first makes it safe.',8)};
const eat=k=>{const e=ITEMS[k].eat;Craft.useHeld();if(e.back)gain(e.back);G.water=clamp(G.water+(e.water||0),0,100);G.food=clamp(G.food+(e.food||0),0,100);G.hp=clamp(G.hp+(e.health||0),0,100);tick(e.food?300:e.verb?420:520,.18,.2);if(e.food)scrape(1100,.15,.3);
 if(k==='clean')G.did.clean=1;if(['crabfood','breadfood','feast'].includes(k))G.did.meal=1;if(k==='feast')G.did.feast=1;
 if(e.lungs)G.lungs=e.lungs;if(e.warm){G.warm=e.warm;cold=false}if(e.soothe&&G.sting){G.sting=0;return say(k==='soap'?'Soap and water wash the sting clean.':'The gel cools the sting at once.',5)}
 if(e.say)say(e.say,7);else if(k==='sea')say('Now you are thirstier. Your body needs more water to flush out the salt than you just drank.',8);else if(e.risk&&Math.random()<e.risk)sick();else say(e.food?k==='feast'?'Crab, breadfruit and salt. You feel ready for anything.':'That helps. Energy to keep going.':'Cool, fresh water.')};
const useSpring=()=>{if(has('shell')){Craft.remove('shell');gain('raw');tick(640,.25,.2);scrape(1800,.4,.3);if(!G.did.spring){G.did.spring=1;say('Rain soaks into the mountain and comes out here. Boil it to be safe.',6)}}else{G.water=clamp(G.water+25,0,100);scrape(1800,.3,.3);if(Math.random()<.3)sick();else say(G.made.includes('shell')?'You drink from your hands.':'You drink from your hands. A bowl would let you carry some and boil it.')}};
const useSea=()=>{if(Craft.held()==='rod')return startFish();if(Craft.held()==='shell'){Craft.useHeld();gain('sea');scrape(1500,.4,.3);say('Salty. You cannot drink this, but the salt might be useful.')}else{G.water=clamp(G.water-8,0,100);scrape(1500,.3,.3);say('Yuck! Sea water makes you thirstier. Look for fresh water uphill.',6)}};
const wake=()=>{G.t=1.45;newDay()};
// ---------- waking the first sleeper ----------
const nearSleeper=()=>{const p=[...sleepers].sort((a,b)=>Math.hypot(a.x-G.x,a.z-G.z)-Math.hypot(b.x-G.x,b.z-G.z))[0];return[p.x,p.z]};
const warmNow=p=>G.torches.filter(t=>!t[3]&&Math.hypot(t[0]-p.x,t[2]-p.z)<3.6).length+(G.lit&&Math.hypot(G.camp[0]-p.x,G.camp[2]-p.z)<5?2:0);
const sleeperNeeds=()=>{const w=G.wake,p=sleepers[w.i];return w.wraps<3?`${3-w.wraps} more warm wrap${w.wraps<2?'s':''} should wash away the salt.`:!w.oil?'The salt is gone. Now rub coconut oil into the cracks.':warmNow(p)<2?`The skin is still cold. Stand ${2-warmNow(p)} burning torch${warmNow(p)?'':'es'} close by.`:'Warm at last. Breathe together to wake the sleeper.'};
const poseRest=()=>{const w=G.wake,f=G.friend,on=!!w&&!(f&&f.food),p=w&&sleepers[w.i];sleepers.forEach((q,i)=>{const mine=w?.i===i;q.solid[2]=mine&&f?.food?-9:.6;sleepMesh.setMatrixAt(i,mine?new THREE.Matrix4().makeScale(0,0,0):sleepM[i])});sleepMesh.instanceMatrix.needsUpdate=true;
 restG.visible=on;if(on){restG.position.set(p.x,p.y-.03,p.z);restG.rotation.y=p.yaw;crusts.forEach((c,i)=>c.visible=!f&&w.wraps<=i);dusty.color.set(f?'#ffffff':w.oil?'#cfc6bd':'#8d8681');restShut.visible=!f;restOpen.visible=!!f}iola.visible=!!f?.food};
const sleeperPlan=p=>{let w=G.wake;const look=['Look closer',()=>say(sleeperNeeds(),6)];
 if(G.friend)return['Look closer',()=>say('Still asleep. Iola wants to be sure she can care for them before you wake more.',5)];
 if(!w||(w.i!==p.i&&!w.wraps))return['Look closer',()=>{G.wake={i:p.i,wraps:0,oil:0};poseRest();save();tick(330,.5,.1,'sine');say('A person, sealed in ash. You taste the crust: salt! Sea spray has glued the ash into stone. Fresh water dissolves salt, so warm wraps might loosen it.',11)}];
 if(w.i!==p.i)return['Look closer',()=>say('One at a time. Finish helping the first sleeper.')];
 if(w.wraps<3)return has('wrap')?['Lay on a warm wrap',()=>{Craft.remove('wrap');w.wraps++;poseRest();burst(p.x,p.y+[.4,.8,1.25][w.wraps-1],p.z,ASH);scrape(900,.6,.4);say(['The crust on the legs turns soft and slides away.','The arms are free. You can see bright cloth.','A face! The salt is gone, but the eyes are still shut and the joints are stiff.'][w.wraps-1],6);save()}]:look;
 if(!w.oil)return has('oil')?['Rub in coconut oil',()=>{Craft.remove('oil');w.oil=1;poseRest();scrape(500,.7,.3);say('The oil creeps into every crack and the skin softens. But it is still cold to touch. Bring warmth close.',7);save()}]:look;
 return warmNow(p)<2?look:['Breathe together',()=>startWake(p)]};
let match=0,breathT=0,cracked=0,wokeAt=0,wakeP=null;
const startWake=p=>{save();wakeP=p;G.mode='wake';unlock();doing=holding=false;match=breathT=cracked=0;air=.1;let best=null;for(const o of[0,.3,-.3,.6,-.6,.9,-.9,1.3,-1.3]){const x=p.x+Math.sin(p.yaw+o)*1.9,z=p.z+Math.cos(p.yaw+o)*1.9;if(Math.abs(ground(x,z)-p.y)<.8&&!solid.some(q=>q!==p.solid&&q[2]>0&&Math.hypot(q[0]-x,q[1]-z)<q[2]+.2)&&!G.torches.some(t=>Math.hypot(t[0]-x,t[2]-z)<.5)){best=[x,z];break}}if(best)[G.x,G.z]=best;
 aim=null;$('take').hidden=$('lay').hidden=true;$('hud').hidden=true;$('work').hidden=false;$('wb').className='bar air';const u=$('wb').firstElementChild;u.hidden=false;$('wt').textContent='Feel the slow breath. Keep your marker inside the green';$('wp').hidden=false;
 $('wr').innerHTML='<button id="puff"><kbd data-p="A">Space</kbd>Hold to breathe in</button><button data-x="1" style="flex:0 0 auto;min-height:60px">Stop</button>'};
const stopWake=()=>{$('work').hidden=true;$('wp').hidden=true;$('wb').firstElementChild.style.cssText='';$('hud').hidden=false;lamp.intensity=0;holding=false};
const wakeStep=(dt,el)=>{const p=wakeP;lamp.position.set(p.x+Math.sin(p.yaw)*1.2+.4,p.y+1.7,p.z+Math.cos(p.yaw)*1.2);lamp.intensity=(1-ease(-2,14,el))*2.5;
 if(G.mode==='wake'){const T=7-match*2.4;breathT+=dt/T;const b=.5-.5*Math.cos(breathT*6.283),mid=.19+b*.62;air=clamp(air+(holding?.42:-.42)*dt,0,1);const good=Math.abs(air-mid)<.19;match=clamp(match+dt*(good?1/16:-1/60),0,1);
  $('wb').lastElementChild.style.left=air*100+'%';const u=$('wb').firstElementChild;u.style.left=(mid-.19)*100+'%';u.style.right=(1-mid-.19)*100+'%';$('wp').firstElementChild.style.width=match*100+'%';
  const e=1+b*.07;restBody.scale.set(1,1,1+b*.1);restShut.position.y=b*.018;dusty.color.lerpColors(C('#cfc6bd'),C('#ffffff'),match);
  if(Math.floor(match*4)>cracked){cracked++;burst(p.x,p.y+.9,p.z,ASH);tick(260+cracked*90,.6,.14,'sine')}
  $('wt').textContent=!good?(air<mid?'In… hold to breathe in':'Out… let go'):match>.75?'The fingers moved!':match>.5?'Colour is coming back':match>.25?'The heartbeat is getting stronger':'Good. Stay with the breath';
  if(match>=1){G.mode='woke';stopWake();wokeAt=0;G.friend={x:p.x,z:p.z,yaw:p.yaw,water:0,food:0,talk:0,gift:0};poseRest();burst(p.x,p.y+1.2,p.z,ASH);[330,392,494,659,784].forEach((f,i)=>setTimeout(()=>tick(f,1.1,.14,'sine'),i*200));say('Her eyes open. She takes one deep breath, and then another.',5);save()}}
 else{wokeAt+=dt;restBody.scale.set(1,1,1);restShut.position.y=0;if(wokeAt>5){lamp.intensity=0;G.mode='play';lock();say('“You are… warm,” she whispers. “Water. Please.”',7)}}};
// ---------- the climb ----------
const showStation=()=>{const d=G.did;thrown.visible=!!d.rope;beacon.wood.visible=beacon.fl.visible=!!d.signal;beacon.light.intensity=d.signal?40:0;boat.visible=!!d.signal};
let climbH=0,gripS=100,lastHand=0,gust=0,nextGust=4,ledge=0,reachT=[0,0],turnDir=0,strip=0,found=0,tellT=0,replyT=0;
const wall=TOWER.y-TOWER.fy;
const openWork=(text,buttons)=>{save();unlock();doing=holding=false;aim=null;$('take').hidden=$('lay').hidden=true;$('hud').hidden=true;$('work').hidden=false;$('wb').className='bar';$('wb').hidden=false;$('wb').firstElementChild.hidden=true;$('wb').lastElementChild.style.cssText='';$('wp').hidden=true;$('wx').hidden=true;$('wt').textContent=text;$('wr').innerHTML=buttons};
const closeWork=()=>{$('work').hidden=true;$('wp').hidden=true;$('wx').hidden=true;$('wb').hidden=false;$('wb').lastElementChild.style.cssText='';$('hud').hidden=false;mitts.forEach(m=>m.visible=false);turnDir=0};
const startClimb=()=>{openWork('Climb hand over hand: left, then right','<button data-s="-1"><kbd>←</kbd>Left hand</button><button data-s="1"><kbd>→</kbd>Right hand</button>');G.mode='climb';climbH=ledge=0;gripS=100;lastHand=gust=0;nextGust=4;[G.x,G.z]=TOWER.foot;$('wp').hidden=false};
const reachUp=s=>{if(G.mode!=='climb')return;if(gust>0){climbH=Math.max(ledge,climbH-1.1);gripS=Math.max(8,gripS-14);scrape(500,.4,.4);$('wt').textContent='The gust swings you! Keep still until it passes';return}
 if(s===lastHand){$('wt').textContent='Other hand!';return}lastHand=s;reachT[s<0?0:1]=1;gripS-=9;climbH+=.52;scrape(700+climbH*20,.14,.25);
 if(gripS<=0){gripS=45;climbH=Math.max(ledge,climbH-2.2);tick(150,.4,.25);$('wt').textContent='Your hands slip! Rest a moment when your grip runs low'}
 else $('wt').textContent=gripS<35?'Your hands are burning. Stop and rest':climbH>wall*.75?'Nearly there!':climbH>wall*.4?'Do not look down…':'Left, right. Rest when your grip runs low';
 for(const f of[.33,.66])if(climbH>wall*f&&ledge<wall*f){ledge=wall*f;gripS=Math.min(100,gripS+30);tick(440,.3,.12,'sine');$('wt').textContent='A ledge! You cannot fall below here'}
 if(climbH>=wall)topOut()};
const fade=(text,mid)=>{const b=$('black');G.mode='fade';b.textContent=text;b.style.opacity=1;setTimeout(()=>{mid();G.mode='play';load();save();b.style.opacity=0;lock()},1000)};
const seat=(a,b)=>TOWER.on(a,b);
const topOut=()=>{closeWork();G.mode='play';G.top=1;[G.x,G.z]=seat(4.9,0);G.yaw=TOWER.yaw+Math.PI;G.pitch=-.05;const f=G.friend,first=!G.did.top;G.did.top=1;if(f?.food&&f.follow){f.top=1;[f.x,f.z]=seat(-1.6,2.2)}[392,523,659,784].forEach((q,i)=>setTimeout(()=>tick(q,.7,.14,'sine'),i*150));load();save();lock();
 say(first?'The top! The whole coast lies below you. '+(f?.top?'You hold the rope while Iola climbs up behind you.':'And there it is: the listening station.'):'You pull yourself over the edge.',7)};
const climbDown=()=>fade('',()=>{const T=TOWER;G.top=0;[G.x,G.z]=T.on(10,0);G.yaw=T.yaw;const f=G.friend;if(f?.top){f.top=0;[f.x,f.z]=T.on(11,2)}});
const climbStep=dt=>{nextGust-=dt;if(gust>0){gust-=dt;if(gust<=0){$('wt').textContent='It has passed. Climb!';nextGust=3.5+Math.random()*3}}else if(nextGust<=0&&climbH>1.5){gust=1.7;scrape(300,1.8,.7);$('wt').textContent='A gust of wind! Hold on, do not move!'}
 gripS=Math.min(100,gripS+dt*(gust>0?10:16));const w=$('wb').lastElementChild;w.style.width=gripS+'%';w.style.background=gust>0?'#5d7f9c':gripS<35?'#c8481a':'#7fae5a';$('wp').firstElementChild.style.width=climbH/wall*100+'%';
 mitts.forEach((m,i)=>{reachT[i]=Math.max(0,reachT[i]-dt*3.2);const up=lastHand===(i?1:-1)||reachT[i]>0;m.visible=true;m.position.set((i?.045:-.045),(up?.2:-.06)-(1-reachT[i])*.04+(reachT[i]>.5?(reachT[i]-.5)*.2:0),-.62);m.rotation.z=(i?-.35:.35)});
 G.yaw=TOWER.yaw+Math.PI+(gust>0&&!calm?Math.sin(U.time.value*5)*.07:0);G.pitch=.3+(calm?0:Math.sin(climbH*3)*.015)};
// ---------- the recorder: a needle that scratched every shake onto a turning drum ----------
const MARKS=[[640,'quake'],[1240,'quiet'],[1720,'pulse'],[2300,'storm'],[3010,'fresh']];
const wave=x=>{const n=Math.sin(x*1.3)*Math.sin(x*.37)+.6*Math.sin(x*2.9);if(x<560)return n*5;if(x<1150){const d=x-600;return n*(d<0?5:d<50?14:4+46*Math.exp(-(d-50)/90))}if(x<1330)return 0;if(x<1650)return n*1.2;if(x<1800){for(const c of[1680,1720,1760])if(Math.abs(x-c)<9)return Math.sin((x-c)*1.05)*44;return 0}if(x<2100)return 0;if(x<2500)return n*(6+13*Math.sin((x-2100)/400*3.14));if(x<2900)return n*.8;for(const c of[2970,3010,3050])if(Math.abs(x-c)<9)return Math.sin((x-c)*1.05)*44;return 0};
const openDrum=()=>{let d='';for(let x=0;x<3600;x+=1.5)d+=(x?'L':'M')+x+' '+(65-wave(x)).toFixed(1);
 openWork('Turn the drum. Find three things a mountain would never do.','<button data-s="-1"><kbd>←</kbd>Back</button><button data-m="1"><kbd data-p="A">Space</kbd>Strange!</button><button data-s="1"><kbd>→</kbd>Forward</button>');G.mode='read';$('wb').hidden=true;$('wx').hidden=false;
 $('wx').innerHTML=`<svg viewBox="0 0 3600 130" role="img" aria-label="A scratched line. Turn the drum to read it."><g stroke="#3a312d">${Array.from({length:60},(_,i)=>`<path d="M${i*60} 0v130"/>`).join('')}</g><path d="${d}" fill="none" stroke="#e9e0d2" stroke-width="2"/><path d="M2960 65h100" stroke="#ffd27a" stroke-width="3" opacity=".5"/></svg>`;strip=60;found=G.did.found||0;tellT=0;if(found)$('wt').textContent=`${found} of 3 found. Keep turning.`};
const SAYS={quake:'An ordinary earthquake: a small shake, a big one, then it fades. Mountains do this all the time. Keep looking.',storm:'That is only a storm. Big waves on the beach shake the ground too. Keep looking.',
 quiet:'Silence. A perfectly flat line, just as Iola remembers. A living volcano always trembles a little. Something hushed it.',pulse:'Three beats, the same size and the same distance apart. Earthquakes fade. Only a mind keeps time like this. It was a signal!',fresh:'Three beats again. But this scratch is bright, with no dust in it. It was made only days ago. Someone is out there, and they are awake.'};
const markIt=()=>{if(G.mode!=='read'||tellT>0)return;const m=MARKS.find(m=>Math.abs(m[0]-strip)<(m[1]==='quiet'?85:m[1]==='quake'?110:m[1]==='storm'?170:62));if(!m){$('wt').textContent='Just the small trembles of a sleeping mountain.';tick(200,.15,.12);return}
 $('wt').textContent=SAYS[m[1]];const k=['quiet','pulse','fresh'].indexOf(m[1]);if(k<0){tick(200,.15,.12);return}G.did.marks=[...new Set([...(G.did.marks||[]),k])];G.did.found=found=G.did.marks.length;[523,659,784].slice(0,found).forEach((f,i)=>setTimeout(()=>tick(f,.35,.14,'sine'),i*140));
 if(found===3){tellT=7;$('wr').innerHTML='<button data-e="1" class="go">Step back</button>'}else $('wt').textContent+=` (${found} of 3)`};
const closeDrum=()=>{closeWork();G.mode='play';lock();if(found===3&&!G.did.record){G.did.record=1;save();say(G.friend?.top?'Iola: “Someone awake, after all this time! We must let them see us. Light a fire up here, as big as we can.”':'Someone is awake out there. A fire up here could be seen for miles.',10)}};
const drumStep=dt=>{strip=clamp(strip+turnDir*dt*330,0,3400);beacon.drum.rotation.x=strip*.012;if(turnDir&&Math.random()<dt*9)scrape(1700,.05,.06);const e=$('wx').firstElementChild;if(e)e.style.transform=`translateX(${$('wx').clientWidth/2-strip}px)`;tellT=Math.max(0,tellT-dt)};
// ---------- the signal fire ----------
const signalNeeds=()=>{const l=Craft.count('log');return l<3?`A big fire needs three logs, and you have ${l}. Trees grow around the foot of the tower.`:!has('lit')&&!has('bowdrill')?'You need a burning torch or a bow drill to light it.':G.top?'You have what you need. Go to the ring of stones.':'You have what you need. Carry it to the top of the tower.'};
const lightSignal=()=>{if(Craft.count('log')<3||(!has('lit')&&!has('bowdrill')))return say(signalNeeds(),6);Craft.remove('log',3);G.did.signal=1;showStation();save();aim=null;$('take').hidden=$('lay').hidden=true;unlock();doing=false;G.mode='answer';replyT=0;$('dot').style.opacity=0;scrape(400,1.6,.6);[262,330,392,523].forEach((f,i)=>setTimeout(()=>tick(f,1.2,.15,'sine'),i*220));say('The flames climb higher than your head. Now you wait, and watch the sea.',5)};
const flash=t=>{const u=t%1.5;return t>=0&&t<4.5&&u<.7?Math.sin(u/.7*Math.PI):0};
const answerStep=dt=>{replyT+=dt;const T=TOWER,[x,z]=T.on(3.6,1.2);G.x+=(x-G.x)*Math.min(1,dt*1.5);G.z+=(z-G.z)*Math.min(1,dt*1.5);const y=Math.atan2(-T.ux,-T.uz);G.yaw+=Math.atan2(Math.sin(y-G.yaw),Math.cos(y-G.yaw))*Math.min(1,dt*1.8);G.pitch+=(-.02-G.pitch)*Math.min(1,dt*1.8);
 const n=Math.floor((replyT-5.5)/1.5);if(n>=0&&n<3&&n!==answerStep.n){answerStep.n=n;tick(880,1,.13,'sine');if(!n)say('There! On the horizon…',4)}
 if(replyT>10.8&&!answerStep.d){answerStep.d=1;say(G.friend?.top?'Three flashes. Iola grips your arm. “It is a boat. They saw us. They are coming.”':'Three flashes. It is a boat. Somebody saw you.',9)}
 if(replyT>15){$('dot').style.opacity=1;answerStep.n=answerStep.d=undefined;G.mode='play';lock()}};
const replyLight=el=>{const s=G.did.signal,v=!s?0:G.mode==='answer'?flash(replyT-5.5):el<0?flash(U.time.value%16):0;reply.material.opacity=v;reply.scale.setScalar(60+50*v);reply.visible=v>0;if(s)boat.position.y=.5+(calm?0:Math.sin(U.time.value*.8)*.4)};
const towerPlans=(see,tryIt)=>{const T=TOWER,p=(x,reach,f,o=1)=>tryIt(see(x[0],x[1],reach,.6)-o,{type:'plan',plan:f});
 if(!G.top)return p(T.on(8.1,0),3.6,()=>G.did.rope?['Climb the rope',startClimb]:['Look up at the cliff',()=>{if(!has('grapple'))return say(`Smooth basalt, ${Math.round(wall)} metres high. Lava cracks into six-sided columns as it cools. You need a rope with a hook.`,8);Craft.remove('grapple');G.did.rope=1;showStation();save();swing=1;tick(900,.3,.2);scrape(1500,.4,.4);say('You swing the hook and let go. It clatters, slides… and bites. The rope holds!',6)}],2);
 p(T.desk,2.7,()=>[G.did.record?'Read the recorder again':'Turn the recorder drum',openDrum]);p(T.fire,2.9,()=>G.did.signal?['Warm your hands',()=>say('The signal fire roars. You can see it from the beach.')]:G.did.record?['Light the signal fire',lightSignal]:['Look at the ring of stones',()=>say('Old, blackened stones. Someone once lit fires up here.')]);p(T.on(6.4,0),2.4,()=>['Climb down',climbDown],.6)};
// ---------- Iola ----------
const TALES=['My name is Iola. I looked after the instruments on the volcano. I listened to the mountain for a living.',
 'The last thing I remember is the needles going still. Not shaking. Still. A mountain is never that quiet.',
 'Then ash fell from a clear blue sky. It was cold. Volcanic ash is hot! This never came from our mountain.',
 'It covered everyone in minutes, and I felt my heart slow down, like an animal going to sleep for the winter.',
 'We were not buried by accident. I think something was keeping us safe. But safe from what?',
 'My listening station is up on the ridge. If its recorder survived, it will know. When we are strong enough, we should climb.'];
const TIPS=['High in the cloud forest lives a small frog that is found nowhere else in the world. Only on this island.','Dasheen leaves, crab and a slow fire. My aunt said callaloo fixes everything.','Leave some old logs to rot. That is where the fireflies grow up.','When I was small, we counted fireflies from the porch. They flash to find each other in the dark.','The old people opened their canoes with fire, water and hot stones. I watched them do it once, on the beach.','You do not need to cut a palm down for its coconuts. A pebble in the right place will do.','Sea moss grows below the waves here. My mother made a drink of it whenever we were tired.','That brown weed on the shore looks useless. Burn it. The ash is where soap begins.','Jacks come close to shore at dawn and dusk. My uncle set his watch by them.','Hang a light over the water at night, and the ballyhoo will come to see it.','Jackspana look fierce, but walk slowly and they will leave you alone. A smoky torch helps too.','Where jackspana hunt, thyme and aloe grow without a hole in them.','Those little ground lizards love fallen fruit. If you follow one, you will not go hungry.','My grandmother gave us thyme tea for every cough, and aloe for every scrape.','I plant a seed for every tree you cut. Give the forest a few mornings.','Try sharpening your axe before it breaks. It costs one flake.','Clouds sit on the mountain, rain soaks in, and the spring gives it back. The island is one big water filter.','I count the days with stones. It helps.','At night I still listen for the mountain. It is breathing again. So are we.'];
const mealFor=()=>{const h=Craft.held(),l=['breadfood','crabfood','meat','feast'];return l.includes(h)?h:l.find(k=>has(k))};
const friendPlan=()=>{const f=G.friend,her=(t,s=8)=>{tick(420,.09,.1,'sine');setTimeout(()=>tick(500,.12,.1,'sine'),110);say(t,s)};
 if(!f.water)return has('clean')?['Give her boiled water',()=>{Craft.remove('clean');gain('shell');f.water=1;her('She drinks slowly, right to the last drop. “Three thousand years without a drink. Is there anything to eat?”');save()}]:['Talk',()=>her('“Water,” she whispers. It should be boiled. She is too weak to fight off germs.')];
 if(!f.food){const m=mealFor();return m?['Give her '+ITEMS[m].name.toLowerCase(),()=>{Craft.remove(m);if(m==='feast')gain('shell');f.food=1;f.pickAt=0;poseRest();rebuild();her('She eats every bite, stands up on shaky legs and laughs. “Come on. Let me see this fire of yours.”');save()}]:['Talk',()=>her('“My legs will not hold me yet.” She needs food: coconut, or something roasted.')]}
 return[f.talk>=TALES.length&&!f.gift&&!f.follow&&!G.did.signal?'Set off with Iola':f.follow&&f.told&&!f.gift&&Math.hypot(f.x-G.camp[0],f.z-G.camp[2])<15?'Ask Iola to stay':'Talk to Iola',()=>{if(f.talk<TALES.length){her('Iola: “'+TALES[f.talk++]+'”',10);if(f.talk===TALES.length)G.did.story=1;save();return}
  if(f.gift){f.gift=0;const g=[['wood',4],['stone',2],[['bread','coconut','leaf'][G.day%3],2]];g.forEach(a=>gain(...a));her(`Iola: “${hey('Good morning, ','! ')}I went out early and found these for you.”`);save();return}
  const atCamp=Math.hypot(f.x-G.camp[0],f.z-G.camp[2])<15;
  if(!f.follow&&!G.did.signal){f.follow=1;her(G.made.includes('grapple')||G.did.rope?`Iola: “Ready! The tower is ${way(TOWER.x,TOWER.z)}. I am right behind you.”`:'Iola: “I will come with you. We need a strong rope with a hook on it. And bring water!”');save();return}
  if(f.follow&&!f.told){f.told=1;her('Iola: “The ash kept me alive for three thousand years. Maybe it kept my recorder safe too.”');return}
  if(f.follow&&atCamp){f.follow=0;f.told=0;her('Iola: “I will stay by the fire. Talk to me when you want to set off.”');save();return}
  const u=RECIPES.find(r=>!Craft.known.has(r.id)&&!['axe2','pick2'].includes(r.id));her('Iola: “'+(u&&f.talk%2?'I have been thinking about something you could make. '+u.clue:TIPS[(f.talk>>1)%TIPS.length])+'”',9);f.talk++}]};
let strideT=0,still=0;
const iolaWalk=dt=>{const f=G.friend;if(!f?.food||!G.camp)return;const t=U.time.value;
 if(f.top){const w=Math.atan2(G.x-f.x,G.z-f.z);f.yaw+=Math.atan2(Math.sin(w-f.yaw),Math.cos(w-f.yaw))*Math.min(1,dt*5);[...legs,...arms].forEach(l=>l.rotation.x=0);iola.position.set(f.x,TOWER.y,f.z);iola.rotation.y=f.yaw;return}
 const along=f.follow&&!G.top;if(along){f.to=[G.x,G.z];f.pickAt=2;still=Math.min(still,1);if(Math.hypot(G.x-f.x,G.z-f.z)>32&&!G.aboard&&!onCay()&&!swim){const a=G.yaw+(t%1-.5)*1.2,x=G.x+Math.sin(a)*11,z=G.z+Math.cos(a)*11;if(ground(x,z)>.3&&!solid.some(p=>p[2]>0&&Math.hypot(p[0]-x,p[1]-z)<p[2]+.4)){f.x=x;f.z=z}}}else if(f.follow)f.to=TOWER.on(11,2);
 f.pickAt=(f.pickAt??0)-dt;if(f.pickAt<=0||!f.to){const c=G.camp,b=G.benches[0],n=Math.floor(t*7)%4,a=t*2.3;const o=n===3&&b&&Math.hypot(b[0]-c[0],b[2]-c[2])<25?[b[0]+Math.sin(a)*1.5,b[2]+Math.cos(a)*1.5]:[c[0]+Math.sin(a)*(1.9+n*.8),c[2]+Math.cos(a)*(1.9+n*.8)];f.to=o;f.pickAt=9+n*4;still=0}
 const pd=Math.hypot(G.x-f.x,G.z-f.z),dx=f.to[0]-f.x,dz=f.to[1]-f.z,d=Math.hypot(dx,dz),far_=d>8;let v=0;if(d>.35&&pd>(far_?1.1:2.4)&&still<2){v=along?clamp((pd-1.6)*1.3,1.2,7.8):far_?2.6:1.25;if(far_)f.pickAt=9;let x=f.x+dx/d*v*dt,z=f.z+dz/d*v*dt;
  for(const p of solid){if(p[2]<0)continue;const ax=x-p[0],az=z-p[1],q=Math.hypot(ax,az),R=p[2]+.3;if(q<R&&q>0){x=p[0]+ax/q*R;z=p[1]+az/q*R;const s=(az*dx-ax*dz)>=0?1:-1;x+=az/q*s*v*dt;z-=ax/q*s*v*dt}}[x,z]=wallPush(x,z);
  if(ground(x,z)>.15){if(Math.hypot(x-f.x,z-f.z)<v*dt*.3)still+=dt;else still=Math.max(0,still-dt);f.x=x;f.z=z}else still+=dt;if(still>=2)f.pickAt=Math.min(f.pickAt,1.5)}
 const want=v?Math.atan2(dx,dz):pd<6?Math.atan2(G.x-f.x,G.z-f.z):Math.atan2(G.camp[0]-f.x,G.camp[2]-f.z);f.yaw+=Math.atan2(Math.sin(want-f.yaw),Math.cos(want-f.yaw))*Math.min(1,dt*6);
 strideT+=Math.min(v,4)*dt*3.6;const w=v?Math.sin(strideT)*.55:0;legs[0].rotation.x=w;legs[1].rotation.x=-w;arms[0].rotation.x=-w*.8;arms[1].rotation.x=w*.8;arms[0].rotation.z=-.06;arms[1].rotation.z=.06;iola.position.set(f.x,stand(f.x,f.z)+(v&&!calm?Math.abs(Math.cos(strideT))*.03:0),f.z);iola.rotation.y=f.yaw};
// each morning Iola gathers a few things, and her seedlings replace some of the trees you cut
const iolaMorning=()=>{const f=G.friend;if(!f?.food)return;f.gift=1;if(!f.follow){f.x=G.camp[0]+1.9;f.z=G.camp[2]+.8;f.to=null}let n=0;for(const t of targets){if(n>=10)break;if(t.kind==='rock'||!G.felled.includes(t.id)||Math.hypot(t.x-G.x,t.z-G.z)<3)continue;
  if([[-1,-1],[1,-1],[-1,1],[1,1],[0,0]].some(o=>FL.has(kk(cellOf(t.x+o[0]),cellOf(t.z+o[1]))))||[...G.benches,...G.chests,...G.torches,...G.beds,G.camp].some(b=>Math.hypot(b[0]-t.x,b[2]-t.z)<2))continue;G.felled.splice(G.felled.indexOf(t.id),1);setTree(t,'up');n++}};
const newDay=()=>{iolaMorning();G.day++;G.glow=0;if(G.wasps.length)G.nestGone=[];showNests();{const l=lizards.filter(l=>l.tree&&!isFree(l)).slice(0,2);l.forEach(l=>G.lizards.push(l.id));showLizards();if(l.length&&!G.did.dew){G.did.dew=1;later.push(['Dew fell in the night. Fresh water! On the tree trunks, small lizards are shaking off their ash.',8])}}G.taken=[];G.picked=[];things.forEach(t=>{t.m.visible=true;if(t.hx!==undefined){t.x=t.hx;t.z=t.hz}});warned=0};
const sleep=()=>{if(G.t<.7||G.t>1.42)return say('You are not tired yet. Come back when it gets dark.');const w=shelter();if(w)return say(w+' You need floor, walls, a closed door and a roof all around you.',6);
 G.mode='sleep';const b=$('black');b.textContent=`Day ${G.day+1}`;b.style.opacity=1;setTimeout(()=>{wake();G.did.slept=1;G.hp=100;G.water=Math.max(15,G.water-14);G.food=Math.max(15,G.food-12);G.pitch=0},1100);setTimeout(()=>{b.style.opacity=0;G.mode='play';say('You slept warm and dry. New sticks and stones have washed up.',6);save()},2100)};
const piece=()=>{if(Craft.held()!=='axe')return null;const[x,z]=reachPoint(.6,2.3);if(G.pitch>.45){const p=RF.get(kk(cellOf(G.x),cellOf(G.z)));return p||null}let best=null,bd=1.25;for(const p of ED.values()){const q=edgePos(...p.c,p.e),d=Math.hypot(q[0]-x,q[1]-z);if(d<bd){bd=d;best=p}}return best||(G.pitch<-.7?FL.get(kk(cellOf(x),cellOf(z))):null)||null};
const takeApart=p=>{if(p.k==='floor'&&(RF.has(kk(...p.c))||sides(...p.c).some(q=>ED.has(kk(q[0],q[1],q[2])))))return say('Take down the walls and roof first.');G.build.splice(G.build.indexOf(p),1);rebuild();gain(p.k);scrape(500,.3,.5);tick(170,.12,.3);swing=1};
const buildIt=k=>{const p=snap(k);if(p.why)return say(p.why);delete p.why;G.build.push(p);Craft.useHeld();rebuild();tick(150,.12,.4,'square');scrape(700,.15,.45);swing=.8;if(!G.did.shelter&&!shelter())G.did.shelter=1};
// press once: pick up, open, look. Hold: chop or break (that part is in the loop)
// holding the button keeps chopping or gathering, but does not repeat anything else
const press=()=>{const k=aim?.type;if(!aim&&Craft.held()==='sling'){startPull();return false}act();return G.mode==='play'&&(k==='target'||k==='thing')};
const chestOff=c=>Craft.held()==='axe'&&!c[4].some(Boolean);
// ---------- quick switch: hold a button, slide to an item, let go ----------
let Q=null,bump=null,slideX=0;
const quickList=()=>{const o=[];Craft.slots.forEach((s,i)=>{if(!s)return;const q=!ITEMS[s.k].tool&&o.find(q=>q.k===s.k);if(q){q.n+=s.n;if(i===Craft.sel)q.i=i}else o.push({i,k:s.k,n:s.n,d:s.d})});return o};
const quickDraw=()=>{const q=Q.list[Q.at];$('qn').textContent=q?ITEMS[q.k].name+(q.n>1?' × '+q.n:''):'';$('qrow').innerHTML=Q.list.map((q,j)=>`<button class="slot ${j===Q.at?'on':''}" data-q="${j}" role="option" aria-selected="${j===Q.at}" aria-label="${ITEMS[q.k].name}">${Craft.icon(q.k)}${q.n>1?`<em>${q.n}</em>`:''}${q.d?`<b class="wear"><i style="width:${100-q.d/ITEMS[q.k].life*100}%"></i></b>`:''}</button>`).join('');
 const r=$('qrow'),on=r.querySelector('.on');r.classList.toggle('many',!Q.tap&&r.scrollWidth>r.clientWidth);if(on&&!Q.tap)r.scrollLeft=on.offsetLeft-r.offsetLeft-r.clientWidth/2+29};
const quickOpen=by=>{if(G.mode!=='play')return;const list=quickList();if(!list.length)return say('Your backpack is empty.');for(const k in keys)keys[k]=0;doing=pulling=false;arc.visible=false;G.mode='quick';slideX=0;Q={list,at:Math.max(0,list.findIndex(q=>q.i===Craft.sel)),by,tap:by==='touch',t:performance.now()};$('quick').hidden=false;$('quick').classList.toggle('tap',Q.tap);
 $('qh').innerHTML=by==='pad'?'<kbd>Stick</kbd>choose &nbsp; let go to hold it &nbsp; <kbd>X</kbd>drop one &nbsp; <kbd>B</kbd>cancel':'<kbd>Mouse</kbd>or <kbd>A</kbd><kbd>D</kbd>choose &nbsp; let go of <kbd>R</kbd>to hold it &nbsp; <kbd>G</kbd>drop one &nbsp; <kbd>Esc</kbd>cancel';quickDraw();tick(420,.05,.08)};
const quickMove=d=>{Q.at=(Q.at+d+Q.list.length)%Q.list.length;quickDraw();tick(500,.04,.06)};
const quickEnd=take=>{if(!Q)return;const q=Q.list[Q.at];Q=null;$('quick').hidden=true;G.mode='play';if(take&&q){Craft.swapIn(q.i);tick(620,.06,.1)}};
const quickDrop=all=>{const q=Q?.list[Q.at];if(!q)return;const s=Craft.slots[q.i],n=all?s.n:1;dropIt(s.k,n,s.d);tick(200,.1,.25);s.n-=n;if(!s.n)Craft.slots[q.i]=null;Craft.pickSlot(Craft.sel);const at=Q.at;Q.list=quickList();if(!Q.list.length)return quickEnd();Q.at=Math.min(at,Q.list.length-1);quickDraw()};
$('qrow').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b&&Q){Q.at=+b.dataset.q;quickEnd(true)}});$('qd1').onclick=()=>quickDrop();$('qda').onclick=()=>quickDrop(true);$('qx').onclick=()=>quickEnd();
{let t=0;$('bar').addEventListener('pointerdown',e=>{const b=e.target.closest('[data-b]');if(!b||G.mode!=='play')return;const i=+b.dataset.b;t=setTimeout(()=>{Craft.pickSlot(i);quickOpen('touch')},380)});for(const k of['pointerup','pointercancel'])addEventListener(k,()=>clearTimeout(t));$('bar').addEventListener('contextmenu',e=>e.preventDefault())}
const act=()=>{if(G.mode!=='play'||!aim)return;if(aim.type==='thing')pickUp(aim);else if(aim.type==='relic')findRelic(aim.r);else if(aim.type==='bench')bench(true,3);else if(aim.type==='chest'){if(chestOff(aim.c)){G.chests.splice(G.chests.indexOf(aim.c),1);rebuild();gain('chest');scrape(500,.3,.5);swing=1}else{tick(240,.15,.25);scrape(500,.25,.25);bench(true,2,aim.c[4])}}else if(aim.type==='camp')campPlan()[1]();else if(aim.type==='spring')useSpring();else if(aim.type==='sea')useSea();else if(aim.type==='bed')sleep();else if(aim.type==='door'){aim.p.open=!aim.p.open;rebuild();tick(aim.p.open?260:200,.2,.3);scrape(500,.2,.25)}else if(aim.type==='piece')takeApart(aim.p);
 else if(aim.type==='sleeper')sleeperPlan(aim.p)[1]();else if(aim.type==='plan')aim.plan()[1]();else if(aim.type==='lizard')lizardPlan(aim)[1]();else if(aim.type==='friend')friendPlan()[1]()};
const hit=t=>{const tool=t.kind==='rock'?'pick':'axe';if(Craft.held()!==tool&&!Craft.choose(tool)){doing=false;tick(150,.1,.2);return say(tool==='axe'?'Your bare hands only hurt. You need an axe.':'Too hard to break by hand. You need a stone pick.')}
 swing=1;t.hp--;angerFrom(t,1.2);const d0=(Craft.slots[Craft.sel].d||0),life=ITEMS[tool].life;if(Craft.wear())say(`Your ${ITEMS[tool].name.toLowerCase()} shatters. You will have to make a new one.`,6);else if(d0+1===Math.round(life*.7))say(`Your ${ITEMS[tool].name.toLowerCase()} is getting blunt. Craft it with a sharp flake to sharpen it.`,6);t.dir=Math.atan2(t.x-G.x,t.z-G.z);t.shake=.25;const fx=G.x+(t.x-G.x)*.7,fz=G.z+(t.z-G.z)*.7;burst(fx,ground(G.x,G.z)+1.1,fz,t.kind==='rock'?'#8a858c':'#d9b382');scrape(t.kind==='rock'?3200:700,.09,.6);tick(t.kind==='rock'?900:160,.09,.35,'square');
 if(t.hp<=0){G.felled.push(t.id);t.r0??=t.solid[2];t.solid[2]=-9;t.fall=.001;for(const k in DROPS[t.kind])gain(k,DROPS[t.kind][k]);if(t.kind==='rock')setTree(t,'down');else scrape(300,.9,.5)}};
const place=()=>{if(G.mode!=='play')return;const k=Craft.held();if(BUILD[k])return buildIt(k);if(k==='sling')return startPull();if(k==='paddle')return say(G.aboard?'Push forward to paddle.':'You need a canoe to paddle.');if(k==='sap')return say('Sticky and waterproof. It would seal a boat.');if(k==='pebble')return say('Hold a slingshot to shoot these.');if(k&&ITEMS[k].eat)return eat(k);if(!PLACE[k]){if(k==='conch'&&!under)blowConch();else if(aim&&aim.type!=='thing')act();else if(k==='conch')say('Only bubbles come out. Try it above the water.');else if(k==='torch')say('Light it at a burning campfire first.');else if(k==='moss')say('Heat it over the campfire to turn it into gel.');else if(k==='weed')say('Burn it on the campfire. The ash is worth keeping.');else if(k==='gel')say('Soft and slippery. Stir it into boiled water, or add it to warm wraps.');else if(k==='soda')say('Pale, salty ash. With oil and water it could become soap.');else if(k==='rod')say('Stand at the edge of the sea and face the open water.');else if(k==='bait')say('Hold your fishing rod and cast. The bait goes on the hook by itself.');else if(k==='fishhook')say('It needs a long pole and a line. Try the workbench.');else if(SEA_LIFE[k])say('Roast it on the campfire first.');else if(k==='crab'||k==='bread')say('Roast it on the campfire first.');else if(k==='coconut')say('Too hard to bite. Split it with a sharp flake in the crafting grid.');else if(k==='thyme')say('It smells of home cooking. Put it in boiled water to make a tonic.');else if(k==='aloe')say('Cut it open with a sharp flake to get the cool gel inside.');else if(k==='wrap')say('Warm and wet. Lay it on a sleeper to soften the crust.');else if(k==='oil')say('Clear golden oil. Rub it into the cracks once the salt is washed away.');else if(k==='shell')say('An empty bowl. Fill it at the spring.');else if(k==='bowdrill')say(G.camp?'Go to your campfire to use it.':'It needs a campfire to light. Build one at the workbench.');return}
 if(k==='canoelog'&&G.boat&&Math.hypot(G.boat.x-G.x,G.boat.z-G.z)<60)return say('You already have a canoe close by.');if(k==='campfire'&&G.camp)return say('One campfire is enough for tonight.');if(!spot?.ok)return say(spot?.why||'Not here. Find flat, dry, open ground.');
 if(k==='bed'){G.beds.push([spot.x,spot.y,spot.z,G.yaw]);say('Sleep here when it gets dark.')}else if(k==='chest'){if(G.chests.length>11)return say('Twelve chests is plenty.');G.chests.push([spot.x,spot.y,spot.z,G.yaw,Array(24).fill(null)]);say(touch?'Tap Open chest to put things inside.':'Look at the chest and press E to open it.',6)}else if(k==='bench'){if(G.benches.length>3)G.benches.shift();G.benches.push([spot.x,spot.y,spot.z,G.yaw]);say(touch?'Tap Use workbench for bigger recipes.':'Look at the workbench and press E for bigger recipes.',6)}
 else if(k==='canoelog'){G.boat={x:spot.x,z:spot.z,yaw:G.yaw+Math.PI/2,s:0,n:0};say('One big log. Shape it with your axe.',6)}else if(k==='campfire'){G.camp=[spot.x,spot.y,spot.z];say(has('bowdrill')?'Now use the bow drill on it.':'Now you need a bow drill to light it.')}else{if(G.torches.length>15)G.torches.shift();G.torches.push(k==='lantern'?[spot.x,spot.y,spot.z,1]:[spot.x,spot.y,spot.z])}
 Craft.useHeld();rebuild();tick(180,.15,.35);scrape(600,.12,.3)};
addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey)return;const c=e.code;if(e.target.tagName==='INPUT'){if(c==='Enter'||c==='Escape')e.target.blur();return}
 if(menuNow()&&!['bench','end'].includes(menuNow().id)&&G.mode!=='bench'){if((c==='Escape'||c==='KeyP'||c==='KeyM')&&!e.repeat&&performance.now()-pausedAt>300)menuBack();return}
 const lr=c==='ArrowLeft'||c==='KeyA'?-1:c==='ArrowRight'||c==='KeyD'?1:0;
 if(G.mode==='climb'){if(lr&&!e.repeat)reachUp(lr);if(c==='Escape'){closeWork();G.mode='play'}e.preventDefault();return}
 if(G.mode==='read'){if(lr)turnDir=lr;if((c==='Space'||c==='Enter')&&!e.repeat)found===3&&tellT<5.5?closeDrum():markIt();if(c==='Escape')closeDrum();e.preventDefault();return}
 if(G.mode==='talk'){if((c==='Space'||c==='KeyE')&&!e.repeat)tapTalk();if(c==='Escape')stopTalk();e.preventDefault();return}
 if(G.mode==='fish'){if(c==='Space'||c==='KeyE'){if(!e.repeat){tapFish();holding=true}}if(c==='Escape')stopFish();e.preventDefault();return}
 if(G.mode==='wake'){if(c==='Space'){holding=true;e.preventDefault()}if(c==='Escape'){stopWake();G.mode='play'}return}
 if(G.mode==='work'){if(c==='ArrowLeft'||c==='KeyA')pull(-1);if(c==='ArrowRight'||c==='KeyD')pull(1);if(c==='Space')holding=true;e.preventDefault();return}
 if(G.mode==='quick'){if(c==='KeyR'&&!e.repeat||c==='Enter'||c==='KeyE')quickEnd(true);else if(lr)quickMove(lr);else if(c==='KeyG'&&!e.repeat)quickDrop(e.shiftKey);else if(c==='Escape')quickEnd();e.preventDefault();return}
 if(c==='KeyQ'||c==='KeyI'||(c==='Tab'&&G.mode==='play')||((c==='Escape'||c==='KeyE')&&G.mode==='bench')){if(!e.repeat)bench(G.mode==='play');e.preventDefault();return}
 if(G.mode==='bench'&&c==='KeyG'&&!e.repeat)return Craft.dropNow();
 if(G.mode==='play'&&(c==='Escape'||c==='KeyP')&&!e.repeat){e.preventDefault();return pauseOn()}
 if(G.mode!=='play')return;keys[c]=1;if(c==='KeyE'&&!e.repeat){doing=press()}if(c==='KeyF'&&!e.repeat)place();if(/^Digit[1-8]$/.test(c))Craft.pickSlot(+c[5]-1);if(c==='KeyR'&&!e.repeat)return quickOpen('key');if(c==='KeyM'&&!e.repeat)return openMap();if(c==='KeyH')say(hintText(),7);if(c==='KeyG'&&!e.repeat&&!Craft.dropHeld(e.shiftKey))say('Your hand is empty.');if(/Arrow|Space/.test(c))e.preventDefault()});
addEventListener('keyup',e=>{if(e.code==='KeyR'&&Q?.by==='key'&&performance.now()-Q.t>260)quickEnd(true);keys[e.code]=0;if(e.code==='KeyE'||e.code==='KeyF')letGo();if(G.mode==='read')turnDir=0;if(e.code==='KeyE')doing=false;if(e.code==='Space'||(e.code==='KeyE'&&G.mode==='fish'))holding=false});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;holding=doing=pulling=false;arc.visible=false});
$('take').addEventListener('pointerdown',e=>{e.preventDefault();doing=press()});$('take').onclick=e=>{if(e.detail===0)act()};addEventListener('pointerup',()=>{doing=false;letGo()});addEventListener('pointercancel',()=>{pulling=false;arc.visible=false});
// on a touch screen, keep your thumb on the slingshot button and slide it to aim
let slide=null;$('lay').addEventListener('pointerdown',e=>{if(Craft.held()!=='sling')return;e.preventDefault();slide=[e.clientX,e.clientY];$('lay').setPointerCapture?.(e.pointerId);startPull()});$('lay').addEventListener('pointermove',e=>{if(!pulling||!slide||document.pointerLockElement)return;look(e.clientX-slide[0],e.clientY-slide[1],.004);slide=[e.clientX,e.clientY]});
$('lay').onclick=e=>{if(Craft.held()==='sling')return;place();e.currentTarget.blur()};canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{if(Q&&e.deltaY)return quickMove(Math.sign(e.deltaY));if(G.mode==='play'&&e.deltaY)Craft.pickSlot(Craft.sel+Math.sign(e.deltaY))},{passive:true});
$('ideas').onclick=()=>bench(true);$('back').onclick=()=>bench(false);$('hint').onclick=()=>{pauseOff();say(hintText(),9)};$('stop').onclick=()=>pauseOn();$('maps').onclick=()=>openMap();$('maps2').onclick=()=>openMap();
$('mute').onclick=()=>{muted=!muted;if(master)master.gain.value=muted?0:.8;$('mute').textContent=muted?'Sound off':'Sound on';$('mute').setAttribute('aria-pressed',muted)};
const look=(dx,dy,k)=>{G.yaw-=dx*k;G.pitch=clamp(G.pitch-dy*k,-1.35,1.2)};
const fingers={};let joy=null;
// ---------- game controller (Retroid, Xbox, PlayStation, Bluetooth pads) ----------
// each controller button simply presses the matching key, so the rest of the game needs no changes
let bumpT=0,padMove=null,padWas={},padWait=0;
const usePad=on=>{if(on===padOn)return;padOn=on;document.body.classList.toggle('pad',on);if(on)$('keys').innerHTML=['<kbd>Left stick</kbd>walk, push fully to run','<kbd>Right stick</kbd>look around','<kbd>A</kbd>pick up, hold to chop','<kbd>X</kbd>place or use','<kbd>Y</kbd>craft','<kbd>B</kbd>go back','<kbd>L1</kbd><kbd>R1</kbd>choose an item, hold for all','<kbd>Select</kbd>map','<kbd>Press left stick</kbd>think of a hint','<kbd>Start</kbd>menu'].map(t=>`<div>${t}</div>`).join('')};
addEventListener('pointerdown',()=>{usePad(false);ac?.resume?.()});addEventListener('keydown',e=>{if(e.isTrusted)usePad(false)});
const sendKey=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true}));
// in menus the stick jumps to the nearest button in that direction
const menuNow=()=>['me','files','map','pause','bench','end','start'].map($).find(m=>m&&!m.hidden),buttonsIn=m=>[...m.querySelectorAll('button,input')].filter(b=>!b.disabled&&b.offsetParent);
const menuGo=(dx,dy)=>{const m=menuNow();if(!m)return;const all=buttonsIn(m),at_=document.activeElement;let to=null;
 if(!m.contains(at_)||!/BUTTON|INPUT/.test(at_.tagName))to=(m.id==='bench'?m.querySelector('#book .can')||m.querySelector('#book button'):m.querySelector('.go:not([disabled])'))||all[0];else{const a=at_.getBoundingClientRect(),ax=a.x+a.width/2,ay=a.y+a.height/2;let best=1e9;for(const b of all){if(b===at_)continue;const q=b.getBoundingClientRect(),x=q.x+q.width/2-ax,y=q.y+q.height/2-ay,f=x*dx+y*dy,side=Math.abs(x*dy)+Math.abs(y*dx);if(f<4)continue;const d=f+side*2.2;if(d<best){best=d;to=b}}}
 if(to){to.focus({preventScroll:true});to.scrollIntoView({block:'nearest'});tick(500,.04,.06);padCursor()}};
const padCursor=()=>{const f=document.activeElement;if(G.mode==='bench'&&f?.closest('#bench')){const q=f.getBoundingClientRect();$('cursor').style.transform=`translate(${q.x+q.width/2-14}px,${q.y+q.height/2-40}px)`}};
const padStep=dt=>{let g=null;try{g=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected)}catch{}
 const b=i=>!!g&&(g.buttons[i]?.pressed||g.buttons[i]?.value>.5),ax=i=>{const v=g?.axes[i]||0;return Math.abs(v)<.18?0:(v-Math.sign(v)*.18)/.82};
 const lx=ax(0),ly=ax(1),now={a:b(0),b:b(1),x:b(2)||b(6),y:b(3),l:b(4),r:b(5),rt:b(7),hint:b(10),chart:b(8),start:b(9),left:b(14)||lx<-.5,right:b(15)||lx>.5,up:b(12)||ly<-.5,down:b(13)||ly>.5},was=padWas,hit=k=>now[k]&&!was[k],off=k=>!now[k]&&was[k];padWas=now;padMove=null;
 if(!g&&!Object.values(was).some(Boolean))return;if(Object.values(now).some(Boolean)||ax(2)||ax(3))usePad(true);
 const m=G.mode;
 if(menuNow()){if(was.a&&!now.a){sendKey('KeyE',false);sendKey('Space',false)}
  const dx=(now.right?1:0)-(now.left?1:0),dy=(now.down?1:0)-(now.up?1:0);if(dx||dy){if((padWait-=dt)<=0){menuGo(dy?0:dx,dy);padWait=(was.left||was.right||was.up||was.down)?.13:.38}}else padWait=0;
  if(hit('a')||(hit('start')&&m!=='bench'&&m!=='pause')){const f=document.activeElement;if(f?.tagName==='BUTTON'&&menuNow().contains(f)){f.click();if(m==='bench')padCursor()}else menuGo(0,1)}
  if(m!=='bench'&&menuNow()&&(hit('b')||(m==='pause'&&(hit('start')||hit('chart')))))return menuBack();
  if(m==='bench'&&hit('x'))Craft.dropNow();if(m==='bench'&&(hit('b')||hit('y')))sendKey('Escape',true);return}
 if(m==='quick'){const sx=ax(2),dx=(now.right||sx>.5?1:0)-(now.left||sx<-.5?1:0);if(dx){if((padWait-=dt)<=0){quickMove(dx);padWait=was.moving?.13:.34}now.moving=1}else padWait=0;
  if(bump){const o=bump==='l'?'r':'l';if(hit(o))quickMove(o==='r'?1:-1);if(!now[bump]){bump=null;return quickEnd(true)}}if(hit('a')){bump=null;return quickEnd(true)}if(hit('b')){bump=null;return quickEnd()}if(hit('x'))quickDrop();return}
 if(m==='play'){const l=Math.hypot(lx,ly);let mx=lx,my=ly;if(!l&&(b(12)||b(13)||b(14)||b(15))){mx=(b(15)?1:0)-(b(14)?1:0);my=(b(13)?1:0)-(b(12)?1:0)}if(mx||my)padMove={dx:mx,dy:my};
  const rx=ax(2),ry=ax(3);if(rx||ry)look(rx*Math.abs(rx)*2.9*dt,ry*Math.abs(ry)*2*dt,1);
  if(hit('a')||hit('rt'))sendKey('KeyE',true);if((off('a')||off('rt'))&&!now.a&&!now.rt)sendKey('KeyE',false);if(hit('x'))sendKey('KeyF',true);if(off('x'))sendKey('KeyF',false);
  if(hit('y')){sendKey('KeyQ',true);menuGo(0,1)}for(const s of['l','r']){if(hit(s)){bump=s;bumpT=0}if(bump===s){if(now[s]){if((bumpT+=dt)>.26)return quickOpen('pad')}else{bump=null;Craft.pickSlot(Craft.sel+(s==='r'?1:-1))}}}if(hit('hint'))sendKey('KeyH',true);if(hit('start'))return pauseOn();if(hit('chart'))return openMap();if(hit('b'))sendKey('Space',true);if(off('b'))sendKey('Space',false);return}
 // making fire, waking, climbing, reading the drum
 const L=now.left||now.l,R=now.right||now.r,L0=was.left||was.l,R0=was.right||was.r;if(L&&!L0)sendKey('ArrowLeft',true);if(R&&!R0)sendKey('ArrowRight',true);if(!L&&L0)sendKey('ArrowLeft',false);if(!R&&R0)sendKey('ArrowRight',false);
 if(hit('a'))sendKey('Space',true);if(off('a')){sendKey('Space',false);sendKey('KeyE',false)}if(hit('b'))sendKey('Escape',true)};
canvas.addEventListener('pointerdown',e=>{if(Q)return quickEnd(Q.by==='key');if(G.mode==='talk')return tapTalk();if(G.mode==='fish'){tapFish();holding=true;return}if(G.mode!=='play')return;if(e.pointerType==='touch'){if(e.clientX<innerWidth*.45&&!joy){joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};const s=$('stick');s.hidden=false;s.style.left=e.clientX-55+'px';s.style.top=e.clientY-55+'px';s.firstChild.style.transform=''}else fingers[e.pointerId]=[e.clientX,e.clientY]}else{fingers[e.pointerId]=[e.clientX,e.clientY];if(document.pointerLockElement!==canvas)lock();if(e.button===2)place();else{doing=press()}}canvas.setPointerCapture?.(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(G.mode!=='play'||document.pointerLockElement)return;if(joy?.id===e.pointerId){let x=e.clientX-joy.x,y=e.clientY-joy.y,l=Math.hypot(x,y),m=Math.min(1,48/Math.max(l,1));x*=m;y*=m;joy.dx=x/48;joy.dy=y/48;$('stick').firstChild.style.transform=`translate(${x}px,${y}px)`}else if(fingers[e.pointerId]){const f=fingers[e.pointerId];look(e.clientX-f[0],e.clientY-f[1],.005);f[0]=e.clientX;f[1]=e.clientY}});
for(const k of['pointerup','pointercancel'])canvas.addEventListener(k,e=>{delete fingers[e.pointerId];if(joy?.id===e.pointerId){joy=null;$('stick').hidden=true}});
document.addEventListener('mousemove',e=>{if(Q?.by==='key'&&document.pointerLockElement){slideX+=clamp(e.movementX,-120,120);while(Math.abs(slideX)>45){const d=Math.sign(slideX);slideX-=45*d;quickMove(d)}return}if(document.pointerLockElement===canvas&&G.mode==='play')look(clamp(e.movementX,-120,120),clamp(e.movementY,-120,120),.0022)});

// ---------- your character ----------
const picked=m=>Object.fromEntries(Object.keys(LOOKS).map(k=>[k,LOOKS[k][m[k]]??LOOKS[k][0]]));
const hey=(a,b)=>G.me.name?a+G.me.name+b:'';
// the hands you see in front of you
const showMe=()=>{const o=picked(G.me);arm.geometry.dispose();arm.geometry=soft([...bone([.03,-.5,.2],[.005,-.13,.0],.058,.04,o.skin),[new THREE.TorusGeometry(.043,.013,8,18),o.trim,at(.008,-.115,.004,1.3)],egg(0,-.045,-.015,.052,.055,.05,o.skin),...[-.036,-.012,.012,.036].map((x,i)=>egg(x,-.03-.004*Math.abs(i-1.5),-.058,.0135,.024,.022,o.skin)),egg(-.05,-.04,-.03,.016,.032,.02,o.skin,.5,.5)]);mitts.forEach(m=>{m.geometry.dispose();m.geometry=mittG(o.skin,o.trim)})};
const wholeMe=m=>{const o=picked(m),k=o.skin,c=o.cloth,t=o.trim,tunic=o.outfit==='Tunic';return soft([
 ...(tunic?[turned([[.235,.46],[.2,.62],[.17,.82],[.13,1.0],[.135,1.08],[.155,1.2],[.15,1.29],[.09,1.36],[.04,1.375]],c,at(0,0,0,0,0,0,1,1,.76)),turned([[.238,.455],[.236,.49],[.23,.52]],t,at(0,0,0,0,0,0,1,1,.77)),turned([[.137,.98],[.139,1.03]],t,at(0,0,0,0,0,0,1.01,1,.8))]
  :[turned([[.02,.8],[.165,.81],[.16,.9],[.145,1.0],[.155,1.1],[.17,1.2],[.165,1.29],[.09,1.36],[.04,1.375]],c,at(0,0,0,0,0,0,1,1,.72)),turned([[.168,.8],[.168,.835]],t,at(0,0,0,0,0,0,1.01,1,.74)),...both(q=>bone([q*.078,.8,0],[q*.095,.5,.005],.092,.085,t))]),
 ...bone([0,1.34,0],[0,1.45,.005],.047,.043,k),...headParts(1.55,.01,false,{skin:k,hair:o.hair,trim:t,style:o.style}),
 ...both(q=>[...bone([q*.085,.78,0],[q*.09,.42,.01],.075,.052,k),...bone([q*.09,.42,.01],[q*.092,.07,-.01],.05,.034,k),egg(q*.092,.035,.045,.043,.035,.1,k),...bone([q*.158,1.28,0],[q*.21,1.03,0],.056,.044,c),...bone([q*.21,1.03,0],[q*.235,.8,.03],.037,.028,k),[new THREE.TorusGeometry(.034,.011,8,14),t,at(q*.233,.835,.026,1.7,0,0)],egg(q*.24,.74,.035,.026,.05,.032,k)])])};
let view=null,turnMe=-.35;
const viewOn=()=>{if(view)return;try{const c=$('mview').cloneNode();$('mview').replaceWith(c);const R=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true}),S=new THREE.Scene(),K=new THREE.PerspectiveCamera(24,1,.1,20),m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));S.add(new THREE.HemisphereLight('#fff1de','#7a5a48',2.2),m);const l=new THREE.DirectionalLight('#fff3e0',2.4);l.position.set(1.5,2.5,3);S.add(l);const w=c.clientWidth,h=c.clientHeight;R.setPixelRatio(Math.min(2,devicePixelRatio));R.setSize(w,h,false);K.aspect=w/h;K.position.set(0,1.02,4.6);K.lookAt(0,.9,0);K.updateProjectionMatrix();let drag=null;c.onpointerdown=e=>{drag=e.clientX;c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(drag!==null){turnMe+=(e.clientX-drag)*.012;drag=e.clientX}};c.onpointerup=()=>drag=null;
  view={m,R,id:setInterval(()=>{if(!calm&&drag===null)turnMe+=.012;m.rotation.y=turnMe;R.render(S,K)},33)}}catch(e){view=null}};
const viewOff=()=>{if(!view)return;clearInterval(view.id);view.m.geometry.dispose();view.R.dispose();view.R.forceContextLoss();view=null};
const NAMES={skin:'Skin',style:'Hair',hair:'Hair colour',outfit:'Clothes',cloth:'Colour',trim:'Second colour'};
const drawMe=()=>{const f=document.activeElement?.dataset?.m;$('mopts').innerHTML=Object.keys(LOOKS).map(k=>`<fieldset><legend>${NAMES[k]}</legend>${LOOKS[k].map((v,i)=>v[0]==='#'?`<button class="sw" style="background:${v}" data-m="${k}-${i}" aria-pressed="${G.me[k]===i}" aria-label="${NAMES[k]} ${i+1}"></button>`:`<button data-m="${k}-${i}" aria-pressed="${G.me[k]===i}">${v}</button>`).join('')}</fieldset>`).join('');if(f)document.querySelector(`[data-m="${f}"]`)?.focus({preventScroll:true});if(view){view.m.geometry.dispose();view.m.geometry=wholeMe(G.me)}showMe()};
$('mopts').onclick=e=>{const b=e.target.closest('[data-m]');if(!b)return;const[k,i]=b.dataset.m.split('-');G.me[k]=+i;b.focus();drawMe();tick(520,.05,.08)};
$('mrand').onclick=()=>{for(const k in LOOKS)G.me[k]=Math.floor(Math.random()*LOOKS[k].length);drawMe();tick(520,.05,.08)};
$('myname').oninput=e=>{G.me.name=e.target.value.replace(/[<>&"]/g,'').slice(0,16).trim()};

// ---------- pause menu, save files and the title card ----------
let pausedAt=0,backTo='start',after=null,sure='';
const MENUS=['start','pause','files','me','map'],show=id=>{for(const k of MENUS)$(k).hidden=k!==id;if(id!=='me')viewOff();const b=id&&$(id).querySelector('.go');if(b&&padOn)b.focus()};
const timeOf=s=>s<3600?Math.max(1,Math.round(s/60))+' min':Math.floor(s/3600)+' h '+Math.round(s%3600/60)+' min';
const started=()=>G.taken.length||G.made.length||G.lit||G.played>5;
const pauseOn=()=>{if(G.mode!=='play')return;const ok=save();G.mode='pause';pausedAt=performance.now();for(const k in keys)keys[k]=0;doing=holding=pulling=false;arc.visible=false;joy=null;$('stick').hidden=true;sendKey('KeyE',false);unlock();$('hud').hidden=true;$('keys2').innerHTML=$('keys').innerHTML;$('pw').textContent=`${G.me.name?G.me.name+', d':'D'}ay ${G.day}. `+(ok?`Your game is saved in file ${fileNo}.`:'This browser is not letting the game save.');show('pause')};
const pauseOff=()=>{show('');G.mode='play';$('hud').hidden=false;document.activeElement?.blur();lock()};
const titleCard=()=>{const p=started();$('play').textContent=p?`Carry on (${G.me.name?G.me.name+', ':''}day ${G.day})`:'Wake up';$('newgame').hidden=!p;show('start')};
const toTitle=()=>{save();G.mode='start';$('hud').hidden=true;titleCard()};
const openFiles=msg=>{backTo=G.mode==='pause'?'pause':'start';sure='';$('fm').textContent=msg||'The game saves by itself into the file you are playing. You can keep three different games.';drawFiles();show('files')};
const drawFiles=()=>{const busy=G.mode==='pause'||started();$('flist').innerHTML=[1,2,3].map(n=>{const me_=n===fileNo&&busy,o=me_?G:readFile(n),b=(act,t,c='')=>`<button data-f="${act}-${n}" class="${sure===act+'-'+n?'sure':c}">${sure===act+'-'+n?{copy:'Yes, replace it',wipe:'Yes, delete it'}[act]:t}</button>`;
 return`<div class="file ${me_?'now':''}"><div><b>File ${n}${o?.me?.name?': '+o.me.name.replace(/[<>&"]/g,''):''}</b><span>${o?`Day ${+o.day||1}, ${timeOf(+o.played||0)} played${me_?'. Playing now':o.saved?'. Saved '+new Date(o.saved).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):''}`:'Empty'}</span></div><div class="row">${me_?(G.mode==='pause'?'':b('play','Play','go')):b('play',o?'Play':'New game',o?'go':'')}${!me_&&busy?b('copy','Copy my game here'):''}${o&&!(me_&&G.mode==='pause')?b('wipe','Delete'):''}</div></div>`}).join('')};
// change to another file. An empty file starts a new game, beginning with your character
const openFile=n=>{if(G.mode==='pause')save();fileNo=n;try{localStorage.setItem('first-fire-slot',n)}catch{}const o=readFile(n);later.length=0;Craft.known=notesOf(n);G=o?{...fresh(),...o,me:{...freshMe(),...o.me},mode:'start'}:fresh();cam.position.y=1e4;flameMat.uniforms.k.value=0;glow.intensity=0;warned=0;cold=false;ending='';load();$('hud').hidden=true;o?begin():openMe(begin)};
const openMe=then=>{backTo=G.mode==='pause'?'pause':'start';after=then||null;$('mdone').textContent=then?'Wake up':'Done';$('myname').value=G.me.name;show('me');viewOn();drawMe();document.activeElement?.blur()};
const menuBack=()=>{const m=menuNow()?.id;if(m==='me'){if(G.mode==='pause'||started())save();if(after){const f=after;after=null;show('');f()}else backTo==='pause'?show('pause'):titleCard()}else if(m==='map')mapFrom==='play'?pauseOff():show('pause');else if(m==='files')backTo==='pause'?show('pause'):titleCard();else if(m==='pause')pauseOff()};
$('flist').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;const[act,n_]=b.dataset.f.split('-'),n=+n_,full=!!readFile(n);tick(500,.05,.08);
 if(act==='play')return openFile(n);if((act==='wipe'||full)&&sure!==b.dataset.f)sure=b.dataset.f;else{sure='';try{if(act==='copy'){localStorage.setItem(keyOf(n),JSON.stringify({...G,saved:Date.now()}));localStorage.setItem(keyOf(n,'notebook'),JSON.stringify([...Craft.known]));$('fm').textContent=`Copied. File ${n} now holds a copy of this game. You are still playing file ${fileNo}.`}
  else{localStorage.removeItem(keyOf(n));localStorage.removeItem(keyOf(n,'notebook'));$('fm').textContent=`File ${n} is empty now.`;if(n===fileNo){later.length=0;G=fresh();Craft.known=[];load()}}}catch{$('fm').textContent='This browser is not letting the game save.'}}drawFiles();(document.querySelector(`[data-f="${b.dataset.f}"]`)||$('fback')).focus()};
$('goon').onclick=()=>pauseOff();$('leave').onclick=toTitle;$('files1').onclick=$('files2').onclick=()=>openFiles();$('me1').onclick=$('me2').onclick=()=>openMe();$('fback').onclick=$('mdone').onclick=menuBack;
$('newgame').onclick=()=>{const n=[1,2,3].find(n=>n!==fileNo&&!readFile(n));n?openFile(n):openFiles('All three files are in use. Delete one to start a new game.')};
// ---------- the map: only shows where you have been ----------
const CH=100,cellW=HALF*2/CH;let bits=null,chartAt='',mapFrom='play',near_=0,paper=null;
const readChart=()=>{bits=new Uint8Array(CH*CH);const s=G.chart||'';for(let i=0;i<s.length;i++){const v=parseInt(s[i],16)||0;for(let j=0;j<4;j++)bits[i*4+j]=v>>j&1}};
const writeChart=()=>{let s='';for(let i=0;i<CH*CH;i+=4)s+=(bits[i]|bits[i+1]<<1|bits[i+2]<<2|bits[i+3]<<3).toString(16);G.chart=s};
const known=(x,z)=>!!bits?.[clamp(Math.floor((z+HALF)/cellW),0,CH-1)*CH+clamp(Math.floor((x+HALF)/cellW),0,CH-1)];
const chartStep=()=>{const i=Math.floor((G.x+HALF)/cellW),j=Math.floor((G.z+HALF)/cellW),id=i+','+j+','+G.top;if(id===chartAt)return;if(!bits)readChart();chartAt=id;const R=Math.ceil((G.top?120:27)/cellW);let some=0;for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++){const X=i+a,Z=j+b;if(a*a+b*b<=R*R&&X>=0&&Z>=0&&X<CH&&Z<CH&&!bits[Z*CH+X]){bits[Z*CH+X]=1;some=1}}if(some)writeChart()};
// the island drawn like ink and watercolour on old paper
const drawPaper=()=>{const n=480,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d'),im=x.createImageData(n,n),d=im.data,q=HALF*2/n,pd=BUMP.patch.value.image.data;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const X=i*q-HALF+.5,Z=j*q-HALF+.5,h=ground(X,Z),s=clamp((h-ground(X+q,Z+q))*.22,-.35,.35),k=(j*n+i)*4;let a;if(h<0){const t=clamp(-h/13,0,1);a=[150-62*t,190-50*t,186-26*t]}else if(h<2.6)a=[126,112,98];else{const t=clamp(h/75,0,1),b=pd[(Math.floor(j/n*TEX)*TEX+Math.floor(i/n*TEX))*4]/255;a=[156-30*b+50*t,172-14*b+8*t,104-16*b+48*t]}if(h>=0&&(ground(X-q,Z)<0||ground(X+q,Z)<0||ground(X,Z-q)<0||ground(X,Z+q)<0))a=[52,40,33];const v=(h<0?1:1+s)*(.97+.06*chance(k,3));d[k]=a[0]*v;d[k+1]=a[1]*v;d[k+2]=a[2]*v;d[k+3]=255}x.putImageData(im,0,0);
 for(const t of targets){if(t.kind==='rock')continue;x.fillStyle=t.kind==='palm'?'#5f8238':'#3f6330';x.beginPath();x.arc((t.x+HALF)/q,(t.z+HALF)/q,1.7,0,7);x.fill()}return c};
const PLACES=()=>[['Spring','#59b7d9',G.did.spring||known(spring.x,spring.z)?[spring]:[]],['Campfire','#ff7a2a',G.camp?[{x:G.camp[0],z:G.camp[2]}]:[]],['Bed','#7fa04a',G.beds.map(b=>({x:b[0],z:b[2]}))],['Workbench','#d9a05e',G.benches.map(b=>({x:b[0],z:b[2]}))],['Chest','#8a5a34',G.chests.map(b=>({x:b[0],z:b[2]}))],['Canoe','#e8dcc4',G.boat?[G.boat]:[]],
 ['Sleeper','#b8b0aa',sleepers.filter((p,i)=>!(G.friend?.food&&G.wake?.i===i))],['Stone tower','#4a4650',[TOWER]],['Old logs','#d9e86a',glades.filter(g=>!g.busy)],['Dasheen','#2f8a4a',patches.filter(p=>!p.busy)],['Jackspana','#c0392b',nests.filter(n=>n.live)],['Great tree','#2c5a26',bigTree?[bigTree]:[]],['Small island','#f0d48a',[CAY]],['Something hidden','#fff',relics.filter(r=>!G.finds.includes(r.id)),'?']].map(([n,c,l,t])=>[n,c,l.filter(p=>known(p.x,p.z)),t]).filter(p=>p[2].length);
const drawMap=()=>{if(!bits)readChart();paper||=drawPaper();const c=$('mcan'),x=c.getContext('2d'),W=c.width;let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let j=0;j<CH;j++)for(let i=0;i<CH;i++)if(bits[j*CH+i]){x0=Math.min(x0,i);x1=Math.max(x1,i+1);z0=Math.min(z0,j);z1=Math.max(z1,j+1)}
 const span=near_?70:Math.max(110,Math.max(x1-x0,z1-z0)*cellW+14),cx=near_?G.x:(x0+x1)/2*cellW-HALF,cz=near_?G.z:(z0+z1)/2*cellW-HALF,k=W/span,P=(X,Z)=>[(X-cx)*k+W/2,(Z-cz)*k+W/2],o=P(-HALF,-HALF),S_=HALF*2*k;
 const fog=document.createElement('canvas');fog.width=fog.height=CH;const f=fog.getContext('2d'),im=f.createImageData(CH,CH);bits.forEach((b,i)=>im.data[i*4+3]=b?255:0);f.putImageData(im,0,0);const lay=document.createElement('canvas');lay.width=lay.height=W;const l=lay.getContext('2d');l.imageSmoothingQuality='high';l.filter='blur(7px)';l.drawImage(fog,...o,S_,S_);l.filter='none';l.globalCompositeOperation='source-in';l.drawImage(paper,...o,S_,S_);
 x.fillStyle='#d9c49a';x.fillRect(0,0,W,W);x.strokeStyle='#b99d6a55';x.lineWidth=1.5;for(let i=1;i<8;i++){x.beginPath();x.moveTo(i*W/8,0);x.lineTo(i*W/8,W);x.moveTo(0,i*W/8);x.lineTo(W,i*W/8);x.stroke()}x.drawImage(lay,0,0);
 const pl=PLACES();x.lineWidth=2.5;x.textAlign='center';x.textBaseline='middle';for(const[n,col,list,t]of pl)for(const p of list){const[a,b]=P(p.x,p.z);if(a<8||b<8||a>W-8||b>W-8)continue;x.fillStyle=col;x.strokeStyle='#2a211c';x.beginPath();x.arc(a,b,t?11:9,0,7);x.fill();x.stroke();if(t){x.fillStyle='#2a211c';x.font='700 16px "Familjen Grotesk",sans-serif';x.fillText(t,a,b+1)}}
 for(const o of others()){const[a,b]=P(o.x,o.z);x.fillStyle=o.col;x.strokeStyle='#fff';x.beginPath();x.arc(a,b,10,0,7);x.fill();x.stroke();x.font='700 17px "Familjen Grotesk",sans-serif';x.lineWidth=4;x.strokeText(o.name,a,b-20);x.fillStyle='#2a211c';x.fillText(o.name,a,b-20);x.lineWidth=2.5}
 {const[a,b]=P(G.x,G.z);x.save();x.translate(a,b);x.rotate(-G.yaw);x.beginPath();x.moveTo(0,-19);x.lineTo(12,13);x.lineTo(0,6);x.lineTo(-12,13);x.closePath();x.fillStyle='#c8481a';x.strokeStyle='#fff';x.lineWidth=3;x.fill();x.stroke();x.restore()}
 x.fillStyle='#2a211c';x.font='700 20px "Familjen Grotesk",sans-serif';x.fillText('N',W-26,44);x.beginPath();x.moveTo(W-26,12);x.lineTo(W-19,30);x.lineTo(W-33,30);x.fill();
 const pc=Math.round(bits.reduce((a,b)=>a+b,0)/(CH*CH)*100);$('mkey').innerHTML=[['You','#c8481a',[1]],...pl].map(([n,c])=>`<div><i style="background:${c}"></i>${n}</div>`).join('');$('mgoal').innerHTML=`<b>${goalAt<0?'Keep building':GOALS[goalAt][0]}</b><br>${Math.max(1,pc)}% of the map uncovered`;
 $('fnh').textContent=`Finds from the old world: ${G.finds.length} of ${relics.length}`;$('fnl').innerHTML=relics.map(r=>G.finds.includes(r.id)?`<span>${r.name}</span>`:'<span class="no">?</span>').join('');$('mzoom').textContent=near_?'Show all':'Closer'};
const openMap=()=>{mapFrom=G.mode==='pause'?'pause':'play';if(mapFrom==='play')pauseOn();if(G.mode!=='pause')return;drawMap();show('map')};
$('mback').onclick=()=>menuBack();$('mzoom').onclick=()=>{near_^=1;drawMap()};
const others=()=>[];

// leaving the game window pauses it
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){if(Q)quickEnd();else pauseOn()}});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(Q)quickEnd();pauseOn()}});

// ---------- light through the day ----------
const SKY=[[-14,'#070b1c','#141a30','#8fa6d8',.7,.75],[-5,'#343b60','#a87468','#ff9a58',.0,.95],[1,'#56645f','#ee9636','#ff9a4c',1.7,.95],[9,'#5f8792','#f0b868','#ffb765',2.7,1.15],[34,'#3f8fd0','#cfe2e6','#fff0d8',3.3,1.5]].map(a=>[a[0],C(a[1]),C(a[2]),C(a[3]),a[4],a[5]]);
const daylight=()=>{const t=G.t,el=t<.8?34*(1-t/.8):t<1?-14*(t-.8)/.2:t<1.3?-14:t<1.5?-14+18*(t-1.3)/.2:4+30*(t-1.5)/.5,side=t<1.1?-1:t<1.65?1:1-2*ease(1.65,2,t);let i=0;while(i<SKY.length-2&&el>SKY[i+1][0])i++;const a=SKY[i],b=SKY[i+1],f=ease(a[0],b[0],el);
 U.top.value.copy(a[1]).lerp(b[1],f);U.low.value.copy(a[2]).lerp(b[2],f);U.sunCol.value.copy(a[3]).lerp(b[3],f);const r=el*Math.PI/180;U.sunDir.value.set(side*Math.cos(r)*.95,Math.sin(r),-Math.cos(r)*.3).normalize();U.night.value=1-ease(-12,-1,el);U.dusk.value=ease(-7,0,el)*ease(20,7,el);
 const I=a[4]+(b[4]-a[4])*f,moon=el<-5;sun.color.copy(U.sunCol.value);sun.intensity=I;const d=moon?new V3(.4,.8,-.35).normalize():U.sunDir.value;const X=Math.round(G.x/2)*2,Z=Math.round(G.z/2)*2,Y=ground(X,Z);sun.position.set(X+d.x*120,Y+Math.max(d.y,.035)*120,Z+d.z*120);sun.target.position.set(X,Y,Z);
 dim.intensity=.42*U.night.value+.12;fill.intensity=(a[5]+(b[5]-a[5])*f)*1.25+1.1*ease(-9,-1,el)*ease(16,5,el);fill.color.copy(U.top.value).lerp(U.low.value,.5).multiplyScalar(1.25);fill.groundColor.copy(U.low.value).multiplyScalar(.6);near.fog.color.copy(U.low.value).lerp(U.top.value,.2);renderer.toneMappingExposure=1.15;
 return el};
let warned=0;// the screen clears while you walk, and comes back when you stop or something changes
let lively=4,moveT=0;const wakeHud=(s=3)=>{lively=Math.max(lively,s)};
const hudStep=(dt,going)=>{moveT=going?moveT+dt:Math.min(0,moveT-dt);lively=Math.max(0,lively-dt);$('hud').classList.toggle('calm',!!(lively<=0&&moveT>.8))};
const words=(el)=>{const left=G.day===1&&G.t<=1?1-G.t:G.t<.8?(1-G.t)/1.6:G.t>1.4?(3-G.t)/1.6:0;$('day').firstElementChild.style.width=clamp(left*100,0,100)+'%';$('when').textContent=`Day ${G.day}. `+(G.t>1.3?el<-3?'First light':el<14?'Morning':'Midday':el>16?'Afternoon':el>5?'Late afternoon':el>-1?'Sunset':el>-9?G.lit?'Dusk':'Nearly dark. It is getting cold.':'Night');
 if(G.lit&&warned<1&&G.t>.68&&G.t<1){warned=1;say('It will be dark soon.')}
 if(!G.lit){if(warned<1&&el<9){warned=1;say('The light is turning gold. Not long until sunset.')}if(warned<2&&el<0){warned=2;say('The sun is gone. You can feel the cold coming.',5)}}};

// ---------- the game loop: runs many times a second ----------
const size=()=>{renderer.setSize(innerWidth,innerHeight,false);cam.aspect=farCam.aspect=innerWidth/innerHeight;cam.fov=farCam.fov=innerWidth<innerHeight?78:68;cam.updateProjectionMatrix();farCam.updateProjectionMatrix()};
addEventListener('resize',size);size();
let last=performance.now(),bob=0,slow=0,count=0,step=0;const eye=new V3(),want=new V3(),tmp=new V3();
const update=dt=>{padStep(dt);
 U.time.value+=dt;if(sayT>0&&(sayT-=dt)<=0)$('say').style.opacity=0;if(later.length&&sayT<=0&&G.mode==='play')say(...later.shift())
 const el=daylight();
 if(G.mode==='play'){
  if(!G.lit){G.t+=dt/DAY_SECONDS;if(G.t>=1)return finish(false)}else{const a=G.t;G.t+=dt/DAY_SECONDS;if(a<1.45&&G.t>=1.45){newDay();say(`Day ${G.day}. You made it through the night. New things have washed up on the beach.`,6)}if(G.t>=2)G.t-=2}
  G.played+=dt;body(dt,el);if(G.mode!=='play')return;if((sinceSave+=dt)>8){sinceSave=0;save()}
  let f=(keys.KeyW||keys.ArrowUp||0)-(keys.KeyS||keys.ArrowDown||0),s=(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0);if(joy||padMove){const j=joy||padMove;f=-j.dy;s=j.dx}
  hudStep(dt,Math.hypot(f,s)>.08);chartStep();if(G.aboard)rowStep(dt,f,s);const l=G.aboard?0:Math.hypot(f,s);if(l>.08){const v=(swim?(keys.ShiftLeft||keys.ShiftRight||((joy||padMove)&&l>.96)?3.6:2.6):(keys.ShiftLeft||keys.ShiftRight||((joy||padMove)&&l>.96)?RUN:WALK)*(ground(G.x,G.z)<-.5&&!G.top?.6:1))*Math.min(1,l)/l*dt,sn=Math.sin(G.yaw),cs=Math.cos(G.yaw),fl_=swim&&(deep<TOP-.05||G.pitch<-.28)?f*Math.cos(G.pitch):f;let x=G.x+(-sn*fl_+cs*s)*v,z=G.z+(-cs*fl_-sn*s)*v;
   for(const p of solid){if(p[2]<0||(G.top&&p===TOWER.s))continue;const dx=x-p[0],dz=z-p[1],d=Math.hypot(dx,dz),r=p[2]+.35;if(d<r&&d>0){x=p[0]+dx/d*r;z=p[1]+dz/d*r}}
   if(!G.did.tower&&Math.hypot(G.x-TOWER.x,G.z-TOWER.z)<30){G.did.tower=1;say('A tower of stone columns, as regular as if someone had built it. But this is what lava does when it cools slowly.',9)}
   if(G.top){for(const[q,R]of[[TOWER.desk,1.15],[TOWER.fire,1.45]]){const dx=x-q[0],dz=z-q[1],d=Math.hypot(dx,dz);if(d<R&&d>0){x=q[0]+dx/d*R;z=q[1]+dz/d*R}}const dx=x-TOWER.x,dz=z-TOWER.z,d=Math.hypot(dx,dz);if(d>5.7){x=TOWER.x+dx/d*5.7;z=TOWER.z+dz/d*5.7}}
   if(G.friend?.food){const dx=x-G.friend.x,dz=z-G.friend.z,d=Math.hypot(dx,dz);if(d<.6&&d>0){x=G.friend.x+dx/d*.6;z=G.friend.z+dz/d*.6}}
   [x,z]=wallPush(x,z);const h=stand(x,z),h0=stand(G.x,G.z),onFloor=h!==ground(x,z)||h0!==ground(G.x,G.z);const B=G.boat,off=B?Math.hypot(x-B.x,z-B.z):1e3,was=B?Math.hypot(G.x-B.x,G.z-B.z):1e3;if(h<-10.2&&(was<60?off>14&&off>was:h<h0))say(was<60?'The current pulls at you. Stay close to the canoe.':'The current is strong out here. You would need a boat. One very big log might do.',3);else if(!onCay()&&off>16&&(Math.hypot(x-SX,z-SZ)>(G.did.story?300:ROAM)||Math.abs(x)>288||Math.abs(z)>288)&&Math.hypot(x-SX,z-SZ)>Math.hypot(G.x-SX,G.z-SZ))say(G.did.story?'Thick forest and steep slopes. No way through here.':'This is as far as you dare to go.',2);
   else if(swim||(onFloor?h-h0<1.35:(h-h0)/v<1.3)){G.x=x;G.z=z}
   bob+=v*(swim?.9:1.75);if(bob-step>Math.PI){step=bob;under||scrape(h<.3?1900:h<2.6?800:1300,.09,.09)}}
  boatOff();swimStep(dt,f);
  aim=null;let best=REACH;const fx=-Math.sin(G.yaw),fz=-Math.cos(G.yaw);
  const see=(x,z,reach,narrow)=>{const dx=x-G.x,dz=z-G.z,d=Math.hypot(dx,dz);return d<reach&&(d<.9||(dx*fx+dz*fz)/d>narrow)?d:99};
  for(const l of loose){const d=see(l.x,l.z,best,.62);if(d<best){best=d;aim=l}}
  for(const t of things)if(t.m.visible&&(t.y>-.6||Math.abs(deep-t.y)<(swim?1.75:0))){const d=see(t.x,t.z,best,.62);if(d<best){best=d;aim=t}}
  if(!aim){best=9;const tryIt=(d,o)=>{if(d<best){best=d;aim=o}};if(G.camp)tryIt(see(G.camp[0],G.camp[2],2.9,.7)-.5,{type:'camp'});for(const b of G.benches)tryIt(see(b[0],b[2],2.8,.7)-.5,{type:'bench'});for(const c of G.chests)tryIt(see(c[0],c[2],2.6,.7)-.4,{type:'chest',c});for(const t of targets)if(t.hp>0)tryIt(see(t.x,t.z,t.solid[2]+2,.82)-t.solid[2],t);towerPlans(see,tryIt);if(G.boat)tryIt(see(G.boat.x,G.boat.z,3.6,.5)-1,{type:'plan',plan:boatPlan});for(const n of noddies)if(!flies(n))tryIt(see(n.x,n.z,3.4,.6)-1,{type:'plan',plan:noddyPlan(n)});for(const p of patches)if(!p.busy)tryIt(see(p.x,p.z,2.7,.6)-.3,{type:'plan',plan:frogPlan(p)});if(singer&&hush<=0)tryIt(see(singer.x,singer.z,2.7,.5)-.8,{type:'plan',plan:singerPlan});for(const g of glades)if(!g.busy)tryIt(see(g.x,g.z,hasFlies(g)&&darkOut()?5:2.8,.6)-.5,{type:'plan',plan:gladePlan(g)});if(!G.top)for(const n of nests)if(standing(n)&&Craft.held()!=='axe'&&(n.live?hives.includes(n):!G.nestGone.includes(n.id)))tryIt(see(n.x,n.z,2.9,.78)-.5,{type:'plan',plan:nestPlan(n)});if(!G.top)for(const l of lizards)if(l.g.visible&&!(l.tree&&Craft.held()==='axe'))tryIt(see(l.x,l.z,l.tree?2.5:2.9,l.tree?.86:.72)-(l.tree?.7:.4),l);if(G.friend&&!!G.friend.top===!!G.top)tryIt(see(G.friend.x,G.friend.z,2.9,.7)-.9,{type:'friend'});for(const p of sleepers)if(p.solid[2]>0)tryIt(see(p.x,p.z,2.6,.7),{type:'sleeper',p});tryIt(see(spring.x,spring.z,3.1,.6)-1,{type:'spring'});for(const r of relics)if(r.m.visible)tryIt(see(r.x,r.z,2.6,.5)-.8,{type:'relic',r});for(const b of G.beds)tryIt(see(b[0],b[2],2.3,.5)-.3,{type:'bed'});for(const p of ED.values())if(p.k==='door'){const q=edgePos(...p.c,p.e);tryIt(see(q[0],q[1],2.4,.7)-.6,{type:'door',p})}
   if(Craft.held()==='axe'&&(!aim||aim.type==='door')){const p=piece();if(p&&!(p.k==='door'&&aim))aim={type:'piece',p}}
   if(swim&&Math.abs(turtle.y-deep)<2.2)tryIt(see(turtle.x,turtle.z,4,.6),seaT);if(!aim&&!swim&&ground(G.x,G.z)<.8&&ground(G.x+fx*2.6,G.z+fz*2.6)<.12)aim={type:'sea'};if(canCast()&&(!aim||aim.type==='target'))aim={type:'sea'}}
  if(Craft.held()==='flake'&&aim?.type==='target'&&isBread(aim))aim={type:'plan',plan:sapPlan};
  if(G.aboard&&aim?.type!=='thing')aim=canCast()?{type:'sea'}:Craft.held()==='sling'?null:{type:'plan',plan:leavePlan};
  if(!aim||aim.type==='thing')for(const p of patches)if(!p.busy&&!frogUp(p)&&see(p.x,p.z,2.7,.93)<99)aim={type:'plan',plan:frogPlan(p)};if(singer&&hush<=0&&aim?.type==='thing'&&see(singer.x,singer.z,2.5,.9)<99)aim={type:'plan',plan:singerPlan};
  if(Craft.held()==='sling'&&(aim?.type==='target'||aim?.type==='sea'))aim=null;
  // where a held object would go
  const hk=Craft.held(),P=PLACE[hk];spot=null;if(P){const x=G.x+fx*P.far,z=G.z+fz*P.far,y=stand(x,z),fl=FL.has(kk(cellOf(x),cellOf(z)));spot={x,y,z,why:P.sea&&!nearSea(x,z)?'Too far from the water. A canoe is heavy to drag.':fl&&hk==='campfire'?'A fire on a wooden floor? That would be your last idea.':'',ok:(y>.7||P.sea&&y>.25)&&!(P.sea&&(fl||!nearSea(x,z)))&&!(fl&&hk==='campfire')&&(fl||Math.abs(stand(x+.5,z)-y)<.35&&Math.abs(stand(x,z+.5)-y)<.35)&&!solid.some(p=>Math.hypot(p[0]-x,p[1]-z)<p[2]+P.r)};phantom.scale.setScalar(1);phantom.geometry=LOOK[hk];phantom.position.set(x,y+(hk==='lit'?.42:.01),z);phantom.scale.setScalar(hk==='lit'?1.7:1);phantom.rotation.y=G.yaw;phantom.material.color.set(spot.ok?'#ffe2a0':'#e0402a')}
  const snapTo=BUILD[hk]?snap(hk):null;if(snapTo){phantom.geometry=LOOK[hk];phantom.scale.setScalar(1.004);poseP(phantom,snapTo);phantom.material.color.set(snapTo.why?'#e0402a':'#ffe2a0');spot=snapTo}
  if(doing&&aim?.type==='target'&&swing<=0)hit(aim);if(doing&&aim?.type==='thing'&&swing<=0)pickUp(aim);
  const hold=touch||padOn?'Hold: ':'',label=!aim?'':`<kbd>${padOn?'A':'E'}</kbd>`+(aim.type==='thing'?`${aim.k==='crab'?'Catch':'Pick up'} ${ITEMS[aim.k].name.toLowerCase()}${aim.n>1?' × '+aim.n:''}`:aim.type==='relic'?'Dig it out':aim.type==='bench'?'Use workbench':aim.type==='chest'?chestOff(aim.c)?'Pick up chest':'Open chest':aim.type==='camp'?campPlan()[0]:aim.type==='spring'?(has('shell')?'Fill a shell':'Drink from your hands'):aim.type==='sea'?(hk==='rod'?'Cast the line':hk==='shell'?'Fill with sea water':'Taste the sea'):aim.type==='bed'?'Sleep':aim.type==='door'?(aim.p.open?'Close door':'Open door'):aim.type==='piece'?'Take apart '+ITEMS[aim.p.k].name.toLowerCase():aim.type==='sleeper'?sleeperPlan(aim.p)[0]:aim.type==='friend'?friendPlan()[0]:aim.type==='plan'?aim.plan()[0]:aim.type==='lizard'?lizardPlan(aim)[0]:hold+(aim.kind==='rock'?'Break boulder':'Chop tree'));if($('take').innerHTML!==label)$('take').innerHTML=label;$('take').hidden=!label;
  const bite=hk&&ITEMS[hk].eat,can=P||BUILD[hk]||bite||(hk==='conch'&&!under)||hk==='sling';$('lay').hidden=!can;if(can){const n=hk==='lit'?'torch':ITEMS[hk].name.toLowerCase(),l=`<kbd>${padOn?'X':'F'}</kbd>`+(hk==='sling'?pulling?'Let go to shoot':`Hold to pull back (${Craft.count('pebble')})`:(bite?(bite.verb?bite.verb+' ':bite.food?'Eat ':'Drink '):hk==='conch'?'Blow ':'Place ')+n);if($('lay').innerHTML!==l)$('lay').innerHTML=l}
  const hurt=aim?.type==='target'&&aim.hp<HITS[aim.kind];$('hits').hidden=!hurt;if(hurt)$('hits').firstChild.style.width=aim.hp/HITS[aim.kind]*100+'%';words(el);crabWalk(dt);lizardStep(dt);waspStep(dt);if(!G.did.fishy&&G.lit&&ground(G.x,G.z)<.9&&!G.made.includes('rod')&&!later.length){G.did.fishy=1;later.push(['Small fish flash in the shallows. A hook, a line and a long pole would reach them.',6])}if(!G.did.slingy&&G.lit&&!G.made.includes('sling')&&!later.length&&fruits.some(f=>f.k==='coconut'&&hangs(f)&&Math.hypot(f.p.x-G.x,f.p.z-G.z)<5)){G.did.slingy=1;later.push(['Ripe coconuts, far out of reach. A forked branch and a cord could send a pebble that high.',6])}G.warm=Math.max(0,G.warm-dt);G.lungs=Math.max(0,G.lungs-dt);for(const c of G.cook)c.t-=dt;
 }
 meadow.step();relicStep(dt);pots.forEach((m,i)=>{const c=G.cook[i];m.visible=!!(c&&G.camp);if(m.visible){m.geometry=LOOK[c.t>0?c.k:COOK[c.k].to];const a=i*2.1+.6;m.position.set(G.camp[0]+Math.cos(a)*.5,G.camp[1]+.14,G.camp[2]+Math.sin(a)*.5);m.scale.setScalar(1.25)}});
 phantom.visible=G.mode==='play'&&!!spot;
 // swinging, falling trees, flying chips
 swing=Math.max(0,swing-dt*2.3);for(const t of targets){if(t.fall>0&&t.kind!=='rock'){t.fall+=dt;const a=Math.min(1.5,t.fall*t.fall*1.5);if(t.fall>1.9){t.fall=0;setTree(t,'down');burst(t.x+Math.sin(t.dir)*3,t.y+.4,t.z+Math.cos(t.dir)*3,'#5f8a3e');scrape(200,.35,.7)}else tilt(t,a)}else if(t.shake>0&&t.hp>0){t.shake-=dt;tilt(t,t.shake>0?Math.sin(t.shake*50)*t.shake*.09:0)}}
 if(chipT>0){chipT-=dt;for(const m of chips){m.userData.y-=9*dt;m.position.addScaledVector(m.userData,dt);m.rotation.x+=dt*9;m.visible=chipT>0}}
 {const w=swing>0?Math.sin(Math.min(1,(1-swing)*1.6)*Math.PI):0,b=calm?0:Math.sin(bob)*.012,tall=innerWidth<innerHeight;hand.visible=G.mode==='play'||G.mode==='quick'||G.mode==='talk'||(G.mode==='fish'&&TRIP?.phase!=='land');hand.position.set((tall?.2:.36)-w*.12,-.33+Math.abs(b)-w*.02,-.62-w*.16);hand.rotation.set(-w*1.05,.12+w*.25,w*.12);const own=hand.visible&&(Craft.held()==='lit'||Craft.held()==='lantern'),gl=G.glow&&!own&&!under&&darkOut();torchLight.color.set(gl?'#dcea86':'#ff9440');torchLight.intensity=own?(Craft.held()==='lit'?7:6)*(TALK?.35+spark*3:1):gl?4.6+.5*Math.sin(U.time.value*1.3):0}
 boatStep(dt,el);if(G.mode==='talk')talkStep(dt);flyStep(dt,el);frogStep(dt);slingStep(dt);
 glint.material.opacity=aim?.type==='thing'&&G.mode==='play'?.5+.15*Math.sin(U.time.value*5):0;if(aim?.type==='thing'){glint.position.set(aim.x,aim.y+.25,aim.z);glint.scale.setScalar(1.3)}
 iolaWalk(dt);replyLight(el);if(G.did.signal){beacon.fl.rotation.y=Math.atan2(G.x-TOWER.fire[0],G.z-TOWER.fire[1]);beacon.light.intensity=40+(calm?0:6*Math.sin(U.time.value*9))}
 if(G.mode==='fish')fishStep(dt,el);if(G.mode==='climb')climbStep(dt);if(G.mode==='read')drumStep(dt);if(G.mode==='answer')answerStep(dt);
 if(G.mode==='wake'||G.mode==='woke')wakeStep(dt,el);
 // making fire
 if(G.mode==='work'){
  lamp.intensity=(1-ease(-2,14,el))*2.2+(stage==='blow'?1.2+grow*4:0);
  if(stage==='drill'){heat=Math.max(0,heat-dt*8.5);bowX+=(side*.17-bowX)*Math.min(1,dt*16);bowG.position.x=bowX;spindle.rotation.y=-bowX*45;$('wb').lastElementChild.style.width=heat+'%'}
  else if(stage==='blow'){air=clamp(air+(holding?.62:-.5)*dt,0,1);if(air>.35&&air<.75)grow+=dt*.24;else grow=Math.max(0,grow-dt*(air>.85?.2:.05));$('wb').lastElementChild.style.left=air*100+'%';ember.scale.setScalar(1+grow*2.4);ember.material.color.setRGB(1.2+air,.25+.4*grow+air*.2,.05);
   $('wt').textContent=air>.85?'Too hard! You will blow it apart':grow>.65?'It is glowing bright. Keep going!':grow>.25?'The nest is smoking. Steady…':'An ember! Hold to blow, and keep the marker in the green';if(grow>=1)lightUp()}}
 // fire, smoke, steam
 const F=G.lit?1:0,k=flameMat.uniforms.k;k.value+=(F-k.value)*Math.min(1,dt*.9);flame.scale.setScalar(.35+.75*k.value);const fl=calm?1:.86+.14*Math.sin(U.time.value*11)*Math.sin(U.time.value*7.3);glow.intensity=k.value*fl*(6+30*U.night.value);
 const sm=G.mode==='work'?(stage==='drill'?clamp((heat-25)/70,0,1)*.55:.35+grow*.4):k.value*.3,src=G.lit?camp.position:rig.position;if(G.camp)glow.position.set(G.camp[0],G.camp[1]+1,G.camp[2]);
 smoke.forEach((s,i)=>{const a=(i/14+U.time.value*(G.lit?.16:.3))%1,sc=G.lit?1:.35;s.position.set(src.x+(Math.sin(i*5+a*3)*.12+a*a*.5)*sc*2,src.y+(G.lit?1:.05)+a*3.2*sc,src.z+Math.cos(i*3)*.1*sc);s.scale.setScalar((.25+a*1.5)*sc);s.material.opacity=sm*Math.sin(a*3.14)*.8;s.material.rotation=i;s.material.color.copy(U.low.value).lerp(C('#cfc6bd'),.5)});
 if(G.lit){const p=sparks.geometry.attributes.position;for(let i=0;i<40;i++){const a=(i*.618+U.time.value*(.35+.2*(i%3)))%1;p.setXYZ(i,Math.sin(i*9+a*5)*.25*(.4+a),.3+a*2.6,Math.cos(i*7+a*4)*.25*(.4+a))}p.needsUpdate=true;sparks.material.opacity=k.value;if(Math.random()<dt*3)scrape(2600+Math.random()*2500,.03,.16*k.value)}
 steam.forEach((s,i)=>{const a=(i/22+U.time.value*.006)%1,X=287*18.594,Z=-111*18.594;s.position.set(X-a*a*1500+Math.sin(i*4)*110,880+a*900,Z+Math.cos(i*3)*110+a*200);s.scale.setScalar(260+a*850);s.material.rotation=i+a;s.material.opacity=Math.min(1,a*5)*(1-a)*.55;s.material.color.copy(U.low.value).lerp(U.top.value,.15).multiplyScalar(1.15-.75*U.dusk.value)});
 if(G.mode==='won'){G.t=Math.min(1,G.t+dt*Math.max(.05,(1-G.t)*.28));wonAt+=dt;if(wonAt>7.5)finish(true)}
 if(G.mode==='end'&&G.lit)G.t=Math.min(1,G.t+dt*.1);
 // camera
 const gy=G.mode==='climb'?TOWER.fy+climbH:Math.max(stand(G.x,G.z),-.5);eye.set(G.x,gy+(G.mode==='work'?1.02:G.mode==='wake'||G.mode==='woke'?1.15:G.mode==='won'?1.25:1.62)+(calm||G.mode!=='play'?0:Math.abs(Math.sin(bob))*.055),G.z);
 if(swimMix>0&&(G.mode==='play'||G.mode==='bench')){const k=swimMix*swimMix*(3-2*swimMix),y=deep+(calm||deep<TOP-.05?0:Math.sin(U.time.value*1.6)*.045);eye.y+=(y-eye.y)*k}
 if(G.aboard)eye.y=1.12+(calm?0:Math.sin(U.time.value*1.3)*.03);
 if(cam.position.distanceTo(eye)>6)cam.position.copy(eye);else cam.position.lerp(eye,1-Math.exp(-dt*(G.mode==='play'?22:4)));
 let py=G.pitch,yy=G.yaw;if(['work','won','wake','woke'].includes(G.mode)){const wk=G.mode[0]==='w'&&G.mode[2]==='k',q=wk?restG.position:G.mode==='won'?camp.position:rig.position;tmp.copy(q).sub(cam.position);tmp.y+=wk?(G.mode==='wake'?.62:1.0):G.mode==='won'?.95:.05;yy=Math.atan2(-tmp.x,-tmp.z);py=Math.atan2(tmp.y,Math.hypot(tmp.x,tmp.z));G.pitch+=(py-G.pitch)*Math.min(1,dt*4);G.yaw+=Math.atan2(Math.sin(yy-G.yaw),Math.cos(yy-G.yaw))*Math.min(1,dt*4);py=G.pitch;yy=G.yaw}
 if(G.mode==='start'){yy=G.yaw+(calm?0:Math.sin(U.time.value*.12)*.07);py=.07}
 cam.rotation.set(py,yy,0,'YXZ');lineStep();seaStep(dt,el);farCam.position.copy(cam.position);farCam.quaternion.copy(cam.quaternion);sky.position.copy(cam.position);
 if(seaG){const t=ac.currentTime,d=clamp(1-ground(G.x,G.z)/14,.12,1);seaG.gain.setTargetAtTime(d*(.17+.11*Math.sin(U.time.value*.7)),t,.2);nightG.gain.setTargetAtTime(U.night.value*.012,t,.5);fireG.gain.setTargetAtTime(k.value*.06*clamp(1.4-Math.hypot(G.x-camp.position.x,G.z-camp.position.z)/14,0,1),t,.2)}
};
// shadows are refreshed on every second picture: looks the same, and much less work
let pictures=0;renderer.shadowMap.autoUpdate=false;
const draw=()=>{renderer.shadowMap.needsUpdate=!(pictures++%2);renderer.clear();const sh=renderer.shadowMap.enabled;renderer.render(far,farCam);renderer.clearDepth();renderer.render(near,cam)};
const frame=now=>{const real=now-last;last=now;const dt=Math.min(.05,real/1000);if(real<400){slow+=real;if(++count===45){if(slow/45>36&&ratio>.95){ratio*=.8;renderer.setPixelRatio(ratio);size()}slow=count=0}}
 ['bench','quick','pause'].includes(G.mode)?padStep(dt):update(dt);draw();requestAnimationFrame(frame)};

// ---------- start ----------
const begin=()=>{show('');$('hud').hidden=false;if(G.mode==='start')G.mode='play';sound();lock();if(G.made.length)say(hintText(),7);else say(touch?'Gather sticks, stones and dry grass.':'Gather sticks, stones and dry grass. Press H if you need to think.',6)};
const boot=async old=>{
 if(!old?.slots)old=readFile(fileNo);
 if(old?.slots&&!(old.mode==='end'&&!old.lit)&&(old.taken.length||old.made.length||old.lit||old.build?.length)){G={...fresh(),...old,me:{...freshMe(),...old.me},mode:'start'}}
 load();
 try{await backdrop()}catch(e){console.error(e)}
 $('play').disabled=false;titleCard();$('play').onclick=begin;requestAnimationFrame(frame)};
window.claude?.hot?.snapshot?.(()=>JSON.parse(JSON.stringify(G)));
if(window.claude?.hot?.ready)window.claude.hot.ready(boot);else boot(window.claude?.hot?.data);
addEventListener('pagehide',()=>{if(['play','bench','quick'].includes(G.mode)&&G.taken.length+G.made.length)save()});
window.firstFire={relics,known,openMap,meadow,frogG,dashG,patches,get singer(){return singer},get hush(){return hush},bulky,glades,gladePlan,tapTalk,stopTalk,get talk(){return TALK},flyPts,torchLight,CAY,noddies,get shoal(){return shoal},boatPlan,BOAT,nearSea,isBread,pickFish,rowStep,fruits,loose,falling,flyPath,hangs,startPull,letGo,get flight(){return flight},cam,urchins,turtle,schools,reef,coralAt,blowConch,get deep(){return deep},set deep(v){deep=v},get breath(){return breath},set breath(v){breath=v},get swim(){return swim},get under(){return under},startFish,stopFish,tapFish,SEA_LIFE,trophy,get trip(){return TRIP},canCast,bigTree,plants,nests,hives,get attack(){return attack},lizards,lizardPlan,LOOK,TOWER,replyV:()=>reply.material.opacity,reachUp,markIt,get climb(){return{h:climbH,g:gripS,gust,hand:lastHand}},get strip(){return strip},set strip(v){strip=v},sleepers,iola,targets_:targets,get match(){return match},get mid(){return .19+(.5-.5*Math.cos(breathT*6.283))*.62},spring,snap,shelter,stand,buildIt,finish,save,get G(){return G},things,targets,update,ground,solid,pull,hit,load,hold:v=>holding=v,get stage(){return stage},get air(){return air},get aim(){return aim},draw};   // handy for testing in the console
}

// ---------- full screen, home screen and offline play ----------
{const $=i=>document.getElementById(i),el=document.documentElement,inApp=matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: standalone)').matches,can=document.fullscreenEnabled&&el.requestFullscreen;
 const enter=()=>el.requestFullscreen({navigationUI:'hide'}).catch(()=>{}),swap=()=>document.fullscreenElement?document.exitFullscreen():enter(),name=()=>{for(const k of['full','full2'])$(k).textContent=document.fullscreenElement?'Leave full screen':'Full screen'};
 if(can&&!inApp){$('full').hidden=$('full2').hidden=false;$('full').onclick=$('full2').onclick=e=>{swap();e.currentTarget.blur()};document.addEventListener('fullscreenchange',name)}
 if(location.hostname.endsWith('.github.io')||location.hostname==='localhost')navigator.serviceWorker?.register('sw.js').catch(()=>{})}
