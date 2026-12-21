/* Phoenix's World VR: textures, noise, merging and small drawing helpers. All art is made in code. */
import * as THREE from 'three';
import { mergeGeometries } from '/vendor/BufferGeometryUtils.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const RAINBOW = ['#ff4b5c', '#ff9f3f', '#ffdf4a', '#4fd97b', '#38c6f4', '#5b6cff', '#c45bff'];
export const COLOR_NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet'];

/* tileable value noise */
const NS = 64, NT = new Float32Array(NS * NS); { const r = rng(7); for (let i = 0; i < NT.length; i++) NT[i] = r(); }
export function vnoise(x, y, per = NS) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, m = (n) => ((n % per) + per) % per % NS;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), g = (a, b) => NT[m(b) * NS + m(a)];
  return lerp(lerp(g(xi, yi), g(xi + 1, yi), u), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 4, per = NS) { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x, y, per); n += a; x *= 2; y *= 2; per *= 2; a *= .5; } return s / n; }

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { srgb = true, rx = 1, ry = 1, wrap = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
/* build a color + normal texture pair from a height function on [0,1)^2 */
export function surface(size, heightFn, colorFn, strength = 2, opt = {}) {
  const H = new Float32Array(size * size), c1 = canvas(size, size), c2 = canvas(size, size);
  const a = c1.getContext('2d'), b = c2.getContext('2d'), ia = a.createImageData(size, size), ib = b.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = heightFn(x / size, y / size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4, l = H[y * size + (x + size - 1) % size], r = H[y * size + (x + 1) % size], u = H[((y + size - 1) % size) * size + x], d = H[((y + 1) % size) * size + x];
    let nx = (l - r) * strength, ny = (d - u) * strength, nz = 1; const n = Math.hypot(nx, ny, nz);
    ib.data[k] = (nx / n * .5 + .5) * 255; ib.data[k + 1] = (ny / n * .5 + .5) * 255; ib.data[k + 2] = (nz / n * .5 + .5) * 255; ib.data[k + 3] = 255;
    const c = colorFn(H[i], x / size, y / size); ia.data[k] = c[0]; ia.data[k + 1] = c[1]; ia.data[k + 2] = c[2]; ia.data[k + 3] = 255;
  }
  a.putImageData(ia, 0, 0); b.putImageData(ib, 0, 0);
  return { map: tex(c1, opt), normalMap: tex(c2, { ...opt, srgb: false }) };
}
/* rgba noise for shaders: rg = water normal, b = fbm, a = 1 */
export function noiseTexture(size = 256) {
  const H = new Float32Array(size * size), c = canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = fbm(x / size * 8, y / size * 8, 4, 8);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = (y * size + x) * 4, dx = H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size], dy = H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x];
    im.data[k] = clamp(dx * 5 + .5) * 255; im.data[k + 1] = clamp(dy * 5 + .5) * 255; im.data[k + 2] = clamp((H[y * size + x] - .2) * 1.65) * 255; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, { srgb: false });
}
export function softDot(size = 64, stops = [[0, 'rgba(255,255,255,1)'], [.3, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]) {
  const c = canvas(size, size), g = c.getContext('2d'), r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(s => r.addColorStop(s[0], s[1])); g.fillStyle = r; g.fillRect(0, 0, size, size); return tex(c, { wrap: false });
}

/* uv helpers in meters */
export function uvBox(g, s = 1) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) u.setXY(i, p.getX(i) / s, p.getZ(i) / s); else if (ax > az) u.setXY(i, p.getZ(i) / s, p.getY(i) / s); else u.setXY(i, p.getX(i) / s, p.getY(i) / s); } return g; }
export function uvCyl(g, r, s = 1) { const p = g.attributes.position, u = g.attributes.uv, k = Math.max(1, Math.round(2 * Math.PI * r / s)); for (let i = 0; i < p.count; i++) u.setXY(i, u.getX(i) * k, p.getY(i) / s); return g; }

