import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbcd3dc);
scene.fog = new THREE.Fog(0xbcd3dc, 45, 110);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
document.getElementById('game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5038, 1.8));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(20, 30, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 });
scene.add(sun, sun.target);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const mat = color => new THREE.MeshStandardMaterial({ color, flatShading: true });
const teal = mat(0x17a08c), yellow = mat(0xe6a51c), dark = mat(0x25282b),
  glass = mat(0x6d93b0), red = mat(0xb8432f), wood = mat(0x6b4a2b), leaf = mat(0x2f5d3a);
function add(p, geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);
  return o;
}
const box = (p, x, y, z, a, b, c, m) => add(p, new THREE.BoxGeometry(a, b, c), m, x, y, z);

// Terrain: one editable grid
const SIZE = 160, SEG = 120, N = SEG + 1, STEP = SIZE / SEG;
const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
const pos = geo.attributes.position;
const colors = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
geo.setAttribute('color', colors);
const dug = new Uint8Array(pos.count);
const isRoad = i => Math.abs(pos.getZ(i)) < 4 && pos.getX(i) > -30 && pos.getX(i) < 55;
const hill = (x, z, cx, cz, h, r) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i), z = pos.getZ(i);
  const flat = Math.min(1, Math.max(0, (Math.hypot(x, z) - 10) / 15));
  pos.setY(i, flat * (Math.sin(x * 0.11) * Math.cos(z * 0.09) * 2 + 1) +
    hill(x, z, 25, 0, 4, 8) + hill(x, z, 45, 20, 8, 14) + hill(x, z, -35, -30, 7, 15));
}
const c = new THREE.Color();
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 256;
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#d8d8d8';
ctx.fillRect(0, 0, 256, 256);
for (let n = 0; n < 5000; n++) {
  const v = 140 + Math.random() * 115;
  ctx.fillStyle = `rgb(${v},${v},${v})`;
  ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3);
}
const grain = new THREE.CanvasTexture(canvas);
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.repeat.set(28, 28);
grain.colorSpace = THREE.SRGBColorSpace;
let dirty = true;
function paint(i) {
  const road = isRoad(i), y = pos.getY(i);
  if (road && Math.abs(y) < 0.25) c.set(0x45484b);
  else if (road) c.set(0xc09a5b);
  else if (dug[i]) c.set([0x5f3f27, 0x6e4a30, 0x7d573a][(i * 7) % 3]);
  else c.set(y > 5 ? 0x8a8f4a : 0x7f9440);
  c.multiplyScalar(0.9 + ((i * 37) % 17) / 85);
  colors.setXYZ(i, c.r, c.g, c.b);
}
for (let i = 0; i < pos.count; i++) paint(i);
add(scene, geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 2, roughness: 1 }), 0, 0, 0)
  .frustumCulled = false;
scene.children[scene.children.length - 1].castShadow = false;

function height(x, z) {
  const fx = Math.min(SEG - 0.001, Math.max(0, (x + SIZE / 2) / STEP));
  const fz = Math.min(SEG - 0.001, Math.max(0, (z + SIZE / 2) / STEP));
  const ix = Math.floor(fx), iz = Math.floor(fz), a = fx - ix, b = fz - iz;
  const h = (i, j) => pos.getY(j * N + i);
  return (h(ix, iz) * (1 - a) + h(ix + 1, iz) * a) * (1 - b) +
    (h(ix, iz + 1) * (1 - a) + h(ix + 1, iz + 1) * a) * b;
}
// Clods and stones sitting on loose soil
const CLODS = 2500;
const clods = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.22), mat(0xffffff), CLODS);
clods.frustumCulled = false;
clods.receiveShadow = true;
const dummy = new THREE.Object3D(), slot = new Map(), owner = [];
let nextSlot = 0;
dummy.scale.setScalar(0);
dummy.updateMatrix();
for (let i = 0; i < CLODS; i++) clods.setMatrixAt(i, dummy.matrix);
const tones = [0x5a3b24, 0x6e4a30, 0x856043, 0x77736c];
scene.add(clods);
function clod(i) {
  let n = slot.get(i);
  if (n === undefined) {
    n = nextSlot++ % CLODS;
    slot.delete(owner[n]);
    owner[n] = i;
    slot.set(i, n);
    clods.setColorAt(n, c.set(tones[i % 4]));
    clods.instanceColor.needsUpdate = true;
  }
  const y = pos.getY(i), ox = ((i * 29) % 11) / 11 - 0.5, oz = ((i * 53) % 13) / 13 - 0.5;
  dummy.position.set(pos.getX(i) + ox, y + 0.06, pos.getZ(i) + oz);
  dummy.rotation.set(i, i * 2, i * 3);
  dummy.scale.setScalar(isRoad(i) && Math.abs(y) < 0.25 ? 0 : 0.5 + ((i * 17) % 10) / 10);
  dummy.updateMatrix();
  clods.setMatrixAt(n, dummy.matrix);
  clods.instanceMatrix.needsUpdate = true;
}

