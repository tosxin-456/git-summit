import * as THREE from 'three';
import { GAP, RISE, colX, rng } from './game.js';
import { GREENS, INK, CREAM, ORANGE, FONT, flagColor, monthOf } from './draw.js';

// Forward is -z. The camera rides behind the climber and looks up the ridge.
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const ease = (dt, speed) => 1 - Math.exp(-dt * speed), col = h => new THREE.Color(h);

function noise(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const one = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(h(X, Y), h(X + 1, Y), a), lerp(h(X, Y + 1), h(X + 1, Y + 1), a), b); };
  return {
    one,
    fbm: (x, y, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += one(x, y) * a; x = x * 2.03 + 17; y = y * 2.03 + 31; a /= 2; } return s; },
    // Sharp crests, soft valleys: mountains.
    ridge: (x, y, o = 6) => { let s = 0, a = 0.5, w = 1; for (let i = 0; i < o; i++) { const r = (1 - Math.abs(one(x, y) * 2 - 1)) ** 2 * w; s += r * a; w = clamp(r * 1.8); x = x * 2.07 + 11; y = y * 2.07 + 23; a /= 2; } return s; },
  };
}
const N = noise(77);
const SNOW = col('#ffffff'), tmp = new THREE.Color();

/** A height map as a mesh, snow lying wherever it is not too steep. */
function heights(w, l, nx, nz, cx, cz, f, mat) {
  const g = new THREE.PlaneGeometry(w, l, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + cx, f(p.getX(i) + cx, p.getZ(i) + cz), p.getZ(i) + cz);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

function canvas(w, h, paint) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; paint(cv.getContext('2d'), w, h); return cv; }
function texture(w, h, paint) { const t = new THREE.CanvasTexture(canvas(w, h, paint)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/** One climber. Built facing -z, so you mostly see the pack. */
function person(jacket) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mat = c => new THREE.MeshLambertMaterial({ color: c });
  const coat = mat(jacket), dark = mat('#232a3d'), pack = mat('#17695f'), trim = mat('#ffd166'), skin = mat('#e8b48c'), hat = mat('#d8344a'), white = mat('#ffffff'), boot = mat('#3a2a22'), glass = mat('#1a2440');
  const add = (to, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; to.add(o); return o; };
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
  add(body, cap(0.3, 0.42), coat, 0, 1.28, 0).scale.set(1.12, 1, 0.82);
  add(body, new THREE.CylinderGeometry(0.335, 0.33, 0.1, 18), dark, 0, 0.98, 0).scale.z = 0.84;
  add(body, new THREE.TorusGeometry(0.2, 0.085, 8, 18), coat, 0, 1.72, 0, Math.PI / 2);
  add(body, new THREE.SphereGeometry(0.215, 20, 16), skin, 0, 1.95, -0.01);
  add(body, new THREE.SphereGeometry(0.236, 20, 12, 0, 7, 0, 1.75), hat, 0, 1.98, 0.015, 0.18);
  add(body, new THREE.TorusGeometry(0.222, 0.05, 8, 22), white, 0, 1.985, 0, Math.PI / 2 + 0.16);
  add(body, new THREE.SphereGeometry(0.085, 10, 8), white, 0, 2.23, 0.05);
  add(body, new THREE.BoxGeometry(0.32, 0.12, 0.1), glass, 0, 2.1, -0.2, 0.35);
  for (const s of [-1, 1]) { add(body, new THREE.SphereGeometry(0.028, 8, 8), dark, s * 0.078, 1.935, -0.208); add(body, new THREE.SphereGeometry(0.04, 8, 8), mat('#e58f78'), s * 0.13, 1.87, -0.165).scale.z = 0.4; }
  add(body, new THREE.TorusGeometry(0.06, 0.013, 6, 12, Math.PI), dark, 0, 1.87, -0.205, 0, 0, Math.PI);
  // Pack, rolled mat, rope
  add(body, cap(0.2, 0.36), pack, 0, 1.33, 0.36).scale.set(1.35, 1, 0.85);
  add(body, new THREE.BoxGeometry(0.34, 0.2, 0.1), pack, 0, 1.18, 0.54); add(body, new THREE.BoxGeometry(0.36, 0.035, 0.12), trim, 0, 1.3, 0.54);
  add(body, new THREE.CylinderGeometry(0.105, 0.105, 0.72, 14), trim, 0, 1.76, 0.36, 0, 0, Math.PI / 2);
  add(body, new THREE.TorusGeometry(0.15, 0.035, 8, 18), white, 0.27, 1.2, 0.45, 0, 0.9);
  for (const s of [-1, 1]) add(body, new THREE.BoxGeometry(0.07, 0.62, 0.05), dark, s * 0.2, 1.4, -0.24);
  const limb = (x, y, r, a, b, m1, m2, end) => {
    const top = new THREE.Group(), low = new THREE.Group(); top.position.set(x, y, 0); body.add(top); add(top, cap(r, a - r), m1, 0, -a / 2, 0); low.position.y = -a; top.add(low);
    add(low, cap(r * 0.88, b - r), m2, 0, -b / 2, 0); end(low, -b); return { top, low };
  };
  const hand = (o, y) => { add(o, new THREE.SphereGeometry(0.1, 10, 8), dark, 0, y - 0.02, 0); add(o, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), trim, 0, y + 0.1, 0); };
  const foot = (o, y) => { add(o, new THREE.BoxGeometry(0.18, 0.15, 0.36), boot, 0, y, -0.07); add(o, new THREE.CylinderGeometry(0.115, 0.115, 0.08, 12), white, 0, y + 0.14, 0); };
  const aL = limb(-0.38, 1.6, 0.105, 0.36, 0.32, coat, coat, hand), aR = limb(0.38, 1.6, 0.105, 0.36, 0.32, coat, coat, hand);
  const lL = limb(-0.17, 0.92, 0.135, 0.42, 0.4, dark, dark, foot), lR = limb(0.17, 0.92, 0.135, 0.42, 0.4, dark, dark, foot);
  const parts = [aL.top, aL.low, aR.top, aR.low, lL.top, lL.low, lR.top, lR.low], to = Array.from(parts, () => [0, 0]);
  const go = (list, k) => { list.forEach((v, i) => { to[i] = v; }); parts.forEach((q, i) => { q.rotation.x = lerp(q.rotation.x, to[i][0], k); q.rotation.z = lerp(q.rotation.z, to[i][1], k); }); };
  return {
    group: g, body,
    // Knees up on the way, legs reaching for the landing.
    air(u, side, k) { const r = smooth(0.55, 0.95, u), f = side > 0; go([[lerp(2.6, 0.9, r), -0.5], [0.5, 0], [lerp(2.6, 0.9, r), 0.5], [0.5, 0], [f ? lerp(1.5, 0.7, r) : lerp(-0.3, 0.4, r), 0], [f ? lerp(-1.6, -0.3, r) : lerp(-0.9, -0.3, r), 0], [f ? lerp(-0.3, 0.4, r) : lerp(1.5, 0.7, r), 0], [f ? lerp(-0.9, -0.3, r) : lerp(-1.6, -0.3, r), 0]], k); body.rotation.x = lerp(body.rotation.x, -0.22, k); body.position.y = lerp(body.position.y, 0, k); },
    run(t, k) { const w = Math.sin(t * 11), q = Math.cos(t * 11); go([[w * 0.8, -0.12], [1.2, 0], [-w * 0.8, 0.12], [1.2, 0], [-w * 0.8, 0], [-0.55 - Math.max(0, q) * 0.9, 0], [w * 0.8, 0], [-0.55 - Math.max(0, -q) * 0.9, 0]], k); body.rotation.x = lerp(body.rotation.x, -0.16, k); body.position.y = lerp(body.position.y, Math.abs(q) * 0.09, k); },
    crouch(k) { go([[-0.6, -0.4], [0.7, 0], [-0.6, 0.4], [0.7, 0], [1, 0], [-1.6, 0], [1, 0], [-1.6, 0]], k); body.rotation.x = lerp(body.rotation.x, -0.35, k); body.position.y = lerp(body.position.y, -0.25, k); },
    flail(t, k) { go([[2.6 + Math.sin(t * 19) * 0.6, -0.7], [0.4, 0], [2.6 - Math.sin(t * 19) * 0.6, 0.7], [0.4, 0], [0.7 + Math.sin(t * 15) * 0.7, -0.2], [-0.8, 0], [0.7 - Math.sin(t * 15) * 0.7, 0.2], [-0.8, 0]], k); body.rotation.x = lerp(body.rotation.x, 0.3, k); },
    hang(t, k) { go([[3, 0.15], [0, 0], [3, -0.15], [0, 0], [0.4 + Math.sin(t * 6) * 0.2, 0], [-0.7, 0], [0.1, 0], [-0.5, 0]], k); body.rotation.x = lerp(body.rotation.x, 0, k); body.position.y = lerp(body.position.y, 0, k); },
    wave(t, k) { go([[0.1, -0.25], [0.2, 0], [0, 2.55 + Math.sin(t * 9) * 0.12], [0, Math.sin(t * 9) * 0.55], [0, -0.05], [0, 0], [0, 0.05], [0, 0]], k); body.rotation.x = lerp(body.rotation.x, 0, k); body.position.y = lerp(body.position.y, 0, k); },
  };
}

