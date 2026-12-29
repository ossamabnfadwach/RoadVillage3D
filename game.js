import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc5df);
scene.fog = new THREE.Fog(0x9fc5df, 65, 180);

const camera = new THREE.PerspectiveCamera(
  60, innerWidth / innerHeight, 0.1, 300
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x62513c, 2));

const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(20, 30, 10);
sun.castShadow = true;
scene.add(sun);

const mat = (color, roughness = 0.9) =>
  new THREE.MeshStandardMaterial({ color, roughness });

const yellow = mat(0xe6a51c);
const dark = mat(0x25282b);
const glass = new THREE.MeshStandardMaterial({
  color: 0x294b5b,
  metalness: 0.25,
  roughness: 0.2
});
const steel = mat(0x555b5e);
const rubber = mat(0x17191b);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(160, 160),
  mat(0x657d43)
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Construction area
const soil = new THREE.Mesh(
  new THREE.PlaneGeometry(45, 45),
  mat(0x96734c)
);
soil.rotation.x = -Math.PI / 2;
soil.position.y = 0.015;
scene.add(soil);

// Road
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(9, 160),
  mat(0x373a3c)
);
road.rotation.x = -Math.PI / 2;
road.position.set(18, 0.03, 0);
scene.add(road);

function box(parent, x, y, z, sx, sy, sz, material) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz), material
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cylinder(parent, x, y, z, radius, length, material) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 16),
    material
  );
  m.position.set(x, y, z);
  m.rotation.x = Math.PI / 2;
  m.castShadow = true;
  parent.add(m);
  return m;
}

// Excavator
const excavator = new THREE.Group();
scene.add(excavator);

// Tracks
for (const z of [-0.85, 0.85]) {
  box(excavator, 0, 0.42, z, 2.5, 0.65, 0.48, rubber);

  for (const x of [-0.85, -0.3, 0.3, 0.85]) {
    cylinder(excavator, x, 0.42, z, 0.27, 0.5, dark);
  }
}

// Upper rotating body
const upper = new THREE.Group();
upper.position.y = 0.75;
excavator.add(upper);

box(upper, 0, 0.15, 0, 1.8, 0.65, 1.6, yellow);

// Engine hood
box(upper, -0.55, 0.62, 0.15, 0.85, 0.55, 1.3, yellow);

// Cabin
box(upper, -0.35, 1.25, -0.35, 0.95, 1.35, 0.95, dark);
box(upper, -0.35, 1.28, -0.35, 0.82, 1.16, 0.83, glass);

// Cabin roof
box(upper, -0.35, 1.96, -0.35, 1.05, 0.14, 1.05, yellow);

// Exhaust
cylinder(upper, -0.8, 1.1, 0.55, 0.09, 0.6, dark);

// Excavator boom
const boom = new THREE.Group();
boom.position.set(0.65, 0.55, 0);
upper.add(boom);

const mainArm = box(
  boom, 0.7, 0.35, 0, 1.5, 0.23, 0.3, yellow
);
mainArm.rotation.z = -0.28;

const secondArm = new THREE.Group();
secondArm.position.set(1.35, 0.12, 0);
boom.add(secondArm);

const stick = box(
  secondArm, 0.42, -0.25, 0, 0.95, 0.17, 0.23, yellow
);
stick.rotation.z = 0.5;

// Bucket
const bucket = new THREE.Group();
bucket.position.set(0.85, -0.48, 0);
secondArm.add(bucket);

box(bucket, 0.1, 0, 0, 0.48, 0.32, 0.5, steel);

for (let i = 0; i < 3; i++) {
  box(bucket, 0.33, -0.17, -0.18 + i * 0.18,
    0.25, 0.1, 0.09, steel);
}

// Rocks with collision
const obstacles = [];

for (let i = 0; i < 35; i++) {
  const radius = 0.35 + Math.random() * 0.7;

  const x = (Math.random() - 0.5) * 32;
  const z = (Math.random() - 0.5) * 32;

  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(radius, 1),
    mat(0x77736c)
  );

  rock.position.set(x, radius * 0.65, z);
  rock.scale.set(1.2, 0.8, 1);
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);

  obstacles.push({ x, z, radius });
}

// Touch controls
const keys = {};

for (const id of ['left', 'right', 'forward', 'back']) {
  const button = document.getElementById(id);

  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    keys[id] = true;
  });

  button.addEventListener('pointerup', () => keys[id] = false);
  button.addEventListener('pointercancel', () => keys[id] = false);
  button.addEventListener('pointerleave', () => keys[id] = false);
}

// Movement
const status = document.getElementById('status');

function canMove(x, z) {
  if (Math.abs(x) > 75 || Math.abs(z) > 75) return false;

  for (const obstacle of obstacles) {
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;

    if (Math.hypot(dx, dz) < obstacle.radius + 1.4) {
      status.textContent = 'Obstacle detected!';
      return false;
    }
  }

  status.textContent = 'Construction Site';
  return true;
}

// Camera
const desiredCamera = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const turn = 0.035;
  const speed = 0.11;

  if (keys.left) excavator.rotation.y += turn;
  if (keys.right) excavator.rotation.y -= turn;

  let movement = 0;

  if (keys.forward) movement = -speed;
  if (keys.back) movement = speed;

  if (movement !== 0) {
    const angle = excavator.rotation.y;

    const nextX = excavator.position.x +
      Math.sin(angle) * movement;

    const nextZ = excavator.position.z -
      Math.cos(angle) * movement;

    if (canMove(nextX, nextZ)) {
      excavator.position.x = nextX;
      excavator.position.z = nextZ;
    }
  }

  // Camera follows excavator direction
  const angle = excavator.rotation.y;

  desiredCamera.set(
    excavator.position.x + Math.sin(angle) * 9 + Math.cos(angle) * 5,
    7,
    excavator.position.z - Math.cos(angle) * 9 + Math.sin(angle) * 5
  );

  camera.position.lerp(desiredCamera, 0.06);
  camera.lookAt(
    excavator.position.x,
    0.8,
    excavator.position.z
  );

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

animate();