// Steep soil slides down until the pile is stable
const loose = new Set();
function settle() {
  let budget = 250, moved = false;
  for (const i of loose) {
    if (!budget--) break;
    loose.delete(i);
    for (const j of [i - 1, i + 1, i - N, i + N, i - N - 1, i + N + 1]) {
      if (j < 0 || j >= pos.count) continue;
      const extra = pos.getY(i) - pos.getY(j) - 0.7;
      if (extra <= 0.03) continue;
      setY(i, pos.getY(i) - extra / 4);
      setY(j, pos.getY(j) + extra / 4);
      loose.add(i);
      moved = true;
    }
  }
  return moved;
}

function setY(i, y) {
  loose.add(i);
  dirty = true;
  pos.setY(i, y);
  dug[i] = 1;
  paint(i);
  clod(i);
  pos.needsUpdate = colors.needsUpdate = true;
}
function around(p, r, fn) {
  for (let i = 0; i < pos.count; i++)
    if (Math.hypot(pos.getX(i) - p.x, pos.getZ(i) - p.z) < r) fn(i);
}

// Trees
const trees = [];
for (let n = 0; n < 90; n++) {
  const x = Math.random() * 150 - 75, z = Math.random() * 150 - 75;
  if (Math.abs(z) < 14) continue;
  const y = height(x, z);
  add(scene, new THREE.CylinderGeometry(0.25, 0.35, 1.5, 6), wood, x, y + 0.6, z);
  add(scene, new THREE.ConeGeometry(1.5, 4, 7), leaf, x, y + 3, z);
  trees.push({ x, z });
}

const wheelMat = mat(0x55595c);

// Smoke and flying dirt
const bits = [];
const bitGeo = new THREE.DodecahedronGeometry(0.16);
function spawn(x, y, z, color, vy, gravity) {
  if (bits.length > 80) return;
  const m = new THREE.Mesh(bitGeo, new THREE.MeshBasicMaterial({ color, transparent: true }));
  m.position.set(x + Math.random() - 0.5, y, z + Math.random() - 0.5);
  scene.add(m);
  bits.push({ m, vy, gravity, life: 1 });
}
function updateBits() {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.vy -= b.gravity;
    b.m.position.y += b.vy;
    b.m.material.opacity = b.life;
    if (!b.gravity) b.m.scale.multiplyScalar(1.015);
    b.life -= 0.02;
    if (b.life <= 0) { scene.remove(b.m); b.m.material.dispose(); bits.splice(i, 1); }
  }
}

// Engine sound starts with the first touch
let engine;
addEventListener('pointerdown', () => {
  if (engine) return engine.ctx.resume();
  const ctx = new AudioContext(), osc = ctx.createOscillator(),
    filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.value = 40;
  filter.frequency.value = 220;
  gain.gain.value = 0.08;
  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start();
  engine = { ctx, osc, gain };
});

