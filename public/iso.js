import * as THREE from '/vendor/three/three.module.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a08);
scene.fog = new THREE.Fog(0x0b0a08, 28, 62);

const viewSize = 15;
let zoom = 1;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
camera.position.set(16, 17, 21);
camera.lookAt(0, 1.5, 0);

const hemi = new THREE.HemisphereLight(0x9fb4d0, 0x2a1c10, 1.5);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a0, 3.2);
sun.position.set(-10, 16, -8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 16;
sun.shadow.camera.bottom = -16;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 50;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x6688bb, 0.7);
fill.position.set(10, 8, 12);
scene.add(fill);

const M = {
  ground: new THREE.MeshStandardMaterial({ color: 0x2b2115, roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 0.95 }),
  darkStone: new THREE.MeshStandardMaterial({ color: 0x33291d, roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a4024, roughness: 0.9 }),
  roof: new THREE.MeshStandardMaterial({ color: 0x6b2e24, roughness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd6a64a, roughness: 0.45, metalness: 0.35 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8c3b2e, roughness: 0.9 }),
  banner: new THREE.MeshStandardMaterial({ color: 0x9c2f24, roughness: 1, side: THREE.DoubleSide }),
  steel: new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.5, metalness: 0.5 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xc79a6b, roughness: 1 }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })
};

const city = new THREE.Group();
scene.add(city);

function box(w, h, d, mat, x, y, z, cast = true, receive = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = receive;
  city.add(m);
  return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  city.add(m); return m;
}
function cone(r, h, mat, x, y, z, seg = 4) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; city.add(m); return m;
}
function label(text, x, y, z, color = '#f2b84b', scale = 4.2) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,7,5,.72)';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#7a5a2e'; g.lineWidth = 3; g.strokeRect(2, 2, c.width - 4, c.height - 4);
  g.font = 'bold 38px "Microsoft YaHei", system-ui';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.position.set(x, y, z);
  sp.scale.set(scale, scale * 96 / 512, 1);
  city.add(sp);
  return sp;
}

// 地面
const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, 22), M.ground);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
city.add(ground);
const grid = new THREE.GridHelper(26, 26, 0x3a2c1a, 0x241d13);
grid.position.y = 0.01;
grid.material.opacity = 0.35; grid.material.transparent = true;
city.add(grid);

// 主街
box(2.4, 0.08, 14, M.darkStone, 0, 0.05, 2);
box(16, 0.08, 2.2, M.darkStone, 0, 0.05, 2.5);

// 北门与城墙
box(2.4, 4.2, 2.4, M.stone, 0, 2.1, -7.4);
box(4.4, 1.0, 3.2, M.darkStone, 0, 5.0, -7.4);
cone(3.6, 1.6, M.roof, 0, 6.2, -7.4, 4).rotation.y = Math.PI / 4;
box(2.7, 3.2, 0.5, M.wood, 0, 1.7, -6.15);
box(1.4, 2.2, 0.2, M.red, 0, 1.2, -5.88);
label('镇国门', 0, 4.2, -5.7, '#ffd77a', 3.0);

for (const s of [-1, 1]) {
  box(9, 3.2, 1.2, M.stone, s * 8.2, 1.6, -8.2);
  for (let i = 0; i < 4; i++) box(1.2, 0.8, 1.2, M.darkStone, s * (4.4 + i * 2.1), 3.2, -8.2);
  box(1.0, 1.5, 3.2, M.banner, s * 10.2, 2.4, -7.0);
}

// 中央神坛
box(3.4, 0.4, 3.0, M.stone, 0, 0.2, 0);
box(2.8, 0.4, 2.4, M.darkStone, 0, 0.6, 0);
cyl(0.9, 1.1, 1.2, M.gold, 0, 1.4, 0, 8);
const lion = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), M.gold);
lion.position.set(0, 2.4, 0); lion.castShadow = true; city.add(lion);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), M.gold);
head.position.set(0, 3.05, -0.35); head.castShadow = true; city.add(head);
label('镇国神坛', 0, 4.1, 0, '#ffd77a', 3.2);

// 四座院落
const rooms = [
  { x: -6.6, z: -4.6, name: '练功房 1' },
  { x: 6.6, z: -4.6, name: '练功房 2' },
  { x: -6.6, z: 5.4, name: '练功房 3' },
  { x: 6.6, z: 5.4, name: '练功房 4' }
];

function courtyard(r, idx) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.18, 3.6), M.stone);
  floor.position.set(r.x, 0.09, r.z); floor.receiveShadow = true; g.add(floor);

  const wallH = 0.72, t = 0.22;
  for (const s of [-1, 1]) {
    const sideX = new THREE.Mesh(new THREE.BoxGeometry(t, wallH, 3.6), M.wood);
    sideX.position.set(r.x + s * 2.35, 0.45, r.z); sideX.castShadow = true; g.add(sideX);
    const sideZ = new THREE.Mesh(new THREE.BoxGeometry(4.8, wallH, t), M.wood);
    sideZ.position.set(r.x, 0.45, r.z + s * 1.75); sideZ.castShadow = true; g.add(sideZ);
  }
  // 入口留空：靠中央一边的门柱
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.7, 0.32), M.wood);
    post.position.set(r.x + s * 1.1, 0.9, r.z + (r.z < 0 ? 1.85 : -1.85));
    post.castShadow = true; g.add(post);
  }
  // 房旗
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.0, 6), M.wood);
  pole.position.set(r.x + 2.0, 1.5, r.z - 1.5); g.add(pole);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), M.banner);
  banner.position.set(r.x + 1.45, 2.45, r.z - 1.5); banner.rotation.y = Math.PI / 2; g.add(banner);

  // 木人桩
  for (let i = 0; i < 3; i++) {
    const tx = r.x - 1.25 + i * 1.25;
    const tz = r.z + 0.3;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.5, 6), M.wood);
    post.position.set(tx, 0.85, tz); post.castShadow = true; g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), M.wood);
    arm.position.set(tx, 1.3, tz); arm.castShadow = true; g.add(arm);
    const target = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10), M.red);
    target.rotation.x = Math.PI / 2; target.position.set(tx, 1.0, tz + 0.12); g.add(target);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  city.add(g);
  label(r.name, r.x, 3.1, r.z, '#d8c49a', 2.4);
}
rooms.forEach(courtyard);

