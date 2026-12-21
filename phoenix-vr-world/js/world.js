/* Phoenix's World VR: sky, land, rainbow river, waterfall, castle, trees, flowers.
   Rules: nothing strobes. Every light change is a slow fade. Shadows are baked once so they never shimmer. */
import * as THREE from 'three';
import { rng, clamp, lerp, sstep, fbm, vnoise, canvas, tex, surface, noiseTexture, softDot, uvBox, uvCyl, Bag, RAINBOW } from './gfx.js?v=1';

const V3 = THREE.Vector3;
export const U = { time: { value: 0 }, night: { value: 0 }, sunset: { value: 0 }, noise: { value: null }, sun: { value: new V3(-.55, .5, .35).normalize() } };

/* ---------- river path and land height ---------- */
const RP = [[0, -78], [4, -68], [13, -56], [10, -42], [-4, -32], [-9, -20], [-1, -9], [5, 2], [4, 14], [-5, 28], [-4, 46], [4, 70], [0, 135]];
export const riverCurve = new THREE.CatmullRomCurve3(RP.map(p => new V3(p[0], 0, p[1])), false, 'catmullrom', .5);
const RL = riverCurve.getLength(), RN = 260, RS = [];
for (let i = 0; i <= RN; i++) { const p = riverCurve.getPointAt(i / RN); RS.push([p.x, p.z]); }
export function riverHalf(t) { const v = t * RL; return 3.5 + 6 * (1 - sstep(4, 22, v)) + .5 * Math.sin(v * .16) + 10 * sstep(160, 215, v); }
export function river(x, z) { let d = 1e9, k = 0; for (let i = 0; i <= RN; i += 2) { const a = x - RS[i][0], b = z - RS[i][1], q = a * a + b * b; if (q < d) { d = q; k = i; } } return { d: Math.sqrt(d), t: k / RN, w: riverHalf(k / RN) }; }
export const CASTLE = { x: 0, y: 15, z: -122 };
const NEST = [-34, -56];
/* flat, comfy ground where visitors stand: x, z, radius, height */
const FLAT = [[-3.5, 9, 6.5, .3], [-25, -16, 7, .95], [20, -34, 5, .8], [-11.5, -66, 5, .7]];
export function height(x, z) {
  let h = 1.1 + (fbm(x * .022 + 9, z * .022 + 4, 3) - .5) * 5.2 + (fbm(x * .09, z * .09, 2) - .5) * .9;
  h = Math.max(h, .55);
  const nd = Math.hypot(x - NEST[0], z - NEST[1]); h = lerp(h, 6.4, 1 - sstep(10, 27, nd));
  const cz = z - CASTLE.z, cd = Math.hypot((x - CASTLE.x) / 1.35, cz > 0 ? cz : cz / 1.35), top = 1 - sstep(34, 58, cd); h = lerp(h, CASTLE.y + (fbm(x * .1, z * .1, 2) - .5) * .25 * sstep(30, 36, cd), top);
  for (const f of FLAT) h = lerp(f[3], h, sstep(f[2], f[2] * 2.1, Math.hypot(x - f[0], z - f[1])));
  const R = Math.hypot(x, z + 45); h += Math.pow(sstep(92, 175, R), 1.3) * (20 + 18 * fbm(x * .03, z * .03, 3)) * (1 - sstep(60, 130, z));
  const r = river(x, z), bank = sstep(r.w - .8, r.w + 2.1 + 3.6 * top, r.d); h = lerp(-1.7, h, bank);
  return h;
}