function tracks(g) {
  g.userData.treads = [];
  for (const s of [-1.1, 1.1]) {
    box(g, 0, 0.45, s, 3.2, 0.8, 0.55, dark);
    for (let i = 0; i < 9; i++)
      g.userData.treads.push(box(g, -1.6 + i * 0.4, 0.9, s, 0.18, 0.12, 0.65, wheelMat));
  }
  for (const s of [-1.1, 1.1]) for (const x of [-1.2, 0, 1.2])
    add(g, new THREE.CylinderGeometry(0.32, 0.32, 0.62, 12), wheelMat, x, 0.45, s).rotation.x = Math.PI / 2;
  box(g, 0.5, 2.4, -0.45, 0.18, 1, 0.18, dark);
  g.rotation.order = 'YZX';
}
function cab(g, m) {
  box(g, -0.6, 2.1, 0, 1.3, 1.4, 1.3, glass);
  box(g, -0.6, 2.9, 0, 1.6, 0.2, 1.6, m);
}
// Bulldozer (front = +x)
const dozer = new THREE.Group();
tracks(dozer);
box(dozer, 0, 1.1, 0, 2.8, 0.6, 1.5, teal);
box(dozer, 0.8, 1.7, 0, 1.3, 0.7, 1.1, teal);
cab(dozer, teal);
const blade = new THREE.Group();
blade.position.set(2.2, 1.1, 0);
box(blade, 0, 0, 0, 0.25, 1.3, 3.8, teal);
for (const s of [-0.9, 0.9]) box(blade, -0.5, -0.2, s, 1, 0.2, 0.2, dark);
dozer.add(blade);
const digger = new THREE.Group();
scene.add(dozer, digger);
digger.position.set(-4, 0, 9);

// Truck
const truck = new THREE.Group();
box(truck, 1.7, 1.5, 0, 1.2, 1.5, 1.8, red);
box(truck, -0.4, 0.8, 0, 3.2, 0.3, 1.9, dark);
for (const s of [-0.9, 0.9]) box(truck, -0.6, 1.3, s, 2.5, 0.7, 0.15, yellow);
for (const x of [-1.5, -0.3, 1.7]) for (const s of [-1, 1]) box(truck, x, 0.45, s, 0.9, 0.9, 0.4, dark);
const cargo = box(truck, -0.6, 1.2, 0, 2.3, 0.6, 1.6, wood);
cargo.visible = false;
scene.add(truck);
let filled = 0, trip = 0;

const status = document.getElementById('status'), score = document.getElementById('score');
const button = document.getElementById('dig');
const say = t => status.textContent = t;
let me = dozer, down = false, full = false, grade = 0, stored = 0;
const keys = {};
for (const id of [
  'left', 'right', 'forward', 'back',
  'lf', 'lb', 'rf', 'rb', 'sl', 'sr',
  'boomUp', 'boomDown',
  'stickUp', 'stickDown',
  'bucketOpen', 'bucketClose'
]) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys[id] = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
    b.addEventListener(ev, () => keys[id] = false);
}
// Excavator: looping track links, rotating upper body, 3-joint arm
digger.userData.treads = [];
digger.rotation.order = 'YZX';
const L = 1.3, R = 0.45, LOOP = 4 * L + 2 * Math.PI * R;
const sides = [-1.1, 1.1].map(z => {
  box(digger, 0, 0.5, z, 2.5, 0.45, 0.35, dark);
  const wheels = [-1.3, -0.45, 0.45, 1.3].map(x => {
    const w = add(digger, new THREE.CylinderGeometry(0.38, 0.38, 0.5, 8), wheelMat, x, 0.5, z);
    w.rotation.x = Math.PI / 2;
    return w;
  });
  const links = Array.from({ length: 34 }, () => {
    const l = box(digger, 0, 0, z, 0.2, 0.09, 0.62, dark);
    box(l, 0, 0.07, 0, 0.07, 0.06, 0.62, wheelMat);
    return l;
  });
  return { links, wheels, phase: 0, v: 0 };
});
function roll(side) {
  side.phase += side.v;
  side.wheels.forEach(w => w.rotation.y += side.v / R);
  side.links.forEach((l, i) => {
    let d = ((side.phase + i * LOOP / side.links.length) % LOOP + LOOP) % LOOP;
    let x, y, r;
    if (d < 2 * L) { x = d - L; y = R; r = 0; }
    else if (d < 2 * L + Math.PI * R) {
      const a = (d - 2 * L) / R; x = L + R * Math.sin(a); y = R * Math.cos(a); r = -a;
    } else if (d < 4 * L + Math.PI * R) { x = L - (d - 2 * L - Math.PI * R); y = -R; r = Math.PI; }
    else {
      const a = (d - 4 * L - Math.PI * R) / R; x = -L - R * Math.sin(a); y = -R * Math.cos(a); r = Math.PI - a;
    }
    l.position.x = x; l.position.y = 0.5 + y; l.rotation.z = r;
  });
}
sides.forEach(roll);

