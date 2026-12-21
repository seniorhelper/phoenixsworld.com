/* Phoenix's World VR: look, point, pinch or touch. No controllers needed anywhere.
   In a headset: look at something until the ring fills, or pinch while pointing at it, or touch it with a finger.
   On a phone, tablet or laptop: drag to look around and tap things. */
import * as THREE from 'three';
import { canvas, tex, clamp } from './gfx.js?v=1';
const V3 = THREE.Vector3;
export class Input {
  constructor(renderer, scene, camera, rig, hooks) {
    Object.assign(this, { renderer, scene, camera, rig, hooks }); this.targets = []; this.head = { pos: new V3(), dir: new V3(0, 0, -1), q: new THREE.Quaternion(), local: new V3() }; this.focus = null; this.dwell = 0; this.lock = null; this.cool = 0; this.hands = []; this.dwellScale = 1; this.kb = null; this.mouse = null; this.active = true;
    /* cursor ring that fills up */
    this.ringMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 }, a: { value: 1 } }, vertexShader: 'varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float k,a;varying vec2 v;vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}void main(){float r=length(v),w=fwidth(r);float an=atan(v.x,v.y)/6.28318+.5;an=fract(an+.5);float ring=smoothstep(.70-w,.70+w,r)*smoothstep(1.+w,1.-w,r);float on=smoothstep(0.,.02,k-an);vec3 c=mix(vec3(1.),mix(vec3(1.),hue(an),.75),on);float al=ring*mix(.38,1.,on);float d=smoothstep(.17+w,.17-w,r);gl_FragColor=vec4(mix(c,vec3(1.),d),max(al,d*.9)*a);
