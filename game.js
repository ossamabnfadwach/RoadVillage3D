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
scene.add(sun);

const mat = color => new THREE.MeshStandardMaterial({ color, flatShading: true });
const teal = mat(0x17a08c), yellow = mat(0xe6a51c), dark = mat(0x25282b),
  glass = mat(0x6d93b0), red = mat(0xb8432f), wood = mat(0x6b4a2b), leaf = mat(0x2f5d3a);
function add(p, geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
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
function paint(i) {
  const road = isRoad(i), y = pos.getY(i);
  if (road && Math.abs(y) < 0.25) c.set(0x45484b);
  else if (road) c.set(0xc09a5b);
  else if (dug[i]) c.set(0x6e4a30);
  else c.set(y > 5 ? 0x8a8f4a : 0x7f9440);
  c.multiplyScalar(0.9 + ((i * 37) % 17) / 85);
  colors.setXYZ(i, c.r, c.g, c.b);
}
for (let i = 0; i < pos.count; i++) paint(i);
add(scene, geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true }), 0, 0, 0)
  .frustumCulled = false;

function height(x, z) {
  const fx = Math.min(SEG - 0.001, Math.max(0, (x + SIZE / 2) / STEP));
  const fz = Math.min(SEG - 0.001, Math.max(0, (z + SIZE / 2) / STEP));
  const ix = Math.floor(fx), iz = Math.floor(fz), a = fx - ix, b = fz - iz;
  const h = (i, j) => pos.getY(j * N + i);
  return (h(ix, iz) * (1 - a) + h(ix + 1, iz) * a) * (1 - b) +
    (h(ix, iz + 1) * (1 - a) + h(ix + 1, iz + 1) * a) * b;
}
function setY(i, y) {
  pos.setY(i, y);
  dug[i] = 1;
  paint(i);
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

function tracks(g) {
  for (const s of [-1.1, 1.1]) box(g, 0, 0.45, s, 3.2, 0.8, 0.55, dark);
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
// Excavator
const digger = new THREE.Group();
tracks(digger);
box(digger, -0.2, 1.2, 0, 2, 0.7, 1.7, yellow);
cab(digger, yellow);
const arm = new THREE.Group();
arm.position.set(0.7, 1.6, 0.5);
box(arm, 1, 0.3, 0, 2.2, 0.25, 0.3, yellow).rotation.z = 0.25;
box(arm, 2.2, -0.2, 0, 0.25, 1.7, 0.25, yellow);
const load = box(arm, 2.3, -1.2, 0, 0.8, 0.5, 0.8, dark);
digger.add(arm);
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
for (const id of ['left', 'right', 'forward', 'back']) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys[id] = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'])
    b.addEventListener(ev, () => keys[id] = false);
}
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
  if (down) { down = false; dumpBlade(); }
  me = me === dozer ? digger : dozer;
  button.textContent = me === dozer ? '⬇' : '⛏';
  say(me === dozer ? 'الجرافة' : 'الحفارة');
});
button.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (me === dozer) {
    down = !down;
    if (down) grade = dozer.position.y; else dumpBlade();
    button.textContent = down ? '⬆' : '⬇';
    say(down ? 'الشفرة هابطة: زيد لقدام' : 'الشفرة طالعة');
  } else {
    const tip = front(digger, 3.2);
    const toTruck = Math.hypot(tip.x - truck.position.x, tip.z - truck.position.z) < 3.5 && !trip;
    if (!full) {
      around(tip, 1.8, i => setY(i, Math.max(-4, pos.getY(i) - 0.6)));
      full = true;
      say('خوي فالشاحنة ولا فالأرض');
    } else {
      if (toTruck) {
        cargo.visible = true;
        if (++filled === 3) trip = 0.001;
      } else around(tip, 1.8, i => setY(i, pos.getY(i) + 0.6));
      full = false;
    }
    progress();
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
function update() {
  if (keys.left) me.rotation.y += 0.03;
  if (keys.right) me.rotation.y -= 0.03;
  const move = (keys.forward ? 0.09 : 0) - (keys.back ? 0.09 : 0);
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
      if (changed) progress();
    }
    if (height(next.x, next.z) - me.position.y > 0.5) say('الطلعة صعيبة: حفر بالشفرة');
    else if (canMove(next.x, next.z)) { me.position.x = next.x; me.position.z = next.z; }
  }
  for (const g of [dozer, digger]) g.position.y = height(g.position.x, g.position.z);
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