const upper = new THREE.Group();
digger.add(upper);
const paintY = new THREE.MeshStandardMaterial({ color: 0xf0a80c, roughness: 0.4, metalness: 0.25 });
const windowMat = new THREE.MeshStandardMaterial({ color: 0x9cc3dd, roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.45 });
// bevelled side profile extruded to a given width
function plate(p, pts, width, m, z = 0) {
  const shape = new THREE.Shape(pts.map(a => new THREE.Vector2(...a)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  return add(p, g.translate(0, 0, -width / 2), m, 0, 0, z);
}
add(upper, new THREE.CylinderGeometry(0.85, 0.85, 0.22, 24), dark, 0, 1.05, 0);
plate(upper, [[-1.4, 1.15], [1.1, 1.15], [1.1, 1.55], [-1.4, 1.55]], 1.9, paintY);
plate(upper, [[-1.4, 1.55], [-0.45, 1.55], [-0.45, 2.15], [-0.7, 2.25], [-1.4, 2.2]], 1.85, paintY);
plate(upper, [[-1.95, 1.2], [-1.4, 1.15], [-1.4, 2.2], [-1.75, 2.15], [-1.95, 1.8]], 1.95, dark);
plate(upper, [[-0.4, 1.55], [1, 1.55], [0.9, 3], [-0.25, 3.05]], 0.75, windowMat, -0.55);
plate(upper, [[-0.35, 3.05], [0.95, 3], [0.95, 3.14], [-0.35, 3.2]], 0.95, paintY, -0.55);
for (const z of [-0.95, -0.15]) {
  for (const [x, lean] of [[-0.35, -0.08], [0.95, 0.07]]) box(upper, x, 2.3, z, 0.08, 1.5, 0.08, dark).rotation.z = lean;
}
box(upper, 0, 1.85, -0.55, 0.35, 0.6, 0.4, dark);                 // seat
box(upper, 0.05, 2.3, -0.55, 0.3, 0.45, 0.35, mat(0x2b5fa8));     // driver
add(upper, new THREE.SphereGeometry(0.17, 12, 8), mat(0xc99470), 0.05, 2.68, -0.55);
add(upper, new THREE.SphereGeometry(0.2, 12, 6, 0, 7, 0, 1.6), mat(0xffffff), 0.05, 2.72, -0.55);
for (let i = 0; i < 6; i++) box(upper, -1.3 + i * 0.13, 1.85, 0.96, 0.05, 0.45, 0.03, dark); // vents
for (const x of [-1.3, -0.5, 0.3]) box(upper, x, 2.45, 0.9, 0.05, 0.5, 0.05, wheelMat);      // handrail
box(upper, -0.5, 2.7, 0.9, 1.65, 0.05, 0.05, wheelMat);
add(upper, new THREE.CylinderGeometry(0.09, 0.11, 0.8, 12), dark, -1.1, 2.6, 0.55);
add(upper, new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a00 }), 0.3, 3.28, -0.55);

const boom = new THREE.Group(), stick = new THREE.Group(), bucket = new THREE.Group();
boom.position.set(0.7, 1.7, 0.4);
stick.position.x = 2.6;
bucket.position.x = 1.8;
upper.add(boom); boom.add(stick); stick.add(bucket);
plate(boom, [[-0.2, -0.22], [0.5, -0.1], [1.35, 0.3], [2.65, -0.12], [2.68, 0.1], [1.4, 0.68], [0.3, 0.3], [-0.15, 0.22]], 0.28, paintY);
plate(stick, [[-0.4, 0.12], [0, -0.22], [1.82, -0.09], [1.85, 0.09], [0.1, 0.25], [-0.35, 0.32]], 0.22, paintY);
const shell = [[-0.05, 0.12], [-0.14, -0.2], [0.05, -0.44], [0.45, -0.5], [0.85, -0.37]];
plate(bucket, [...shell, ...shell.map(([x, y]) => [x * 0.85 + 0.05, y * 0.85 + 0.02]).reverse()], 0.85, dark);
for (const z of [-0.43, 0.43]) plate(bucket, shell, 0.05, dark, z);
for (const z of [-0.3, 0, 0.3]) add(bucket, new THREE.ConeGeometry(0.06, 0.28, 6), wheelMat, 0.95, -0.34, z).rotation.z = -1.35;
for (const [g, x] of [[boom, 0], [stick, 0], [bucket, 0], [boom, 2.6]])
  add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.42, 12), wheelMat, x, 0, 0).rotation.x = Math.PI / 2;