#include <colorspace_fragment>
}` });
    this.ring = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48), this.ringMat); this.ring.renderOrder = 200; this.ring.visible = false; this.ring.frustumCulled = false; scene.add(this.ring);
    /* magic gloves: pearly fingers with rainbow tips */
    const gm = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .18, metalness: .15, emissive: '#ffb9ea', emissiveIntensity: .22 }); this.gloves = [0, 1].map(() => { const j = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), gm, 25), b = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), gm, 24), g = new THREE.Group(); [j, b].forEach(m => { m.frustumCulled = false; for (let i = 0; i < m.count; i++) m.setColorAt(i, new THREE.Color('#fff')); g.add(m); }); g.visible = false; rig.add(g); return { g, j, b }; });
    this.bindFlat(); this.ray = new THREE.Raycaster();
  }
  add(o) { const t = { r: .3, dwell: 1.1, enabled: true, touch: true, off: new V3(), ...o, pos: new V3() }; this.targets.push(t); return t; }
  remove(t) { const i = this.targets.indexOf(t); if (i >= 0) this.targets.splice(i, 1); if (this.focus === t) this.setFocus(null); if (this.lock === t) this.lock = null; if (this.kb === t) this.kb = null; }
  live(t) { if (!t.enabled || (typeof t.enabled === 'function' && !t.enabled())) return false; for (let o = t.obj; o; o = o.parent) if (!o.visible) return false; return true; }
  pick(origin, dir, slack = .018, max = 90) { let best = null, bs = 1; const v = Input.v, c = Input.c; for (const t of this.targets) { if (!this.live(t)) continue; v.copy(t.pos).sub(origin); const d = v.dot(dir); if (d < .05 || d > (t.max || max)) continue; const perp = c.copy(dir).multiplyScalar(d).sub(v).length(), s = perp / (t.r + d * slack) + (t.pri ? -.15 : 0); if (s < bs) { bs = s; best = t; } } return best; }
  fire(t, how) { if (!t || !this.live(t) || this.cool > 0) return; this.cool = .22; this.lock = t; this.dwell = 0; this.hooks.onFire && this.hooks.onFire(t); t.on(t, how); }
  setFocus(t) { if (this.focus === t) return; if (this.focus && this.focus.hover) this.focus.hover(false); this.focus = t; this.dwell = 0; if (t && t.hover) t.hover(true); if (!t || t !== this.lock) this.lock = null; }
  /* flat mode */
  bindFlat() {
    const el = this.renderer.domElement; this.look = { yaw: 0, pitch: 0, vy: 0, vp: 0 }; let d = null; const pts = new Map(); let pinch = 0;
    const ray = (e) => { const r = el.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)), this.camera); return this.ray.ray; };
    el.addEventListener('pointerdown', e => { if (!this.playing) return; pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } d = { x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; try { el.setPointerCapture(e.pointerId); } catch (_) { } });
    el.addEventListener('pointermove', e => { if (!this.playing) return; if (e.pointerType === 'mouse' && !d) this.mouse = e; if (!d) return; if (pts.has(e.pointerId)) pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); this.hooks.zoom && this.hooks.zoom(pinch - q); pinch = q; d.m = 99; return; } const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.m += Math.abs(dx) + Math.abs(dy); const k = this.camera.fov / el.clientHeight * Math.PI / 180 * 1.15; if (d.m > 6) { this.look.yaw += dx * k; this.look.pitch = clamp(this.look.pitch + dy * k, -1.25, 1.25); this.look.vy = dx * k; } });
    const up = e => { pts.delete(e.pointerId); if (!d) return; const tap = d.m < 12 && performance.now() - d.t < 600; d = null; if (tap && this.playing && !this.renderer.xr.isPresenting) { const r = ray(e), t = this.pick(r.origin, r.direction, .03); if (t) this.fire(t, 'tap'); else this.hooks.miss && this.hooks.miss(r); } };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', e => { pts.delete(e.pointerId); d = null; }); el.addEventListener('pointerleave', () => { this.mouse = null; }); el.addEventListener('wheel', e => { if (!this.playing) return; e.preventDefault(); this.hooks.zoom && this.hooks.zoom(e.deltaY * .15); }, { passive: false });
    this.keys = {}; addEventListener('keydown', e => { if (!this.playing || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return; this.keys[e.key] = 1; if (/^Arrow/.test(e.key)) e.preventDefault(); const onCanvas = document.activeElement === el || document.activeElement === document.body; if (onCanvas && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); const t = this.kb && this.live(this.kb) ? this.kb : this.pick(this.head.pos, this.head.dir, .12); this.fire(t, 'key'); } if (onCanvas && (e.key === 'n' || e.key === 'N')) { const a = this.targets.filter(t => this.live(t) && !t.menu && t.pos.distanceTo(this.head.pos) < 30); if (a.length) { this.kb = a[(a.indexOf(this.kb) + 1) % a.length]; const v = this.kb.pos.clone().sub(this.head.pos), y = Math.atan2(-v.x, -v.z) - this.rig.rotation.y; this.look.yaw = y; this.look.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); } } }); addEventListener('keyup', e => { delete this.keys[e.key]; });
    this.flatRay = ray;
  }
  /* headset */
  startXR(session) { session.addEventListener('select', e => { const ref = this.renderer.xr.getReferenceSpace(), p = e.frame.getPose(e.inputSource.targetRaySpace, ref); let t = null; if (p) { const { o, d } = this.toWorld(p.transform); t = this.pick(o, d, .10); } this.fire(t || this.focus, 'pinch'); }); }
  toWorld(tr) { const o = new V3(tr.position.x, tr.position.y, tr.position.z).applyMatrix4(this.rig.matrixWorld), q = new THREE.Quaternion(tr.orientation.x, tr.orientation.y, tr.orientation.z, tr.orientation.w), rq = this.rig.getWorldQuaternion(new THREE.Quaternion()); q.premultiply(rq); return { o, q, d: new V3(0, 0, -1).applyQuaternion(q) }; }
  update(dt, t, frame) {
    const xr = this.renderer.xr.isPresenting; this.cool = Math.max(0, this.cool - dt); this.rig.updateMatrixWorld(true); this.hands.length = 0; let origin, dir;
    if (xr && frame) {
      const ref = this.renderer.xr.getReferenceSpace(), vp = ref && frame.getViewerPose(ref); if (vp) { const p = vp.transform.position, w = this.toWorld(vp.transform); this.head.pos.copy(w.o); this.head.dir.copy(w.d); this.head.q.copy(w.q); this.head.local.set(p.x, p.y, p.z); this.head.ok = true; }
      this.gloves.forEach(g => g.g.visible = false); for (const s of this.renderer.xr.getSession().inputSources) if (s.hand && frame.getJointPose) this.readHand(s, frame, ref);
      origin = this.head.pos; dir = this.head.dir;
    } else {
      const L = this.look, K = this.keys, s = dt * 1.3; if (K.ArrowLeft) L.yaw += s; if (K.ArrowRight) L.yaw -= s; if (K.ArrowUp) L.pitch = clamp(L.pitch + s * .7, -1.25, 1.25); if (K.ArrowDown) L.pitch = clamp(L.pitch - s * .7, -1.25, 1.25);
      this.camera.rotation.set(L.pitch, L.yaw, 0, 'YXZ'); this.camera.updateMatrixWorld(true); this.camera.getWorldPosition(this.head.pos); this.camera.getWorldDirection(this.head.dir); this.camera.getWorldQuaternion(this.head.q);
      if (this.mouse && this.playing) { const r = this.flatRay(this.mouse); origin = r.origin; dir = r.direction; }
    }
    for (const g of this.targets) { g.obj.getWorldPosition(g.pos); g.pos.add(g.off); }
    let f = origin && this.active ? this.pick(origin, dir, xr ? .022 : .012) : null; if (!f && !xr && this.kb && this.live(this.kb)) f = this.kb; this.setFocus(f);
    if (xr && f && f !== this.lock && !f.noGaze) { this.dwell += dt; if (this.dwell >= f.dwell * this.dwellScale) this.fire(f, 'look'); }
    this.renderer.domElement.style.cursor = !xr && f ? 'pointer' : '';
    if (xr && this.active) for (const h of this.hands) { h.taken = null; let hit = null; for (const g of this.targets) if (g.touch && this.live(g) && g.pos.distanceTo(h.tip) < Math.min(g.r, .28) + .02) { hit = g; break; } const pr = this.touching?.[h.i]; (this.touching ||= [])[h.i] = hit; if (hit && hit !== pr) this.fire(hit, 'touch'); }
    /* the ring sits on what you look at; a small pearl shows the middle of your view */
    const rg = this.ring; rg.visible = xr && this.active; if (xr) { const d = f ? Math.max(.4, f.pos.distanceTo(this.head.pos) - Math.min(f.r, .4)) : 6; this.rd = this.rd ? this.rd + (d - this.rd) * Math.min(1, dt * 10) : d; rg.position.copy(this.head.pos).addScaledVector(this.head.dir, this.rd); if (f) { Input.v.copy(f.pos).sub(this.head.pos).normalize(); Input.c.copy(this.head.pos).addScaledVector(Input.v, this.rd); rg.position.lerp(Input.c, .65); } rg.quaternion.copy(this.head.q); rg.scale.setScalar(this.rd * (f ? .042 : .016)); this.ringMat.uniforms.k.value = f && f !== this.lock ? clamp(this.dwell / (f.dwell * this.dwellScale)) : 0; this.ringMat.uniforms.a.value += ((f ? 1 : .55) - this.ringMat.uniforms.a.value) * Math.min(1, dt * 6); }
  }
  readHand(s, frame, ref) {
    const i = s.handedness === 'left' ? 0 : 1, G = this.gloves[i], P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new V3(); let n = 0; for (const j of s.hand.values()) { const p = frame.getJointPose(j, ref); if (!p) return; P.push({ p: new V3(p.transform.position.x, p.transform.position.y, p.transform.position.z), r: Math.max(.006, p.radius || .008) }); } if (P.length < 25) return; G.g.visible = true;
    const PAR = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 8, 0, 10, 11, 12, 13, 0, 15, 16, 17, 18, 0, 20, 21, 22, 23], up = new V3(0, 1, 0), c = new THREE.Color(), tips = [4, 9, 14, 19, 24]; for (let k = 0; k < 25; k++) { const q = P[k], tip = tips.indexOf(k); S.setScalar(q.r * (tip >= 0 ? 1.15 : 1.05)); G.j.setMatrixAt(k, M.compose(q.p, Q.identity(), S)); G.j.setColorAt(k, c.set(tip >= 0 ? ['#ff8ac6', '#ffb15c', '#ffe66b', '#7be39a', '#7cc8ff'][tip] : '#fff')); if (k) { const a = P[PAR[k]], v = q.p.clone().sub(a.p), l = v.length() || .001; Q.setFromUnitVectors(up, v.clone().divideScalar(l)); S.set((a.r + q.r) * .5, l, (a.r + q.r) * .5); G.b.setMatrixAt(n++, M.compose(a.p.clone().addScaledVector(v, .5), Q, S)); } }
    G.j.instanceMatrix.needsUpdate = G.b.instanceMatrix.needsUpdate = true; if (G.j.instanceColor) G.j.instanceColor.needsUpdate = true; const w = v => v.clone().applyMatrix4(this.rig.matrixWorld), palm = w(P[0].p.clone().lerp(P[11].p, .7)), open = P[14].p.distanceTo(P[0].p) > .13; const old = this.lastPalm?.[i]; (this.lastPalm ||= [])[i] = palm; this.hands.push({ i, tip: w(P[9].p), pos: w(P[14].p).lerp(palm, .5), open, speed: old ? palm.distanceTo(old) : 0 });
  }
}
Input.v = new V3(); Input.c = new V3();
