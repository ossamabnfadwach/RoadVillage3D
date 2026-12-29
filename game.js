
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc5dc);
scene.fog = new THREE.Fog(0x9bc5dc, 35, 100);

const camera = new THREE.PerspectiveCamera(
  60, window.innerWidth / window.innerHeight, 0.1, 300
);

camera.position.set(9, 7, 11);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

document.getElementById('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x62604a, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(10, 20, 10);
sun.castShadow = true;
scene.add(sun);

// Ground
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x806342, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Grass area
const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x567b42 })
);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -0.04;
scene.add(grass);

// Excavator
const excavator = new THREE.Group();
scene.add(excavator);

function block(parent, x, y, z, sx, sy, sz, color) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Tracks
block(excavator, 0, 0.35, 0.55, 1.8, 0.5, 0.45, 0x25282a);
block(excavator, 0, 0.35, -0.55, 1.8, 0.5, 0.45, 0x25282a);

// Body
block(excavator, 0, 0.85, 0, 1.3, 0.65, 1.2, 0xe3a521);

// Cabin
block(excavator, -0.2, 1.65, -0.1, 0.85, 1.1, 0.85, 0x263f4b);
block(excavator, -0.2, 1.7, -0.1, 0.7, 0.85, 0.7, 0x75a9bd);

// Arm
const arm = new THREE.Group();
arm.position.set(0.65, 1.2, 0);
excavator.add(arm);

block(arm, 0.55, 0.35, 0, 1.2, 0.18, 0.22, 0xe3a521);
block(arm, 1.15, 0.05, 0, 0.75, 0.16, 0.18, 0xd18b18);

// Bucket
const bucket = block(
  arm, 1.65, -0.22, 0, 0.5, 0.4, 0.5, 0x42484b
);

// Road
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(8, 100),
  new THREE.MeshStandardMaterial({ color: 0x414448 })
);
road.rotation.x = -Math.PI / 2;
road.position.set(7, 0.01, 0);
scene.add(road);

// Rocks
for (let i = 0; i < 30; i++) {
  const rock = new THREE.Mesh(
    new THREE.DodecahedronGeometry(
      0.2 + Math.random() * 0.45
    ),
    new THREE.MeshStandardMaterial({ color: 0x77736b })
  );
  rock.position.set(
    (Math.random() - 0.5) * 22,
    0.25,
    (Math.random() - 0.5) * 22
  );
  rock.castShadow = true;
  scene.add(rock);
}

// Controls
const keys = {};
const controls = ['left', 'right', 'forward', 'back'];

controls.forEach(id => {
  const button = document.getElementById(id);

  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    keys[id] = true;
  });

  button.addEventListener('pointerup', () => keys[id] = false);
  button.addEventListener('pointerleave', () => keys[id] = false);
  button.addEventListener('pointercancel', () => keys[id] = false);
});

// Camera follow
function animate() {
  requestAnimationFrame(animate);

  if (keys.forward) excavator.position.z -= 0.08;
  if (keys.back) excavator.position.z += 0.08;
  if (keys.left) excavator.rotation.y += 0.025;
  if (keys.right) excavator.rotation.y -= 0.025;

  const target = new THREE.Vector3(
    excavator.position.x + 8,
    7,
    excavator.position.z + 10
  );

  camera.position.lerp(target, 0.04);
  camera.lookAt(
    excavator.position.x,
    0.7,
    excavator.position.z
  );

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