const load = add(bucket, new THREE.DodecahedronGeometry(0.4, 1), wood, 0.33, -0.17, 0);
load.scale.set(1, 0.6, 0.95);

// Hydraulic cylinders follow the joints
const rodGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 8);
const rods = [
  [upper, [1.3, 1.3, 0.4], boom, [1.2, -0.1, 0]],
  [boom, [1, 0.35, 0], stick, [-0.1, 0.25, 0]],
  [stick, [0.4, 0.25, 0], bucket, [0, 0.15, 0]]
].map(r => ({ r, mesh: add(upper, rodGeo, wheelMat, 0, 0, 0) }));
const UP = new THREE.Vector3(0, 1, 0);
function updateRods() {
  digger.updateMatrixWorld(true);
  for (const { r: [a, pa, b, pb], mesh } of rods) {
    const p = upper.worldToLocal(a.localToWorld(new THREE.Vector3(...pa)));
    const d = upper.worldToLocal(b.localToWorld(new THREE.Vector3(...pb))).sub(p);
    mesh.position.copy(p).addScaledVector(d, 0.5);
    mesh.scale.y = d.length();
    mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  }
}
// pose = [boom, stick, bucket]
const angle = [0.6, -1.7, -0.4];
let queue = [];
 
function updateArm() {

  const manual =
    keys.boomUp || keys.boomDown ||
    keys.stickUp || keys.stickDown ||
    keys.bucketOpen || keys.bucketClose;

  if (manual) {
    queue = [];

    if (keys.boomUp) angle[0] += 0.018;
    if (keys.boomDown) angle[0] -= 0.018;

    if (keys.stickUp) angle[1] += 0.018;
    if (keys.stickDown) angle[1] -= 0.018;

    if (keys.bucketOpen) angle[2] += 0.025;
    if (keys.bucketClose) angle[2] -= 0.025;

    angle[0] = THREE.MathUtils.clamp(angle[0], -0.15, 1.15);
    angle[1] = THREE.MathUtils.clamp(angle[1], -2.2, -0.5);
    angle[2] = THREE.MathUtils.clamp(angle[2], -1.8, 0.8);
  }

  [boom, stick, bucket].forEach((g, i) => {
    if (queue.length) {
      angle[i] += Math.max(
        -0.03,
        Math.min(0.03, queue[0][0][i] - angle[i])
      );
    }

    g.rotation.z = angle[i];
  });

  updateRods();

  if (
    queue.length &&
    queue[0][0].every((v, i) => Math.abs(v - angle[i]) < 0.001)
  ) {
    queue.shift()[1]?.();
  }
}

