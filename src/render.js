// Draws a Sim with three.js.
import * as THREE from 'three';
import { CELL, N, HALF } from './world.js';
import { DAY } from './data.js';
import { Person, crawler, stalker, bogback, dummy, fish, rack, post, crate, kite, skiff, fire, snare, arrow, weapon, poseBow, part, mat, COATS } from './models.js';

const C = h => new THREE.Color(h);
// time of match -> sky top, horizon, sun colour, sun strength, ambient strength
const SKY = [
  [0, '#2c4650', '#8fa6a0', '#ffd9b0', 1.5, 1.0], [130, '#33606c', '#a9c2b8', '#f4f0d8', 2.2, 1.35], [380, '#2f5560', '#9db3a2', '#ffe2ac', 2.0, 1.15],
  [500, '#27304c', '#b5684f', '#ff9a5e', 1.5, 0.7], [575, '#0a1220', '#1c2c38', '#8fb0e0', 0.55, 0.42], [DAY, '#060c16', '#142430', '#8fb0e0', 0.5, 0.38],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], k[5]]);
const V = new THREE.Vector3(), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// One fern: arching fronds with paired leaflets.
function fernGeo() {
  const p = []; for (let f = 0; f < 7; f++) { const a = f * 0.9, c = Math.cos(a), s = Math.sin(a), at = (r, w) => { const y = Math.sin(r * 2.1) * 0.95 * (1 - r * 0.25); return [c * r * 1.35 - s * w, y, s * r * 1.35 + c * w]; };
    for (let i = 1; i < 9; i++) { const r = i / 9, w = 0.3 * Math.sin(Math.min(1, r * 1.25 + 0.1) * Math.PI) + 0.03; for (const k of [w, -w]) p.push(...at(r - 0.05, 0), ...at(r + 0.045, 0), ...at(r + 0.09, k)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

export class View {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.gl.toneMapping = THREE.ACESFilmicToneMapping; this.gl.toneMappingExposure = 1.05;
    this.ratio = Math.min(devicePixelRatio, 1.75); this.gl.setPixelRatio(this.ratio);
    this.camera = new THREE.PerspectiveCamera(68, 1, 0.06, 900);
    this.yaw = 0; this.pitch = -0.1; this.first = false; this.shake = 0; this.slow = 0; this.t = 0;
    this.resize(); addEventListener('resize', () => this.resize());
  }
  resize() { const w = innerWidth, h = innerHeight; this.gl.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  load(sim) {
    if (this.scene) this.scene.traverse(o => { if (o.userData.own) { o.geometry?.dispose(); } if (o.isInstancedMesh) o.dispose(); });
    this.sim = sim;
    const s = (this.scene = new THREE.Scene()); s.fog = new THREE.Fog('#cdeae2', 60, 330); s.add(this.camera);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true;
    const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -45; sh.camera.right = sh.camera.top = 45; sh.camera.far = 220; sh.bias = -0.0006; sh.normalBias = 0.05;
    s.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#cfe8ee', '#a8794a', 1.3); s.add(this.hemi);
    this.buildSky(); this.buildLand(); this.buildPlants(); this.buildStone(); this.buildSea(); this.buildRain(); this.buildGrass();
    this.lamp = new THREE.PointLight('#ffc878', 0, 20, 1.3); s.add(this.lamp);
    this.people = sim.actors.map((a, i) => { const p = new Person(i); s.add(p.root); return p; });
    this.badges = sim.actors.map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshBasicMaterial({ color: '#7ff0d8' })); m.visible = false; s.add(m); return m; });
    this.live = new Map(); this.bits = []; this.hand = null; this.handId = '';
    this.boats = []; for (const a of sim.actors) { const b = skiff(); part(b, 'ico', [0.13, 0], '#ffe2a0', 0, 1.5, -1.5, { emissive: '#ffc35a', emissiveIntensity: 3 }); const l = a.landing; (this.boats ||= []).push(b); b.position.set(l.x + Math.sin(l.yaw) * 4, sim.world.height(l.x + Math.sin(l.yaw) * 4, l.z + Math.cos(l.yaw) * 4) + 0.1, l.z + Math.cos(l.yaw) * 4); b.rotation.set(0.1, l.yaw + 0.2, 0.12); const f = part(b, 'box', [0.03, 0.8, 1.1], COATS[sim.actors.indexOf(a) % 16], 0, 2.7, 0.35); f.castShadow = false; s.add(b); b.userData = { x: b.position.x, y: b.position.y, z: b.position.z, a, p: b.rotation.x, r: b.rotation.z }; }
    this.intro = 0;
    const vm = (this.vm = new THREE.Group()); this.camera.clear(); this.camera.add(vm);
    this.vmR = new THREE.Group(); this.vmL = new THREE.Group(); vm.add(this.vmR, this.vmL);
    for (const g of [this.vmR, this.vmL]) { const m = part(g, 'cyl', [0.05, 0.075, 0.55, 6], COATS[0], 0, -0.1, 0.27); m.rotation.x = 1.25; part(g, 'box', [0.095, 0.085, 0.12], '#c98f66', 0, 0, 0); }
    this.flash = 0;
  }
  buildSky() {
    this.skyU = { top: { value: C('#3f9fc4') }, low: { value: C('#ffc9a0') }, sun: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: C('#fff') }, night: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sun,glow;uniform float night;
        float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
        void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.75,y),.6));
        float s=max(dot(n,sun),0.);c+=glow*(pow(s,9.)*.22+smoothstep(.9985,.9992,s));
        float b=sin(n.x*7.+n.y*19.)*.5+sin(n.z*9.-n.y*31.+n.x*3.)*.5;c=mix(c,mix(low,vec3(1),.25),smoothstep(.35,.9,b)*smoothstep(.02,.14,y)*(1.-smoothstep(.2,.5,y))*.4);
        vec3 g=floor(n*130.);c+=step(.9975,h(g))*night*smoothstep(.1,.4,y)*.8;gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }` });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), m); this.sky.frustumCulled = false; this.scene.add(this.sky);
  }
  buildLand() {
    const w = this.sim.world, W = N + 1, pos = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), idx = [];
    const c = new THREE.Color(), sand = C('#9a9784'), grass = C('#4a6136'), moss = C('#2f4a33'), heath = C('#4d4a42'), stone = C('#a9aca4'), dark = C('#4c5256');
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = i * CELL - HALF, z = j * CELL - HALF, y = w.h[k]; pos.set([x, y, z], k * 3);
      const n = Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * 0.5 + Math.sin(z * 0.13 + x * 0.05) * 0.5, sl = w.slope(x, z);
      if (y < 2.4) c.copy(sand); else c.copy(grass).lerp(moss, Math.max(0, n)).lerp(heath, THREE.MathUtils.smoothstep(y + n * 6, 20, 36));
      if (y > 1.8 && y < 3.4) c.lerp(sand, 1 - (y - 1.8) / 1.6);
      c.lerp(dark, THREE.MathUtils.smoothstep(sl, 0.42, 0.75)); if (Math.hypot(x, z) < 17) c.lerp(stone, 0.9);
      const v = 0.94 + ((Math.imul(i, 374761) ^ Math.imul(j, 668265)) & 255) / 2100; col.set([c.r * v, c.g * v, c.b * v], k * 3);
      if (i < N && j < N) idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
    this.landU = { sea: { value: 0 }, mark: { value: -9 }, tm: { value: 0 } };
    m.onBeforeCompile = s => { // wet sand, a foam line, and a warning line where the sea will stop next
      Object.assign(s.uniforms, this.landU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;uniform float sea,mark,tm;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        float e=wp.y-sea-sin(wp.x*.35+tm)*.1-sin(wp.z*.4-tm*1.3)*.1;
        diffuseColor.rgb*=mix(.62,1.,smoothstep(.1,.9,e));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),smoothstep(.2,.06,abs(e-.05))*.85);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.12,.08),smoothstep(.16,.05,abs(wp.y-mark))*step(.35,fract((wp.x+wp.z)*.22-tm*.3))*(.6+.4*sin(tm*4.)));`);
    };
    const land = new THREE.Mesh(g, m); land.receiveShadow = true; land.userData.own = true; this.scene.add(land);
  }
  inst(geo, color, list, set, shadow = true) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, typeof color === 'string' ? mat(color) : color, list.length);
    list.forEach((o, i) => { set(o, i); m.setMatrixAt(i, M4.compose(V, Q, this.sc)); });
    m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m;
  }
  buildPlants() {
    const w = this.sim.world, by = t => w.nodes.filter(n => n.type === t); this.sc = new THREE.Vector3(); this.plantMesh = {};
    const at = (n, dy, sx, sy = sx, sz = sx, tilt = 0) => { V.set(n.x, n.y + dy * n.size, n.z); Q.setFromEuler(E.set(tilt, n.rot, tilt * 0.6)); this.sc.set(sx * n.size, sy * n.size, sz * n.size); };
    const cone = new THREE.ConeGeometry(1, 1, 7), cyl = new THREE.CylinderGeometry(0.7, 1, 1, 6), ico = new THREE.IcosahedronGeometry(1, 0), ico1 = new THREE.IcosahedronGeometry(1, 1);
    const cy = by('cypress'), co = by('coral'), gi = by('giant'), flat = (n, dy, sx, sy = sx, sz = sx) => { V.set(n.x, n.y + dy, n.z); Q.setFromEuler(E.set(0, n.rot, 0)); this.sc.set(sx, sy, sz); };
    // Drowned giants: buttressed trunks that vanish into the canopy.
    this.inst(new THREE.CylinderGeometry(0.62, 1, 1, 9), '#4a3a33', gi, n => { const h = 30 * n.size; flat(n, h / 2 - 0.5, 1.2 * n.size, h, 1.2 * n.size); });
    this.inst(new THREE.ConeGeometry(1, 1, 5), '#40322c', gi, n => flat(n, 1.1, 2 * n.size, 3.4, 2 * n.size));
    const crown = '#1d3a33'; for (const [f, w, h] of [[0.62, 5.4, 6], [0.8, 4.6, 7], [0.98, 3, 8]]) this.inst(cone, f > 0.7 ? '#244a3c' : crown, gi, n => { flat(n, 30 * n.size * f, w * n.size, h * n.size); });
    this.glow = new THREE.MeshStandardMaterial({ color: '#2fae9f', emissive: '#22d6bd', emissiveIntensity: 0.5, flatShading: true });
    const shelf = gi.filter((_, i) => i % 2); this.inst(ico, this.glow, shelf, n => { const a = n.rot * 3; V.set(n.x + Math.cos(a) * 1.15 * n.size, n.y + 2.4 + n.size, n.z + Math.sin(a) * 1.15 * n.size); Q.identity(); this.sc.set(0.5, 0.13, 0.5); }, false);
    const fr = []; for (let i = 0; i < 1100; i++) { const a = w.r() * 6.28, d = 20 + Math.sqrt(w.r()) * 155, x = Math.cos(a) * d, z = Math.sin(a) * d; if (w.cover(x, z) > 0.2) fr.push({ x, z, y: w.height(x, z), size: 0.8 + w.r() * 0.9, rot: w.r() * 6 }); }
    const fern = new THREE.MeshStandardMaterial({ color: '#3f6b3d', side: THREE.DoubleSide, roughness: 1 });
    fern.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 fo=instanceMatrix*vec4(0.,0.,0.,1.);transformed*=smoothstep(1.,2.6,length(fo.xz-cameraPosition.xz));'); };
    this.inst(fernGeo(), fern, fr, n => at(n, 0, 1));
    this.inst(cyl, '#3f342e', cy, n => at(n, 0.6, 0.17, 1.6, 0.17)); this.inst(cone, '#1c4038', cy, n => at(n, 3.1, 1.05, 4.6)); this.inst(cone, '#28564a', cy, n => at(n, 4.7, 0.72, 3.4, 0.72));
    this.inst(cyl, '#b9c4b4', co, n => at(n, 1.4, 0.2, 3.1, 0.2, 0.06)); this.inst(ico1, '#1f5f62', co, n => at(n, 3.5, 2.1, 0.62)); this.inst(ico1, this.glow, co, n => at(n, 4.1, 1.3, 0.55));
    this.inst(ico, '#6d7674', by('rock'), n => at(n, 0.3, 1.15, 0.9, 0.95, 0.3));
    const tuft = new THREE.ConeGeometry(0.5, 1, 4, 1, true), P = this.plantMesh;
    P.fibre = [this.inst(tuft, '#d8d29a', by('fibre'), n => at(n, 0.7, 0.7, 1.6)), this.inst(tuft, '#c9b45c', by('fibre'), n => at(n, 0.45, 1.3, 0.9))];
    P.herb = [this.inst(ico, '#5b8f4e', by('herb'), n => at(n, 0.2, 0.42, 0.28)), this.inst(ico, '#c9a4ff', by('herb'), n => at(n, 0.48, 0.2, 0.26))];
    P.fruit = [this.inst(ico1, '#4c8a5a', by('fruit'), n => at(n, 0.45, 0.8, 0.62)), this.inst(ico, '#ffd24a', by('fruit'), n => { at(n, 0.75, 0.26); V.x += 0.45; })];
    for (const k in P) by(k).forEach((n, i) => (n.slot = i));
  }
  // A field of tall blades that follows the player. Positions are fixed to the ground, so it never swims.
  buildGrass() {
    const g = new THREE.BufferGeometry(), p = [], h = []; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.1 + (i % 3) * 0.13, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a + 1.3) * 0.045, dz = Math.sin(a + 1.3) * 0.045, H = 0.75 + (i % 4) * 0.12, bx = Math.cos(a) * 0.22, bz = Math.sin(a) * 0.22, mx = x + bx * 0.3, mz = z + bz * 0.3; p.push(x - dx, 0, z - dz, x + dx, 0, z + dz, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, x - dx, 0, z - dz, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, mx - dx * 0.8, H * 0.55, mz - dz * 0.8, mx - dx * 0.8, H * 0.55, mz - dz * 0.8, mx + dx * 0.8, H * 0.55, mz + dz * 0.8, x + bx, H, z + bz); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide }); this.grassU = { tm: { value: 0 }, who: { value: new THREE.Vector3() } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.grassU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tm;uniform vec3 who;varying float gh;').replace('#include <begin_vertex>', `#include <begin_vertex>
        gh=position.y;vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);float k=position.y*position.y;
        transformed.x+=(sin(tm*1.6+o.x*.35+o.z*.2)*.13+sin(tm*3.1+o.z)*.04)*k;
        vec2 aw=o.xz-who.xz;float q=smoothstep(1.9,.5,length(aw));q=max(q,smoothstep(3.,1.4,length(o.xz-cameraPosition.xz))*1.1);transformed.y*=1.-q*.78;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float gh;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.35+gh*.95;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
    this.grassMax = 9000; this.grass = new THREE.InstancedMesh(g, m, this.grassMax); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.grass.userData.own = true; this.grass.count = 0; this.grassAt = null; this.scene.add(this.grass);
    this.grass.setColorAt(0, new THREE.Color());
  }
  plantGrass(px, pz) {
    if (this.sim.world.yard || (this.grassAt && Math.hypot(px - this.grassAt.x, pz - this.grassAt.z) < 4)) return;
    this.grassAt = { x: px, z: pz }; const w = this.sim.world, S = 0.68, R = this.grassR ?? 34, a = Math.floor(px / S), b = Math.floor(pz / S), k = Math.ceil(R / S), c = new THREE.Color(), lo = C('#3c5a2c'), hi = C('#7a8f4a'); let n = 0;
    for (let i = -k; i <= k && n < this.grassMax; i++) for (let j = -k; j <= k && n < this.grassMax; j++) {
      const q = i + a, r = j + b, h = (Math.imul(q, 374761393) ^ Math.imul(r, 668265263)) >>> 0, r1 = (h & 1023) / 1023, r2 = ((h >>> 10) & 1023) / 1023, r3 = ((h >>> 20) & 1023) / 1023, x = (q + r1) * S, z = (r + r2) * S, d = Math.hypot(x - px, z - pz); if (d > R) continue;
      const cv = w.cover(x, z); if (cv < 0.04 && r3 > 0.22) continue; const y = w.height(x, z); if (y < this.sim.sea || Math.hypot(x, z) < 19 || y < 2.4) continue;
      const s = (0.3 + cv * 1.05) * (0.75 + r3 * 0.5) * Math.min(1, (R - d) / 7 + 0.05); this.grass.setMatrixAt(n, M4.compose(V.set(x, y - 0.04, z), Q.setFromEuler(E.set(0, r1 * 6.28, 0)), this.sc.set(0.8 + s * 0.5, s, 0.8 + s * 0.5))); this.grass.setColorAt(n, c.copy(lo).lerp(hi, r2 * 0.7)); n++;
    }
    this.grass.count = n; this.grass.instanceMatrix.needsUpdate = true; this.grass.instanceColor.needsUpdate = true;
  }
  buildStone() {
    const w = this.sim.world, s = this.scene, cyl = new THREE.CylinderGeometry(0.88, 1, 1, 9);
    const put = (c, f) => this.inst(cyl, c, w.ruins, r => { Q.identity(); f(r); });
    put('#8f9692', r => { V.set(r.x, w.height(r.x, r.z) + r.h / 2 - 0.2, r.z); this.sc.set(r.r, r.h + 0.4, r.r); });
    put('#7c8482', r => { V.set(r.x, w.height(r.x, r.z) + 0.1, r.z); this.sc.set(r.r * 1.45, 0.5, r.r * 1.45); });
    put('#7c8482', r => { V.set(r.x, w.height(r.x, r.z) + r.h + 0.05, r.z); r.h > 3 ? this.sc.set(r.r * 1.35, 0.35, r.r * 1.35) : this.sc.set(0, 0, 0); });
    this.flags = []; for (const p of w.posts) { const m = post(p.id); m.position.set(p.x, p.y, p.z); s.add(m); }
    if (w.yard) return;
    const T = new THREE.Group(), y = w.height(0, 0); T.position.y = y; s.add(T);
    part(T, 'cyl', [2.6, 3, 0.35, 8], '#7c8482', 0, 0.1, 0); part(T, 'box', [1.7, 0.75, 1.4], '#9aa29d', 0, 0.6, 0); part(T, 'box', [1.8, 3.6, 0.4], '#9aa29d', 0, 2, 0.6); part(T, 'cone', [0.95, 1.3, 4], '#d9a441', 0, 4.4, 0.6, { metalness: 0.6, roughness: 0.35 });
    for (const x of [-0.95, 0.95]) part(T, 'box', [0.3, 0.6, 1.4], '#d9a441', x, 1.15, 0, { metalness: 0.6, roughness: 0.35 });
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6, x = Math.cos(a) * 9.4, z = Math.sin(a) * 9.4; part(T, 'cyl', [0.07, 0.09, 8, 5], '#5d4336', x, 4, z); const f = part(T, 'box', [1.3, 3.4, 0.05], '#e2553d', x + 0.7, 6, z); this.flags.push(f); }
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 150, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#7ff0dc', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.position.y = 78; T.add(this.beam);
    for (const p of w.springs) { const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); part(g, 'torus', [1.05, 0.24, 5, 9], '#9aa29d', 0, 0.18, 0).rotation.x = 1.57; part(g, 'cyl', [1, 1, 0.12, 9], '#58d0d6', 0, 0.2, 0, { roughness: 0.2, emissive: '#1f8f98', emissiveIntensity: 0.5 }); part(g, 'cyl', [0.12, 0.2, 1.3, 6], '#9aa29d', 0, 0.7, 0.9); part(g, 'ico', [0.26, 0], '#58d0d6', 0, 1.45, 0.9, { emissive: '#2fb8c0', emissiveIntensity: 1 }); s.add(g); }
  }
  buildSea() {
    const g = new THREE.PlaneGeometry(1300, 1300, 70, 70); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { for (const f of ['X', 'Z']) { const v = p['get' + f](i) / 650; p['set' + f](i, Math.sign(v) * Math.pow(Math.abs(v), 1.7) * 650); } }
    this.sea = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#173f47', flatShading: true, roughness: 0.2, metalness: 0.15, transparent: true, opacity: 0.86 })); this.sea.userData.own = true; this.sea.receiveShadow = true; this.scene.add(this.sea);
    this.marker = new THREE.Group(); this.scene.add(this.marker);
  }
  buildRain() {
    const n = 700, a = new Float32Array(n * 6); this.drops = Array.from({ length: n }, () => [Math.random() * 36 - 18, Math.random() * 18, Math.random() * 36 - 18]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#d5eef2', transparent: true, opacity: 0.45 })); this.rain.frustumCulled = false; this.rain.visible = false; this.rain.userData.own = true; this.scene.add(this.rain);
  }

  spent(n) { for (const m of this.plantMesh[n.type] || []) { m.getMatrixAt(n.slot, M4); M4.scale(V.set(0.001, 0.001, 0.001)); m.setMatrixAt(n.slot, M4); m.instanceMatrix.needsUpdate = true; } }
  burst(x, y, z, color, n = 8, v = 3) {
    for (let i = 0; i < n && this.bits.length < 140; i++) { const m = part(this.scene, 'box', [0.09, 0.09, 0.09], color, x, y, z); m.castShadow = false; this.bits.push({ m, vx: (Math.random() - 0.5) * v * 2, vy: Math.random() * v + 1, vz: (Math.random() - 0.5) * v * 2, t: 0.7 }); }
  }
  // Keeps one mesh per live object, dropping those whose object has gone.
  sync(list, key, make, each) {
    for (const o of list) { let e = this.live.get(o); if (!e) { e = { m: make(o), key }; this.live.set(o, e); this.scene.add(e.m); } e.seen = this.frame; each(e.m, o); }
  }
  // Point the crosshair rests on, as a direction from the player's hand.
  aim() {
    const p = this.sim.player, c = this.camera, d = V.set(0, 0, -1).applyQuaternion(c.quaternion).clone(), o = c.position;
    let t = 4.5; for (; t < 75; t += 0.5) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < this.sim.world.height(x, z)) break; if ([...this.sim.actors, ...this.sim.beasts].some(a => a !== p && a.alive && Math.hypot(a.x - x, a.z - z) < 0.6 && y > a.y && y < a.y + 2)) break; }
    const h = new THREE.Vector3(o.x + d.x * t - p.x, o.y + d.y * t - p.y - 1.5, o.z + d.z * t - p.z); return h.normalize();
  }
  lookedAt() {
    const s = this.sim, p = this.sim.player, f = V.set(0, 0, -1).applyQuaternion(this.camera.quaternion).clone(), o = this.camera.position; let best = null, bd = 0.09;
    for (const a of [...this.sim.actors, ...this.sim.beasts]) {
      if (a === p || !a.alive || Math.hypot(a.x - p.x, a.z - p.z) > (s.isNight() && !p.lantern && !a.lantern ? 11 : 24)) continue;
      if (!a.beast && a.crouch && s.world.cover(a.x, a.z) > 0.55 && Math.hypot(a.x - p.x, a.z - p.z) > 5) continue;
      const x = a.x - o.x, y = a.y + (a.beast ? 0.5 : 1.1) - o.y, z = a.z - o.z, L = Math.hypot(x, y, z), ang = Math.acos(Math.min(1, (x * f.x + y * f.y + z * f.z) / L)) - 0.5 / L;
      if (ang < bd) { bd = ang; best = a; }
    }
    return best;
  }

  frameUpdate(dt, mode, focus) {
    const s = this.sim, t = (this.t += dt), cam = this.camera, p = focus || s.player; this.frame = (this.frame || 0) + 1;
    // Sky and light
    let nf = 0; const mt = mode === 'menu' ? 505 : s.world.yard ? 200 : s.time; let k = 0; while (k < SKY.length - 2 && mt > SKY[k + 1][0]) k++;
    const A = SKY[k], B = SKY[k + 1], u = Math.min(1, Math.max(0, (mt - A[0]) / (B[0] - A[0]))), storm = (this.storm = (this.storm || 0) + ((s.squall > 0 ? 1 : 0) - (this.storm || 0)) * Math.min(1, dt)), grey = C('#6f8790').multiplyScalar(1 - 0.88 * THREE.MathUtils.smoothstep(mt, 460, 575));
    this.skyU.top.value.copy(A[1]).lerp(B[1], u).lerp(grey, storm * 0.6); this.skyU.low.value.copy(A[2]).lerp(B[2], u).lerp(grey, storm * 0.6); this.skyU.night.value = THREE.MathUtils.smoothstep(mt, 540, 640) * (1 - storm);
    this.scene.fog.color.copy(this.skyU.low.value).lerp(this.skyU.top.value, 0.25); nf = THREE.MathUtils.smoothstep(mt, 480, 580); this.scene.fog.near = mode === 'menu' ? 60 : 9; this.scene.fog.far = mode === 'menu' ? 430 : mode === 'intro' ? 300 : (135 - nf * 60) * (1 - storm * 0.35); this.glow.emissiveIntensity = 0.45 + nf * 1.6; if (this.beam) this.beam.material.opacity = 0.1 + nf * 0.12;
    this.sun.color.copy(A[3]).lerp(B[3], u); this.sun.intensity = (A[4] + (B[4] - A[4]) * u) * (1 - storm * 0.55); this.hemi.intensity = A[5] + (B[5] - A[5]) * u + this.flash * 4 + (this.nightEyes ? nf * 0.55 : 0); this.flash = Math.max(0, this.flash - dt * 4);
    this.skyU.glow.value.copy(this.sun.color).multiplyScalar(1 - storm);
    const day = mt / 560, el = mt < 560 ? Math.sin(Math.min(1, 0.1 + day * 0.85) * Math.PI) * 1.05 + 0.12 : 0.8, az = 0.5 + day * 2.6; const sd = this.skyU.sun.value.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();

    this.lamp.intensity += ((p.lantern && p.alive ? 9 : 0) - this.lamp.intensity) * Math.min(1, dt * 8); this.lamp.position.set(p.x + Math.cos(p.yaw) * 0.4, p.y + 1.5, p.z - Math.sin(p.yaw) * 0.4);
    this.grassU.tm.value = t; this.grassU.who.value.set(p.x, p.y, p.z); if (mode !== 'menu') this.plantGrass(p.x, p.z);

    // People
    s.actors.forEach((a, i) => {
      if (!this.people[i]) { this.people[i] = new Person(i); this.scene.add(this.people[i].root); const m = this.badges[0].clone(); this.badges[i] = m; this.scene.add(m); }
      const P = this.people[i], r = P.root; r.visible = !(a === s.player && this.first && a.alive && mode === 'play') && (a.alive || s.time - a.diedAt < 25);
      r.position.set(a.x, a.y, a.z); r.rotation.set(0, a.yaw, 0, 'YXZ');
      if (r.visible) P.update(a, dt, t);
      const b = this.badges[i]; b.visible = a.alive && a !== s.player && s.allied(a, s.player) && s.player.alive; if (b.visible) { b.position.set(a.x, a.y + 2.35 + Math.sin(t * 3) * 0.06, a.z); b.rotation.y = t * 2; }
    });
    this.sync(s.beasts.filter(b => b.kind !== 'dummy' && b.kind !== 'fish'), 'beast', b => ({ crawler, stalker, bogback })[b.kind](), (m, b) => {
      m.position.set(b.x, b.y, b.z); m.rotation.y = b.yaw; m.userData.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * b.speed * 3 + i * 2) * 0.4 * (b.speed > 0 ? 1 : 0)));
      const sn = s.time - (b.snap ?? -9) < 0.25; if (m.userData.clawR) m.userData.clawR.position.z = sn ? -1 : -0.5; if (m.userData.head) m.userData.head.position.z = sn ? -1.5 : -0.92; if (!b.alive) { m.rotation.z = Math.min(3, (s.time - b.diedAt) * 8); m.position.y += 0.5; }
    });
    this.sync(s.beasts.filter(b => b.kind === 'dummy'), 'dummy', dummy, (m, b) => { m.position.set(b.x, b.y, b.z); m.rotation.x += ((b.alive ? (b.hurtT = (b.hurtT ?? 9) + dt) < 0.2 ? -0.25 : 0 : -1.4) - m.rotation.x) * Math.min(1, dt * 12); });
    this.sync(s.beasts.filter(b => b.kind === 'fish' && b.alive), 'fish', fish, (m, b) => { m.position.set(b.x, b.y, b.z); m.rotation.y = t * 1.5; });
    const nearP = o => Math.hypot(o.x - p.x, o.z - p.z) < 130;
    this.sync(s.world.crates.filter(nearP), 'crate', c => { const m = c.kind === 'rack' ? rack(c.weapon) : crate(c.tier, c.kind); m.position.set(c.x, c.y - 0.05, c.z); m.rotation.y = c.rot; return m; }, (m, c) => { if (c.kind === 'rack') return; const l = m.userData.lid; if (c.kind === 'pack') l.visible = !c.open; else l.rotation.x += ((c.open ? 1.9 : 0) - l.rotation.x) * Math.min(1, dt * 7); });
    this.sync(s.arrows, 'arrow', arrow, (m, a) => { m.position.set(a.x, a.y, a.z); m.lookAt(a.x - a.vx, a.y - a.vy, a.z - a.vz); });
    this.sync(s.loose, 'arrow', arrow, (m, a) => { m.position.set(a.x, a.y, a.z); m.lookAt(a.x - a.vx, a.y - a.vy, a.z - a.vz); });
    this.sync(s.snares, 'snare', snare, (m, a) => m.position.set(a.x, a.y, a.z));
    this.sync(s.fires, 'fire', fire, (m, a) => { m.position.set(a.x, a.y, a.z); m.userData.flame.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 17) * 0.2, 1); });
    this.sync(s.gifts, 'gift', kite, (m, g) => { const h = Math.max(0, g.land - s.time); m.position.set(g.x + Math.sin(h) * h, g.y + h * 5, g.z + h * 2); m.rotation.z = Math.sin(t * 2) * 0.08; });
    this.sync(s.strikes, 'strike', () => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.6, 28), new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, depthTest: false })); m.rotation.x = -1.57; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 70, 5), new THREE.MeshBasicMaterial({ color: '#fffbd8' })); b.position.y = 35; g.add(m, b); g.userData = { m, b }; return g; }, (m, o) => { m.position.set(o.x, o.y + 0.5, o.z); m.userData.m.material.opacity = 0.35 + 0.5 * Math.abs(Math.sin(t * 14)); m.userData.b.visible = !!o.done; });
    for (const [o, e] of this.live) if (e.seen !== this.frame) { this.scene.remove(e.m); this.live.delete(o); }
    this.bits = this.bits.filter(b => { b.t -= dt; b.vy -= 12 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; if (b.t < 0) this.scene.remove(b.m); return b.t > 0; });

    // Camera
    const zoom = mode === 'play' && s.player.drawing ? 54 : p.speed > 6 && mode === 'play' ? 73 : 68; if (Math.abs(cam.fov - zoom) > 0.1) { cam.fov += (zoom - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (mode === 'menu') { const a = t * 0.025 + 0.9; cam.position.set(Math.cos(a) * 205, 40, Math.sin(a) * 205); cam.lookAt(0, 12, 0); if (innerWidth > 760) cam.rotateY(0.28); }
    else if (mode === 'intro') this.introCam(cam);
    else if (mode === 'play' && this.first) cam.position.set(p.x, p.y + (p.crouch ? 1.12 : 1.64) + Math.sin(t * p.speed * 2.2) * 0.025 * Math.min(1, p.speed / 4), p.z);
    else {
      if (mode !== 'play') { this.yaw += dt * 0.12; cam.rotation.set(-0.3, this.yaw, 0, 'YXZ'); }
      this.fx ??= p.x; const f = V.set(0, 0, -1).applyQuaternion(cam.quaternion), side = mode === 'play' ? 0.6 : 0, cy = p.y + (p.crouch ? 1.3 : 1.75);
      const px = p.x + Math.cos(this.yaw) * side, pz = p.z - Math.sin(this.yaw) * side; let d = mode === 'play' ? (s.player.drawing ? 2.2 : 3.7) : 6.5;
      for (let q = 0.4; q < d; q += 0.3) if (cy - f.y * q < s.world.height(px - f.x * q, pz - f.z * q) + 0.25 || s.world.near(px - f.x * q, pz - f.z * q).some(c => c.r > 0.65 && c.top > cy - f.y * q - 0.3 && Math.hypot(c.x - px + f.x * q, c.z - pz + f.z * q) < c.r + 0.2)) { d = Math.max(0.6, q - 0.3); break; }
      this.cd = Math.min(d, (this.cd ?? d) + dt * 5); if (d < this.cd) this.cd = d;
      cam.position.set(px - f.x * this.cd, Math.max(cy - f.y * this.cd, s.sea + 0.25, s.world.height(px - f.x * this.cd, pz - f.z * this.cd) + 0.25), pz - f.z * this.cd);
    }
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.5); cam.position.x += (Math.random() - 0.5) * this.shake * 0.25; cam.position.y += (Math.random() - 0.5) * this.shake * 0.25; }

    // First-person hands
    this.vm.visible = mode === 'play' && this.first && s.player.alive && !s.player.swimming; if (this.vm.visible) this.pose(s.player, t);
    const cx = mode === 'menu' ? 0 : p.x, cz = mode === 'menu' ? 0 : p.z, gy = mode === 'menu' ? 20 : p.y;
    this.sun.target.position.set(cx, gy, cz); this.sun.position.set(cx, gy, cz).addScaledVector(sd, 110); this.sky.position.copy(cam.position);

    // Sea
    this.sea.position.y = s.sea; const g = this.sea.geometry.attributes.position; for (let i = 0; i < g.count; i++) { const x = g.getX(i), z = g.getZ(i); g.setY(i, Math.sin(x * 0.16 + t * 1.1) * 0.16 + Math.sin(z * 0.21 - t * 0.9 + x * 0.05) * 0.16); } g.needsUpdate = true;
    this.landU.sea.value = s.sea; this.landU.tm.value = t; const nt = s.nextTide(); this.landU.mark.value = mode !== 'menu' && nt && (this.markAlways || s.time > nt[0] - 30) && nt[2] < 36 && !s.world.yard ? nt[2] : -9;
    this.flags.forEach((f, i) => (f.rotation.y = Math.sin(t * 1.7 + i) * 0.22));
    this.rain.visible = storm > 0.1; if (this.rain.visible) { const a = this.rain.geometry.attributes.position; this.drops.forEach((d, i) => { d[1] -= dt * 26; if (d[1] < -4) d[1] += 20; a.setXYZ(i * 2, d[0], d[1], d[2]); a.setXYZ(i * 2 + 1, d[0] + 0.08, d[1] + 0.7, d[2]); }); a.needsUpdate = true; this.rain.position.copy(cam.position); }
    this.gl.render(this.scene, cam); this.adapt(dt);
  }
  // Arrival: sixteen lamp-lit skiffs run in through the fog. k goes 0..1.
  stageIntro(k) {
    this.intro = k; const out = Math.pow(1 - k, 1.6) * 110;
    this.sim.actors.forEach((a, i) => { const b = this.boats[i], h = b.userData, l = a.landing, dx = Math.sin(l.yaw), dz = Math.cos(l.yaw), e = Math.min(1, out / 6), y = this.sim.sea + 0.1 + Math.sin(this.t * 1.7 + i) * 0.14;
      b.position.set(h.x + dx * out, h.y + (y - h.y) * e, h.z + dz * out); b.rotation.x = h.p * (1 - e) + Math.sin(this.t * 1.7 + i) * 0.05; b.rotation.z = h.r * (1 - e);
      const s = Math.min(1, Math.max(0, (k - 0.9) / 0.1)); a.x = l.x + (b.position.x - dx * 0.95 - l.x) * (1 - s); a.z = l.z + (b.position.z - dz * 0.95 - l.z) * (1 - s); a.y = this.sim.world.height(l.x, l.z) * s + (b.position.y + 0.45) * (1 - s); });
  }
  introCam(cam) {
    const k = this.intro, a = this.sim.player, l = a.landing, fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw), sx = -fz, sz = fx, sea = this.sim.sea;
    if (k < 0.36) { const u = k / 0.36; cam.position.set(a.x - fx * (34 - u * 10) + sx * 12, sea + 2.2 + u * 8, a.z - fz * (34 - u * 10) + sz * 12); cam.lookAt(0, 26, 0); }
    else if (k < 0.66) { const u = (k - 0.36) / 0.3; cam.position.set(a.x + fx * (4.2 - u) + sx * (1.6 - u * 2.6), a.y + 1.5, a.z + fz * (4.2 - u) + sz * (1.6 - u * 2.6)); cam.lookAt(a.x, a.y + 1.35, a.z); }
    else { const u = Math.min(1, (k - 0.66) / 0.34); cam.position.set(a.x - fx * (6.5 - u * 2.8) + sx * 0.6, a.y + 2.6 - u * 0.75, a.z - fz * (6.5 - u * 2.8) + sz * 0.6); cam.rotation.set(-0.08, l.yaw, 0, 'YXZ'); }
  }
  pose(a, t) {
    if (this.handId !== a.weapon) { this.hand?.removeFromParent(); this.hand2?.removeFromParent(); this.hand2 = a.weapon === 'twins' ? weapon('twins') : null; if (this.hand2) this.vmL.add(this.hand2); this.handId = a.weapon; this.hand = a.weapon === 'fists' ? null : weapon(a.weapon); if (this.hand) (a.weapon === 'bow' ? this.vmL : this.vmR).add(this.hand); }
    const R = this.vmR, L = this.vmL, bob = Math.sin(t * a.speed * 2.2) * 0.012 * Math.min(1, a.speed / 4), k = a.attack ? a.attack.t / a.attack.dur : -1; R.rotation.set(0, 0, 0); L.rotation.set(0, 0, 0);
    if (a.weapon === 'bow') { L.position.set(-0.3 - (1 - a.draw) * 0.1, -0.2 + bob, -0.95); L.rotation.set(0, -0.16, 0.3); R.position.set(-0.08 + (1 - a.draw) * 0.3, -0.24 - (a.drawing ? 0 : 0.12), -0.5 + a.draw * 0.12); poseBow(this.hand, a); return; }
    R.position.set(0.34, -0.34 + bob, -0.62); L.position.set(-0.36, -0.42 - bob, -0.6); R.rotation.set(a.weapon === 'spear' || a.weapon === 'glaive' ? 0.08 : a.weapon === 'darts' ? 0.3 + a.draw * 0.5 : 0.75, 0.15, 0); if (a.weapon === 'twins') L.rotation.set(0.75, -0.15, 0); if (a.weapon === 'darts') R.position.z += a.draw * 0.15;
    if (a.blocking) { R.position.set(0.12, -0.18, -0.55); R.rotation.set(0.5, 1, 0.4); L.position.set(-0.18, -0.26, -0.55); }
    if (k >= 0) {
      const w = k < 0.32 ? k / 0.32 : 1 - (k - 0.32) / 0.68, hit = k > 0.32 ? Math.sin(Math.min(1, (k - 0.32) / 0.4) * Math.PI) : 0;
      if (a.weapon === 'spear' || a.weapon === 'fists' || a.weapon === 'darts') { R.position.z += (k < 0.32 ? w * 0.22 : -hit * 0.55); R.position.x -= hit * 0.18; R.position.y += hit * 0.12; }
      else { R.rotation.x += k < 0.32 ? w * 0.9 : -hit * 1.1 + w * 0.3; R.rotation.y += hit * 1.1; R.position.x -= hit * 0.3; R.position.y += k < 0.32 ? w * 0.18 : 0; R.position.z -= hit * 0.2; if (a.weapon === 'twins') { L.rotation.x -= hit; L.position.x += hit * 0.25; L.position.z -= hit * 0.2; } }
    }
  }
  // Step quality down if the machine can't keep up.
  adapt(dt) {
    this.slow = this.slow * 0.97 + dt * 0.03; this.wait = (this.wait || 0) + dt;
    if (this.wait > 4 && this.slow > 0.03 && document.visibilityState === 'visible') { this.wait = 0; if (this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio * 0.75); this.gl.setPixelRatio(this.ratio); this.resize(); } else if ((this.grassR ?? 34) > 20) { this.grassR = 20; this.grassAt = null; } else if (this.sun.castShadow) this.sun.castShadow = false; }
  }
}