/* ---------- sky ---------- */
const SKY_GLSL = `
uniform float uNight,uSunset,uTime;uniform vec3 uSun;uniform sampler2D uNoise;
vec3 skyBase(vec3 d){float y=max(d.y,0.0);
 vec3 dz=vec3(.13,.36,.86),dm=vec3(.42,.70,.98),dh=vec3(1.0,.80,.90);
 vec3 sz=vec3(.28,.20,.62),sm=vec3(.93,.44,.66),sh=vec3(1.0,.72,.42);
 vec3 nz=vec3(.018,.022,.11),nm=vec3(.07,.06,.25),nh=vec3(.26,.17,.44);
 vec3 z=mix(mix(dz,sz,uSunset),nz,uNight),m=mix(mix(dm,sm,uSunset),nm,uNight),h=mix(mix(dh,sh,uSunset),nh,uNight);
 vec3 c=mix(h,m,smoothstep(0.0,.24,y));return mix(c,z,smoothstep(.18,.85,y));}
`;
export function skyColor(d, night, sunset) { const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)); return mix(mix([1, .80, .90], [1, .72, .42], sunset), [.26, .17, .44], night); }
function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, uniforms: { uNight: U.night, uSunset: U.sunset, uTime: U.time, uSun: U.sun, uNoise: U.noise },
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_Position=p;}',
    fragmentShader: SKY_GLSL + `varying vec3 vD;
 vec3 hue(float h){return clamp(abs(mod(h*6.0+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
 void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float s=max(dot(d,uSun),0.0);float day=1.0-uNight;
 c+=vec3(1.,.86,.66)*(pow(s,900.)*1.6+pow(s,60.)*.28+pow(s,8.)*.16)*day;
 vec3 md=normalize(vec3(.38,.46,-.8));float mm=dot(d,md);c+=uNight*(vec3(1.,.95,.86)*smoothstep(.9986,.9990,mm)*1.0+vec3(.55,.5,.9)*pow(max(mm,0.),90.)*.35);
 float ar=acos(clamp(dot(d,normalize(vec3(.05,-.24,-1.))),-1.,1.));float b=(ar-.80)/.11;if(b>0.&&b<1.){float e=smoothstep(0.,.22,b)*smoothstep(1.,.78,b);c=mix(c,hue(.78-b*.78)*.88+.12,e*.46*day*smoothstep(-.02,.12,d.y));}
 if(d.y>0.015){vec2 q=d.xz/(d.y+.16);float n=texture2D(uNoise,q*.052+uTime*.0006).b*.62+texture2D(uNoise,q*.137+vec2(.3,uTime*.0011)).b*.38;
  float k=smoothstep(.50,.74,n)*smoothstep(.015,.16,d.y);float lit=clamp(.55+(n-texture2D(uNoise,(q+uSun.xz*.55)*.052+uTime*.0006).b)*2.2+pow(s,5.)*.5,0.,1.);
  vec3 cl=mix(mix(vec3(.80,.74,.95),vec3(1.0,.985,.97),lit),mix(vec3(.62,.36,.66),vec3(1.,.74,.62),lit),uSunset);cl=mix(cl,mix(vec3(.08,.07,.22),vec3(.23,.2,.44),lit),uNight);c=mix(c,cl,k*.86);
  if(uNight>.02){vec3 g=floor(d*150.);vec3 f=fract(d*150.)-.5;float h=fract(sin(dot(g,vec3(12.98,78.23,37.71)))*43758.5);float st=smoothstep(.34,.0,length(f))*step(.985,h);c+=vec3(.9,.92,1.)*st*uNight*(1.-k)*(.55+.45*fract(h*917.));
   float aw=texture2D(uNoise,vec2(d.x*.7+uTime*.0016,.31)).b*.5+texture2D(uNoise,vec2(d.x*1.6-uTime*.0012,.7)).b*.2;float az=smoothstep(.0,-.5,d.z);float ay=d.y-.10-aw*.42;c+=uNight*az*smoothstep(0.,.05,ay)*exp(-max(ay,0.)*4.2)*mix(vec3(.12,.85,.55),vec3(.72,.25,.92),clamp(ay*2.6,0.,1.))*.42;}}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m); return m;
}

/* ---------- materials ---------- */
export function makeMaterials() {
  const stone = surface(512, (u, v) => { const R = 8, row = Math.floor(v * R), off = (row % 2) * .5, C = 4, cx = (u * C + off) % 1, cy = (v * R) % 1; const e = Math.min(Math.min(cx, 1 - cx) * 2.2, Math.min(cy, 1 - cy)); return sstep(0, .07, e) * (.8 + .12 * vnoise(Math.floor(u * C + off) % 4 * 3.7 + 1, row * 5.1)) + fbm(u * 16, v * 16, 3, 16) * .22; },
    (h, u, v) => { const row = Math.floor(v * 8), c = Math.floor(u * 4 + (row % 2) * .5) % 4, n = vnoise(c * 7.3 + 2, row * 3.1), k = .80 + .2 * clamp(h * 1.05) - .06 * n; return [255 * k, 243 * k + 3 * n, (238 + 10 * n) * k]; }, 2.6);
  const roof = surface(512, (u, v) => { const R = 12, row = Math.floor(v * R), x = (u * 12 + (row % 2) * .5) % 1 - .5, y = (v * R) % 1; const edge = .42 - Math.sqrt(Math.max(0, .25 - x * x)) * .8; return clamp(1 - y * .75 - (y < edge * .5 ? .35 : 0) - Math.abs(x) * .3 + .08 * vnoise(Math.floor(u * 12 + (row % 2) * .5) % 12, row)); },
    (h, u, v) => { const row = Math.floor(v * 12), n = vnoise(Math.floor(u * 12 + (row % 2) * .5) % 12 + 3, row * 2.3), k = .55 + .45 * h; return [255 * k * (.88 + .12 * n), 255 * k * (.88 + .12 * n), 255 * k]; }, 2.4);
  const grass = surface(256, (u, v) => fbm(u * 24, v * 24, 3, 24), (h) => { const k = .74 + h * .42; return [235 * k, 255 * k, 215 * k]; }, 3);
  const wood = surface(256, (u, v) => { const p = (v * 4) % 1; return sstep(0, .06, Math.min(p, 1 - p)) * .7 + .3 * fbm(u * 4, v * 40, 3, 40); }, (h) => { const k = .5 + h * .55; return [208 * k, 150 * k, 104 * k]; }, 2);
  const mats = {
    stone: new THREE.MeshStandardMaterial({ ...stone, vertexColors: true, roughness: .72, normalScale: new THREE.Vector2(.8, .8) }),
    roof: new THREE.MeshStandardMaterial({ ...roof, vertexColors: true, roughness: .42, metalness: .12, normalScale: new THREE.Vector2(.9, .9) }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }),
    gold: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#ffc44d', roughness: .24, metalness: 1 }),
    glow: new THREE.MeshStandardMaterial({ vertexColors: true, color: '#8d6fae', emissive: '#ffbe6b', emissiveIntensity: .35, roughness: .25 }),
    wood: new THREE.MeshStandardMaterial({ ...wood, vertexColors: true, roughness: .8 }),
    plain: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }),
    shiny: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .05 }),
    crystal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .1, flatShading: true, transparent: true, opacity: .9, emissive: '#a05cff', emissiveIntensity: .12 }),
  };
  mats.grassTex = grass; return mats;
}

/* wind: gentle, slow sway */
function wind(mat, amt = .12, per = 'position.y') {
  mat.onBeforeCompile = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uT;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float wph=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;
  #else
  float wph=0.;
  #endif
  float wv=max(${per},0.);transformed.x+=sin(uT*1.1+wph)*wv*wv*${amt.toFixed(3)};transformed.z+=sin(uT*.8+wph*1.3)*wv*wv*${(amt * .6).toFixed(3)};`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  mat.customProgramCacheKey = () => 'wind' + amt + per; return mat;
}