/* Bag: collect pieces per material, then merge into one mesh each (few draw calls) */
export class Bag {
  constructor(mats) { this.mats = mats; this.parts = {}; }
  add(key, geo, { p = [0, 0, 0], r = [0, 0, 0], s = 1, c = '#ffffff', c2 = null, m = null } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const col = new THREE.Color(c), col2 = c2 ? new THREE.Color(c2) : null, n = g.attributes.position.count, a = new Float32Array(n * 3), t = new THREE.Color();
    if (col2) g.computeBoundingBox();
    for (let i = 0; i < n; i++) { if (col2) { const y = (g.attributes.position.getY(i) - g.boundingBox.min.y) / (g.boundingBox.max.y - g.boundingBox.min.y || 1); t.copy(col).lerp(col2, y); } else t.copy(col); a[i * 3] = t.r; a[i * 3 + 1] = t.g; a[i * 3 + 2] = t.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.applyMatrix4(M); if (m) g.applyMatrix4(m); (this.parts[key] ||= []).push(g); return this;
  }
  build(parent, { cast = true, receive = true } = {}) {
    const out = {}; for (const k in this.parts) { const g = mergeGeometries(this.parts[k], false); this.parts[k].forEach(x => x.dispose()); const m = new THREE.Mesh(g, this.mats[k]); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); out[k] = m; } this.parts = {}; return out;
  }
  geometry(key) { const g = mergeGeometries(this.parts[key], false); this.parts[key] = []; return g; }
}
export { mergeGeometries };

/* soft rim light so characters glow at the edges, storybook style */
export function rim(mat, color = '#ffd9f5', power = 2.6, amt = .45) {
  mat.onBeforeCompile = (s) => { s.uniforms.rimC = { value: new THREE.Color(color) }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 rimC;\nvoid main() {').replace('#include <opaque_fragment>', `float rimF=pow(1.0-clamp(dot(normalize(vViewPosition),normal),0.0,1.0),${power.toFixed(2)});outgoingLight+=rimC*rimF*${amt.toFixed(2)}*(.35+.65*clamp(dot(outgoingLight,vec3(.4)),0.0,1.0));\n#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => 'rim' + power + amt; return mat;
}

/* text panels */
function wrapText(g, text, max) { const out = []; text.split('\n').forEach(par => { let line = ''; par.split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }); out.push(line); }); return out; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function drawCard(c, { icon = '', text = '', bg = '#fffaff', bg2 = '#ffe3f4', fg = '#3a1c5c', border = '#c45bff', size = 54, tail = false } = {}) {
  const g = c.getContext('2d'), W = c.width, H = c.height, b = 10, bh = tail ? H - 40 : H; g.clearRect(0, 0, W, H);
  const gr = g.createLinearGradient(0, 0, 0, bh); gr.addColorStop(0, bg); gr.addColorStop(1, bg2);
  if (tail) { g.beginPath(); g.moveTo(W / 2 - 34, bh - 18); g.lineTo(W / 2, H - 4); g.lineTo(W / 2 + 34, bh - 18); g.closePath(); g.fillStyle = bg2; g.strokeStyle = border; g.lineWidth = b; g.fill(); g.stroke(); }
  rr(g, b, b, W - 2 * b, bh - 2 * b, 34); g.fillStyle = gr; g.fill(); g.lineWidth = b; g.strokeStyle = border; g.stroke();
  if (tail) { g.fillStyle = bg2; g.fillRect(W / 2 - 28, bh - 24, 56, 12); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
  let ih = 0; if (icon) { ih = text ? bh * .5 : bh * .8; g.font = `${Math.round(ih * .78)}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.fillText(icon, W / 2, b + ih * .56); }
  if (text) { let fs = size, lines; const avail = bh - ih - 40; do { g.font = `700 ${fs}px Fredoka,"Baloo 2",system-ui,sans-serif`; lines = wrapText(g, text, W - 80); fs -= 3; } while (lines.length * fs * 1.2 > avail && fs > 20); fs += 3; const y0 = ih + (bh - ih) / 2 - (icon ? 12 : 0) - (lines.length - 1) * fs * .6; lines.forEach((l, i) => g.fillText(l, W / 2, y0 + i * fs * 1.2 + 3)); }
}
export function card(opt, w = .5, h = .3, px = 512) {
  const c = canvas(px, Math.round(px * h / w)); drawCard(c, opt); const t = tex(c, { wrap: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  m.renderOrder = 20; m.userData.set = (o) => { opt = { ...opt, ...o }; drawCard(c, opt); t.needsUpdate = true; }; return m;
}
