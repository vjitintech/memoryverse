// Experience engine: draws the universe, planets and memory worlds. It knows nothing about AI or storage.
import * as THREE from 'three';

const NOISE = `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}`;

const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function createUniverse(canvas, labelBox, on) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr);
  const scene = new THREE.Scene(), world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 3000);
  const wcam = new THREE.PerspectiveCamera(62, 1, .05, 400);
  const clock = { t: 0 };
  const uT = { value: 0 };

  /* ---------- soft sprite ---------- */
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)');
    r.addColorStop(.45, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const glow = (color, size, opacity) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size); return s;
  };

  /* ---------- nebula: baked once, so a phone never pays for it per frame ---------- */
  {
    const rt = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false });
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;${NOISE}
      void main(){float a=v.x*6.28318,b=(v.y-.5)*3.14159;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));
       float w=fbm(d*2.2+3.),n=fbm(d*3.1+w*2.4),m=fbm(d*5.+n*2.+9.);
       float band=exp(-pow((d.y+.25*sin(a*1.+1.))*2.1,2.));
       vec3 c=vec3(.012,.016,.022);
       c+=vec3(.42,.10,.09)*smoothstep(.42,.86,n)*band*1.1;
       c+=vec3(.03,.24,.26)*smoothstep(.45,.8,m)*(.25+band*.75);
       c+=vec3(.85,.52,.36)*pow(smoothstep(.55,.95,n*.6+m*.5),2.)*band*.9;
       c*=1.-.6*smoothstep(.5,.72,fbm(d*6.5+20.))*band;
       gl_FragColor=vec4(c,1.);}`
    })));
    renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(null);
    rt.texture.wrapS = THREE.RepeatWrapping;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), new THREE.MeshBasicMaterial({ map: rt.texture, side: THREE.BackSide, depthWrite: false }));
    sky.renderOrder = -10; scene.add(sky);
  }

  /* ---------- stars and spiral dust, one draw call each ---------- */
  const pointMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: uT, k: { value: 1 }, dim: { value: 1 } },
    vertexShader: `attribute float size;attribute vec3 tint;attribute float ph;uniform float t,k;varying vec3 c;varying float tw;
     void main(){c=tint;tw=.72+.28*sin(t*1.3+ph*40.);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*k/-m.z,1.2,42.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float dim;varying vec3 c;varying float tw;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(c*tw*dim,a*a);}`
  });
  const points = (n, fill) => {
    const p = new Float32Array(n * 3), s = new Float32Array(n), c = new Float32Array(n * 3), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = fill(i, n); p.set(o.p, i * 3); s[i] = o.s; c.set(o.c, i * 3); ph[i] = Math.random(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
    g.setAttribute('tint', new THREE.BufferAttribute(c, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.Points(g, pointMat()); m.frustumCulled = false; return m;
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  const starTint = () => { const r = Math.random(); return r < .15 ? [1, .72, .55] : r < .3 ? [.6, .85, .9] : [.95, .93, .88]; };
  const far = points(9000, () => {
    const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = 420 + Math.random() * 500, q = Math.sqrt(1 - u * u);
    return { p: [r * q * Math.cos(a), r * u, r * q * Math.sin(a)], s: .5 + Math.pow(Math.random(), 7) * 5, c: starTint() };
  });
  scene.add(far);
  let dust = null;

  /* ---------- layout ---------- */
  const spiral = k => { const r = 15 + k * 7.2, a = k * 1.18 + .5; return V(Math.cos(a) * r, Math.sin(k * 1.7) * 2.4, Math.sin(a) * r); };
  const spiralAt = f => { const r = 15 + f * 7.2, a = f * 1.18 + .5; return [Math.cos(a) * r, Math.sin(f * 1.7) * 2.4, Math.sin(a) * r]; };

  const core = new THREE.Group();
  core.add(glow('#ffd9b8', 22, .9), glow('#ff8a66', 48, .32));
  const coreBall = new THREE.Mesh(new THREE.SphereGeometry(2.1, 32, 16), new THREE.MeshBasicMaterial({ color: '#fff3e4' }));
  core.add(coreBall); scene.add(core);

  const planetGeo = new THREE.SphereGeometry(1, 64, 40);
  const planets = [];           // {year,pos,R,group,mesh,label,items,stars}
  let links = null, extent = 40;

  function planetMesh(R, cols, seed, pos) {
    const u = { t: uT, a: { value: new THREE.Color(cols[0]) }, b: { value: new THREE.Color(cols[1]) }, c: { value: new THREE.Color(cols[2]) },
      seed: { value: seed }, L: { value: pos.clone().negate().normalize() }, dim: { value: 1 } };
    const m = new THREE.Mesh(planetGeo, new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec3 o,n,w;void main(){o=position;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform vec3 a,b,c,L;uniform float seed,t,dim;varying vec3 o,n,w;${NOISE}
       void main(){vec3 p=o*1.7+seed;float q=fbm(p),r=fbm(p*1.6+q*2.6),h=fbm(p*vec3(1.,2.4,1.)+r*1.8);
        float bands=mix(h,fbm(vec3(o.y*5.+q*2.,seed,r)),step(.5,fract(seed*3.7))*.6);
        vec3 col=mix(c,b,smoothstep(.28,.55,bands));col=mix(col,a,smoothstep(.5,.72,r*.55+bands*.5));
        float cloud=smoothstep(.55,.78,fbm(o*3.2+vec3(t*.012,0.,seed)+q));col=mix(col,vec3(.96,.93,.88),cloud*.42);
        float e=.02;vec3 bump=vec3(fbm(p*2.6+vec3(e,0,0)),fbm(p*2.6+vec3(0,e,0)),fbm(p*2.6+vec3(0,0,e)))-fbm(p*2.6);
        vec3 N=normalize(n-bump*4.);float d=dot(N,L);float day=smoothstep(-.18,.75,d);
        vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(dot(n,v),0.),2.6);
        vec3 lit=col*(day*1.35+.10);
        float city=smoothstep(.70,.82,noise(o*58.+seed))*smoothstep(.45,.6,q)*(1.-smoothstep(-.25,.1,d));
        lit+=vec3(1.,.70,.42)*city*.9;
        lit+=mix(a,vec3(1.),.35)*f*(.25+day*.9);
        gl_FragColor=vec4(lit*dim,1.);
        #include <colorspace_fragment>
       }`
    }));
    m.scale.setScalar(R);
    const air = new THREE.Mesh(planetGeo, new THREE.ShaderMaterial({
      uniforms: { a: u.a, L: u.L, dim: u.dim }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: 'uniform vec3 a,L;uniform float dim;varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w);float f=pow(clamp(dot(n,-v),0.,1.),3.2);float d=smoothstep(-.5,.8,dot(n,L));gl_FragColor=vec4(mix(a,vec3(1.),.2)*f*(.25+d)*1.6*dim,f);}'
    }));
    air.scale.setScalar(1.22); m.add(air);
    return m;
  }

  function disposeTree(o) { o.traverse(x => { if (x.geometry && x.geometry !== planetGeo) x.geometry.dispose(); if (x.material) x.material.dispose(); }); o.removeFromParent(); }

  /** years: [{key,label,colors:[3 css],items:[memory]}] oldest first. Only planets that changed are rebuilt. */
  function setYears(years) {
    const old = new Map(planets.map(p => [p.key, p])); planets.length = 0;
    years.forEach((y, k) => {
      const R = 2.7 + Math.min(2.6, Math.sqrt(y.items.length) * .5);
      const sig = [k, y.items.length, ...y.colors].join();
      let p = old.get(y.key);
      if (p && p.sig === sig) { p.items = y.items; old.delete(y.key); planets.push(p); return; }
      const born = !p;
      if (p) { disposeTree(p.group); p.label.remove(); old.delete(y.key); }
      const pos = spiral(k), group = new THREE.Group(); group.position.copy(pos);
      const seed = (parseInt(y.key) || 7) * .731 % 17;
      const mesh = planetMesh(R, y.colors, seed, pos); group.add(mesh);
      group.rotation.z = ((seed * 7) % 1 - .5) * .7;
      if (y.items.length >= 5) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(R * 1.45, R * 2.05, 96, 1), new THREE.ShaderMaterial({
          transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { a: { value: new THREE.Color(y.colors[0]) }, r0: { value: R * 1.45 }, r1: { value: R * 2.05 }, dim: mesh.material.uniforms.dim },
          vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `uniform vec3 a;uniform float r0,r1,dim;varying vec2 p;${NOISE}void main(){float r=(length(p)-r0)/(r1-r0);float n=noise(vec3(r*26.,1.,2.))*.6+noise(vec3(r*70.,4.,2.))*.4;float e=smoothstep(0.,.08,r)*smoothstep(1.,.8,r);gl_FragColor=vec4(mix(a,vec3(1.,.95,.88),.55)*dim,n*e*.42);}`
        }));
        ring.rotation.x = Math.PI / 2 - .25; group.add(ring);
      }
      const stars = points(Math.min(160, 10 + y.items.length * 3), i => {
        const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), r = R * (1.5 + Math.random() * 1.4);
        return { p: [r * q * Math.cos(a), r * u * .6, r * q * Math.sin(a)], s: i < y.items.length ? .22 : .1, c: [1, .86, .72] };
      });
      group.add(stars); scene.add(group);
      const label = document.createElement('button');
      label.className = 'yl'; label.type = 'button';
      const b = document.createElement('b'), s = document.createElement('span');
      b.textContent = y.label; s.textContent = y.items.length === 1 ? '1 memory' : y.items.length + ' memories'; label.append(b, s);
      label.onclick = () => on.planet(y.key); labelBox.append(label);
      planets.push(p = { key: y.key, sig, pos, R, group, mesh, label, items: y.items, stars, born: born && !still ? clock.t : -9 });
    });
    old.forEach(p => { disposeTree(p.group); p.label.remove(); });
    const n = years.length; extent = 15 + n * 7.2;
    if (!dust || dust.n !== n) {
      if (dust) disposeTree(dust);
      dust = points(9000, (i, N) => {
        const f = Math.pow(i / N, .75) * (n + 1.2) - 1.6, arm = i % 3 ? 0 : Math.PI * (i % 2 ? 1 : .55);
        let [x, y, z] = spiralAt(Math.max(-1.9, f)); const w = 1.4 + Math.max(0, f + 2) * .42;
        if (arm) { const c = Math.cos(arm), s = Math.sin(arm);[x, z] = [x * c - z * s, x * s + z * c]; }
        const m = Math.random(), warm = Math.max(0, 1 - Math.max(0, f) / (n + 1));
        return { p: [x + gauss() * w * 2.2, y * .5 + gauss() * w * .7, z + gauss() * w * 2.2], s: .12 + Math.pow(m, 9) * .7,
          c: [.35 + warm * .5, .42 + warm * .12, .46 - warm * .12] };
      });
      dust.n = n; scene.add(dust);
    }
    if (mode === 'planet' && !planets.some(p => p.key === focus)) home();
    else if (mode === 'planet') buildCards(byKey(focus));
    if (mode === 'universe' && !flown) home(true);
    resize();
  }
  const byKey = k => planets.find(p => p.key === k);

  /* ---------- memory cards ---------- */
  const cardCache = new Map();
  function cardTexture(m, big) {
    const key = m.id + (big ? 'L' : 'S') + (m.status || '') + (m.thumb ? 1 : 0) + m.title;
    if (cardCache.has(key)) return cardCache.get(key);
    const W = big ? 768 : 384, H = W * .75 | 0, c = document.createElement('canvas'); c.width = W; c.height = H;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    on.paintCard(c, m).then(() => { t.needsUpdate = true; }).catch(() => {});
    cardCache.set(key, t);
    if (cardCache.size > 160) { const k = cardCache.keys().next().value, x = cardCache.get(k); if (![...cards, ...wcards].some(q => q.material.map === x)) { x.dispose(); cardCache.delete(k); } }
    return t;
  }
  let front = null, cards = [], wcards = [], cardGroup = null, lit = null;
  const cardGeo = new THREE.PlaneGeometry(1, .75);
  function buildCards(p) {
    clearCards(); cardGroup = new THREE.Group(); cardGroup.position.copy(p.pos); scene.add(cardGroup);
    const items = p.items.slice(0, 48), n = items.length;
    cards = items.map((m, i) => {
      const mat = new THREE.MeshBasicMaterial({ map: cardTexture(m), transparent: true, side: THREE.DoubleSide });
      const q = new THREE.Mesh(cardGeo, mat);
      const y = n < 2 ? .1 : (1 - 2 * (i + .5) / n) * .78, a = i * 2.39996 + 2.05 - goal.th, s = Math.sqrt(1 - y * y), tall = camera.aspect < 1, r = p.R * (tall ? 1.42 : 1.95), yr = p.R * (tall ? 2 : 1.75);
      q.userData = { m, base: V(Math.cos(a) * s * r, y * yr, Math.sin(a) * s * r), ph: i, size: p.R * (n > 24 ? .5 : n > 10 ? .62 : .8) * (m.star ? 1.2 : 1) };
      q.position.copy(q.userData.base).multiplyScalar(still ? 1 : .45); q.scale.setScalar(.01);
      cardGroup.add(q); return q;
    });
  }
  function clearCards() { if (cardGroup) { cards.forEach(q => q.material.dispose()); cardGroup.removeFromParent(); } cards = []; cardGroup = null; }

  /* ---------- threads between memories ---------- */
  function highlight(ids) {
    lit = ids && ids.length ? new Set(ids) : null;
    if (links) { disposeTree(links); links = null; }
    if (lit) {
      const stops = planets.filter(p => p.items.some(m => lit.has(m.id)));
      if (stops.length > 1) {
        const pts = stops.flatMap((p, i) => i ? [stops[i - 1].pos.clone().add(p.pos).multiplyScalar(.5).add(V(0, 5, 0)), p.pos.clone()] : [p.pos.clone()]);
        const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), stops.length * 40, .09, 6);
        links = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uT },
          vertexShader: 'varying float u;void main(){u=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'uniform float t;varying float u;void main(){float p=pow(.5+.5*sin(u*60.-t*3.),6.);gl_FragColor=vec4(vec3(1.,.62,.46)*(.45+p),.8);}' }));
        scene.add(links);
      }
    }
    planets.forEach(p => {
      const yes = !lit || p.items.some(m => lit.has(m.id));
      p.mesh.material.uniforms.dim.value = yes ? 1 : .22; p.stars.material.uniforms.dim.value = yes ? 1 : .1; p.label.classList.toggle('off', !yes);
    });
  }

  /* ---------- memory worlds ---------- */
  const worldU = { t: uT, env: { value: 0 }, open: { value: 0 }, veil: { value: 0 }, mood: { value: new THREE.Color('#d8623f') } };
  world.add(new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: worldU,
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,env,veil;uniform vec3 mood;varying vec3 d;${NOISE}
     float f3(vec3 p){return noise(p)*.55+noise(p*2.1+3.)*.3+noise(p*4.3+9.)*.15;}
     vec3 stars(vec3 v){vec3 p=v*70.,i=floor(p);float k=hash(i+.5);vec3 c=i+.3+.4*vec3(hash(i+3.1),hash(i+7.7),hash(i+11.3));return vec3(1.,.95,.88)*step(.962,k)*smoothstep(.16+.1*fract(k*91.),.0,length(p-c))*(.35+.65*fract(k*57.));}
     vec3 dusk(vec3 v){float h=max(v.y,0.);vec3 c=mix(vec3(1.,.60,.34),vec3(.60,.24,.27),smoothstep(0.,.22,h));c=mix(c,vec3(.07,.10,.16),smoothstep(.12,.75,h));
      vec3 s=normalize(vec3(0.,.055,-1.));float k=max(dot(v,s),0.);c+=vec3(1.,.72,.42)*(pow(k,900.)*2.+pow(k,28.)*.45);
      float cl=f3(vec3(v.x*3./(h+.18),v.z*1.2/(h+.18),t*.02));c=mix(c,vec3(1.,.56,.42),smoothstep(.52,.8,cl)*.5*smoothstep(.02,.2,h)*smoothstep(.8,.3,h));return c+stars(v)*smoothstep(.35,.8,h);}
     vec3 aurora(vec3 v){float h=v.y;float a=atan(v.x,-v.z);vec3 c=mix(vec3(.03,.10,.12),vec3(.008,.014,.028),smoothstep(0.,.6,h))+stars(v)*step(.02,h);
      float n=f3(vec3(a*2.2,t*.06,1.));float cur=smoothstep(.16,.0,abs(h-.30-n*.28+.1))+smoothstep(.10,.0,abs(h-.52-n*.2+.1))*.6;
      c+=mix(vec3(.12,.85,.60),vec3(.85,.28,.42),smoothstep(.3,.62,h))*cur*(.35+.65*noise(vec3(a*28.,h*2.,t*.35)))*.75;return c;}
     float ridge(float a,float s,float sd){return f3(vec3(cos(a)*s,sin(a)*s,sd));}
     vec3 nebula(vec3 v){float n=fbm(v*2.1+vec3(0.,t*.008,0.)),m=fbm(v*3.6+n*2.2+4.);vec3 c=vec3(.01,.012,.02)+mood*smoothstep(.42,.85,m)*.8+vec3(.06,.36,.38)*smoothstep(.45,.8,n)*.7+vec3(1.,.82,.66)*pow(smoothstep(.5,.95,m),3.)*.8;return c+stars(v);}
     void main(){vec3 v=normalize(d),c;
      if(env<.5){ if(v.y>=0.)c=dusk(v); else{float z=1./max(-v.y,.015);vec2 q=v.xz*z;vec2 w=vec2(f3(vec3(q*1.3,t*.5)),f3(vec3(q*1.3+7.,t*.45)))-.5;
         vec3 r=normalize(vec3(v.x+w.x*.22,-v.y+abs(w.y)*.10,v.z));c=dusk(r)*.62*vec3(.86,.95,1.)+vec3(.005,.03,.045);float g=pow(max(dot(r,normalize(vec3(0.,.055,-1.))),0.),160.);c+=vec3(1.,.7,.42)*g*.9;c=mix(c,vec3(.02,.07,.09),smoothstep(-.12,-.95,v.y)*.75);} }
      else if(env<1.5){ float a=atan(v.x,-v.z);vec3 sky=aurora(vec3(v.x,abs(v.y),v.z));c=v.y<0.?sky*.5*vec3(.8,1.,1.1):sky;
         float h=abs(v.y)+(v.y<0.?f3(vec3(a*30.,v.y*60.,t*.4))*.012:0.);float m1=.05+ridge(a,2.6,2.)*.24,m2=.0+ridge(a,4.5,8.)*.16;float k=v.y<0.?.6:1.;
         if(h<m1){float sn=smoothstep(.02,.0,m1-h-.02+noise(vec3(a*40.,h*60.,1.))*.05);c=mix(vec3(.035,.085,.10),vec3(.40,.60,.62),sn*.6)*k;} if(h<m2)c=vec3(.012,.030,.036)*k; }
      else c=nebula(v);
      if(v.y>.08){float n=floor(t/3.7),f=fract(t/3.7)*4.;if(f<1.){vec2 q=vec2(atan(v.x,-v.z),v.y),s=vec2(-1.2+2.4*hash(vec3(n,1.,2.)),.45+.35*hash(vec3(n,5.,3.))),d=normalize(vec2(hash(vec3(n,9.,4.))>.5?1.:-1.,-.45)),w=q-s-d*f*.7;float l=-dot(w,d),e=abs(dot(w,vec2(-d.y,d.x)));c+=vec3(1.,.9,.78)*smoothstep(.0035,.0,e)*step(0.,l)*smoothstep(.24,0.,l)*sin(f*3.14)*1.4;}}
      gl_FragColor=vec4(c*(1.-veil),1.);
      #include <colorspace_fragment>
     }`
  })));
  const motes = points(500, () => ({ p: [(Math.random() - .5) * 30, Math.random() * 9 - 2, (Math.random() - .5) * 30], s: .05 + Math.random() * .09, c: [1, .78, .58] }));
  world.add(motes);
  let wItems = [], yaw = 0, pitch = 0, yawG = 0, pitchG = 0, zoom = 62, zoomG = 62, wIndex = 0;
  function enterWorld(items, env, start = 0) {
    wcards.forEach(q => { q.material.dispose(); q.removeFromParent(); }); wItems = items.slice(0, 40);
    const n = wItems.length, rows = n > 14 ? 2 : 1, per = Math.ceil(n / rows), r = 5.2, step = Math.min(.62, 6.283 / Math.max(per, 1));
    wcards = [];
    wItems.forEach((m, i) => {
      const col = i % per, row = i / per | 0, a = (col) * step, q = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: cardTexture(m, true), transparent: true, side: THREE.DoubleSide }));
      const h = rows > 1 ? (row ? -.15 : 2.0) : .75;
      q.position.set(Math.sin(a) * r, h, -Math.cos(a) * r); q.lookAt(0, h * .75, 0); q.scale.setScalar(rows > 1 ? 2.35 : 2.75);
      q.userData = { m, a, h, i, y: h }; world.add(q); wcards.push(q);
      if (!row || rows < 2) { // reflection
        const f = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ map: q.material.map, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false }));
        f.position.set(q.position.x, -2.2 - h * .4, q.position.z); f.rotation.copy(q.rotation); f.scale.set(q.scale.x, -q.scale.y, 1); f.userData = { ghost: 1 }; world.add(f); wcards.push(f);
      }
    });
    envG = null; setEnv(env); mode = 'world'; yaw = yawG = 0; pitch = pitchG = .1; zoom = 90; zoomG = camera.aspect < 1 ? 68 : 58; worldU.open.value = 0;
    lookAtItem(start, true); labelBox.hidden = true; on.mode('world');
  }
  let envG = null; const moodG = new THREE.Color('#d8623f');
  /** Changes the world around the memories; mid-visit it dims, changes and returns. */
  function setEnv(e, color) { const n = { ocean: 0, aurora: 1, nebula: 2 }[e] ?? 0; if (color) moodG.set(color); if (envG === null || still) { worldU.env.value = n; motes.visible = n !== 1; worldU.mood.value.copy(moodG); } envG = n; }
  function lookAtItem(i, now) {
    const q = wcards.find(q => q.userData.i === i); if (!q) return; wIndex = i;
    let d = q.userData.a - yawG; d = Math.atan2(Math.sin(d), Math.cos(d)); yawG += d; pitchG = Math.atan2(q.userData.h, 5.2) * .8;
    if (now) { yaw = yawG; pitch = pitchG; } on.facing(q.userData.m, i, wItems.length);
  }

  /* ---------- camera ---------- */
  const tmp = V();
  let mode = 'universe', focus = null, flown = false;
  const cam = { t: V(), r: 160, th: .6, ph: .9 }, goal = { t: V(), r: 100, th: .6, ph: .9 };
  const fit = R => { const v = camera.fov * Math.PI / 360, h = Math.atan(Math.tan(v) * camera.aspect); return R / Math.sin(Math.min(v, h)); };
  function home(now) {
    mode = 'universe'; focus = null; clearCards(); labelBox.hidden = false;
    goal.t.set(0, camera.aspect < 1 ? -2 : -3, 0); goal.r = camera.aspect < 1 ? fit(extent * .92) : fit(extent * .9); goal.ph = camera.aspect < 1 ? .72 : 1.02; goal.th = .6;
    if (now) { cam.t.copy(goal.t); cam.r = goal.r * (still ? 1 : 1.7); cam.th = goal.th - (still ? 0 : .9); cam.ph = goal.ph; }
    on.mode('universe');
  }
  function flyTo(key) {
    const p = byKey(key); if (!p) return; mode = 'planet'; focus = key; flown = true; labelBox.hidden = false;
    goal.t.copy(p.pos); goal.r = camera.aspect < 1 ? fit(p.R * 1.62) : fit(p.R * 2.5);
    const a = Math.atan2(-p.pos.x, -p.pos.z) + .75; goal.th = cam.th + Math.atan2(Math.sin(a - cam.th), Math.cos(a - cam.th)); goal.ph = 1.3;
    buildCards(p); on.mode('planet', key);
  }

  /* ---------- a living sky: comets, meteors, a station, a UFO, lightning and drifting dust ---------- */
  const live = new THREE.Group(); scene.add(live); live.visible = !still;
  scene.add(new THREE.HemisphereLight('#9fc6d0', '#2a1512', .9)); const sun = new THREE.DirectionalLight('#ffe2c4', 2.6); sun.position.set(.5, .7, .4); scene.add(sun);
  const drift = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uT, k: { value: 700 }, box: { value: 60 } },
    vertexShader: 'attribute vec3 s;uniform float t,k,box;varying float a;void main(){vec3 d=(s-.5)*.02*t+vec3(.012,.004,-.009)*t;vec3 p=mod(s+d-cameraPosition/box,1.)-.5;p*=box;vec4 m=viewMatrix*vec4(p+cameraPosition,1.);float z=-m.z;a=smoothstep(0.,box*.08,z)*smoothstep(box*.5,box*.22,z)*(.25+.75*fract(s.x*77.));gl_PointSize=clamp((.0012+.0022*fract(s.y*91.))*box*k/max(z,.1),1.,9.);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.84,.68)*.55,a*smoothstep(.5,.05,d));}' }));
  { const n = 900, a = new Float32Array(n * 3).map(() => Math.random()); drift.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); drift.geometry.setAttribute('s', new THREE.BufferAttribute(a, 3)); drift.frustumCulled = false; live.add(drift); }
  const tail = (n, color) => { // a head and a tail of particles, moved by the GPU
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) s.set([Math.pow(i / n, 1.3), gauss(), gauss(), Math.random()], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 4));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: uT, k: { value: 700 }, h: { value: V() }, d: { value: V(1, 0, 0) }, len: { value: 10 }, wide: { value: 1 }, big: { value: 1 }, on: { value: 0 }, c: { value: new THREE.Color(color) } },
      vertexShader: 'attribute vec4 s;uniform float t,k,len,wide,big;uniform vec3 h,d;varying float a;void main(){float u=fract(s.x+t*.06*s.w);vec3 n=normalize(cross(d,vec3(.3,1.,.2))),b=cross(d,n);vec3 p=h+d*u*len+(n*s.y+b*s.z)*wide*(.08+u);a=pow(1.-u,2.2)*(.35+.65*s.w);vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=clamp(big*(1.-u*.7)*k/-m.z,1.,26.);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform vec3 c;uniform float on;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(c,vec3(1.),a*.5),a*on*smoothstep(.5,0.,d));}' })); m.frustumCulled = false; live.add(m); return m;
  };
  const comets = [['#8fe6ea', .05, 0], ['#ffb489', .037, 2.6]].map(([c, w, p]) => { const m = tail(420, c), head = glow(c, 3, .95); live.add(head); return { m, head, w, p, at: V(), was: V() }; });
  const meteor = tail(120, '#fff0dc'); let mt = 2, ml = 9; const ma = V(), mv = V();
  const metal = new THREE.MeshStandardMaterial({ color: '#e3e4e0', metalness: .25, roughness: .5, emissive: '#2c3436' }), dark = new THREE.MeshStandardMaterial({ color: '#4d5357', metalness: .6, roughness: .5 }), panel = new THREE.MeshStandardMaterial({ color: '#1d4a6e', metalness: .3, roughness: .3, emissive: '#0a2236', side: THREE.DoubleSide }), lamp = new THREE.MeshBasicMaterial({ color: '#ffe2ae' });
  const part = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
  const station = new THREE.Group(), wheel = new THREE.Group(); {
    wheel.add(part(new THREE.TorusGeometry(1, .13, 10, 48), metal)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; wheel.add(part(new THREE.CylinderGeometry(.045, .045, 1, 6), dark, Math.cos(a) * .5, Math.sin(a) * .5, 0, 0, 0, a + Math.PI / 2)); }
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; wheel.add(part(new THREE.BoxGeometry(.07, .04, .29), lamp, Math.cos(a), Math.sin(a), 0, 0, 0, a)); }
    station.add(wheel, part(new THREE.CylinderGeometry(.2, .2, 1.7, 14), metal, 0, 0, 0, Math.PI / 2), part(new THREE.CylinderGeometry(.28, .2, .3, 14), dark, 0, 0, .95, Math.PI / 2), part(new THREE.SphereGeometry(.2, 14, 10), metal, 0, 0, -.85), part(new THREE.CylinderGeometry(.03, .03, 3.6, 6), dark, 0, 0, -.62, 0, 0, Math.PI / 2));
    for (const x of [-1, 1]) for (const y of [-1, 1]) station.add(part(new THREE.BoxGeometry(1, .5, .02), panel, x * 1.3, y * .3, -.62)); const dish = part(new THREE.SphereGeometry(.24, 14, 6, 0, 6.3, 0, 1), metal, 0, .34, .5, -.6); dish.material = metal.clone(); dish.material.side = THREE.DoubleSide; station.add(dish);
    live.add(station);
  } const beacon = glow('#ff5a45', .8, 1); beacon.position.set(0, 0, 1.2); station.add(beacon);
  const ufo = new THREE.Group(), rim = new THREE.Group(); {
    const hull = new THREE.LatheGeometry([[0, -.2], [.42, -.17], [1, 0], [.62, .13], [.36, .2], [0, .21]].map(p => new THREE.Vector2(...p)), 40); ufo.add(new THREE.Mesh(hull, metal), part(new THREE.SphereGeometry(.36, 20, 10, 0, 6.3, 0, 1.57), new THREE.MeshStandardMaterial({ color: '#8ff0dc', emissive: '#2f8f80', transparent: true, opacity: .75, roughness: .1 }), 0, .16));
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, g = glow(i % 2 ? '#7ff5dd' : '#ffb070', .34, 1); g.position.set(Math.cos(a) * .84, -.02, Math.sin(a) * .84); rim.add(g); }
    const beam = new THREE.Mesh(new THREE.ConeGeometry(.75, 2.4, 28, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: uT }, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float t;varying float y;void main(){gl_FragColor=vec4(.45,1.,.86,y*y*.26*(.7+.3*sin(y*30.+t*6.)));}' })); beam.position.y = -1.35; ufo.add(rim, beam); live.add(ufo);
  }
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), flash = glow('#8fc8e8', 260, 0); bolt.frustumCulled = false; live.add(bolt, flash); let lt = 3, ll = 9;
  const strike = () => { // jagged, forked, drawn in the plane of the screen far behind the planets
    const right = V(1, 0, 0).applyQuaternion(camera.quaternion), up = V(0, 1, 0).applyQuaternion(camera.quaternion), fw = V(0, 0, -1).applyQuaternion(camera.quaternion), h = Math.tan(camera.fov * Math.PI / 360) * 380, w = h * camera.aspect, o = camera.position.clone().addScaledVector(fw, 380).addScaledVector(right, (Math.random() - .5) * w * 1.5).addScaledVector(up, h * (.35 + Math.random() * .5)), v = [];
    const run = (p, a, n, th) => { for (let i = 0; i < n; i++) { const b = a + gauss() * 1.1, L = h * (.045 + Math.random() * .05), q = [p[0] + Math.sin(b) * L, p[1] - Math.cos(b) * L], e = th * (1 - i / n) + .15, P = (x, y) => { const k = o.clone().addScaledVector(right, x).addScaledVector(up, y); v.push(k.x, k.y, k.z); }; P(p[0] - e, p[1]); P(p[0] + e, p[1]); P(q[0], q[1]); P(p[0] + e, p[1]); P(q[0] + e, q[1]); P(q[0], q[1]); if (n > 5 && Math.random() < .3) run(q, a + (Math.random() < .5 ? -.9 : .9), 4, e * .6); p = q; } };
    run([0, 0], gauss() * .6, 11, 1.5); bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry(); bolt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); flash.position.copy(o).addScaledVector(up, -h * .3); ll = 0; lt = 5 + Math.random() * 7;
  };
  const q1 = V(), q2 = V();
  function sky(dt) {
    if (!live.visible) return; const t = clock.t, k = canvas.clientHeight * dpr * .9, R = cam.r, wide = Math.min(1, camera.aspect * 1.25); drift.material.uniforms.k.value = k; drift.material.uniforms.box.value = Math.max(14, R * .9);
    const right = q1.set(1, 0, 0).applyQuaternion(camera.quaternion), up = q2.set(0, 1, 0).applyQuaternion(camera.quaternion);
    comets.forEach(c => { const a = t * c.w * 6.28 + c.p, S = R * .42; c.was.copy(c.at); c.at.copy(cam.t).addScaledVector(right, Math.cos(a) * S * wide * 1.25).addScaledVector(up, Math.sin(a * 2 + c.p) * S * .42 + S * .22).add(tmp.set(Math.sin(a) * S * .6, 0, Math.cos(a) * S * .3)); const u = c.m.material.uniforms; if (c.was.lengthSq()) { tmp.copy(c.was).sub(c.at); if (tmp.lengthSq() > 1e-9) u.d.value.lerp(tmp.normalize(), Math.min(1, dt * 3)).normalize(); } u.h.value.copy(c.at); u.len.value = R * .16; u.wide.value = R * .008; u.big.value = R * .009; u.on.value = .8; u.k.value = k; c.head.position.copy(c.at); c.head.scale.setScalar(R * .028); });
    ml += dt; if (ml > mt) { ml = 0; mt = 2.5 + Math.random() * 5; const s = Math.random() < .5 ? -1 : 1; ma.copy(cam.t).addScaledVector(right, (Math.random() - .5) * R * wide).addScaledVector(up, R * (.2 + Math.random() * .25)); mv.copy(right).multiplyScalar(s * R * .75).addScaledVector(up, -R * .38); }
    { const u = meteor.material.uniforms, f = ml / .9; u.on.value = f < 1 ? Math.sin(f * 3.14) : 0; u.h.value.copy(ma).addScaledVector(mv, Math.min(f, 1) * .7); u.d.value.copy(mv).normalize().negate(); u.len.value = R * .13; u.wide.value = R * .0012; u.big.value = R * .0045; u.k.value = k; }
    const orbit = (o, a, x, y, z, s) => { o.position.copy(cam.t).addScaledVector(right, Math.cos(a) * R * x * wide).addScaledVector(up, R * y).add(tmp.set(-Math.sin(cam.th), 0, -Math.cos(cam.th)).multiplyScalar(Math.sin(a) * R * z)); o.scale.setScalar(R * s); };
    orbit(station, t * .07 + 2.4, .33, .15 + .02 * Math.sin(t * .2), .2, .031); station.rotation.set(.5, t * .05 + .6, .25); wheel.rotation.z = t * .35; beacon.material.opacity = Math.pow(Math.max(0, Math.sin(t * 3)), 6);
    const ua = t * .16 + Math.sin(t * .37) * 1.3; orbit(ufo, ua, .36, .04 + .1 * Math.sin(t * .53), .22, .026); ufo.rotation.set(.18 * Math.sin(t * 1.1), 0, -.32 * Math.sin(ua + .4)); rim.rotation.y = t * 2.2;
    ll += dt; if (ll > lt) strike(); { const f = ll < .1 ? 1 : ll < .2 ? .25 : ll < .32 ? .8 : Math.max(0, .8 - (ll - .32) * 2.4); bolt.material.opacity = f; flash.material.opacity = f * .34; }
  }

  /* ---------- the black hole that takes a memory away ---------- */
  const holeU = { t: uT, g: { value: 0 }, heat: { value: 1 } }, hole = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: holeU, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,g,heat;varying vec2 p;${NOISE}
     vec3 fire(float x){return mix(vec3(.75,.16,.05),mix(vec3(1.,.55,.22),vec3(1.,.93,.80),smoothstep(.45,1.,x)),smoothstep(.1,.6,x));}
     void main(){float r=length(p),h=.235,a=atan(p.y,p.x);vec3 c=vec3(0.);float A=smoothstep(.62,.22,r)*.92;
      vec2 q=vec2(p.x,(p.y+.012)*5.2);float d=length(q),b=atan(q.y,q.x);
      float gas=.35+.9*fbm(vec3(cos(b-t*2.2/(d+.25))*2.4,sin(b-t*2.2/(d+.25))*2.4,d*9.-t*.7));float disc=smoothstep(.30,.36,d)*pow(smoothstep(.98,.34,d),1.6)*gas;float dop=1.-.55*p.x/.6;
      float arcs=exp(-pow((r-.315-.03*sin(a))/.052,2.))*(.35+.65*smoothstep(-.35,.6,p.y/r))*(.5+.8*fbm(vec3(cos(a-t*1.4)*3.,sin(a-t*1.4)*3.,r*14.)));float ring=exp(-pow((r-.252)/.011,2.));
      float front=step(p.y,.0)+step(h,r);float s=(disc*min(front,1.)*.98+arcs*step(h,r)*.8)*dop+ring*.75;c=fire(clamp(s,0.,1.2))*s*heat;A=max(A,clamp(s*1.3,0.,1.));if(r<h)A=1.;
      float edge=smoothstep(1.,.8,r);gl_FragColor=vec4(c,A*edge*smoothstep(0.,.15,g));
      #include <colorspace_fragment>
     }` })), burst = glow('#ffe2c0', 1, 0); hole.visible = false; hole.renderOrder = 40; burst.renderOrder = 41; burst.material.depthTest = false; hole.frustumCulled = false; scene.add(hole, burst);
  let gulp = null;
  /** Resolves when the hole has swallowed the memories and closed again. */
  function swallow(items) {
    if (still || !items.length || gulp) return Promise.resolve(); const n = {}; items.forEach(m => { const y = m.date.slice(0, 4); n[y] = (n[y] || 0) + 1; }); const key = Object.keys(n).sort((a, b) => n[b] - n[a])[0], p = byKey(key); if (!p) return Promise.resolve();
    const go = mode !== 'planet' || focus !== key; if (go) flyTo(key); const ids = new Set(items.map(m => m.id));
    return new Promise(done => { gulp = { t: go ? -1.5 : -.35, p, ids, done, food: null }; });
  }
  function feed(dt) {
    if (!gulp) return; const G = gulp; G.t += dt; const t = G.t, R = G.p.R, tall = camera.aspect < 1; hole.visible = t > 0; if (t < 0) return;
    const right = q1.set(1, 0, 0).applyQuaternion(camera.quaternion), up = q2.set(0, 1, 0).applyQuaternion(camera.quaternion), at = tmp.copy(camera.position).sub(G.p.pos).normalize().multiplyScalar(R * 1.5).add(G.p.pos).addScaledVector(right, tall ? 0 : R * 1.35).addScaledVector(up, tall ? R * .75 : R * .45);
    const grow = t < .9 ? 1 - Math.pow(1 - t / .9, 3) : t < 2.7 ? 1 : t < 3.3 ? 1 + .5 * Math.sin((t - 2.7) / .6 * 1.57) : Math.max(0, 1.5 * (1 - Math.pow((t - 3.3) / .45, 2))); // opens, feeds, swells, closes
    hole.position.copy(at); hole.quaternion.copy(camera.quaternion); hole.rotateZ(-.22); hole.scale.setScalar(Math.max(.001, R * 1.75 * grow * (1 + .02 * Math.sin(t * 9)))); holeU.g.value = grow; holeU.heat.value = t > 2.7 ? 1.25 : .92;
    G.food ||= cards.filter(q => G.ids.has(q.userData.m.id)).map((q, i) => ({ q, from: q.position.clone(), i, s: q.scale.x || 1 })); const N = Math.max(1, G.food.length);
    G.food.forEach(({ q, from, i, s }) => { q.userData.gone = 1; const f = Math.max(0, Math.min(1, (t - .7 - i / N * .6) / 1.35)), e = f * f * (3 - 2 * f), a = e * e * 9, end = at.clone().sub(G.p.pos), rel = from.clone().sub(end), x = rel.dot(right), y = rel.dot(up), z = rel.dot(V(0, 0, 1).applyQuaternion(camera.quaternion)), k = 1 - e; q.position.copy(end).addScaledVector(right, (x * Math.cos(a) - y * Math.sin(a)) * k).addScaledVector(up, (x * Math.sin(a) + y * Math.cos(a)) * k).add(V(0, 0, 1).applyQuaternion(camera.quaternion).multiplyScalar(z * k + .05)); q.quaternion.copy(camera.quaternion); q.rotateZ(a); q.scale.set(s * k * (1 + e * 1.6), s * k * (1 - e * .6), 1); q.renderOrder = 42; q.material.depthTest = false; q.visible = f < 1; });
    burst.position.copy(at); const b = t > 3.62 ? Math.max(0, 1 - (t - 3.62) / .5) : 0; burst.material.opacity = b; burst.scale.setScalar(R * (1 + (1 - b) * 4));
    if (t > 4.15) { hole.visible = false; gulp = null; G.done(); }
  }

  /* ---------- input ---------- */
  const ptr = new Map(); let moved = 0, pinch = 0, idle = 0;
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener('pointermove', e => {
    const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); idle = 0;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(pinch / d); pinch = d; moved = 99; return; }
    moved += Math.abs(dx) + Math.abs(dy);
    if (mode === 'world') { const k = wcam.fov / 62 * .0042; yawG -= dx * k; pitchG = Math.max(-.5, Math.min(.9, pitchG + dy * k)); nearest(); }
    else { goal.th -= dx * .005; goal.ph = Math.max(.15, Math.min(2.6, goal.ph - dy * .004)); }
  });
  const up = e => {
    const had = ptr.delete(e.pointerId); if (!had || e.type === 'pointercancel' || ptr.size || moved > 8) return;
    const b = canvas.getBoundingClientRect(); nd.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); pick();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * .0011)); }, { passive: false });
  function zoomBy(k) {
    idle = 0;
    if (mode === 'world') { zoomG = Math.max(24, Math.min(90, zoomG * k)); return; }
    const p = byKey(focus); goal.r = Math.max(p ? p.R * 1.5 : 18, Math.min(extent * 6, goal.r * k));
    if (p && goal.r > p.R * 14) home();
  }
  function nearest() { let best = 9, bi = wIndex; wcards.forEach(q => { if (q.userData.ghost) return; const d = Math.abs(Math.atan2(Math.sin(q.userData.a - yawG), Math.cos(q.userData.a - yawG))) + Math.abs(Math.atan2(q.userData.h, 5.2) - pitchG) * .4; if (d < best) { best = d; bi = q.userData.i; } }); if (bi !== wIndex) { wIndex = bi; on.facing(wItems[bi], bi, wItems.length); } }
  function pick() {
    if (mode === 'world') { ray.setFromCamera(nd, wcam); const h = ray.intersectObjects(wcards.filter(q => !q.userData.ghost))[0]; if (h) { lookAtItem(h.object.userData.i); on.memory(h.object.userData.m); } return; }
    ray.setFromCamera(nd, camera);
    if (mode === 'planet') { const h = ray.intersectObjects(cards)[0]; const p = byKey(focus), g = p && ray.ray.intersectSphere(new THREE.Sphere(p.pos, p.R), V()); if (h && (!g || h.distance < g.distanceTo(camera.position))) return on.memory(h.object.userData.m); }
    let best = null, bd = 1e9; planets.forEach(p => { const x = ray.ray.intersectSphere(new THREE.Sphere(p.pos, p.R * 1.6), V()); if (x) { const d = x.distanceTo(camera.position); if (d < bd) { bd = d; best = p; } } });
    if (best && best.key !== focus) on.planet(best.key);
  }

  /* ---------- frame ---------- */
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setSize(w, h, false);
    camera.aspect = wcam.aspect = w / h; const lift = Math.round(h * (w < h ? .09 : .1)); camera.setViewOffset(w, h, 0, lift, w, h); wcam.setViewOffset(w, h, 0, Math.round(h * .03), w, h);
    const k = h * dpr * .9;[far, dust, motes, ...planets.map(p => p.stars)].forEach(o => { if (o) o.material.uniforms.k.value = k; });
    if (mode === 'universe') { goal.r = camera.aspect < 1 ? fit(extent * .92) : fit(extent * .9); goal.ph = camera.aspect < 1 ? .72 : 1.02; }
  }
  new ResizeObserver(resize).observe(canvas);
  function step(dt) {
    clock.t += dt; uT.value = clock.t; idle += dt;
    if (mode === 'world') {
      const e = still ? 1 : 1 - Math.exp(-dt * 3.2); yaw += (yawG - yaw) * e; pitch += (pitchG - pitch) * e; zoom += (zoomG - zoom) * e; worldU.open.value = Math.min(1, worldU.open.value + dt);
      wcam.fov = zoom; wcam.updateProjectionMatrix(); wcam.position.set(0, .35, 0); wcam.rotation.set(pitch, -yaw, 0, 'YXZ');
      if (!still) wcards.forEach(q => { if (!q.userData.ghost) q.position.y = q.userData.y + Math.sin(clock.t * .7 + q.userData.i * 1.7) * .05; });
      motes.rotation.y = clock.t * .01; worldU.mood.value.lerp(moodG, Math.min(1, dt * 1.5)); { const go = envG !== null && envG !== worldU.env.value, v = worldU.veil; v.value = Math.max(0, Math.min(1, v.value + (go ? dt : -dt) * 2.6)); if (go && v.value >= 1) { worldU.env.value = envG; motes.visible = envG !== 1; } } renderer.render(world, wcam); return;
    }
    if (!still && idle > 2) goal.th += dt * (mode === 'universe' ? .018 : .05);
    const dist = cam.t.distanceTo(goal.t), e = still ? 1 : 1 - Math.exp(-dt * (mode === 'planet' ? 2.1 : 1.7));
    cam.t.lerp(goal.t, e); cam.r += (goal.r - cam.r) * e; cam.th += (goal.th - cam.th) * e; cam.ph += (goal.ph - cam.ph) * e;
    const fov = 50 + Math.min(20, dist * .45); if (Math.abs(fov - camera.fov) > .01) { camera.fov = still ? 50 : fov; camera.updateProjectionMatrix(); }
    camera.position.set(Math.sin(cam.ph) * Math.sin(cam.th), Math.cos(cam.ph), Math.sin(cam.ph) * Math.cos(cam.th)).multiplyScalar(cam.r).add(cam.t);
    camera.lookAt(cam.t); far.position.copy(camera.position);
    if (!still) planets.forEach(p => { p.mesh.rotation.y = clock.t * .06; p.stars.rotation.y = -clock.t * .04; const b = Math.min(1, (clock.t - p.born) / 1.6); p.group.scale.setScalar(.02 + .98 * (1 - Math.pow(1 - b, 3))); });
    cards.forEach(q => {
      const u = q.userData; if (u.gone) return; const on = !lit || lit.has(u.m.id), pend = u.m.status === 'reading' || u.m.status === 'new'; q.position.lerp(u.base, still ? 1 : 1 - Math.exp(-dt * 2.4));
      if (!still) q.position.y += Math.sin(clock.t * .8 + u.ph) * .0012;
      q.quaternion.copy(camera.quaternion); const s = u.size * (lit ? (on ? 1.15 : .7) : 1) * (front === u.m.id ? 1.3 : 1); q.scale.setScalar(q.scale.x + (s - q.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 3)));
      q.material.opacity = on ? (pend ? .8 + .18 * Math.sin(clock.t * 3 + u.ph) : 1) : .25;
    });
    core.children[1].material.opacity = .28 + .05 * Math.sin(clock.t * .6);
    camera.updateMatrixWorld(); sky(dt); feed(dt); renderer.render(scene, camera); placeLabels();
  }
  function placeLabels() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    planets.forEach(p => {
      const me = p.key === focus; tmp.copy(p.pos).project(camera); const d = camera.position.distanceTo(p.pos), vis = !me && tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 && (mode === 'universe' || d < 60);
      p.label.style.display = vis ? '' : 'none'; if (!vis) return;
      const px = p.R / d / Math.tan(camera.fov * Math.PI / 360) * h * .5; p.label.style.transform = `translate(-50%,0) translate(${(tmp.x * .5 + .5) * w}px,${(-tmp.y * .5 + .5) * h + px + 4}px)`;
    });
  }
  let last = 0, run = true, slow = 0, frames = 0;
  function loop(ts) {
    if (!run) return; requestAnimationFrame(loop); const raw = (ts - last) / 1000 || .016, dt = Math.min(.05, raw); last = ts;
    if (raw < .5 && ++frames > 40) { slow = slow * .97 + raw * .03; if (slow > .03 && dpr > .8) { dpr = Math.max(.8, dpr * .8); renderer.setPixelRatio(dpr); resize(); frames = 0; slow = .016; } } // keep phones at 30+ fps
    step(dt);
  }
  requestAnimationFrame(loop); resize();

  return {
    setYears, flyTo, home, swallow, live(v) { live.visible = v && !still; },
    /** Turns the planet until this memory faces the person. */
    face(id) { const q = cards.find(q => q.userData.m.id === id); if (!q) return; const b = q.userData.base, a = Math.atan2(b.x, b.z); goal.th = cam.th + Math.atan2(Math.sin(a - cam.th), Math.cos(a - cam.th)); idle = 0; front = id; }, highlight, enterWorld, setEnv, lookAtItem, zoomBy,
    turn: d => { goal.th += d; }, next: d => lookAtItem((wIndex + d + wItems.length) % wItems.length),
    leaveWorld() { wcards.forEach(q => { q.material.dispose(); q.removeFromParent(); }); wcards = []; labelBox.hidden = false; if (focus && byKey(focus)) { mode = 'planet'; on.mode('planet', focus); } else home(); },
    refresh(id) { const f = q => { if (q.userData.m?.id === id) { q.userData.m = on.get(id) || q.userData.m; q.material.map = cardTexture(q.userData.m, wcards.includes(q)); q.material.needsUpdate = true; } }; cards.forEach(f); wcards.forEach(f); },
    get mode() { return mode; }, get focus() { return focus; },
    sleep(v) { if (v) run = false; else if (!run) { run = true; requestAnimationFrame(loop); } },
    pause() { run = false; }, step, // used by tests
  };
}