// 玩家将领
const TEAM = [0xb8452f, 0x367d75, 0xbc8c38, 0x595e9c];
function soldier(x, z, color, scale = 1, boss = false) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.3 * scale, 0.8 * scale, 7), bodyMat);
  body.position.y = 0.55 * scale; body.castShadow = true; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * scale, 8, 7), M.skin);
  head.position.y = 1.08 * scale; head.castShadow = true; g.add(head);
  const helmet = new THREE.Mesh(new THREE.ConeGeometry(0.27 * scale, 0.36 * scale, 7), M.darkStone);
  helmet.position.y = 1.28 * scale; helmet.castShadow = true; g.add(helmet);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.55 * scale, 0.8 * scale), bodyMat);
  cape.position.set(0, 0.65 * scale, 0.27 * scale); cape.rotation.y = Math.PI; g.add(cape);
  const sword = new THREE.Mesh(new THREE.BoxGeometry(0.06 * scale, 0.9 * scale, 0.06 * scale), M.steel);
  sword.position.set(0.36 * scale, 0.45 * scale, 0.1); sword.rotation.z = -0.35; sword.castShadow = true; g.add(sword);
  if (boss) {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.8 * scale, 1.4 * scale), M.banner);
    banner.position.set(-0.6 * scale, 1.0 * scale, 0); g.add(banner);
  }
  g.position.set(x, 0, z);
  g.userData.baseY = 0;
  g.userData.phase = Math.random() * Math.PI * 2;
  city.add(g);
  return g;
}

const players = [
  soldier(-1.5, 2.4, TEAM[0], 1.0),
  soldier(1.5, 2.4, TEAM[1], 1.0),
  soldier(-1.5, 3.6, TEAM[2], 1.0),
  soldier(1.5, 3.6, TEAM[3], 1.0)
];
label('玩家 1', -1.5, 2.2, 2.4, '#ffd77a', 1.6);
label('玩家 2', 1.5, 2.2, 2.4, '#9fd8ff', 1.6);

// 入关敌军
const enemies = [];
for (let i = 0; i < 16; i++) {
  const x = -5 + (i % 8) * 1.4;
  const z = -9.6 - Math.floor(i / 8) * 1.2;
  enemies.push(soldier(x, z, 0x5e7180, 0.9));
}
const boss = soldier(0, -8.6, 0x8c2b1e, 1.7, true);
label('关隘大将', 0, 4.4, -8.6, '#ff9a7a', 2.6);

// 灯火
function torch(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), M.wood);
  pole.position.set(x, 1.2, z); city.add(pole);
  const flame = new THREE.PointLight(0xff8a3d, 2.2, 7, 2);
  flame.position.set(x, 2.5, z); city.add(flame);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb15c }));
  bulb.position.copy(flame.position); city.add(bulb);
}
torch(-2.6, -5.8); torch(2.6, -5.8); torch(-2.6, 4.8); torch(2.6, 4.8);

// 相机控制
const target = new THREE.Vector3(0, 1.2, 0);
let theta = 0.78, phi = 0.92, radius = 30;
let dragging = false, lastX = 0, lastY = 0;

function updateCamera() {
  camera.position.set(
    target.x + radius * Math.sin(phi) * Math.cos(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * Math.sin(phi) * Math.sin(theta)
  );
  camera.lookAt(target);
  const aspect = window.innerWidth / window.innerHeight;
  const v = viewSize / zoom;
  camera.left = -v * aspect / 2;
  camera.right = v * aspect / 2;
  camera.top = v / 2;
  camera.bottom = -v / 2;
  camera.updateProjectionMatrix();
}

renderer.domElement.addEventListener('pointerdown', e => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (!dragging) return;
  theta -= (e.clientX - lastX) * 0.006;
  phi = Math.max(0.35, Math.min(1.35, phi - (e.clientY - lastY) * 0.005));
  lastX = e.clientX; lastY = e.clientY;
  updateCamera();
});
renderer.domElement.addEventListener('pointerup', e => { dragging = false; });
renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  zoom = Math.max(0.65, Math.min(2.2, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
  updateCamera();
}, { passive: false });

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCamera();
}
window.addEventListener('resize', resize);
updateCamera();

const clock = new THREE.Clock();
function animate() {
  const t = clock.getElapsedTime();
  for (const p of players) {
    p.position.y = Math.sin(t * 2.2 + p.userData.phase) * 0.035;
  }
  for (const e of enemies) {
    e.position.y = Math.sin(t * 2.0 + e.userData.phase) * 0.03;
  }
  boss.position.y = Math.sin(t * 1.6) * 0.04;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