function banner(name, color, size) {
  let w = 200; canvas(4, 4, c => { c.font = `800 54px ${FONT}`; w = Math.min(760, Math.ceil(c.measureText(name).width) + 70); });
  const map = texture(w, 100, c => { c.fillStyle = color; c.fillRect(0, 0, w, 100); c.fillStyle = INK; c.font = `800 54px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, 54, w - 30); });
  const h = size, L = h * w / 100, tall = size * 3.4, g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, tall, 8), new THREE.MeshLambertMaterial({ color: '#6b4632' })); pole.position.y = tall / 2; pole.castShadow = true;
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(L, h, 16, 1).translate(L / 2, 0, 0), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false, fog: false })); cloth.position.y = tall - h / 2 - 0.05; cloth.castShadow = true;
  g.add(pole, cloth); const p = cloth.geometry.attributes.position, base = p.array.slice();
  return { group: g, cloth, length: L, fly(t) { for (let i = 0; i < p.count; i++) { const x = base[i * 3], k = x / L; p.setY(i, base[i * 3 + 1] + Math.sin(t * 5 - x * 1.7) * 0.09 * k); p.setZ(i, Math.sin(t * 6.5 - x * 2) * 0.25 * k); } p.needsUpdate = true; } };
}

/** The share of the opening spent on the flat graph, before it lifts into the mountain. */
export const FLAT = 0.36;

export function createWorld(cv) {
  const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
  gl.shadowMap.enabled = true; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.32;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 16000);
  scene.fog = new THREE.FogExp2('#c4daee', 0.00026);
  const hemi = new THREE.HemisphereLight('#a9cdf5', '#8fa3c8', 1.5), sun = new THREE.DirectionalLight('#fff0d8', 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.1;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 60, bottom: -40, near: 5, far: 260 });
  scene.add(hemi, sun, sun.target);
  const SUN = new THREE.Vector3(-0.62, 0.62, 0.5).normalize();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(14000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: col('#2f78cf') }, b: { value: col('#c4daee') }, c: { value: col('#ffe3bd') }, k: { value: 0 } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 a, b, c; uniform float k; varying vec3 v; void main(){ vec3 q = mix(b, a, smoothstep(-.02, .62, v.y)); q = mix(q, c, (1. - k) * .75 * exp(-abs(v.y - .02) * 9.)); gl_FragColor = vec4(q, 1.); \n#include <colorspace_fragment>\n }',
  }));
  dome.renderOrder = 2; dome.frustumCulled = false; scene.add(dome);

  // Wind-packed snow: a fine bump so the slopes catch the light.
  const grain = new THREE.CanvasTexture(canvas(320, 320, (c, w) => { const im = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const f = (X, Y) => N.fbm(X / 26 + 15, Y / 21 + 15, 4), u = x / w, v = y / w; const q = lerp(lerp(f(x, y), f(x - w, y), u), lerp(f(x, y - w), f(x - w, y - w), u), v) * 255; im.data.set([q, q, q, 255], (y * w + x) * 4); } c.putImageData(im, 0, 0); }));
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(46, 100); 
  const tile = new THREE.CanvasTexture(grain.image); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.anisotropy = 2;
  /** Snow settles on gentle ground, rock shows where it is steep. Noise at three sizes keeps the edge crisp up close and far off. */
  const grown = { value: 1 }; // 0 while the land is still flat; slopes only show rock once they have risen
  const alpine = (scale, steep, relief) => {
    const m = new THREE.MeshLambertMaterial();
    m.onBeforeCompile = sh => {
      sh.uniforms.uN = { value: tile }; sh.uniforms.uGrown = grown;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vUp = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vUp; uniform sampler2D uN; uniform float uGrown; float gSnow;
        float tex(vec2 p){ return texture2D(uN, p).r; }
        float crag(vec3 p){ return tex(p.xz + p.y * vec2(.53, .81)); } // height slides the lookup, so cliffs do not smear`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 up = normalize(vUp * vec3(uGrown, 1., uGrown)), q = vP / ${scale.toFixed(1)};
        float big = crag(q), mid = crag(q * 4.3), fine = crag(q * 17.);
        float rough = big * .5 + mid * .32 + fine * .18;
        gSnow = smoothstep(-.035, .045, up.y - ${steep.toFixed(2)} + (rough - .47) * .95 * uGrown);
        float strata = .5 + .5 * sin(vP.y / ${(scale * 0.045).toFixed(2)} + mid * 9.);
        vec3 rock = mix(vec3(.075, .085, .12), vec3(.27, .27, .31), clamp(strata * .45 + (fine - .3) * 1.2, 0., 1.));
        diffuseColor.rgb = mix(rock, vec3(.93, .96, 1.) * (.93 + (mid - .47) * .22), gSnow);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float hgt = (big * 1.7 + mid * .5 + fine * .05) * ${relief.toFixed(1)} * mix(1., .28, gSnow);
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1);
          vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal - gr); }`);
    };
    m.customProgramCacheKey = () => 'alpine' + scale; return m;
  };
  const ground = alpine(30, 0.62, 1.3), far = alpine(620, 0.66, 30);

  // The range: real ridgelines on every side, dropping away from the one you are on.
  const range = heights(11000, 11000, 230, 230, 0, -900, (x, z) => {
    const away = Math.hypot(x * 1.15, Math.max(0, Math.abs(z + 300) - 300)), m = smooth(420, 2300, away);
    return -420 + N.ridge(x / 1500 + 40, z / 1500 + 40) * lerp(200, 1750, m) - (1 - m) * 90;
  }, far); range.receiveShadow = false; range.renderOrder = 1; scene.add(range);

  const rand = rng(31), puffs = [0, 1, 2].map(i => { const r = rng(i + 3); return new THREE.CanvasTexture(canvas(256, 160, c => { for (let k = 0; k < 46; k++) { const a = r() * 2 - 1, x = 128 + a * 88, y = 104 - r() * 62 * (1 - a * a), q = 16 + r() * 28 * (1 - Math.abs(a) * 0.6), g = c.createRadialGradient(x, y - 4, 1, x, y, q), v = Math.round(222 + (104 - y) / 62 * 33); g.addColorStop(0, `rgba(${v},${v + 3 > 255 ? 255 : v + 3},255,.55)`); g.addColorStop(1, 'rgba(235,242,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } })); });
  const cloudMats = puffs.map(map => { map.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0.92, fog: false }); });
  const clouds = Array.from({ length: 90 }, (_, i) => {
    const s = new THREE.Sprite(cloudMats[i % 3]), near = i < 34, side = i % 2 ? 1 : -1, d = near ? 70 + rand() * 190 : 420 + rand() * 2300, w = near ? 45 + rand() * 60 : 260 + rand() * 520;
    s.position.set(side * d, near ? 0 : -190 + rand() * 210, near ? 60 - rand() * 820 : 900 - rand() * 3600); if (near) s.position.y = -s.position.z * RISE / GAP - 60 + rand() * 85;
    s.scale.set(w, w * 0.6, 1); s.userData.v = 0.6 + rand() * 1.6; scene.add(s); return s;
  });

  const FL = 700, BOX = 70, flakes = new Float32Array(FL * 3), seeds = Array.from({ length: FL }, () => [rand() * BOX, rand() * BOX, rand() * BOX, 1.4 + rand() * 2]);
  const dot = new THREE.CanvasTexture(canvas(32, 32, c => { const g = c.createRadialGradient(16, 16, 1, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); }));
  const snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flakes, 3)), new THREE.PointsMaterial({ size: 0.22, map: dot, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); snow.frustumCulled = false; scene.add(snow);
  const ST = 1300, dash = new Float32Array(ST * 6), gusts = Array.from({ length: ST }, () => [rand() * BOX, rand() * BOX, rand() * BOX, 0.7 + rand() * 0.7]);
  const blizzard = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dash, 3)), new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0, depthWrite: false, fog: false })); blizzard.frustumCulled = false; scene.add(blizzard);

  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#eef3ff', fog: false, toneMapped: false, side: THREE.DoubleSide, transparent: true })); bolt.frustumCulled = false; scene.add(bolt);
  let flash = 0, gust = 0, drop = 0, now = { x: 0, y: 0, z: 0 };
  function strike() {
    flash = 1; const pts = [], v = []; let x = 0;
    for (let i = 0; i <= 12; i++) { const w = (13 - i) * 0.32; pts.push([x - w, 330 - i * 36], [x + w, 330 - i * 36]); x += (Math.random() - 0.5) * 62; }
    for (let i = 0; i < 24; i += 2) for (const q of [pts[i], pts[i + 1], pts[i + 2], pts[i + 1], pts[i + 3], pts[i + 2]]) v.push(q[0], q[1], 0);
    bolt.geometry.dispose(); bolt.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    bolt.position.set(now.x + (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 150), now.y - 60, now.z - 420);
  }

  const SP = 140, bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), SP); bits.frustumCulled = false; scene.add(bits);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, depthWrite: false, toneMapped: false, fog: false })); scene.add(ring);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: ORANGE, toneMapped: false })); scene.add(rope);
  const coilGeo = new THREE.TorusGeometry(0.5, 0.1, 8, 24), coilMat = new THREE.MeshLambertMaterial({ color: '#ff8a1f', emissive: '#ff6a00', emissiveIntensity: 0.55 });
  const hero = person(ORANGE); hero.group.scale.setScalar(1.2); scene.add(hero.group);

  // Faces for the blocks, shared between days with the same number.
  const box = new THREE.BoxGeometry(1, 1, 1); box.clearGroups();
  const faces = new Map(), face = (level, count) => {
    const key = level + ':' + count; if (faces.has(key)) return faces.get(key);
    const base = GREENS[level], text = count > 999 ? '999+' : String(count);
    const map = texture(160, 160, c => {
      c.fillStyle = base; c.fillRect(0, 0, 160, 160); c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 9; c.strokeRect(9, 9, 142, 142); c.strokeStyle = 'rgba(0,30,20,.35)'; c.lineWidth = 7; c.strokeRect(3, 3, 154, 154);
      c.fillStyle = level > 1 ? INK : CREAM; c.font = `900 ${text.length > 2 ? 56 : 88}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 80, level === 4 ? 96 : 86);
      if (level === 4) { c.strokeStyle = '#e2491a'; c.lineWidth = 11; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(52, 46); c.lineTo(80, 24); c.lineTo(108, 46); c.stroke(); }
    });
    const m = new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.22 }); faces.set(key, m); return m;
  };
  const iceMat = new THREE.MeshStandardMaterial({ color: '#8fdcff', roughness: 0.12, transparent: true, opacity: 0.7, emissive: '#2a7fb8', emissiveIntensity: 0.25 }), white = new THREE.MeshLambertMaterial({ color: '#fff' });
  const dim = GREENS.map(g => new THREE.MeshLambertMaterial({ color: col(g).lerp(col('#6f86a0'), 0.45) }));
  const lump = new THREE.SphereGeometry(1, 14, 8), keep = new Set([coilGeo, coilMat, box, lump, ground, far, iceMat, white, ...dim]);

  // The opening starts as the graph itself: one tile a day on a dark page, then every tile travels to its place on the ridge.
  const page = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK, transparent: true, depthWrite: false, toneMapped: false, fog: false })); page.position.y = 0.5; page.renderOrder = 5; page.visible = false; scene.add(page);
  const tiles = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), 400), trail = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: ORANGE, toneMapped: false, fog: false }), 60);
  tiles.castShadow = tiles.receiveShadow = true; tiles.frustumCulled = trail.frustumCulled = false; tiles.visible = trail.visible = false; scene.add(tiles, trail);
  let days = [], route = [];
  function layGraph() {
    days = level.weeks.flatMap((w, i) => w.map(d => { const p = level.rows[i + 1].find(q => q.date === d.date && !q.ghost); return { row: i + 1, col: d.col, size: p ? p.half * 2 : 0, level: d.level }; })).slice(0, 400);
    days.forEach((d, i) => tiles.setColorAt(i, tmp.set(d.level ? GREENS[d.level] : '#3a3c66'))); if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true; tiles.count = days.length;
    // The line to trace: each week, the nearest day that holds.
    route = [{ row: 0, col: 3 }]; for (const r of level.rows.slice(1)) { const days = r.filter(p => !p.ghost), at = route.at(-1); if (days.length) route.push(days.reduce((a, p) => Math.abs(p.col - at.col) < Math.abs(a.col - at.col) ? p : a)); }
    route.push({ row: level.n + 1, col: 3 }); trail.count = Math.min(60, route.length - 1);
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), topQ = new THREE.Quaternion(), pathQ = new THREE.Quaternion();
  /** a runs 0..1 over the flat graph, b 0..1 over the change into a mountain. */
  function graphToRidge(a, b, rise, Z) {
    const n = level.n; page.visible = b < 0.15; page.material.opacity = 1 - smooth(0, 0.15, b); tiles.visible = true; trail.visible = b < 0.62;
    const move = row => smooth(0.08 + 0.26 * row / n, 0.32 + 0.26 * row / n, b);
    days.forEach((d, i) => {
      const m = move(d.row), pop = smooth(0.3 * d.row / n, 0.12 + 0.3 * d.row / n, a), done = solid(d.row, b, Z), size = done ? 0 : lerp(9.4 * pop, d.size, m), tall = lerp(2.5, d.size * 0.82, m);
      o.rotation.set(0, 0, 0); o.position.set(lerp((d.col - 3) * GAP, colX(d.col), m), d.row * RISE * rise + lerp(1.4, -tall / 2, m) + Math.sin(m * Math.PI) * 9, -d.row * GAP); o.scale.set(size, size ? tall : 0, size); o.updateMatrix(); tiles.setMatrixAt(i, o.matrix);
    }); tiles.instanceMatrix.needsUpdate = true; if (!trail.visible) return;
    const drawn = smooth(0.34, 0.95, a) * (route.length - 1), spot = (v, r) => { const m = move(r.row); return v.set(lerp((r.col - 3) * GAP, colX(r.col), m), r.row * RISE * rise + 4 + Math.sin(m * Math.PI) * 9, -r.row * GAP); };
    for (let i = 0; i < trail.count; i++) {
      const k = clamp(drawn - i), thick = 2.4 * (1 - smooth(0.3, 0.6, b)); spot(A, route[i]); spot(B, route[i + 1]); B.lerpVectors(A, B, k);
      o.position.lerpVectors(A, B, 0.5); o.scale.set(thick, thick * 0.5, k ? A.distanceTo(B) + thick * 0.7 : 0); if (k) o.lookAt(B); o.updateMatrix(); trail.setMatrixAt(i, o.matrix);
    } trail.instanceMatrix.needsUpdate = true;
  }
  // Tiles near the climber hand over to the real blocks, numbers and all; the far end of the year stays as tiles.
  const solid = (row, b, Z) => b > 0.6 + 0.12 * row / level.n && Z + row * GAP < 290;

  let build, ridge, level, L = 1, blocks = [], signs = [], friends = [], own, eye = new THREE.Vector3(0, 6, 12), look = new THREE.Vector3(), bank = 0, turn = 0, wide = 0, lift = 0, snap = true;
  const topY = () => (level.n + 1) * RISE;
  function land(x, z) { // height of your ridge
    const d = -z, end = (level.n + 1) * GAP, deep = smooth(5, 15, d) * (1 - smooth(end - 15, end - 4, d));
    let y = Math.min(d, end + 5) * RISE / GAP - deep * 8.5 - (d > end - 4 && d <= end + 5 ? (d - end) * RISE / GAP * smooth(end - 4, end, d) : 0);
    if (d > end + 5) y = topY() - (d - end - 5) ** 1.12 * 0.85;
    const w = lerp(11, 9, smooth(end - 60, end, d)) + N.one(d / 31 + 9, x > 0 ? 3 : 8) * 13 + 12 * (1 - smooth(0, 40, d)), out = Math.max(0, Math.abs(x) - w);
    y += (N.fbm(x / 16 + 30, z / 16 + 30) - 0.47) * 7 * (1 - smooth(-4, 6, -Math.abs(d) + 6) * 0.9) * (1 - smooth(end - 12, end - 2, d));
    return y - out ** 1.14 * 0.95 + (N.ridge(x / 90 + 60, z / 90 + 60) - 0.35) * 58 * smooth(3, 60, out);
  }

  function setLevel(next, flags, name) {
    if (build) { build.traverse(o => { if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); const m = o.material; if (m && !keep.has(m) && ![...faces.values()].includes(m)) { m.map?.dispose(); m.dispose(); } }); build.removeFromParent(); }
    level = next; L = (level.n + 1) * GAP; build = new THREE.Group(); scene.add(build); snap = true; turn = 0; bank = 0; wide = 0;
    // The same length of year gives the same ridge, so it is only worked out once.
    if (ridge?.n !== level.n) { if (ridge) { ridge.mesh.geometry.dispose(); ridge.mesh.removeFromParent(); } ridge = { n: level.n, mesh: heights(460, L + 260, 130, 220, 0, -L / 2 - 20, land, ground) }; scene.add(ridge.mesh); }

    const put = (geo, mat, x, y, z, sx, sy, sz, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = shadow; m.receiveShadow = true; build.add(m); return m; };
    blocks = []; const r = rng(5);
    level.rows.forEach((row, i) => {
      for (const p of row) {
        const z = -i * GAP, y = i * RISE, size = p.half * 2, tall = p.ghost ? 0.8 : size * 0.82, g = new THREE.Group(); g.position.set(p.x, y, z); build.add(g);
        const m = new THREE.Mesh(box, p.ghost ? iceMat : face(p.level, p.count)); m.scale.set(size, tall, size); m.position.y = -tall / 2; m.castShadow = m.receiveShadow = true; g.add(m);
        for (let k = 0; k < 2; k++) { const s = new THREE.Mesh(lump, white); s.position.set((k ? 1 : -1) * size * 0.36, 0, -size * 0.4); s.scale.set(size * (0.17 + r() * 0.09), 0.2 + r() * 0.13, size * 0.15); s.castShadow = true; g.add(s); }
        let rival = null;
        if (p.rival) {
          rival = new THREE.Group(); const who = person(['#8a5cd6', '#2f86c9', '#d9489a', '#d8a11f'][i % 4]), coil = new THREE.Group(); who.group.scale.setScalar(1.15); rival.add(who.group, coil);
          for (let q = 0; q < 3; q++) { const o = new THREE.Mesh(coilGeo, coilMat); o.position.z = (q - 1) * 0.13; o.scale.setScalar(1 - q * 0.06); coil.add(o); }
          rival.userData = { who, coil, away: p.x > 0 ? 1 : -1 }; g.add(rival);
        }
        let bug = null;
        if (p.bug) { bug = new THREE.Group(); const red = new THREE.MeshLambertMaterial({ color: '#ff3355' }), ink = new THREE.MeshLambertMaterial({ color: '#3b0d1c' }); const b = (mm, x, yy, zz, a, c, d) => { const o = new THREE.Mesh(lump, mm); o.position.set(x, yy, zz); o.scale.set(a, c, d); o.castShadow = true; bug.add(o); }; b(red, 0, 0.55, 0, 0.75, 0.55, 0.9); b(ink, 0, 0.55, 0.85, 0.42, 0.36, 0.34); for (const s of [-1, 1]) { b(white, s * 0.2, 0.75, 1.1, 0.14, 0.14, 0.12); b(ink, s * 0.33, 0.98, -0.1, 0.18, 0.12, 0.2); for (const q of [-0.5, 0, 0.5]) b(ink, s * 0.78, 0.2, q, 0.24, 0.1, 0.09); } g.add(bug); }
        blocks.push({ p, g, bug, rival });
      }
      if (i) for (const d of level.weeks[i - 1]) if (d.weak) { const x = colX(d.col) + (r() - 0.5), z = -i * GAP + (r() - 0.5) * 2, m = put(box, dim[d.level], x, land(x, z) + 0.35, z, 1.5, 1.5, 1.5); m.rotation.set(r() - 0.5, r() * 3, r() - 0.5); put(lump, white, x, land(x, z) + 0.95, z, 0.8, 0.35, 0.8); }
    });

    // The months, written in the air above the week they begin.
    signs = []; let was = '';
    level.weeks.forEach((w, i) => {
      const m = w.at(-1).date.slice(0, 7); if (m === was) return; was = m; if (i > level.n - 2) return;
      const word = monthOf(m), map = texture(1024, 230, c => { c.font = `900 170px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 26; c.strokeStyle = '#1f4a78'; c.strokeText(word, 512, 118, 960); c.fillStyle = '#fffaf0'; c.fillText(word, 512, 118, 960); });
      const s = new THREE.Mesh(new THREE.PlaneGeometry(20, 4.5), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.position.set(0, (i + 1) * RISE + 6.6, -(i + 1) * GAP); build.add(s); signs.push(s);
    });

    const count = 330, trunks = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshLambertMaterial({ color: '#2c6a55' }), count * 3), caps = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8), new THREE.MeshLambertMaterial({ color: '#fff' }), count * 3), o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const z = 45 - r() ** 1.35 * L * 0.95, x = (r() < 0.5 ? -1 : 1) * (19 + r() ** 1.4 * 62), h = (4 + r() * 6) * lerp(1.1, 0.6, -z / L), y = land(x, z);
      for (let k = 0; k < 3; k++) { const q = h * (0.27 - k * 0.065); o.position.set(x, y + h * (0.32 + k * 0.24), z); o.scale.set(q, h * 0.46, q); o.updateMatrix(); trunks.setMatrixAt(i * 3 + k, o.matrix); o.position.y += h * 0.05; o.scale.set(q * 0.93, h * 0.41, q * 0.93); o.position.x -= q * 0.1; o.updateMatrix(); caps.setMatrixAt(i * 3 + k, o.matrix); }
    }
    trunks.castShadow = true; trunks.frustumCulled = caps.frustumCulled = false; build.add(trunks, caps);

    // Friends wait beside the route at the week they reached, next to their flags.
    friends = []; const used = { '-1': [], 1: [] };
    [...flags].sort((a, b) => a.week - b.week).forEach((f, i) => {
      const side = i % 2 ? 1 : -1; let row = f.summit ? level.n + 1 : Math.min(level.n, f.week); while (used[side].some(q => Math.abs(q - row) < 0.8)) row -= 0.8; used[side].push(row);
      const g = new THREE.Group(), who = person(flagColor(f.name)), b = banner('@' + f.name, flagColor(f.name), 1.5), x = side * (f.summit ? 6 + used[side].length : 17.4), y = row * RISE + (f.summit ? 0 : 0.4);
      g.position.set(x, y, -row * GAP); who.group.scale.setScalar(1.15); b.group.position.set(side * 1.2, 0, -0.4); b.cloth.scale.x = side; b.cloth.material.map.wrapS = THREE.RepeatWrapping; b.cloth.material.map.repeat.x = side; g.add(who.group, b.group);
      build.add(g); if (!f.summit) { const base = land(x, -row * GAP); put(lump, white, x, y - 3.2, -row * GAP, 2.9, 3.25, 2.6); put(lump, white, x, (y + base) / 2 - 3, -row * GAP, 3.6, Math.max(3, (y - base) / 2 + 2), 3.4); }
      friends.push({ g, who, b, side, ph: i * 1.7 });
    });
    own = banner(name, ORANGE, 1.1); own.group.visible = false; build.add(own.group);
    // Send every texture and shader to the graphics card now, not mid-leap.
    layGraph(); tiles.visible = trail.visible = page.visible = true;
    scene.traverse(q => { if (q.material?.map) gl.initTexture(q.material.map); }); gl.compile(scene, cam); tiles.visible = trail.visible = page.visible = false;
  }

  // After the flat graph: x, height (share of summit, plus metres), distance (share of the year, plus metres), then the same for where it looks.
  // It comes down on the side the graph was facing, so the year still runs left to right as it lifts, then swings in behind the climber.
  const PATH = [null, [300, 0.62, 150, 0.4, 0, 0, 0.4, 0, 0.5, 0], [150, 0.3, 62, 0.02, 0, 0, 0.42, 0, 0.42, 0], [0]];
  const dayA = col('#2f78cf'), dawnA = col('#4a78bd'), dayB = col('#c9dff2'), dawnB = col('#f0cdbd'), gloomA = col('#141b30'), gloomB = col('#4a5670'), o = new THREE.Object3D(), want = new THREE.Vector3(), aim = new THREE.Vector3();
  function render(v) {
    const { w, h, dpr, dt, t, s, end, home, sparks, storm, calm, intro } = v;
    gl.setPixelRatio(dpr); gl.setSize(w, h, false);
    const at = end ?? s, tall = w / h < 0.8, X = at.x, flat = intro == null ? 1 : clamp(intro / FLAT), b = intro == null ? 1 : clamp((intro - FLAT) / (1 - FLAT)), rise = Math.max(0.001, smooth(0.12, 0.6, b)), jog = 1 - smooth(0.6, 1, b), Z = -at.d + jog * 17, Y = intro == null ? at.y : land(0, Z) * rise + 0.05, p = clamp(at.d / L);
    now = { x: X, y: Y, z: Z };
    ridge.mesh.scale.y = range.scale.y = build.scale.y = grown.value = rise; build.visible = b > 0.14; graphToRidge(flat, b, rise, Z);

    // Behind and above the climber, looking up the ridge; at the end it swings round to their face.
    const mid = s.phase === 'air' && !end ? lerp(s.from, s.to, s.u) * RISE : end ? Y : s.phase === 'rest' ? s.row * RISE : Math.max(Y, (s.to - 1) * RISE);
    turn += ((end && end.plant > 0 ? 1 : 0) - turn) * ease(dt, 2.6);
    const back = tall ? 14.5 : 10.5, up = tall ? 9.6 : 7.2, a = turn * 2.75, reach = lerp(back, tall ? 12.5 : 10, turn);
    want.set(lerp(X * 0.82, X, turn) + Math.sin(a) * reach, lerp(mid + up + (Y - mid) * 0.25, Y + 3.2, turn), Z + Math.cos(a) * reach);
    aim.set(lerp(X * 0.72, X - 0.6, turn), lerp(mid + 5.4, Y + (tall ? -1.4 : -0.5), turn), Z - 13 * (1 - turn));
    // No rope left: keep the climber in the middle of the picture all the way down.
    if (s.phase === 'fall' && !s.saves && !end) aim.set(X, Y - 1.5, Z);
    if (snap) { eye.copy(want); look.copy(aim); snap = false; }
    const k = ease(dt, 9); eye.x += (want.x - eye.x) * k; eye.y += (want.y - eye.y) * ease(dt, 7); eye.z += (want.z - eye.z) * ease(dt, 13); look.x += (aim.x - look.x) * k; look.y += (aim.y - look.y) * ease(dt, 7); look.z += (aim.z - look.z) * ease(dt, 13);
    if (intro != null) {
      // Opening: straight above the graph, then down the side of the rising ridge, round to the climber's shoulder.
      const wide = level.n * GAP * 1.12 / 2, high = wide / Math.tan((tall ? 36 : 31) * Math.PI / 180) / (w / h), zc = -(level.n + 1) / 2 * GAP;
      const e = smooth(0, 1, b), n = PATH.length - 1, f = Math.min(n - 1e-6, e * n), i = Math.floor(f), g = f - i, P = j => clamp(j, 0, n);
      const top = topY(), spot = j => { const q = PATH[j]; return j === 0 ? [0, high, zc, 0, 0, zc] : j === n ? [want.x, want.y, want.z, aim.x, aim.y, aim.z] : [q[0] * (tall ? 1.35 : 1), q[1] * top + q[2], -q[3] * L + q[4], q[5], q[6] * top + q[7], -q[8] * L + q[9]]; };
      const [K, S, C, D] = [P(i - 1), P(i), P(i + 1), P(i + 2)].map(spot), at3 = S.map((s, j) => 0.5 * (2 * s + (C[j] - K[j]) * g + (2 * K[j] - 5 * s + 4 * C[j] - D[j]) * g * g + (3 * s - K[j] - 3 * C[j] + D[j]) * g ** 3));
      eye.set(at3[0], Math.max(at3[1], land(at3[0], at3[2]) * rise + 3), at3[2]); look.set(at3[3], at3[4], at3[5]);
    }
    cam.position.copy(eye);
    if (storm && !calm && !end) { cam.position.x += (Math.sin(t * 23) + Math.sin(t * 37)) * 0.035 * storm; cam.position.y += Math.sin(t * 29) * 0.035 * storm; }
    cam.lookAt(look);
    if (b < 0.5) { pathQ.copy(cam.quaternion); cam.up.set(-1, 0, 0); cam.lookAt(eye.x, 0, eye.z); cam.up.set(0, 1, 0); topQ.copy(cam.quaternion); cam.quaternion.slerpQuaternions(topQ, pathQ, smooth(0, 0.5, b)); }
    bank += ((calm || end ? 0 : -(s.vx ?? 0) * 0.0022) - bank) * ease(dt, 6); cam.rotateZ(bank);
    wide += ((!calm && s.spring && s.phase === 'air' && !end ? 1 : 0) - wide) * ease(dt, 5);
    cam.fov = (tall ? 72 : 62) + wide * 13; cam.aspect = w / h;
    // The panel covers the bottom of the screen, so slide the picture up and keep the climber clear of it.
    lift += ((calm || end ? 0 : tall ? 0.13 : 0.19) - lift) * ease(dt, 4); if (intro != null) lift = smooth(0.7, 1, b) * (tall ? 0.13 : 0.19); cam.setViewOffset(w, h, 0, h * lift, w, h);

    // Dawn at the start of the year, full day by the summit, and a storm over the busiest month.
    flash = Math.max(0, flash - dt * 2.4); bolt.visible = flash > 0.3; bolt.material.opacity = flash;
    const u = dome.material.uniforms, day = smooth(0, 0.65, p); u.a.value.lerpColors(dawnA, dayA, day).lerp(gloomA, storm); u.b.value.lerpColors(dawnB, dayB, day).lerp(gloomB, storm).lerp(SNOW, flash * 0.25); u.k.value = Math.max(day, storm);
    scene.fog.color.copy(u.b.value); scene.fog.density = lerp(0.00026, 0.0085, storm); sun.color.set('#ffd2a0').lerp(SNOW, day * 0.8); sun.intensity = lerp(2.7, 3.2, day) * (1 - storm * 0.82); hemi.intensity = lerp(1.35, 1.6, day) * (1 - storm * 0.35) + flash * 1.8;
    snow.visible = b > 0.3; for (const m of cloudMats) { m.opacity = 0.92 * smooth(0.25, 0.55, b); m.visible = b > 0.25; }
    for (const m of cloudMats) m.color.lerpColors(tmp.set('#ffe9dc').lerp(SNOW, day), gloomB, storm);
    dome.position.copy(cam.position); sun.target.position.set(0, mid, Z - 16); sun.position.copy(sun.target.position).addScaledVector(SUN, 120);

    const b0 = b;
    for (const b of blocks) {
      const { p: q, g } = b, dist = Z + q.row * GAP; g.visible = dist > -34 && dist < 290 && (b0 >= 1 || solid(q.row, b0, Z)); if (!g.visible) continue;
      const since = q.landed < 0 ? 9 : s.t - q.landed + (end ? end.t : 0); // landing dips the block; small days crumble after you
      const mine = end && q.row === s.spot.row, gone = q.landed >= 0 && !mine && (q.level === 1 || q.ghost) ? Math.max(0, since - 0.16) : 0;
      g.position.y = q.row * RISE - (since < 0.5 ? Math.sin(since / 0.5 * Math.PI) * 0.45 : 0) - gone * gone * 26; g.rotation.z = gone * 0.8 * (q.col % 2 ? 1 : -1); if (gone > 1.4) g.visible = false;
      if (b.rival) {
        // Robbed: their rope flies to you, and they tumble off into the snow.
        const { who, coil, away } = b.rival.userData, hit = q.robbed == null ? -1 : s.t - q.robbed + (end ? end.t : 0);
        b.rival.visible = hit < 1.5;
        if (hit < 0) { who.wave(t * 0.35 + q.row, 0.2); who.group.rotation.y = Math.sin(t + q.row) * 0.5; coil.position.set(0, 3.7 + Math.sin(t * 3) * 0.16, 0); coil.rotation.y = t * 2; coil.scale.setScalar(1.15); }
        else {
          const f = clamp(hit / 0.45); coil.position.set(lerp(0, X - q.x, f), lerp(3.7, Y - g.position.y + 1.6, f) + Math.sin(f * Math.PI) * 1.4, lerp(0, Z + q.row * GAP, f)); coil.scale.setScalar(f < 1 ? 1.15 - f * 0.5 : 0); coil.rotation.y = hit * 14;
          who.flail(t, 0.4); who.group.position.set(away * hit * 7.5, hit * 6 - hit * hit * 13, -hit * 2); who.group.rotation.set(0, 0, -away * hit * 3.2);
        }
      }
      if (b.bug) { b.bug.visible = q.bug && !mine; b.bug.rotation.y = Math.sin(t * 2 + q.row) * 0.5; b.bug.position.y = Math.abs(Math.sin(t * 7)) * 0.12; }
    }
    for (const m of signs) { const d = Z - m.position.z; m.visible = d < 190 && d > 3; m.material.opacity = smooth(9, 26, d) * (1 - smooth(70, 125, d)) * (home || (intro ?? 1) < 0.9 ? 0 : 1) * (end ? 1 - turn : 1); if (intro != null) m.lookAt(cam.position.x, m.position.y, cam.position.z); else m.rotation.set(0, 0, 0); }
    for (const f of friends) { f.g.visible = Z - f.g.position.z < 260 && Z - f.g.position.z > -26 && !(s.phase === 'fall' && !s.saves && !end && Math.abs(Z - f.g.position.z) < 22); if (!f.g.visible) continue; f.who.wave(t + f.ph, 1); f.who.group.rotation.y = Math.atan2(cam.position.x - f.g.position.x, cam.position.z - f.g.position.z) + Math.PI; f.b.fly(t + f.ph); }

    // The climber
    const q = ease(dt, 16); hero.group.position.set(X, Y, Z); hero.group.visible = (!home || t > 0.2) && b > 0.45;
    const facing = end?.pose === 'wave' ? Math.atan2(cam.position.x - X, cam.position.z - Z) + Math.PI : -(s.vx ?? 0) * 0.02;
    let gap = (facing - hero.group.rotation.y) % (Math.PI * 2); if (gap > Math.PI) gap -= Math.PI * 2; if (gap < -Math.PI) gap += Math.PI * 2; hero.group.rotation.y += gap * ease(dt, 9);
    hero.group.rotation.z += ((end ? 0 : -(s.vx ?? 0) * 0.011) - hero.group.rotation.z) * q;
    if (end) end.pose === 'wave' ? hero.wave(t, q) : hero.hang(t, q);
    else if (s.phase === 'air') hero.air(s.u, s.row % 2 ? 1 : -1, q); else if (s.phase === 'fall') hero.flail(t, q); else if (s.phase === 'rope') hero.hang(t, q); else if (intro != null) intro < 0.985 ? hero.run(t, q) : hero.crouch(q); else hero.crouch(ease(dt, 30));
    rope.visible = (s.phase === 'rope' && !end) || (!!end && end.pose !== 'wave' && s.status === 'fell'); if (rope.visible) { rope.position.set(X, Y + 2.7, Z); rope.scale.y = 40; }

    // Where you are about to come down
    ring.visible = s.phase === 'air' && !end && s.to <= level.n;
    if (ring.visible) { const row = level.rows[s.to], hit = row.some(b => Math.abs(b.x - X) <= b.half + 1.1); ring.position.set(X, s.to * RISE + 0.07, -s.to * GAP); ring.scale.setScalar(lerp(2.2, 1.05, s.u)); ring.material.color.set(hit ? '#ffffff' : ORANGE); ring.material.opacity = 0.35 + s.u * 0.6; }

    own.group.visible = !!end && end.plant > 0;
    if (own.group.visible) { const c = Math.cos(a), sn = Math.sin(a), fall = 1 - Math.min(1, end.plant * 3.4); own.group.position.set(X + c * 0.95, Y + fall * 6, Z - sn * 0.95); own.group.rotation.y = a + Math.PI; own.cloth.scale.x = Math.max(0.01, clamp(end.plant * 1.8 - 0.5)); own.cloth.material.map.wrapS = THREE.RepeatWrapping; own.group.rotation.y = a; own.fly(t); }

    clouds.forEach(c => { c.position.x += c.userData.v * dt; const lim = Math.abs(c.position.z) > 900 ? 2700 : 2700; if (c.position.x > lim) c.position.x = -lim; });
    gust += dt * (1.2 + storm * 46); drop += dt * (1 + storm * 3); snow.material.size = 0.2 + storm * 0.12;
    const wrap = (n, c) => ((n - c) % BOX + BOX) % BOX - BOX / 2 + c, cx = eye.x, cy = eye.y, cz = eye.z - 24;
    seeds.forEach(([x, y, z, sp], i) => { flakes[i * 3] = wrap(x + Math.sin(t + i) * 0.7 + gust, cx); flakes[i * 3 + 1] = wrap(y - drop * sp, cy); flakes[i * 3 + 2] = wrap(z, cz); }); snow.geometry.attributes.position.needsUpdate = true;
    blizzard.visible = storm > 0.03; blizzard.material.opacity = storm * 0.42;
    if (blizzard.visible) { gusts.forEach(([x, y, z, sp], i) => { const A = wrap(x + gust * 1.4 * sp, cx), B = wrap(y - gust * 0.6 * sp, cy), C = wrap(z + gust * 0.5 * sp, cz), l = 2.1 * sp; dash.set([A, B, C, A - l, B + l * 0.43, C - l * 0.36], i * 6); }); blizzard.geometry.attributes.position.needsUpdate = true; }
    for (let i = 0; i < SP; i++) { const e = sparks[i]; if (e) { o.position.set(e.x, e.y, e.z); o.rotation.set(t * 5 + i, t * 3, 0); o.scale.setScalar(clamp(e.life * 1.8)); bits.setColorAt(i, tmp.set(e.color)); } else o.scale.setScalar(0); o.updateMatrix(); bits.setMatrixAt(i, o.matrix); }
    bits.instanceMatrix.needsUpdate = true; if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
    gl.render(scene, cam);
  }
  return { setLevel, render, strike, info: gl.info, gl, scene, sun, ground, far, clouds, snow };
}