/* ---------- terrain ---------- */
function buildTerrain(scene, mats) {
  const N = 176, SZ = 200, g = new THREE.PlaneGeometry(2, 2, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(p.count * 3), c = new THREE.Color(), H = [];
  const warp = t => Math.sign(t) * (Math.abs(t) * .38 + Math.pow(Math.abs(t), 2.6) * .62) * SZ;
  for (let i = 0; i < p.count; i++) { const x = warp(p.getX(i)), z = -38 + warp(p.getZ(i)); const h = height(x, z); p.setXYZ(i, x, h, z); uv.setXY(i, x / 3.2, z / 3.2); H.push(h); }
  g.computeVertexNormals(); const nn = g.attributes.normal;
  const A = new THREE.Color('#6fd06a'), B = new THREE.Color('#b8ec7c'), C = new THREE.Color('#8fdcb0'), S = new THREE.Color('#f8dfc0'), R = new THREE.Color('#b9a3c9'), W = new THREE.Color('#fff8ff'), D = new THREE.Color('#5b9fc4');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = H[i], sl = nn.getY(i), n = fbm(x * .05 + 3, z * .05, 3);
    c.copy(A).lerp(B, sstep(.35, .7, n)); c.lerp(C, sstep(.5, .8, vnoise(x * .03 + 20, z * .03)) * .6);
    c.lerp(S, 1 - sstep(.0, .24, h)); c.lerp(D, 1 - sstep(-1.3, -.1, h)); c.lerp(R, sstep(.80, .58, sl) * sstep(.8, 2, h)); c.lerp(W, sstep(27, 36, h + n * 6));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: mats.grassTex.map, normalMap: mats.grassTex.normalMap, normalScale: new THREE.Vector2(.5, .5), roughness: .95 }));
  m.receiveShadow = true; scene.add(m);
  /* far mountains, ring all the way around so no direction is ever empty */
  const mg = new THREE.PlaneGeometry(1, 1, 200, 16), mp = mg.attributes.position, mc = new Float32Array(mp.count * 3);
  for (let i = 0; i < mp.count; i++) { const a = (mp.getX(i) + .5) * Math.PI * 2, r = 190 + (.5 - mp.getY(i)) * 200, q = (r - 190) / 200, X = Math.cos(a), Z = Math.sin(a); const rid = 1 - Math.abs(fbm(X * 3.2 + 12, Z * 3.2 + 12, 4) * 2 - 1), sm = 1 - Math.abs(fbm(X * 9 + 30, Z * 9 + 30 + q * 2, 4) * 2 - 1); const h = -6 + Math.sin(Math.min(q * 1.25, 1) * Math.PI * .5) * (30 + 74 * Math.pow(rid, 2.2)) * (.72 + .4 * sm) * (q > .8 ? 1 - (q - .8) * 3 : 1); mp.setXYZ(i, X * r, h, -40 + Z * r); c.set('#9fc7a8').lerp(new THREE.Color('#9a86c9'), sstep(8, 34, h)).lerp(W, sstep(40, 58, h + sm * 10)); mc[i * 3] = c.r; mc[i * 3 + 1] = c.g; mc[i * 3 + 2] = c.b; }
  mg.setAttribute('color', new THREE.BufferAttribute(mc, 3)); mg.computeVertexNormals();
  const mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); mm.frustumCulled = false; scene.add(mm);
}

/* ---------- the rainbow river ---------- */
function buildRiver(scene) {
  const N = 240, M = 14, pos = [], uv = [], idx = [], P = new V3(), T = new V3();
  for (let i = 0; i <= N; i++) { const t = Math.max(0, (i - 12) / (N - 12)), pre = Math.max(0, 12 - i); riverCurve.getPointAt(t, P); riverCurve.getTangentAt(t, T); P.addScaledVector(T, -pre); const w = riverHalf(t) + 1.9, nx = -T.z, nz = T.x; for (let j = 0; j <= M; j++) { const s = j / M * 2 - 1; pos.push(P.x + nx * s * w, 0, P.z + nz * s * w); uv.push(s, t * RL - pre); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNight: U.night, uSunset: U.sunset, uTime: U.time, uSun: U.sun, uNoise: U.noise },
    vertexShader: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: SKY_GLSL + `varying vec2 vU;varying vec3 vW;
 vec3 band(float x){x=clamp(x,0.,1.)*6.;vec3 a=vec3(1.,.13,.22),b=vec3(1.,.42,.08),c=vec3(1.,.80,.10),d=vec3(.10,.80,.34),e=vec3(.04,.62,.96),f=vec3(.22,.26,1.),g=vec3(.68,.18,1.);
  vec3 r=mix(a,b,smoothstep(.2,.8,x));r=mix(r,c,smoothstep(1.2,1.8,x));r=mix(r,d,smoothstep(2.2,2.8,x));r=mix(r,e,smoothstep(3.2,3.8,x));r=mix(r,f,smoothstep(4.2,4.8,x));return mix(r,g,smoothstep(5.2,5.8,x));}
 void main(){float dist=length(cameraPosition-vW);float s=vU.x,v=vU.y;float t=uTime;
  vec2 p=vec2(s*3.6,v*.9);
  vec2 n1=texture2D(uNoise,p*vec2(.10,.085)+vec2(.004*t,-.045*t)).rg-.5;vec2 n2=texture2D(uNoise,p*vec2(.23,.19)+vec2(-.011*t,-.072*t)).rg-.5;vec2 n3=texture2D(uNoise,vW.xz*.31+vec2(.02*t,.016*t)).rg-.5;
  float far=1./(1.+dist*.045);vec2 n=(n1*.95+n2*.75+n3*.45)*mix(.35,1.,far);
  float fl=texture2D(uNoise,p*vec2(.07,.030)+vec2(0.,-.020*t)).b;
  float x=s*.56+.5+(fl-.5)*.16+n1.x*.12;
  vec3 col=band(x);col=mix(col,col*col,.35);
  float depth=smoothstep(1.,.35,abs(s));col*=mix(1.12,.92,depth);
  float str=texture2D(uNoise,p*vec2(.55,.035)+vec2(0.,-.055*t)).b;col+=(str-.5)*.34*mix(.4,1.,far);
  float ca=texture2D(uNoise,p*vec2(.20,.13)+n*.6+vec2(0.,-.03*t)).b;col+=vec3(1.,.97,.9)*smoothstep(.60,.86,ca)*.22*far;
  vec3 N=normalize(vec3(n.x*1.15,1.,n.y*1.15));vec3 V=normalize(cameraPosition-vW);vec3 R=reflect(-V,N);R.y=abs(R.y);
  float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);fr=min(fr,.62);
  vec3 sky=skyBase(R);col=mix(col,mix(col*.25,vec3(1.),0.)+sky*.92,fr);
  float sp=pow(max(dot(R,uSun),0.),90.);col+=vec3(1.,.92,.78)*min(sp,1.)*.85*(1.-uNight)*mix(.4,1.,far);
  col*=mix(1.,.55,uNight);col+=band(x)*uNight*(.16+.20*smoothstep(.5,.8,ca));
  float e=1.-abs(s);float fo=texture2D(uNoise,p*vec2(.42,.36)+n*.35+vec2(.01*t,-.05*t)).b;float foam=smoothstep(.25,.12,e+(fo-.5)*.22)*smoothstep(.36,.62,fo+.16);
  col=mix(col,mix(vec3(1.,.97,1.),vec3(.5,.46,.75),uNight),foam*.72*mix(.5,1.,far));
  float a=smoothstep(.02,.17,e)*mix(.86,.97,depth);
  vec3 fogc=skyBase(vec3(0.,.01,-1.));col=mix(col,fogc,(1.-exp(-dist*dist*.0000105)));
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
 }` });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.frustumCulled = false; scene.add(m); return m;
}

