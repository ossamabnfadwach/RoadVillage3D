import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc5df);
scene.fog = new THREE.Fog(0x9fc5df, 65, 180);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 300);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
document.getElementById('game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff, 0x62513c, 2));
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(20, 30, 10);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40 });
scene.add(sun);

const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
const yellow = mat(0xe6a51c), dark = mat(0x25282b), glass = mat(0x294b5b),
  steel = mat(0x555b5e), rockMat = mat(0x77736c), dirt = mat(0x6b4a2b), red = mat(0xb8432f);

function add(parent, geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (p, x, y, z, sx, sy, sz, m) => add(p, new THREE.BoxGeometry(sx, sy, sz), m, x, y, z);
function wheel(p, x, y, z, r, m) {
  add(p, new THREE.CylinderGeometry(r, r, 0.5, 14), m, x, y, z).rotation.x = Math.PI / 2;
}
function flat(w, h, color, x, y, z) {
  const m = add(scene, new THREE.PlaneGeometry(w, h), mat(color), x, y, z);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
}
flat(160, 160, 0x657d43, 0, 0, 0);
flat(45, 45, 0x96734c, 0, 0.015, 0);
flat(9, 160, 0x373a3c, 18, 0.03, 0);

// Excavator (front = +x)
const excavator = new THREE.Group();
scene.add(excavator);
for (const z of [-0.85, 0.85]) {
  box(excavator, 0, 0.42, z, 2.5, 0.65, 0.48, dark);
  for (const x of [-0.85, -0.3, 0.3, 0.85]) wheel(excavator, x, 0.42, z, 0.27, steel);
}
box(excavator, 0, 0.9, 0, 1.8, 0.65, 1.6, yellow);
box(excavator, -0.35, 1.9, -0.35, 0.9, 1.3, 0.9, glass);
box(excavator, -0.35, 2.62, -0.35, 1.05, 0.14, 1.05, yellow);
const boom = new THREE.Group();
boom.position.set(0.65, 1.3, 0.25);
excavator.add(boom);
box(boom, 0.7, 0.3, 0, 1.6, 0.23, 0.3, yellow).rotation.z = -0.28;
box(boom, 1.75, -0.2, 0, 1, 0.18, 0.23, yellow).rotation.z = -0.6;
const bucket = new THREE.Group();
bucket.position.set(2.25, -0.65, 0);
boom.add(bucket);
box(bucket, 0, 0, 0, 0.6, 0.35, 0.65, steel);

// Rocks on the road
const rocks = [];
const TOTAL = 20;
for (let i = 0; i < TOTAL; i++) {
  const r = 0.35 + Math.random() * 0.45;
  const mesh = add(scene, new THREE.DodecahedronGeometry(r), rockMat,
    14.5 + Math.random() * 7, r * 0.7, -30 + i * 3 + Math.random());
  rocks.push({ mesh, r });
}

// Trucks: one waits each side and drives away when full
function makeTruck(z, dir) {
  const g = new THREE.Group();
  g.position.set(9.5, 0, z);
  g.rotation.y = -dir * Math.PI / 2;
  scene.add(g);
  box(g, 1.6, 1.3, 0, 1.1, 1.4, 1.7, red);
  box(g, -0.4, 0.75, 0, 3, 0.25, 1.8, dark);
  for (const s of [-0.85, 0.85]) box(g, -0.6, 1.2, s, 2.4, 0.7, 0.12, yellow);
  box(g, -1.8, 1.2, 0, 0.12, 0.7, 1.8, yellow);
  for (const x of [-1.4, -0.3, 1.6]) for (const s of [-0.9, 0.9]) wheel(g, x, 0.45, s, 0.45, dark);
  return { g, home: z, dir, load: [], state: 'wait' };
}
const trucks = [makeTruck(-8, -1), makeTruck(8, 1)];

const keys = {};
for (const id of ['left', 'right', 'forward', 'back']) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys[id] = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
    b.addEventListener(ev, () => keys[id] = false);
}

const status = document.getElementById('status');
const score = document.getElementById('score');
let carry = null, digTime = 0, cleared = 0;
const say = t => status.textContent = t;
const showScore = () => score.textContent = `الحجر: ${cleared}/${TOTAL}`;
showScore();
say('قرّب من الحجر وورّك ⛏');