// smooth bowl or mound: strongest in the middle
const soft = (p, r, amount) => around(p, r, i => {
  const k = 1 - Math.hypot(pos.getX(i) - p.x, pos.getZ(i) - p.z) / r;
  setY(i, Math.max(-4, pos.getY(i) + amount * k));
});
let pour = null;
function updatePour() {
  if (!pour) return;
  soft(pour.tip, 2.2, 1 / 45);
  spawn(pour.tip.x, height(pour.tip.x, pour.tip.z) + 1.5, pour.tip.z, 0x6e4a30, -0.05, 0.006);
  if (!--pour.left) { pour = null; progress(); }
}
const tipPoint = () => bucket.localToWorld(new THREE.Vector3(0.95, -0.34, 0));
function fill() {
  if (queue.length || full) return say(full ? 'السطل عامر' : 'تسنى');
  queue = [[[0.15, -1.45, 0.1]], [[0.1, -1.6, -1.8], () => {
    const tip = tipPoint();
    soft(tip, 2.2, -1);
    for (let n = 0; n < 15; n++) spawn(tip.x, height(tip.x, tip.z) + 0.5, tip.z, 0x6e4a30, 0.12, 0.008);
    full = true;
    progress();
  }], [[0.65, -1.7, -1.8]]];
}
function dump() {
  if (queue.length || !full) return say(full ? 'تسنى' : 'السطل خاوي');
  queue = [[[0.7, -1.3, -1.8]], [[0.7, -1.3, 0.4], () => {
    const tip = tipPoint();
    full = false;
    for (let n = 0; n < 20; n++) spawn(tip.x, tip.y - 0.3, tip.z, 0x6e4a30, 0, 0.008);
    if (!trip && Math.hypot(tip.x - truck.position.x, tip.z - truck.position.z) < 2.8) {
      cargo.visible = true;
      if (++filled === 3) trip = 0.001;
      say('تحط فالشاحنة');
    } else {
      pour = { tip, left: 45 };
    }
  }], [[0.6, -1.7, -0.4]]];
}
document.getElementById('fill').addEventListener('pointerdown', fill);
document.getElementById('dump').addEventListener('pointerdown', dump);

const front = (g, d) => ({
  x: g.position.x + Math.cos(g.rotation.y) * d,
  z: g.position.z - Math.sin(g.rotation.y) * d
});
function progress() {
  let all = 0, ok = 0;
  for (let i = 0; i < pos.count; i++)
    if (isRoad(i)) { all++; if (Math.abs(pos.getY(i)) < 0.25) ok++; }
  score.textContent = `الطريق: ${Math.floor(ok / all * 100)}%`;
}
function dumpBlade() {
  if (stored <= 0) return;
  const list = [];
  around(front(dozer, 4.5), 2.5, i => list.push(i));
  list.forEach(i => setY(i, pos.getY(i) + Math.min(2, stored / list.length)));
  stored = 0;
}

document.getElementById('swap').addEventListener('pointerdown', () => {
  if (down) { down = false; dumpBlade(); button.textContent = "⬇"; }
  me = me === dozer ? digger : dozer;
  document.getElementById('controls').hidden = me !== dozer;
  document.getElementById('exc').hidden = me === dozer;
  say(me === dozer ? 'الجرافة' : 'الحفارة');
});
button.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (me === dozer) {
    down = !down;
    if (down) grade = dozer.position.y; else dumpBlade();
    button.textContent = down ? '⬆' : '⬇';
    say(down ? 'الشفرة هابطة: زيد لقدام' : 'الشفرة طالعة');
  }
});

function canMove(x, z) {
  if (Math.abs(x) > 75 || Math.abs(z) > 75) return false;
  const near = (p, d) => Math.hypot(x - p.x, z - p.z) < d &&
    Math.hypot(x - p.x, z - p.z) < Math.hypot(me.position.x - p.x, me.position.z - p.z);
  const other = me === dozer ? digger : dozer;
  return !trees.some(t => near(t, 2)) && !near(other.position, 3.5) && (trip || !near(truck.position, 3.2));
}