/* ---------- waterfall and mist ---------- */
function buildFalls(scene, dot) {
  const N = 26, M = 18, pos = [], uv = [], idx = []; let len = 0, lp = null;
  const prof = q => { if (q < .28) { const k = q / .28; return [15.25 - .15 * k, -101 + k * 9.5]; } const k = (q - .28) / .72; return [15.1 - 15.4 * k * k, -91.5 + 5.2 * k]; };
  for (let i = 0; i <= N; i++) { const [y, z] = prof(i / N); if (lp) len += Math.hypot(y - lp[0], z - lp[1]); lp = [y, z]; const w = 4.2 + 2.3 * sstep(.3, 1, i / N); for (let j = 0; j <= M; j++) { const s = j / M * 2 - 1; pos.push(s * w, y, z - s * s * 1.1 * sstep(.25, .5, i / N)); uv.push(s, len); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: U.time, uNight: U.night, uNoise: U.noise },
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uTime,uNight;uniform sampler2D uNoise;varying vec2 vU;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}
 void main(){float s=vU.x;vec2 p=vec2(s*1.5,vU.y*.045-uTime*.085);float a=texture2D(uNoise,p).b,b=texture2D(uNoise,vec2(s*3.7+.3,vU.y*.06-uTime*.12)).b,c=texture2D(uNoise,vec2(s*.8,vU.y*.02-uTime*.05)).b;
  float st=a*.5+b*.5;vec3 r=mix(vec3(1.),hue(clamp(s*.5+.5+(c-.5)*.16,0.,1.)*.80),.74);vec3 col=mix(r*.86,vec3(1.),smoothstep(.45,.78,st));col*=mix(1.,.62,uNight);
  float al=smoothstep(1.,.78,abs(s)+(b-.5)*.18)*(.80+.2*st);gl_FragColor=vec4(col,al);
  #include <colorspace_fragment>
 }` });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 2; scene.add(m);
  const mist = []; const r = rng(4); for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: i % 3 ? '#ffffff' : '#ffe0f6', transparent: true, opacity: .2, depthWrite: false })); s.position.set((r() - .5) * 15, .6 + r() * 1.5, -84.5 + r() * 4); s.scale.setScalar(4 + r() * 4); s.renderOrder = 3; s.userData = { p: r() * 6.28, y: s.position.y }; scene.add(s); mist.push(s); }
  return (t) => mist.forEach(s => { s.position.y = s.userData.y + Math.sin(t * .35 + s.userData.p) * .5; s.material.opacity = .2 + .06 * Math.sin(t * .3 + s.userData.p); });
}

/* ---------- castle ---------- */
function tower(B, x, y, z, r, h, rh, col, roofC, { win = true, flag = true, seg = 28 } = {}) {
  const pts = [[r * 1.22, 0], [r * 1.2, .5], [r * 1.02, 1.5], [r, 2.2], [r, h * .62], [r * 1.06, h * .63], [r * 1.06, h * .655], [r, h * .665], [r * .98, h - 2.2], [r * 1.12, h - 1.5], [r * 1.24, h - 1.0], [r * 1.24, h], [r * 1.12, h]].map(p => new THREE.Vector2(...p));
  B.add('stone', uvCyl(new THREE.LatheGeometry(pts, seg), r, 3.2), { p: [x, y, z], c: col });
  B.add('gold', new THREE.TorusGeometry(r * 1.25, .11, 6, seg), { p: [x, y + h - .98, z], r: [Math.PI / 2, 0, 0] });
  B.add('gold', new THREE.TorusGeometry(r * 1.07, .07, 6, seg), { p: [x, y + h * .642, z], r: [Math.PI / 2, 0, 0] });
  const n = Math.max(8, Math.round(r * 4.4)); for (let i = 0; i < n; i++) { const a = i / n * 6.283; B.add('stone', uvBox(new THREE.BoxGeometry(r * .3, .75, .3), 3), { p: [x + Math.cos(a) * r * 1.14, y + h + .35, z + Math.sin(a) * r * 1.14], r: [0, -a + Math.PI / 2, 0], c: col }); }
  const rp = [[r * 1.18, 0], [r * 1.02, rh * .10], [r * .72, rh * .30], [r * .42, rh * .58], [r * .17, rh * .84], [.04, rh]].map(p => new THREE.Vector2(...p)); /* swooping fairy-tale roof */
  const rg = new THREE.LatheGeometry(new THREE.SplineCurve(rp).getPoints(14), seg); B.add('roof', uvCyl(rg, r, 4), { p: [x, y + h + .3, z], c: roofC[0], c2: roofC[1] });
  B.add('gold', new THREE.SphereGeometry(.26 + r * .05, 12, 10), { p: [x, y + h + rh + .35, z] }).add('gold', new THREE.ConeGeometry(.09, 1.7, 8), { p: [x, y + h + rh + 1.3, z] });
  if (win) for (let k = 0; k < 3; k++) for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + k * .6 + .94, wy = y + h * (.22 + k * .24); if (wy > y + h - 2.6) continue; const ww = r * .24, wh = ww * 1.9, px = x + Math.cos(a) * r * 1.005, pz = z + Math.sin(a) * r * 1.005, ry = -a + Math.PI / 2; windowAt(B, px, wy, pz, ry, ww, wh); }
  if (flag) B.flags.push([x, y + h + rh + 2, z, roofC[0]]);
}
function windowAt(B, x, y, z, ry, w, h) {
  const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, h); s.absarc(0, h, w, 0, Math.PI, false); s.lineTo(-w, 0); const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  B.add('trim', new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false, curveSegments: 8 }), { s: [1.32, 1.18, 1], p: [0, -.12, -.12], c: '#fff6ff', m }); B.add('glow', new THREE.ShapeGeometry(s, 8), { p: [0, 0, .13], c: '#fff', m });
  B.add('trim', new THREE.BoxGeometry(.05, h + w, .05), { p: [0, (h + w) / 2, .15], c: '#fff6ff', m }).add('trim', new THREE.BoxGeometry(w * 2, .05, .05), { p: [0, h * .75, .15], c: '#fff6ff', m });
}
function buildCastle(scene, mats) {
  const g = new THREE.Group(); g.position.set(CASTLE.x, CASTLE.y, CASTLE.z); g.scale.setScalar(1.3); scene.add(g); const B = new Bag(mats); B.flags = [];
  const st = '#ffeaf2', s2 = '#fff3e8', s3 = '#f1e6ff'; const pink = ['#e8479a', '#ffa6d4'], vio = ['#7b45d9', '#c9a2ff'], blu = ['#2f86dd', '#9adcff'], teal = ['#19a7a8', '#9df5e2'];
  const box = (w, h, d, x, y, z, c) => B.add('stone', uvBox(new THREE.BoxGeometry(w, h, d), 3.2), { p: [x, y + h / 2, z], c });
  const cren = (w, x, y, z, ry, c) => { const n = Math.round(w / 1.5); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * w / n; B.add('stone', uvBox(new THREE.BoxGeometry(.8, .9, .55), 3), { p: [x + Math.cos(ry) * o, y + .45, z - Math.sin(ry) * o], r: [0, ry, 0], c }); } };
  box(46, 9, 2.4, 0, 0, 14, st); cren(46, 0, 9, 15, 0, st); box(2.4, 9, 34, -22, 0, -2, st); box(2.4, 9, 34, 22, 0, -2, st); cren(34, -23, 9, -2, Math.PI / 2, st); cren(34, 23, 9, -2, Math.PI / 2, st); box(46, 9, 2.4, 0, 0, -18, st);
  B.add('gold', new THREE.BoxGeometry(46.2, .22, .2), { p: [0, 8.2, 15.28] });
  /* gatehouse with open arch the river flows from */
  const sh = new THREE.Shape(); sh.moveTo(-8, 0); sh.lineTo(-8, 15); sh.lineTo(8, 15); sh.lineTo(8, 0); sh.lineTo(4.4, 0); sh.lineTo(4.4, 5); sh.absarc(0, 5, 4.4, 0, Math.PI, false); sh.lineTo(-4.4, 0); sh.lineTo(-8, 0);
  B.add('stone', uvBox(new THREE.ExtrudeGeometry(sh, { depth: 5.5, bevelEnabled: false, curveSegments: 20 }), 3.2), { p: [0, 0, 12], c: s2 }); cren(16, 0, 15, 17, 0, s2);
  B.add('gold', new THREE.TorusGeometry(4.55, .2, 8, 32, Math.PI), { p: [0, 5, 17.55] }).add('gold', new THREE.CylinderGeometry(.2, .2, 5, 8), { p: [-4.55, 2.5, 17.55] }).add('gold', new THREE.CylinderGeometry(.2, .2, 5, 8), { p: [4.55, 2.5, 17.55] });
  B.add('trim', new THREE.PlaneGeometry(9, 11), { p: [0, 5, 12.2], c: '#7a4fb0' });
  const hs = new THREE.Shape(); hs.moveTo(0, -1.2); hs.bezierCurveTo(-2.4, .3, -1.7, 2, 0, .9); hs.bezierCurveTo(1.7, 2, 2.4, .3, 0, -1.2);
  B.add('gold', new THREE.ExtrudeGeometry(hs, { depth: .25, bevelSize: .15, bevelThickness: .12, bevelSegments: 2 }), { p: [0, 11.7, 17.4], s: 1.25 }).add('glow', new THREE.ShapeGeometry(hs, 16), { p: [0, 11.7, 17.95], c: '#ff9ad0', s: 1.05 });
  tower(B, -8.8, 0, 15, 3.1, 19, 9.5, st, pink); tower(B, 8.8, 0, 15, 3.1, 19, 9.5, st, pink);
  tower(B, -23, 0, 14.5, 3.7, 16, 10, s3, vio); tower(B, 23, 0, 14.5, 3.7, 16, 10, s3, vio); tower(B, -23, 0, -18, 4, 20, 11, s3, blu); tower(B, 23, 0, -18, 4, 20, 11, s3, blu);
  /* the keep, three tiers */
  box(26, 17, 16, 0, 0, -6, s2); cren(26, 0, 17, 2, 0, s2); cren(16, -13, 17, -6, Math.PI / 2, s2); cren(16, 13, 17, -6, Math.PI / 2, s2); B.add('gold', new THREE.BoxGeometry(26.3, .3, 16.3), { p: [0, 16.2, -6] });
  for (let i = -2; i <= 2; i++) { windowAt(B, i * 4.6, 9.6, 2.02, 0, .85, 2.9); if (i) windowAt(B, i * 4.6, 3, 2.02, 0, .7, 2.2); }
  box(16, 9, 11, 0, 17, -7, st); cren(16, 0, 26, -1.8, 0, st); for (let i = -1; i <= 1; i++) windowAt(B, i * 4.2, 19.2, -1.48, 0, .8, 3);
  B.add('roof', uvBox(new THREE.ConeGeometry(9.5, 9, 4, 1), 4), { p: [0, 30.4, -7], r: [0, Math.PI / 4, 0], s: [1.12, 1, .8], c: pink[0], c2: pink[1] });
  tower(B, 0, 14, -8, 4.2, 26, 15, '#fff6ea', vio, { seg: 36 }); tower(B, -12, 6, 0, 2.7, 21, 10.5, st, teal); tower(B, 12, 6, 0, 2.7, 21, 10.5, st, teal); tower(B, -8, 14, -13, 2.5, 18, 10, s3, pink); tower(B, 8, 14, -13, 2.5, 20, 11, s3, blu); tower(B, -4.8, 26, -2.5, 1.35, 7, 5.5, s2, pink, { win: false }); tower(B, 4.8, 26, -2.5, 1.35, 7, 5.5, s2, pink, { win: false });
  /* balconies */
  [[-8.8, 11.5, 15, 3.1], [8.8, 11.5, 15, 3.1], [0, 31, -8, 4.2]].forEach(b => { B.add('stone', uvCyl(new THREE.CylinderGeometry(b[3] * 1.45, b[3] * 1.05, .9, 28), b[3], 3), { p: [b[0], b[1], b[2]], c: '#fff' }); B.add('gold', new THREE.TorusGeometry(b[3] * 1.42, .06, 6, 36), { p: [b[0], b[1] + 1.35, b[2]], r: [Math.PI / 2, 0, 0] }); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; B.add('trim', new THREE.CylinderGeometry(.05, .07, .9, 6), { p: [b[0] + Math.cos(a) * b[3] * 1.4, b[1] + .9, b[2] + Math.sin(a) * b[3] * 1.4], c: '#fff' }); } });
  const parts = B.build(g);
  /* flags wave slowly in the vertex shader */
  const fb = new Bag({}); B.flags.forEach(f => { const s = new THREE.PlaneGeometry(2.4, 1.1, 8, 2); const p = s.attributes.position; for (let i = 0; i < p.count; i++) { const q = (p.getX(i) + 1.2) / 2.4; p.setX(i, p.getX(i) + 1.2); p.setY(i, p.getY(i) * (1 - q * .85)); } fb.add('f', s, { p: [f[0], f[1], f[2]], c: f[3] }); });
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }); fm.onBeforeCompile = s => { s.uniforms.uT = U.time; s.vertexShader = s.vertexShader.replace('void main() {', 'uniform float uT;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(uT*1.6+uv.x*5.+position.y)*.28*uv.x;'); };
  g.add(new THREE.Mesh(fb.geometry('f'), fm)); return { group: g, parts };
}

/* ---------- plants ---------- */
const smoothBall = r => { const g = new THREE.IcosahedronGeometry(r, 1); g.setAttribute('normal', new THREE.BufferAttribute(g.attributes.position.array.map(v => v / r), 3)); return g; };
function treeGeo(kind, seed) {
  const r = rng(seed), B = new Bag({}), pal = { pink: ['#e05a9c', '#ffd3ea'], lilac: ['#8f5bd6', '#e6d0ff'], green: ['#2f9e62', '#b9f089'], peach: ['#f0885f', '#ffe3b0'] }[kind];
  const curve = new THREE.CatmullRomCurve3([new V3(0, -.4, 0), new V3(.12, .9, .05), new V3(-.08, 1.9, .1), new V3(.1, 2.8, 0)]);
  const tg = new THREE.TubeGeometry(curve, 8, .2, 8); { const p = tg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1.5 - .28 * y + (y < .3 ? (.3 - y) * 1.1 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } tg.computeVertexNormals(); } B.add('w', tg, { c: '#6d4a5c', c2: '#a57a80' });
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + r(); B.add('w', new THREE.CylinderGeometry(.05, .1, 1.3, 5), { p: [Math.cos(a) * .45, 2.5, Math.sin(a) * .45], r: [Math.sin(a) * .8, 0, -Math.cos(a) * .8], c: '#8a6070' }); }
  const blobs = [[0, 3.6, 0, 1.25]]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + r() * .5; blobs.push([Math.cos(a) * 1.15, 3 + r() * .7, Math.sin(a) * 1.15, .78 + r() * .3]); } blobs.push([.2, 4.5, .1, .85]);
  const lo = new THREE.Color(pal[0]), hi = new THREE.Color(pal[1]), c = new THREE.Color(), d = new V3(), up = new V3(0, 1, 0);
  const pos = [], nor = [], col = [], uv = [];
  blobs.forEach(b => { B.add('l', smoothBall(b[3] * .9), { p: [b[0], b[1], b[2]], s: [1, .86, 1], c: '#' + lo.clone().multiplyScalar(.72).getHexString(), c2: '#' + lo.clone().lerp(hi, .45).getHexString() }); });
  /* real leaf shapes, solid geometry so there is no shimmer */
  const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(); const L = [[0, -.5, 0], [.34, 0, .05], [0, .55, 0], [0, -.5, 0], [0, .55, 0], [-.34, 0, .05]];
  blobs.forEach(b => { const n = Math.round(66 * b[3]); for (let i = 0; i < n; i++) { d.set(r() - .5, r() - .42, r() - .5).normalize(); const y01 = clamp((b[1] + d.y * b[3] - 2.4) / 3); c.copy(lo).lerp(hi, clamp(y01 * .75 + r() * .4 + d.y * .15)); q.setFromUnitVectors(new V3(0, 0, 1), d); e.set((r() - .5) * 1.1, (r() - .5) * 1.1, r() * 6.28); const q2 = new THREE.Quaternion().setFromEuler(e); const sz = .17 + r() * .13; L.forEach(l => { v.set(l[0], l[1], l[2]).multiplyScalar(sz).applyQuaternion(q2).applyQuaternion(q); pos.push(b[0] + d.x * b[3] * .96 + v.x, b[1] + d.y * b[3] * .86 + v.y, b[2] + d.z * b[3] * .96 + v.z); nor.push(d.x, d.y * .8 + .3, d.z); col.push(c.r, c.g, c.b); uv.push(0, 0); }); } });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  B.parts.l.push(lg); return [B.geometry('w'), B.geometry('l')];
}
function flowerGeo() {
  const B = new Bag({}); B.add('f', new THREE.CylinderGeometry(.008, .012, .34, 4), { p: [0, .17, 0], c: '#3f9b55' });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.07, .03, .075, .13, 0, .15); s.bezierCurveTo(-.075, .13, -.07, .03, 0, 0); const pg = new THREE.ShapeGeometry(s, 3);
  for (let i = 0; i < 6; i++) { const m = new THREE.Matrix4().makeRotationY(i / 6 * 6.283); B.add('f', pg, { p: [0, .345, 0], r: [-1.15, 0, 0], c: '#ffffff', m }); }
  B.add('f', new THREE.SphereGeometry(.035, 6, 5), { p: [0, .36, 0], c: '#ffd84a' }); return B.geometry('f');
}
function grassGeo(seed) {
  const r = rng(seed), pos = [], nor = [], col = [], a = new THREE.Color('#3f9f4e'), b = new THREE.Color('#c9f58a');
  for (let i = 0; i < 9; i++) { const an = r() * 6.28, d = Math.sqrt(r()) * .28, x = Math.cos(an) * d, z = Math.sin(an) * d, h = .16 + r() * .22, w = .014 + r() * .01, o = r() * 6.28, dx = Math.cos(o) * w, dz = Math.sin(o) * w, lx = (r() - .5) * .16, lz = (r() - .5) * .16, m = h * .55; const P = [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + lx * .35 + dx * .7, m, z + lz * .35 + dz * .7], [x + lx * .35 - dx * .7, m, z + lz * .35 - dz * .7], [x + lx, h, z + lz]]; [[0, 1, 2], [0, 2, 3], [3, 2, 4]].forEach(t => t.forEach(k => { pos.push(...P[k]); nor.push(0, 1, 0); const c = a.clone().lerp(b, P[k][1] / .34); col.push(c.r, c.g, c.b); })); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function buildPlants(scene, mats, clear) {
  const r = rng(21), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new V3(0, 1, 0), P = new V3(), S = new V3();
  const leaf = wind(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide }), .0045, 'position.y-1.6'), bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
  const okay = (x, z, pad) => { const q = river(x, z); if (q.d < q.w + pad) return false; for (const c of clear) if (Math.hypot(x - c[0], z - c[1]) < c[2] + pad * .4) return false; if (Math.hypot((x - CASTLE.x) / 1.35, z - CASTLE.z) < 33) return false; return true; };
  const kinds = ['pink', 'lilac', 'green', 'peach', 'pink']; const spots = kinds.map(() => []); let n = 0, guard = 0;
  while (n < 105 && guard++ < 4000) { const a = r() * 6.28, d = 14 + Math.pow(r(), .75) * 95, x = Math.cos(a) * d, z = -38 + Math.sin(a) * d * 1.05; if (!okay(x, z, 3.2)) continue; if (Math.abs(x) < 9 && z < 4 && z > -40) continue; const h = height(x, z); if (h > 20 || h < .5) continue; const near = spots.flat().some(s => Math.hypot(s[0] - x, s[2] - z) < 4.6); if (near) continue; spots[n % 5].push([x, h, z, .95 + r() * .75, r() * 6.28]); n++; }
  kinds.forEach((k, i) => { const [w, l] = treeGeo(k, 30 + i * 7); [[w, bark], [l, leaf]].forEach(([g, m]) => { const im = new THREE.InstancedMesh(g, m, spots[i].length); spots[i].forEach((s, j) => { M.compose(P.set(s[0], s[1], s[2]), Q.setFromAxisAngle(up, s[4]), S.set(s[3], s[3] * (1 + (j % 3) * .08), s[3])); im.setMatrixAt(j, M); }); im.castShadow = true; im.receiveShadow = m === bark; im.computeBoundingSphere(); scene.add(im); }); });
  /* grass and flowers thick near the places you stand, thinner farther out */
  const gm = wind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .55), fg = flowerGeo(), fm = wind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), .4); const grassMeshes = [];
  const fc = ['#ff5fa8', '#ffffff', '#ffb52e', '#b07bff', '#ff7a6b', '#58c7ff', '#ffe45c'].map(c => new THREE.Color(c));
  clear.forEach((c, ci) => { if (c[3] === 0) return; const G = new THREE.InstancedMesh(grassGeo(60 + ci), gm, 950), F = new THREE.InstancedMesh(fg, fm, 210); let gi = 0, fi = 0, k = 0;
    while (gi < 950 && k++ < 5000) { const a = r() * 6.28, d = 1.2 + Math.pow(r(), .6) * 17, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, q = river(x, z); if (q.d < q.w + 1.6) continue; const h = height(x, z); if (h < .42) continue; if (c[4] && Math.hypot(x - c[0], z - c[1]) < c[4]) continue; const s = .8 + r() * .9; G.setMatrixAt(gi++, M.compose(P.set(x, h - .02, z), Q.setFromAxisAngle(up, r() * 6.28), S.set(s, s, s))); }
    k = 0; while (fi < 210 && k++ < 2500) { const a = Math.floor(r() * 9) / 9 * 6.28 + (r() - .5) * .5, d = 2.2 + Math.pow(r(), .8) * 13, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, q = river(x, z); if (q.d < q.w + 1.8) continue; const h = height(x, z); if (h < .5) continue; if (c[4] && Math.hypot(x - c[0], z - c[1]) < c[4]) continue; const s = .75 + r() * .8; F.setMatrixAt(fi, M.compose(P.set(x, h - .02, z), Q.setFromAxisAngle(up, r() * 6.28), S.set(s, s, s))); F.setColorAt(fi++, fc[Math.floor(vnoise(x * .3 + 5, z * .3) * 13) % 7]); }
    G.count = gi; F.count = fi; G.computeBoundingSphere(); F.computeBoundingSphere(); scene.add(G, F); G.userData.f = F; G.userData.c = c; grassMeshes.push(G); });
  /* boulders along the banks and beside the falls */
  const RB = new Bag({ stone: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, normalMap: mats.grassTex.normalMap }) });
  const rock = (x, y, z, s, c) => { const g = new THREE.IcosahedronGeometry(1, s > 1.4 ? 5 : 2), p = g.attributes.position, o = r() * 50; for (let i = 0; i < p.count; i++) { const k = .78 + .42 * fbm(p.getX(i) * 1.1 + o, p.getY(i) * 1.1 + p.getZ(i) * .9 + o, 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .72, p.getZ(i) * k); } g.computeVertexNormals(); RB.add('stone', g, { p: [x, y, z], s, r: [r(), r() * 6, r()], c: c || '#a996bd', c2: '#efe6f2' }); };
  [[-7.6, 1, -86.5, 2.7], [7.7, 1.1, -86.5, 2.9], [-7, 6, -89.5, 2.4], [7.1, 6.4, -89.4, 2.5], [-6.3, 11.3, -91.5, 2.2], [6.4, 11.6, -91.3, 2.1], [-10.4, .7, -83, 2], [10.6, .6, -82, 1.8], [-3.2, .1, -83.6, .9], [3.6, .1, -84, 1.05], [-6, 14.4, -94, 1.6], [6, 14.5, -94, 1.5]].forEach(a => rock(...a));
  for (let i = 0; i < 46; i++) { const t = .06 + r() * .62, p = riverCurve.getPointAt(t), T = riverCurve.getTangentAt(t), sd = r() < .5 ? -1 : 1, w = riverHalf(t) + .7 + r() * 1.3, x = p.x - T.z * sd * w, z = p.z + T.x * sd * w; if (Math.hypot(x, z - 8) < 5) continue; rock(x, height(x, z) + .02, z, .22 + r() * .55); }
  RB.build(scene);
  return grassMeshes;
}

/* fluffy clouds drifting below the peaks */
function buildClouds(scene) {
  const r = rng(77), B = new Bag({}), out = []; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, emissive: '#ffe9f8', emissiveIntensity: .30, transparent: true, depthWrite: false }); mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a*=smoothstep(.05,.75,abs(dot(normalize(vViewPosition),normal)))*.8;\n#include <opaque_fragment>'); };
  for (let k = 0; k < 3; k++) { for (let i = 0; i < 11; i++) { const a = (i / 11 - .5) * 2; B.add('c', new THREE.IcosahedronGeometry(1, 2), { p: [a * 5, (1 - a * a) * 1.1 + r() * .5, (r() - .5) * 2.2], s: [1.5 + (1 - a * a) * 1.4, 1 + (1 - a * a) * 1.1, 1.4 + (1 - a * a)], c: '#d9c8f0', c2: '#ffffff' }); } const g = B.geometry('c'); for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(g, mat), a = (k * 5 + j) / 15 * 6.283; m.position.set(Math.cos(a) * (75 + r() * 70), 66 + r() * 26, -50 + Math.sin(a) * (85 + r() * 60)); m.scale.setScalar(1.3 + r() * 1.6); m.rotation.y = r() * 6; scene.add(m); out.push(m); } }
  return (dt) => out.forEach(m => { m.position.x += dt * .35; if (m.position.x > 190) m.position.x = -190; });
}

export function buildWorld(scene, renderer, stations) {
  const G = new THREE.Group(); scene.add(G); U.noise.value = noiseTexture(256); const mats = makeMaterials(), dot = softDot(128);
  scene.fog = new THREE.FogExp2('#ffd2e4', .0042); scene.background = new THREE.Color('#ffd2e4');
  const sky = buildSky(G);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), esky = new THREE.Mesh(sky.geometry, sky.material); es.add(esky); const eg = new THREE.Mesh(new THREE.CircleGeometry(470, 32), new THREE.MeshBasicMaterial({ color: '#8fbf86' })); eg.rotation.x = -Math.PI / 2; eg.position.y = -12; es.add(eg); scene.environment = pm.fromScene(es, .02, 1, 1000).texture;
  const sun = new THREE.DirectionalLight('#fff0d8', 2.6); sun.position.copy(U.sun.value).multiplyScalar(170).add(new V3(0, 0, -62)); sun.target.position.set(0, 0, -62); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const sc = sun.shadow.camera; sc.left = -92; sc.right = 92; sc.top = 92; sc.bottom = -92; sc.near = 10; sc.far = 380; sun.shadow.bias = -.0006; sun.shadow.normalBias = .12;
  const hemi = new THREE.HemisphereLight('#cfe6ff', '#c9a6c4', .75); scene.add(hemi);
  buildTerrain(G, mats); buildRiver(G); const mist = buildFalls(G, dot); const castle = buildCastle(G, mats); const grass = buildPlants(G, mats, stations); const clouds = buildClouds(G);
  const fogDay = new THREE.Color(), tmp = new THREE.Color(), sunDay = new THREE.Color('#fff0d8'), sunSet = new THREE.Color('#ffb27a'), sunNight = new THREE.Color('#8fa0ff');
  function light() { const n = U.night.value, s = U.sunset.value; const c = skyColor(0, n, s); scene.fog.color.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace); scene.background.copy(scene.fog.color); tmp.copy(sunDay).lerp(sunSet, s).lerp(sunNight, n); sun.color.copy(tmp); sun.intensity = lerp(lerp(2.6, 2.1, s), .75, n); hemi.intensity = lerp(.75, 1.15, n); hemi.color.set('#cfe6ff').lerp(tmp.set('#6b6bd8'), n); scene.environmentIntensity = lerp(.62, .22, n); mats.glow.emissiveIntensity = lerp(.35 + .5 * s, 2.1, n); }
  light();
  return { group: G, hemi, mats, dot, sky, sun, castle, grass, light, update(t, dt, cam) { sky.position.copy(cam); mist(t); clouds(dt); for (const g of grass) { const c = g.userData.c; g.visible = g.userData.f.visible = Math.hypot(cam.x - c[0], cam.z - c[1]) < 64; } } };
}