const heading = () => new THREE.Vector3(Math.cos(excavator.rotation.y), 0, -Math.sin(excavator.rotation.y));
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function act() {
  const tip = excavator.position.clone().addScaledVector(heading(), 3);
  if (carry) {
    const t = trucks.find(t => t.state === 'wait' && near(tip, t.g.position) < 2.8);
    if (!t) return say('ديها للشاحنة');
    bucket.remove(carry.mesh);
    t.g.add(carry.mesh);
    carry.mesh.position.set(-1.3 + t.load.length * 0.7, 1.3, 0);
    t.load.push(carry);
    carry = null;
    if (t.load.length >= 3) t.state = 'go';
    return say(t.state === 'go' ? 'الشاحنة عمرات!' : 'تحطات فالشاحنة');
  }
  const i = rocks.findIndex(o => near(tip, o.mesh.position) < o.r + 1.3);
  if (i >= 0) {
    carry = rocks.splice(i, 1)[0];
    carry.isRock = true;
  } else {
    if (Math.abs(tip.x - 18) < 4.5) return say('قرّب من الحجر');
    add(scene, new THREE.CircleGeometry(0.9, 16), dirt, tip.x, 0.04, tip.z).rotation.x = -Math.PI / 2;
    carry = { mesh: new THREE.Mesh(new THREE.DodecahedronGeometry(0.4), dirt), isRock: false };
  }
  bucket.add(carry.mesh);
  carry.mesh.position.set(0, 0.35, 0);
  say('ديها للشاحنة');
}
document.getElementById('dig').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (digTime > 0) return;
  digTime = 1;
  setTimeout(act, 250);
});

function updateTruck(t) {
  const p = t.g.position;
  if (t.state === 'wait') return;
  const goal = t.state === 'go' ? t.home + t.dir * 55 : t.home;
  const step = Math.sign(goal - p.z) * Math.min(0.15, Math.abs(goal - p.z));
  // stop if the excavator is in the way
  const ahead = { x: p.x, z: p.z + Math.sign(step) * 2 };
  if (near(excavator.position, ahead) < 2.8) return;
  p.z += step;
  if (Math.abs(goal - p.z) > 0.01) return;
  if (t.state === 'go') {
    for (const item of t.load) {
      t.g.remove(item.mesh);
      if (item.isRock) cleared++;
    }
    t.load = [];
    showScore();
    if (cleared === TOTAL) say('مبروك! الطريق تنقات 🎉');
    t.state = 'back';
    t.g.rotation.y += Math.PI;
  } else {
    t.state = 'wait';
    t.g.rotation.y -= Math.PI;
  }
}

function canMove(x, z) {
  if (Math.abs(x) > 75 || Math.abs(z) > 75) return false;
  const next = { x, z }, now = excavator.position;
  const blocks = [...rocks.map(o => [o.mesh.position, o.r + 1.3]), ...trucks.map(t => [t.g.position, 3])];
  // moving away from something close is always allowed
  return blocks.every(([p, d]) => near(next, p) >= d || near(next, p) > near(now, p));
}

const desired = new THREE.Vector3();
const clock = new THREE.Clock();
let acc = 0;

function update() {
  if (keys.left) excavator.rotation.y += 0.035;
  if (keys.right) excavator.rotation.y -= 0.035;
  const move = (keys.forward ? 0.11 : 0) - (keys.back ? 0.11 : 0);
  if (move) {
    const next = excavator.position.clone().addScaledVector(heading(), move);
    if (canMove(next.x, next.z)) excavator.position.copy(next);
  }
  digTime = Math.max(0, digTime - 0.03);
  boom.rotation.z = -Math.sin(digTime * Math.PI) * 0.3;
  trucks.forEach(updateTruck);
  const h = heading();
  desired.copy(excavator.position).addScaledVector(h, -9);
  desired.x += h.z * 4;
  desired.z -= h.x * 4;
  desired.y = 7;
  camera.position.lerp(desired, 0.06);
  camera.lookAt(excavator.position.x, 0.8, excavator.position.z);
}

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
