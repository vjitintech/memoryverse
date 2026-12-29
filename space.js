// The look of space: film-style light, planet surfaces, spacecraft and the opening flight through the galaxies.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), base = new URL('./space/', import.meta.url).href;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NOISE = `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}`;

/* ---------- pictures and models, each fetched once and only when needed ---------- */
export function createAssets(renderer) {
  const tl = new THREE.TextureLoader(), T = new Map(), M = new Map(), gl = new GLTFLoader();
  gl.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'plain-pictures' }; }); // works where a page may not fetch blob: addresses
  const tex = (f, color = true) => { if (!T.has(f)) { let ok; const ready = new Promise(r => { ok = r; }), t = tl.load(base + f, () => { t.userData.ok = true; ok(t); }, undefined, () => ok(null)); t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.userData.ready = ready; T.set(f, t); } return T.get(f); };
  /** Resolves with a fresh copy of the model, or null when it cannot be loaded. */
  const model = f => { if (!M.has(f)) M.set(f, gl.loadAsync(base + f + '.glb').then(g => g.scene).catch(() => null)); return M.get(f).then(s => s && s.clone(true)); };
  return { tex, model, drop: f => { T.get(f)?.dispose(); T.delete(f); } };
}

/* ---------- light like a film camera: bright things glow, highlights roll off softly ---------- */
export function createFilm(renderer) {
  const ok = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'); if (!ok) return { size() {}, render: (s, c) => renderer.render(s, c), set() {}, u: { warm: { value: 0 }, wc: { value: V() } } };
  const O = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, main = new THREE.WebGLRenderTarget(4, 4, { ...O, depthBuffer: true, samples: matchMedia('(pointer:coarse)').matches ? 2 : 4 }), L = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, O));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const mat = (f, u, x = {}) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: f, ...x });
  const S = 'uniform sampler2D m;uniform vec2 p;varying vec2 v;', down = mat(S + 'uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(m,v+o*p).rgb,vec3(24.));if(!(c.r+c.g+c.b>=0.))c=vec3(0.);if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.85,1.7,l);}return c;}void main(){gl_FragColor=vec4((g(vec2(0))*4.+g(vec2(1))+g(vec2(-1))+g(vec2(1,-1))+g(vec2(-1,1)))/8.,1.);}', { m: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = mat(S + 'uniform float k;void main(){vec3 c=texture2D(m,v).rgb*4.;c+=texture2D(m,v+p*vec2(1,0)).rgb*2.+texture2D(m,v-p*vec2(1,0)).rgb*2.+texture2D(m,v+p*vec2(0,1)).rgb*2.+texture2D(m,v-p*vec2(0,1)).rgb*2.;c+=texture2D(m,v+p).rgb+texture2D(m,v-p).rgb+texture2D(m,v+p*vec2(1,-1)).rgb+texture2D(m,v+p*vec2(-1,1)).rgb;gl_FragColor=vec4(c/16.*k,1.);}', { m: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
  const u = { m: { value: main.texture }, b: { value: L[0].texture }, t: { value: 0 }, warm: { value: 0 }, wc: { value: new THREE.Vector3(4, 2.9, 1.9) }, vig: { value: .32 }, a: { value: 1 } };
  const out = mat(`uniform sampler2D m,b;uniform float t,warm,vig,a;uniform vec3 wc;varying vec2 v;
   float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+t)*43758.5453);}
   vec3 roll(vec3 c){vec3 x=max(c-.72,0.);return min(c,.72)+x/(1.+x*2.6)*.86;} // photographs below the shoulder keep their own colours
   void main(){vec3 c=texture2D(m,v).rgb+texture2D(b,v).rgb*.34;c=mix(c,wc,warm);
    float l=dot(c,vec3(.3,.5,.2));c=max(mix(vec3(l),c,1.07),0.);vec2 q=(v-.5)*vec2(min(a,1.2),1.);c*=1.-vig*smoothstep(.25,.85,length(q))*(1.-warm);c=roll(c);
    c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)*.014;gl_FragColor=vec4(c,1.);}`, u);
  const pass = (mt, to) => { quad.material = mt; renderer.setRenderTarget(to); renderer.render(qs, qc); }; let bloom = true;
  return { u, set(q) { bloom = q; }, size(w, h) { main.setSize(w, h); L.forEach((r, i) => r.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); u.a.value = w / h; },
    render(scene, cam, t) {
      renderer.setRenderTarget(main); renderer.render(scene, cam); const auto = renderer.autoClear; renderer.autoClear = false; const n = bloom ? 5 : 3;
      for (let i = 0; i < n; i++) { const s = i ? L[i - 1] : main; down.uniforms.m.value = s.texture; down.uniforms.p.value.set(1 / s.width, 1 / s.height); down.uniforms.first.value = i ? 0 : 1; pass(down, L[i]); }
      for (let i = n - 1; i > 0; i--) { up.uniforms.m.value = L[i].texture; up.uniforms.p.value.set(1 / L[i].width, 1 / L[i].height); up.uniforms.k.value = .92; pass(up, L[i - 1]); }
      u.t.value = t % 10; pass(out, null); renderer.autoClear = auto; } };
}

/* ---------- planets ---------- */
const ORDER = [1, 0, 3, 4, 2]; // living world, gas giant, canyon world, ice, cratered rock
export function planetMaterial(assets, uT, cols, k, seed, toSun, hard) {
  const type = hard ? 5 : ORDER[k % 5], C = cols.slice(0, 3).map(c => new THREE.Color(c)); while (C.length < 3) C.push(C[0].clone()); C.sort((x, y) => (y.r * .3 + y.g * .6 + y.b * .1) - (x.r * .3 + x.g * .6 + x.b * .1)); // light, middle, dark
  const lift = (c, l, s) => { const h = {}; c.getHSL(h, THREE.SRGBColorSpace); return new THREE.Color().setHSL(h.h, clamp(h.s * 1.25 + .05, 0, s), clamp(h.l, ...l), THREE.SRGBColorSpace); };
  const map = assets.tex(`planet${hard ? 3 : type}.jpg`, false); map.wrapS = THREE.RepeatWrapping;
  const u = { t: uT, m: { value: map }, a: { value: lift(C[0], [.62, .78], .72) }, b: { value: lift(C[1], [.36, .56], .78) }, c: { value: lift(C[2], [.12, .28], .7) }, seed: { value: seed }, L: { value: toSun.clone().normalize() }, dim: { value: 1 }, off: { value: seed * .37 % 1 }, cam: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, defines: { TYPE: type },
    vertexShader: 'varying vec3 n,w,o;varying vec2 q;varying mat3 M;void main(){q=uv;o=position;M=mat3(modelMatrix);n=normalize(M*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D m;uniform vec3 a,b,c,L;uniform float t,seed,dim,off;varying vec3 n,w,o;varying vec2 q;varying mat3 M;${NOISE}
     void main(){vec2 p=q+vec2(off,0.);vec3 s=texture2D(m,p).rgb;vec2 e=vec2(1.4/2048.,1.4/1024.);
      float hx=texture2D(m,p+vec2(e.x,0.)).r-texture2D(m,p-vec2(e.x,0.)).r,hy=texture2D(m,p+vec2(0.,e.y)).r-texture2D(m,p-vec2(0.,e.y)).r;
      vec3 N0=normalize(n),oo=normalize(o);float cl=max(sqrt(1.-oo.y*oo.y),.12);vec3 T=normalize(M*vec3(oo.z,0.,-oo.x)),B=cross(N0,T);
      float near=smoothstep(.9,.0,fwidth(q.y)*340.);float k=TYPE==0?1.2:TYPE==1?5.5:TYPE==2?7.5:TYPE==3?6.:5.;k*=mix(.45,1.,near);
      vec3 N=N0-k*(T*hx/cl*.5+B*hy);float sea=0.,cloud=0.,puff=0.,fine=noise(oo*170.+seed)*.6+noise(oo*420.)*.4;vec3 col;
      #if TYPE==0
       col=mix(c*1.7+b*.15,b,smoothstep(.05,.42,s.g));col=mix(col,a,smoothstep(.38,.85,s.g));col=mix(col,mix(a,vec3(1.,.95,.86),.55),smoothstep(.75,1.,s.g)*.6);col=mix(col,mix(b,vec3(.75,.28,.14),.45),smoothstep(.35,.95,s.b)*.8);col*=.82+s.r*.36;
      #elif TYPE==1
       sea=1.-smoothstep(.463,.472,s.r);vec3 land=mix(b*.8,mix(b,a,.55),s.g);land=mix(land,a*.95,smoothstep(.60,.78,s.r));land*=.72+fine*.5;vec3 deep=mix(c,vec3(.006,.045,.12),.62),shal=mix(b*.6,vec3(.02,.24,.30),.6);
       col=mix(land,mix(deep,shal,smoothstep(.55,1.,s.g)*.75),sea);float ice=smoothstep(.80,.88,abs(oo.y)+fine*.08+(s.r-.45)*.3);col=mix(col,vec3(.86,.92,.97),ice);
       cloud=texture2D(m,p+vec2(t*.0009,0.)).b;N=mix(N,N0,sea*.96);
      #elif TYPE==2
       col=mix(c*1.5,b,s.g);col=mix(col,a,smoothstep(.62,1.,s.g)*.8);col*=.68+fine*.42+s.r*.3;
      #elif TYPE==3
       col=mix(c*1.35,b,smoothstep(.12,.5,s.g));col=mix(col,a,smoothstep(.48,.95,s.g));col*=.74+fine*.4;cloud=texture2D(m,p+vec2(t*.0012,0.)).b*.75;
      #elif TYPE==5
       col=mix(vec3(.030,.026,.028),vec3(.13,.115,.11),smoothstep(.2,.9,s.g));col*=.6+fine*.6;vec3 wq=oo*2.4+vec3(t*.010,0.,seed);wq+=1.5*(vec3(fbm(wq*1.3),fbm(wq*1.3+7.),fbm(wq*1.3+13.))-.5);puff=fbm(wq*1.5)*.62+fbm(wq*5.)*.38;cloud=smoothstep(.40,.60,puff)*.95;
      #else
       col=mix(mix(a,vec3(.70,.84,.96),.55),b,smoothstep(.10,.55,s.g)*.7);col=mix(col,c*1.6+vec3(.16,.05,.03),smoothstep(.55,.95,s.g)*.75);col*=.80+fine*.3;
      #endif
      N=normalize(N);vec3 v=normalize(cameraPosition-w);float d0=dot(N0,L),d=dot(N,L);float day=smoothstep(-.06,.10,d0)*max(d,0.);
      if(cloud>.0){float sh=texture2D(m,p+vec2(t*.0009+.004,.003)).b;day*=1.-.45*smoothstep(.1,.8,sh);}
      vec3 warm=mix(vec3(1.35,.55,.26),vec3(1.12,1.04,.94),smoothstep(.0,.38,d0));vec3 lit=col*day*warm*1.18;
      if(sea>0.){vec3 hv=normalize(L+v);float gl=pow(max(dot(N0,hv),0.),260.)*.95+pow(max(dot(N0,hv),0.),22.)*.12;lit+=sea*gl*warm*smoothstep(-.02,.2,d0)*(1.-cloud);}
      if(cloud>.0){float q0=clamp(d0*1.05+.06,0.,1.);vec3 cc=vec3(1.,.985,.96)*q0*warm*.98;lit=mix(lit,cc+vec3(.01,.014,.02),smoothstep(.04,.85,cloud)*.92);}
      lit+=col*vec3(.040,.055,.085); // starlight on the dark side
      #if TYPE==5
       lit=mix(col*day*warm*1.3,mix(vec3(.035,.035,.045),vec3(.30,.29,.31),smoothstep(.46,.80,puff))*(.12+clamp(d0+.25,0.,1.)*1.2),smoothstep(.1,.9,cloud));float cr=abs(fbm(oo*3.4+vec3(seed,3.,0.)+.35*fbm(oo*9.))-.5);float lv=smoothstep(.045,.0,cr+(fine-.5)*.012)*smoothstep(.35,.6,noise(oo*2.2+seed))+smoothstep(.30,.24,s.r)*.5;lit+=mix(vec3(.75,.07,.01),vec3(2.6,.72,.12),smoothstep(.45,1.,lv*(.5+fine)))*lv*(1.-smoothstep(.15,.75,cloud))*(.8+.2*sin(t*1.7+seed));
       vec3 cz=floor(oo*3.+seed);float bl=step(.93,hash(cz+floor(t*3.1)))*step(.4,fract(t*9.7));lit+=vec3(1.6,2.1,3.2)*bl*cloud*smoothstep(.5,.05,length(fract(oo*3.+seed)-.5))*puff*1.6;
      #endif
      #if TYPE==1||TYPE==3
       float night=1.-smoothstep(-.20,.02,d0);if(night>0.){float g=noise(oo*88.+seed)*noise(oo*230.);lit+=vec3(1.7,.98,.42)*smoothstep(.44,.66,g)*smoothstep(.45,.75,noise(oo*7.+seed))*(1.-sea)*night*(1.-cloud*.8)*.8*near;}
      #endif
      float f=pow(1.-max(dot(N0,v),0.),3.2);vec3 sky=mix(a,vec3(.35,.62,1.),TYPE==2?.0:.62);lit+=sky*f*(TYPE==2?.12:TYPE==5?.30:.95)*(smoothstep(-.35,.5,d0)*1.1+.03);
      gl_FragColor=vec4(lit*dim,1.);
      #include <colorspace_fragment>
     }` });
  const air = new THREE.ShaderMaterial({ uniforms: { a: u.a, L: u.L, dim: u.dim }, defines: { ROCK: type === 2 || type === 5 ? 1 : 0 }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: 'uniform vec3 a,L;uniform float dim;varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w);float f=clamp(dot(n,-v),0.,1.);f=pow(f,5.5)*3.4+pow(f,2.4)*.16;float d=smoothstep(-.45,.75,dot(n,L));vec3 c=mix(a,vec3(.30,.58,1.),.68);c=mix(vec3(1.,.42,.18),c,smoothstep(-.1,.45,dot(n,L)));gl_FragColor=vec4(c*f*d*dim*(ROCK==1?.16:1.),1.);}' });
  return { mat: m, air, type };
}
export const ringMaterial = (r0, r1, R, cols, dim, L) => new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(cols[0]) }, r0: { value: r0 }, r1: { value: r1 }, R: { value: R }, L: { value: L }, dim },
  vertexShader: 'varying vec2 p;varying vec3 w,c;void main(){p=position.xy;w=(modelMatrix*vec4(position,1.)).xyz;c=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 a,L;uniform float r0,r1,R,dim;varying vec2 p;varying vec3 w,c;${NOISE}void main(){float l=length(p),r=(l-r0)/(r1-r0);float fw0=fwidth(r);float n=mix(.5,noise(vec3(r*15.,1.,2.)),smoothstep(.09,.03,fw0))*.55+mix(.5,noise(vec3(r*46.,4.,2.)),smoothstep(.03,.010,fw0))*.28+mix(.5,noise(vec3(r*150.,9.,2.)),smoothstep(.010,.003,fw0))*.17;float gap=1.-smoothstep(.02,.0,abs(r-.62))*.95-smoothstep(.008,.0,abs(r-.83))*.8;float e=smoothstep(0.,.05,r)*smoothstep(1.,.95,r);
   vec3 q=w-c;float along=dot(q,L);float off=length(q-L*along);float sh=along<0.?smoothstep(R*.94,R*1.06,off):1.;vec3 v=normalize(cameraPosition-w);float fw=pow(max(dot(-v,L),0.),6.)*1.2;
   vec3 col=mix(mix(a,vec3(.86,.74,.60),.6),vec3(1.,.95,.88),n)*(1.05+fw)*mix(.03,1.,sh);gl_FragColor=vec4(col*dim,smoothstep(.12,.75,n)*e*gap*.88);
   #include <colorspace_fragment>
  }` });

/** The star in the middle: boiling surface and a breathing corona. */
export function createSun(uT) {
  const g = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(2.1, 48, 32), new THREE.ShaderMaterial({ uniforms: { t: uT }, vertexShader: 'varying vec3 o,n,w;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t;varying vec3 o,n,w;${NOISE}void main(){vec3 p=normalize(o);float q=fbm(p*4.+t*.05),r=fbm(p*11.+q*2.4-t*.08);float mu=max(dot(n,normalize(cameraPosition-w)),0.);float h=.55+r*.95-smoothstep(.62,.8,q)*.5;vec3 c=mix(vec3(1.5,.34,.05),vec3(3.6,2.3,1.15),clamp(h,0.,1.));gl_FragColor=vec4(c*(.42+.75*pow(mu,.55)),1.);}` }));
  const cor = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uT }, vertexShader: 'varying vec2 p;void main(){p=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*14.;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform float t;varying vec2 p;${NOISE}void main(){float r=length(p)*14./2.1;vec2 d=normalize(p+1e-5);float n=fbm(vec3(d*2.6,t*.05+r*.10)),q=fbm(vec3(d*9.,t*.08-r*.22));float x=max(r-1.,0.);float c=exp(-x*1.5)*(.75+.8*n)+exp(-x*(.55+.5*n))*.30*(.4+q)+.05/(1.+x*x*.6);c*=smoothstep(6.6,2.,r);gl_FragColor=vec4(vec3(1.9,.92,.40)*c+vec3(1.2,.9,.7)*exp(-x*5.)*.6,1.);}` })); cor.frustumCulled = false;
  g.add(ball, cor); return g;
}

/** A gas tail drawn as one soft ribbon with filaments. s = {h: head, d: direction, n: sideways} */
export function ribbon(uT, color, ion) {
  const N = 28, p = [], ix = []; for (let i = 0; i <= N; i++) { p.push(i / N, -1, 0, i / N, 1, 0); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: uT, h: { value: V() }, d: { value: V(1) }, n: { value: V(0, 1) }, len: { value: 1 }, wide: { value: 1 }, on: { value: 1 }, c: { value: new THREE.Color(color) }, ion: { value: ion ? 1 : 0 } },
    vertexShader: 'uniform vec3 h,d,n;uniform float len,wide,ion;varying vec2 q;void main(){float u=position.x;q=position.xy;vec3 p=h+d*(u*len)+n*(position.y*wide*(.10+u*mix(.0,1.,ion))+u*u*len*.10*ion);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `uniform vec3 c;uniform float t,on,ion;varying vec2 q;${NOISE}void main(){float u=q.x,v=q.y;float a;vec3 k;if(ion<.5){a=pow(max(1.-u,0.),2.6)*exp(-v*v*5.)*smoothstep(0.,.02,u);k=mix(vec3(2.6),c*1.6,u*1.6);}else{float f=.35+1.15*fbm(vec3(u*2.6-t*.10,v*7.,3.))*fbm(vec3(u*9.-t*.3,v*16.,8.))*2.6;u=min(u,1.);float dust=pow(1.-u,1.9)*exp(-v*v*3.2)*f*smoothstep(1.,.75,abs(v));float s=v+.55*u;float gas=pow(1.-u,1.3)*exp(-s*s*90.*(.3+u))*(.6+.8*noise(vec3(u*22.-t*1.2,s*20.,1.)));a=1.;k=c*dust*.95+vec3(.28,.62,1.5)*gas*.8+vec3(1.4)*exp(-u*26.)*exp(-v*v*6.);}gl_FragColor=vec4(k*a*on,1.);}` }));
  m.frustumCulled = false; return m;
}

/* ---------- clouds of gas with real light and shadow ---------- */
const TINT = [['#fff0d8', '#2b3f86'], ['#ffd9c0', '#4a2a6a'], ['#d8f4f0', '#0f4a6c'], ['#ffc9a4', '#5a2350']];
export function cloud(assets, i, tint, flip = false) {
  const t = assets.tex(`cloud${i}.webp`), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.25), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { m: { value: t }, l: { value: new THREE.Color(TINT[tint][0]) }, s: { value: new THREE.Color(TINT[tint][1]) }, o: { value: 1 }, haze: { value: 0 }, hc: { value: new THREE.Color('#16264f') }, gain: { value: 1 }, fl: { value: flip ? 1 : 0 }, fy: { value: -1e6 } },
    vertexShader: 'uniform float fl;varying vec2 q;varying float z,wy;void main(){wy=(modelMatrix*vec4(position,1.)).y;q=vec2(mix(uv.x,1.-uv.x,fl),uv.y);vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader: `uniform sampler2D m;uniform vec3 l,s,hc;uniform float o,haze,gain,fy;varying vec2 q;varying float z,wy;void main(){vec4 c=texture2D(m,q);float L=dot(c.rgb,vec3(.4,.4,.2));vec3 k=mix(s*(.35+L*1.5),l*1.02,smoothstep(.22,.95,L));k=mix(k,c.rgb*vec3(.86,.92,1.),.35)*gain;float h=1.-exp(-z*haze);k=mix(k,hc,h*.8);float A=c.a*o*smoothstep(3.,42.,z)*smoothstep(fy,fy+150.,wy);if(A<.003)discard;gl_FragColor=vec4(k,A);
     #include <colorspace_fragment>
    }` })); return m;
}

/* ---------- the opening flight: between galaxies, into ours, through its clouds, home ---------- */
export function createFlight(assets, renderer, uT) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .5, 9000), A = new THREE.Group(), B = new THREE.Group(); scene.add(A, B); B.visible = false;
  const rnd = (s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(21);
  const pts = (n, f, k = 1) => { const p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { const o = f(i); p.set(o.p, i * 3); c.set(o.c, i * 3); s[i] = o.s; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('tint', new THREE.BufferAttribute(c, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 900 }, o: { value: k } }, vertexShader: 'attribute float size;attribute vec3 tint;uniform float k;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float s=size*k/max(-m.z,1.);c=tint*min(1.,s*s*.6+.15)*smoothstep(1.,14.,-m.z);gl_PointSize=clamp(s,1.3,13.);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float o;varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*o*(exp(-d*d*5.)*1.5),1.)*step(d,1.);}' })); m.frustumCulled = false; P.push(m); return m; }, P = [];
  // A: the space between galaxies
  const at = assets.tex('galaxies.jpg'), N = 90, gg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); gg.index = pl.index; gg.setAttribute('position', pl.attributes.position); gg.setAttribute('uv', pl.attributes.uv);
  { const p = [], e = []; for (let i = 0; i < N; i++) { const z = -120 - i / N * 4700 - rnd() * 60, a = rnd() * 6.283, r = 95 + Math.pow(rnd(), .8) * (300 + i * 7); p.push(Math.cos(a) * r, Math.sin(a) * r * .9, z); e.push(i % 6, (60 + Math.pow(rnd(), 2.5) * 240), rnd() * 6.283, .55 + rnd() * .75); } gg.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(p), 3)); gg.setAttribute('e', new THREE.InstancedBufferAttribute(new Float32Array(e), 4)); gg.instanceCount = N; }
  const gal = new THREE.Mesh(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { m: { value: at }, o: { value: 1 } }, vertexShader: 'attribute vec3 at;attribute vec4 e;varying vec2 q;varying float a;void main(){float c=cos(e.z),s=sin(e.z);vec2 p=mat2(c,s,-s,c)*position.xy*e.y;vec4 m=viewMatrix*vec4(at,1.);a=e.w*smoothstep(30.,190.,-m.z)*smoothstep(4600.,1500.,-m.z);m.xy+=p;q=(vec2(mod(e.x,3.),1.-floor(e.x/3.))+uv)/vec2(3.,2.);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform sampler2D m;uniform float o;varying vec2 q;varying float a;void main(){vec3 c=texture2D(m,q).rgb;gl_FragColor=vec4(c*c*1.5*a*o+c*.45*a*o,1.);}' })); gal.frustumCulled = false; A.add(gal);
  A.add(pts(2600, () => { const z = -rnd() * 6500, a = rnd() * 6.283, r = 200 + rnd() * 2600; return { p: [Math.cos(a) * r, Math.sin(a) * r, z], s: 1.2 + Math.pow(rnd(), 5) * 7, c: rnd() < .5 ? [1, .86, .7] : [.7, .84, 1] }; }, .6));
  // the great spiral we call home: gas in many thin layers and stars placed where the picture is bright
  const home = new THREE.Group(), RG = 1500; home.position.set(0, -160, -5600); home.rotation.x = .70; A.add(home); const gt = assets.tex('galaxy.jpg'), LAY = 7;
  for (let i = 0; i < LAY; i++) { const k = (i - (LAY - 1) / 2) / LAY, m = new THREE.Mesh(new THREE.PlaneGeometry(2 * RG, 2 * RG), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { m: { value: gt }, k: { value: k }, o: { value: 1 } }, vertexShader: 'varying vec2 q;varying float z;void main(){q=uv;vec4 p=modelViewMatrix*vec4(position,1.);z=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D m;uniform float k,o;varying vec2 q;varying float z;void main(){vec3 c=texture2D(m,q).rgb;float l=dot(c,vec3(.33)),r=length(q-.5)*2.;float th=exp(-abs(k)*mix(1.2,9.,smoothstep(.0,.22,r)));gl_FragColor=vec4(c*c*(.42*th)*(.6+l)*o*smoothstep(20.,260.,z),1.);}' })); m.rotation.x = -Math.PI / 2; m.position.y = k * 95; home.add(m); }
  gt.userData.ready.then(() => { try { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.drawImage(gt.image, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256).data; const L = []; let g = 0; while (L.length < 26000 && g++ < 9e5) { const i = rnd() * 256 | 0, j = rnd() * 256 | 0, o = (j * 256 + i) * 4, l = (d[o] + d[o + 1] + d[o + 2]) / 765; if (rnd() < l * l * 1.7) L.push([(i + rnd()) / 128 - 1, (j + rnd()) / 128 - 1, d[o] / 255, d[o + 1] / 255, d[o + 2] / 255]); }
    home.add(pts(L.length, i => { const q = L[i], r = Math.hypot(q[0], q[1]), h = (rnd() + rnd() + rnd() - 1.5) * (22 + 130 * Math.exp(-r * r * 60)); return { p: [q[0] * RG, h, q[1] * RG], s: .55 + Math.pow(rnd(), 14) * 5.5, c: [q[2] * .75 + .10, q[3] * .72 + .08, q[4] * .8 + .10] }; }, .8)); size(); } catch {} });
  // B: inside, among towers of cloud
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), new THREE.MeshBasicMaterial({ map: assets.tex('sky.jpg'), side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -9; sky.rotation.set(.35, 2.5, .2); B.add(sky);
  B.add(pts(2600, () => ({ p: [(rnd() - .5) * 420, (rnd() - .5) * 300, 60 - rnd() * 1500], s: .10 + Math.pow(rnd(), 6) * 1.1, c: rnd() < .6 ? [1.2, .95, .7] : [.7, .95, 1.3] }), .9)); const puffs = [];
  const puff = (i, tint, x, y, z, s, flip, o = 1, g = 1) => { const c = cloud(assets, i, tint, flip); c.position.set(x, y, z); c.scale.set(s, s, 1); c.material.uniforms.haze.value = .00042; c.material.uniforms.gain.value = g; c.userData = { o, x, y }; c.material.uniforms.o.value = o; B.add(c); puffs.push(c); };
  [[0, 0, 210, -20, -560, 470, 1], [0, 3, -230, -10, -690, 520, 0], [2, 1, 190, -80, -900, 430, 1], [2, 0, -230, -70, -1010, 480, 0], [0, 2, 330, 30, -1120, 640, 1], [0, 0, -360, 20, -1230, 700, 0], [1, 3, 60, -210, -820, 420, 0], [0, 1, 260, -50, -1420, 600, 1], [0, 0, -270, -40, -1480, 640, 0], [1, 0, 0, -210, -1520, 700, 0], [3, 1, 20, 10, -760, 520, 0, .4], [4, 2, -30, 60, -480, 330, 0, .5], [4, 1, 60, 95, -980, 480, 1, .5], [3, 2, -60, -20, -1330, 640, 1, .4]].sort((a, b) => a[4] - b[4]).forEach(a => puff(...a)); puffs.forEach((p, i) => { p.renderOrder = i; });
  const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { g: { value: 1 } }, vertexShader: 'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float g;varying vec2 p;void main(){float r=length(p);float c=.0045/(r*r+.0006)+exp(-r*5.)*.55;float s=exp(-abs(p.y)*170.)*exp(-abs(p.x)*3.6)*.8+exp(-abs(p.x)*240.)*exp(-abs(p.y)*7.)*.5;c=(c+s)*smoothstep(1.,.5,r);gl_FragColor=vec4(vec3(1.5,1.12,.74)*c*g,1.);}' })); star.position.set(14, 26, -2100); star.scale.setScalar(1500); star.renderOrder = -1; B.add(star);
  const key = new THREE.DirectionalLight('#ffe3bd', 4.2); key.position.set(.35, .55, -.55); const fill = new THREE.DirectionalLight('#7fa6ff', 1.1); fill.position.set(-.5, .2, .8); B.add(key, fill, new THREE.HemisphereLight('#a8c4ff', '#2a1a2c', .9)); let iss = null, ufo = null; const rocks = [];
  assets.model('iss').then(m => { if (m) { iss = new THREE.Group(); iss.add(m); iss.scale.setScalar(19); iss.position.set(-20, 5, -330); iss.rotation.set(.5, .9, -.25); B.add(iss); } }); assets.model('ufo').then(m => { if (m) { ufo = new THREE.Group(); ufo.add(m); ufo.scale.setScalar(7); lamps(ufo); B.add(ufo); } });
  assets.model('rocks').then(m => { if (m) for (let i = 0; i < 26; i++) { const o = m.children[i % m.children.length].clone(), a = rnd() * 6.283, r = 16 + rnd() * 80, g = new THREE.Group(); o.position.set(0, 0, 0); g.add(o); g.position.set(Math.cos(a) * r, Math.sin(a) * r * .8 - 6, -90 - rnd() * 900); g.scale.multiplyScalar(.7 + Math.pow(rnd(), 3) * 7); g.userData = [rnd() - .5, rnd() - .5]; B.add(g); rocks.push(g); } });
  const DUR = 19, CUT = 10.2, pA = new THREE.CatmullRomCurve3([V(0, 0, 40), V(30, 30, -900), V(-60, 160, -2100), V(-20, 520, -3300), V(180, 760, -4300), V(420, 620, -5050), V(520, 330, -5400)], false, 'catmullrom', .4), lA = new THREE.CatmullRomCurve3([V(0, 0, -900), V(0, -10, -2400), V(0, -90, -4500), V(0, -160, -5500), V(90, -160, -5600), V(380, 60, -5800), V(560, 180, -5900)], false, 'catmullrom', .4), pB = new THREE.CatmullRomCurve3([V(0, 6, 40), V(4, 2, -150), V(-3, 8, -330), V(12, -4, -620), V(-14, 8, -960), V(6, 14, -1340), V(12, 22, -1700)]), tmp = V(), look = { x: 0, y: 0, tx: 0, ty: 0 }; let w = 1, h = 1;
  const size = (a = w, b = h) => { w = a; h = b; cam.aspect = a / b; P.forEach(p => { p.material.uniforms.k.value = b * .85; }); };
  return { scene, cam, DUR, CUT, look, size, ready: () => Promise.all([at.userData.ready, gt.userData.ready]),
    /** s: seconds into the flight. Returns how much warm light should wash over the picture, 0 to 1. */
    at(s, dt) {
      look.x += (look.tx - look.x) * Math.min(1, dt * 3); look.y += (look.ty - look.y) * Math.min(1, dt * 3); const b = s >= CUT; A.visible = !b; B.visible = b; let warm = 0;
      if (!b) { const k = s / CUT, e = k * k * (3 - 2 * k) * .55 + k * .45; pA.getPointAt(clamp(e), cam.position); lA.getPoint(clamp(e), tmp); cam.up.set(Math.sin(ease(.5, 1, k) * .42), 1, 0); cam.lookAt(tmp); cam.fov = 58 + 16 * Math.sin(k * 3.14) + 10 * ease(.86, 1, k); home.rotation.y = s * .012; warm = Math.pow(ease(.90, 1, k), 2) * .55; }
      else { const k = clamp((s - CUT) / (DUR - CUT)); const e = k * .72 + ease(.55, 1, k) * .28; pB.getPointAt(e, cam.position); pB.getPointAt(Math.min(1, e + .1), tmp); tmp.lerp(star.position, .35); cam.up.set(Math.sin(s * .5) * .10, 1, 0); cam.lookAt(tmp); cam.fov = 60 + 12 * ease(.7, 1, k); warm = Math.pow(1 - ease(0, .10, k), 2) * .55 + Math.pow(ease(.80, 1, k), 2.2); star.material.uniforms.g.value = 1 + ease(.6, 1, k) * 5;
        if (iss) { iss.rotation.y = .9 + s * .035; iss.position.x = -24 + (s - CUT) * 1.6; } if (ufo) { const u = ease(.18, .62, k); ufo.position.set(mix(60, -46, u), mix(-6, 34, u), cam.position.z - mix(70, 190, u)); ufo.rotation.set(.32, s * .8, mix(.5, -.35, u)); }
        rocks.forEach(r => { r.rotation.x += r.userData[0] * dt; r.rotation.y += r.userData[1] * dt; }); }
      cam.fov *= cam.aspect < 1 ? 1.12 : 1; cam.updateProjectionMatrix(); cam.rotateY(look.x); cam.rotateX(look.y); return clamp(warm);
    },
    end() { scene.traverse(o => { if (o.isMesh || o.isPoints) { if (!o.material?.isMeshStandardMaterial) o.material?.dispose?.(); if (o.geometry?.type === 'PlaneGeometry' || o.isPoints) o.geometry.dispose(); } }); assets.drop('galaxies.jpg'); } };
}
/** Real spacecraft lamps should glow. */
export function lamps(g) { g.traverse(o => { if (o.isMesh && o.material.emissive && o.material.emissive.getHex()) { o.material = o.material.clone(); o.material.emissiveIntensity = o.material.name === 'drive' ? 5 : 3.2; } }); return g; }