const desired = new THREE.Vector3();
let speed = 0, ticks = 0;
function update() {
  const exc = me === digger;
  if (!exc && keys.left) me.rotation.y += 0.03;
  if (!exc && keys.right) me.rotation.y -= 0.03;
  // excavator: one lever per track
  const want = [(keys.lf ? 1 : 0) - (keys.lb ? 1 : 0), (keys.rf ? 1 : 0) - (keys.rb ? 1 : 0)];
  sides.forEach((t, i) => {
    t.v += ((exc ? want[i] * 0.06 : 0) - t.v) * 0.08;
    if (Math.abs(t.v) < 0.002 && !want[i]) t.v = 0;
    roll(t);
  });
  if (exc) {
    me.rotation.y += (sides[1].v - sides[0].v) / 2.2;
    upper.rotation.y += ((keys.sl ? 1 : 0) - (keys.sr ? 1 : 0)) * 0.02;
  }
  updateArm();
  // heavy machine: speeds up and stops gradually
  speed += ((keys.forward ? 0.09 : 0) - (keys.back ? 0.07 : 0) - speed) * 0.05;
  if (exc) speed = (sides[0].v + sides[1].v) / 2;
  const move = Math.abs(speed) > 0.004 ? speed : 0;
  if (move) {
    const next = front(me, move);
    if (down && move > 0) {
      let changed = false;
      for (let i = 0; i < pos.count; i++) {
        const dx = pos.getX(i) - me.position.x, dz = pos.getZ(i) - me.position.z;
        const f = dx * Math.cos(me.rotation.y) - dz * Math.sin(me.rotation.y);
        const s = dx * Math.sin(me.rotation.y) + dz * Math.cos(me.rotation.y);
        if (f < 0 || f > 3.2 || Math.abs(s) > 2) continue;
        const extra = pos.getY(i) - grade;
        const change = extra > 0.02 ? -extra : Math.min(-extra, stored);
        if (Math.abs(change) < 0.02) continue;
        stored -= change;
        setY(i, pos.getY(i) + change);
        changed = true;
      }
      if (changed) {
        progress();
        const t = front(me, 2.7);
        spawn(t.x, me.position.y + 0.4, t.z, 0x6e4a30, 0.1, 0.008);
      }
    }
    if (height(next.x, next.z) - me.position.y > 0.5) say('الطلعة صعيبة: حفر بالشفرة');
    else if (canMove(next.x, next.z)) { me.position.x = next.x; me.position.z = next.z; }
  }
  for (const g of [dozer, digger]) {
    g.position.y = height(g.position.x, g.position.z);
    const f = front(g, 1.4), b = front(g, -1.4);
    g.rotation.z += (Math.atan2(height(f.x, f.z) - height(b.x, b.z), 2.8) - g.rotation.z) * 0.1;
  }
  const turning = exc ? sides[0].v || sides[1].v : keys.left || keys.right;
  if (move || turning) for (const t of me.userData.treads) {
    t.position.x -= move || 0.04;
    if (t.position.x < -1.6) t.position.x += 3.6;
    if (t.position.x > 2) t.position.x -= 3.6;
  }
  const working = move || turning;
  if (++ticks % (working ? 6 : 20) === 0) {
    const e = front(me, 0.5);
    spawn(e.x, me.position.y + 3, e.z, 0x777777, 0.03, 0);
  }
  if (engine) {
    engine.osc.frequency.value += ((working ? 70 : 40) - engine.osc.frequency.value) * 0.05;
    engine.gain.gain.value = document.hidden ? 0 : 0.08;
  }
  updateBits();
  updatePour();
  if (dirty) { geo.computeVertexNormals(); dirty = false; }
  if (settle() && ticks % 20 === 0) progress();
  sun.position.set(me.position.x + 15, me.position.y + 25, me.position.z + 8);
  sun.target.position.copy(me.position);
  blade.position.y = down ? 0.65 : 1.3;
  load.visible = full;
  if (trip) {
    trip += 0.004;
    if (trip >= 1) { trip = filled = 0; cargo.visible = false; }
    else if (trip > 0.5) cargo.visible = false;
  }
  const tz = 9 + Math.sin(trip * Math.PI) * 55;
  truck.position.set(4, height(4, tz), tz);
  truck.rotation.y = trip > 0.5 ? Math.PI / 2 : -Math.PI / 2;

  desired.set(me.position.x - Math.cos(me.rotation.y) * 10, me.position.y + 8,
    me.position.z + Math.sin(me.rotation.y) * 10);
  desired.y = Math.max(desired.y, height(desired.x, desired.z) + 3);
  camera.position.lerp(desired, 0.07);
  camera.lookAt(me.position.x, me.position.y + 1, me.position.z);
}

progress();
say('هبط الشفرة ⬇ ونقّي الطريق');
const clock = new THREE.Clock();
let acc = 0;
renderer.setAnimationLoop(() => {
  acc += Math.min(clock.getDelta(), 0.1);
  while (acc >= 1 / 60) { update(); acc -= 1 / 60; }
  renderer.render(scene, camera);
});
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
