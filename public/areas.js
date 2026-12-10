import * as THREE from '/vendor/three/three.module.js';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '/vendor/three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from '/vendor/three/addons/utils/SkeletonUtils.js';
import { TRAINING_ROOMS, BOSS_ROOMS } from '/scene-config.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x93a9b8);
scene.fog = new THREE.Fog(0x93a9b8, 20, 55);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
let view = 12;
const target = new THREE.Vector3(0, 1.2, 0);
let theta = 1.24, phi = 0.94, radius = 24, zoom = 1;

function updateCamera() {
  camera.position.set(
    target.x + radius * Math.sin(phi) * Math.cos(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * Math.sin(phi) * Math.sin(theta)
  );
  camera.lookAt(target);
  const aspect = innerWidth / innerHeight;
  const v = view / zoom;
  camera.left = -v * aspect / 2; camera.right = v * aspect / 2;
  camera.top = v / 2; camera.bottom = -v / 2;
  camera.updateProjectionMatrix();
}
updateCamera();

scene.add(new THREE.HemisphereLight(0xc6dced, 0x6b5a42, 2.4));
const sun = new THREE.DirectionalLight(0xffefd2, 4.8);
sun.position.set(-7, 14, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 45 });
sun.shadow.bias = -0.0007;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x94aecb, 1.1);
rim.position.set(8, 6, -8);
scene.add(rim);

const M = {
  ground: new THREE.MeshStandardMaterial({ color: 0x887458, roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x786750, roughness: 0.97 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3a3025, roughness: 1 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd8a53c, metalness: 0.55, roughness: 0.35 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x4a321c, roughness: 0.95 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xb98a62, roughness: 1 }),
  cloth1: new THREE.MeshStandardMaterial({ color: 0x3f5660, roughness: 0.9 }),
  cloth2: new THREE.MeshStandardMaterial({ color: 0x4a3a50, roughness: 0.9 })
};

// War3 Reforged 风格：写实低模 + PBR 贴图
const texLoader = new THREE.TextureLoader();
function pbr(folder, repeatX, repeatY, tint = 0xffffff, normalScale = 0.7) {
  const base = `/assets/textures/${folder}/`;
  const map = texLoader.load(base + 'Color.jpg');
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  const normal = texLoader.load(base + 'NormalGL.jpg');
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(repeatX, repeatY);
  const rough = texLoader.load(base + 'Roughness.jpg');
  rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
  rough.repeat.set(repeatX, repeatY);
  return new THREE.MeshStandardMaterial({
    map, normalMap: normal, roughnessMap: rough,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    color: tint, roughness: 1, metalness: 0
  });
}
M.stone = pbr('stone', 2.2, 2.2, 0xb7aa94);
M.wood = pbr('wood', 2.4, 1.2, 0xc2a379);
M.sand = pbr('sand', 3.2, 2.4, 0xd3bd95, 0.55);
M.roof = pbr('roof', 4, 1.5, 0x9a948a);
M.ground = M.stone;

function mesh(geo, mat, x, y, z, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function label(text, x, y, z, color = '#e6c579', scale = 2.2) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,7,4,.84)'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#8b6a35'; g.lineWidth = 3; g.strokeRect(3, 3, 506, 90);
  g.fillStyle = color; g.font = 'bold 40px "Microsoft YaHei",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  s.position.set(x, y, z); s.scale.set(scale, scale * 96 / 512, 1); s.renderOrder = 20;
  return s;
}
function floor(g, w, d, y = 0.05) {
  const f = mesh(new THREE.BoxGeometry(w, 0.12, d), M.ground, 0, y, 0, g);
  f.receiveShadow = true;
}
function wall(g, x, z, w, h = 1.2, d = 0.35, rot = 0) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), M.stone, x, h / 2, z, g);
  m.rotation.y = rot;
  return m;
}
function brazier(g, x, z) {
  mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.5, 8), M.wood, x, 0.75, z, g);
  mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.22, 10), M.dark, x, 1.55, z, g);
  const light = new THREE.PointLight(0xff8b3d, 0.8, 7, 2);
  light.position.set(x, 1.9, z); g.add(light);
}
function npc(g, x, z, name, cloth, role = 'clerk') {
  const p = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.2, 0.36, 1.05, 8), cloth, 0, 0.62, 0, p);
  mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.08, 8), M.dark, 0, 1.13, 0, p);
  const head = mesh(new THREE.SphereGeometry(0.16, 10, 8), M.skin, 0, 1.25, 0, p);
  mesh(new THREE.ConeGeometry(0.2, 0.18, 8), M.dark, 0, 1.43, 0, p);
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.55, 6), cloth, s * 0.22, 0.82, 0.06, p);
    arm.rotation.z = s * 0.35;
    mesh(new THREE.SphereGeometry(0.06, 7, 6), M.skin, s * 0.34, 0.57, 0.12, p);
  }
  if (role === 'clerk') {
    const book = mesh(new THREE.BoxGeometry(0.32, 0.05, 0.24), new THREE.MeshStandardMaterial({ color: 0x8b6b3e, roughness: 0.9 }), 0, 0.88, 0.24, p);
    book.rotation.x = -0.2;
  } else {
    const cup = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), M.gold, 0.24, 0.74, 0.2, p);
  }
  p.position.set(x, 0.16, z); g.add(p);
  const l = label(name, x, 1.95, z, '#e6c579', 1.5); g.add(l);
  return p;
}
function goldPile(g, x, z) {
  for (let i = 0; i < 22; i++) {
    mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 12), M.gold,
      x + (Math.random() - 0.5) * 1.3, 0.18 + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.9, g);
  }
  const l = label('饷银包', x, 1.45, z, '#ffd77a', 1.5); g.add(l);
}
function dummy(g, x, z) {
  const p = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.4, 7), M.wood, 0, 0.75, 0, p);
  mesh(new THREE.BoxGeometry(1.1, 0.11, 0.11), M.wood, 0, 1.18, 0, p);
  mesh(new THREE.CylinderGeometry(0.16, 0.05, 0.42, 7), new THREE.MeshStandardMaterial({ color: 0xb9a16b, roughness: 1 }), 0, 1.42, 0, p);
  p.position.set(x, 0.12, z); g.add(p);
}
function sandFloor(g) {
  const f = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 7.9), M.sand);
  f.rotation.x = -Math.PI / 2; f.position.y = 0.13; f.receiveShadow = true; g.add(f);
}
function lantern(g, x, z) {
  mesh(new THREE.CylinderGeometry(0.045, 0.06, 2.2, 6), M.wood, x, 1.1, z, g);
  for (let i = 0; i < 3; i++) {
    mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xd64a2e, transparent: true, opacity: 0.9 }), x, 2.15 + i * 0.2, z, g);
  }
  const light = new THREE.PointLight(0xff8b45, 1.6, 7, 2);
  light.position.set(x, 2.35, z); g.add(light);
}
function weaponRack(g, x, z, rot = 0) {
  const p = new THREE.Group();
  mesh(new THREE.BoxGeometry(1.7, 0.14, 0.3), M.wood, 0, 0.08, 0, p);
  for (const sx of [-0.7, 0, 0.7]) {
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.9, 6), M.wood, sx, 0.95, 0, p);
    pole.rotation.z = sx * 0.1;
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x9c9a90, metalness: 0.5, roughness: 0.4 }), sx - sx * 0.2, 1.92, 0, p);
    tip.rotation.z = sx * 0.1;
  }
  p.position.set(x, 0.16, z); p.rotation.y = rot; g.add(p);
}
function propCrate(g, x, z, s = 1) {
  mesh(new THREE.BoxGeometry(0.75 * s, 0.62 * s, 0.75 * s), new THREE.MeshStandardMaterial({ color: 0x5f4527, roughness: 0.95 }), x, 0.31 * s + 0.16, z, g);
  mesh(new THREE.BoxGeometry(0.78 * s, 0.05, 0.78 * s), M.dark, x, 0.6 * s + 0.16, z, g);
}
function table(g, x, z, w = 1.35, d = 0.7) {
  mesh(new THREE.BoxGeometry(w, 0.08, d), new THREE.MeshStandardMaterial({ color: 0x79552e, roughness: 0.9 }), x, 0.72, z, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.62, 6), M.wood, x + sx * (w / 2 - 0.1), 0.31, z + sz * (d / 2 - 0.1), g);
  }
}
function fenceLine(g, x, z, length = 8, rot = 0) {
  const p = new THREE.Group();
  for (let i = -length / 2; i <= length / 2 + 0.01; i += 1.2) {
    mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), M.wood, i, 0.5, 0, p);
  }
  for (const y of [0.38, 0.78]) {
    mesh(new THREE.BoxGeometry(length, 0.08, 0.08), M.wood, 0, y, 0, p);
  }
  p.position.set(x, 0.16, z); p.rotation.y = rot; g.add(p);
}

const areas = {
  training: new THREE.Group(),
  city: new THREE.Group(),
  boss: new THREE.Group()
};
for (const g of Object.values(areas)) { g.visible = false; scene.add(g); }

// 练功房：校场内景
{
  const g = areas.training;
  floor(g, 11, 8.5);
  sandFloor(g);
  // 石砖包边
  for (const [x, z, w, d] of [[0, -4.05, 11, 0.35], [0, 4.05, 11, 0.35], [-5.3, 0, 0.35, 8.1], [5.3, 0, 0.35, 8.1]]) {
    mesh(new THREE.BoxGeometry(w, 0.1, d), M.stone, x, 0.18, z, g);
  }
  // 后墙 / 屋檐 / 牌匾
  wall(g, 0, -4.1, 11, 1.5);
  mesh(new THREE.BoxGeometry(11.4, 0.24, 1.2), M.roof, 0, 1.58, -4.15, g);
  for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 7), M.wood, x, 0.78, -3.95, g);
  }
  mesh(new THREE.BoxGeometry(3.2, 0.55, 0.14), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.9 }), 0, 1.9, -3.9, g);
  g.add(label('镇武馆', 0, 2.45, -3.9, '#e8c77d', 2.0));
  // 侧墙木栅栏
  fenceLine(g, -5.35, 0, 8.2, Math.PI / 2);
  fenceLine(g, 5.35, 0, 8.2, Math.PI / 2);
  // 前院门
  wall(g, -3.9, 4.1, 1.2, 1.8, 0.4);
  wall(g, 3.9, 4.1, 1.2, 1.8, 0.4);
  // 书案 / 赌桌
  table(g, -3.2, 0.9, 1.3, 0.65);
  table(g, 3.2, 0.9, 1.3, 0.65);
  for (let i = 0; i < 5; i++) mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), M.gold, 3.0 + i * 0.1, 0.82, 0.78 + (i % 2) * 0.1, g);
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(0.3, 0.05, 0.22), new THREE.MeshStandardMaterial({ color: 0x8b6b3e }), -3.35 + i * 0.12, 0.78, 0.88, g);
  // 饷银堆
  goldPile(g, 0, -1.6);
  // NPC 站桌后
  npc(g, -3.2, -0.15, '书童', M.cloth1, 'clerk');
  npc(g, 3.2, -0.15, '赌狗', M.cloth2, 'gambler');
  // 兵器架 / 木人
  weaponRack(g, -4.4, 1.8, Math.PI / 2);
  weaponRack(g, 4.4, 1.8, -Math.PI / 2);
  dummy(g, -1.15, 2.7); dummy(g, 1.15, 2.7);
  // 灯笼 / 箱子
  lantern(g, -4.7, 3.3); lantern(g, 4.7, 3.3);
  propCrate(g, -4.8, -2.9, 0.9); propCrate(g, 4.8, -2.9, 0.8);
  // 暖色补光
  const warm = new THREE.PointLight(0xffa45c, 2.2, 9, 2);
  warm.position.set(0, 2.6, 0); g.add(warm);
}

// 主城广场：神坛后置，前方整片开阔交战区
{
  const g = areas.city;
  floor(g, 22, 22);
  // 背墙（神坛靠墙）
  for (const x of [-10, -6, -2, 2, 6, 10]) wall(g, x, 7.6, 4.1, 0.55, 0.8);
  for (const x of [-12.5, 12.5]) wall(g, x, 0, 16, 2.2, 0.8, Math.PI / 2);
  // 神坛贴后方高台
  mesh(new THREE.CylinderGeometry(3.2, 3.45, 0.3, 40), M.stone, 0, 0.2, 6.0, g);
  mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.3, 40), M.stone, 0, 0.43, 6.0, g);
  mesh(new THREE.BoxGeometry(1.3, 0.8, 1.3), M.dark, 0, 0.95, 6.0, g);
  mesh(new THREE.IcosahedronGeometry(0.5, 1), M.gold, 0, 1.65, 6.0, g);
  g.add(label('镇国神坛', 0, 2.7, 6.0, '#ffd77a', 2.3));
  // 功能 NPC 全部靠边
  npc(g, -9.2, -2.0, '书童', M.cloth1);
  npc(g, 9.2, -2.0, '赌狗', M.cloth2);
  npc(g, 8.2, 5.2, 'BOSS 使者', M.cloth1);
  // 边缘火盆
  brazier(g, -9.5, -2.8); brazier(g, 9.5, -2.8);
  brazier(g, -9.5, 5.0); brazier(g, 9.5, 5.0);
  // 从城门前线到神坛的中轴石板路
  const road = mesh(new THREE.PlaneGeometry(5, 15), M.stone, 0, 0.02, 0.2, g);
  road.rotation.x = -Math.PI / 2;
}

// BOSS 房
{
  const g = areas.boss;
  floor(g, 15, 12, 0.05);
  for (const x of [-7.2, -3.6, 3.6, 7.2]) wall(g, x, -5.9, 3.7, 1.8, 0.6);
  wall(g, -7.5, 0, 11.8, 1.8, 0.6, Math.PI / 2);
  wall(g, 7.5, 0, 11.8, 1.8, 0.6, Math.PI / 2);
  wall(g, 0, 5.9, 15, 1.8, 0.6);
  // 火盆
  for (const [x, z] of [[-5.5, -4.2], [5.5, -4.2], [-5.5, 4.2], [5.5, 4.2]]) brazier(g, x, z);
  g.add(label('BOSS 房 · 单人挑战', 0, 3.6, -5.2, '#e6c579', 2.8));
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const load = p => loader.loadAsync(p);

let hero = null, heroModel = null, mixer = null, actions = {};
let boss = null, bossMixer = null;
let area = 'city';
let bossRoom = 1;
let trainingRoom = 1;
const held = new Set();

function updateBossInfo() {
  const cfg = BOSS_ROOMS[bossRoom - 1];
  const el = document.getElementById('right');
  if (!el || !cfg) return;
  el.innerHTML = `<b>${cfg.title} · ${cfg.name}</b><br>血量 ${cfg.hp.toLocaleString()} · 攻击 ${cfg.damage}<br>掉落：${cfg.loot.join(' / ')}`;
}
function renderRoomMenu() {
  const tl = document.getElementById('trainingList');
  tl.innerHTML = TRAINING_ROOMS.map(r =>
    `<button data-training="${r.id}"><b>${r.name}</b>${r.owner} · 独立实例</button>`
  ).join('');
  const bl = document.getElementById('bossList');
  bl.innerHTML = BOSS_ROOMS.map(r =>
    `<button data-boss="${r.id}"><b>${r.title} · ${r.name}</b>HP ${r.hp.toLocaleString()} · 空闲</button>`
  ).join('');
  tl.querySelectorAll('[data-training]').forEach(b => b.onclick = () => {
    trainingRoom = Number(b.dataset.training);
    document.getElementById('roomMenu').classList.add('hidden');
    setArea('training');
  });
  bl.querySelectorAll('[data-boss]').forEach(b => b.onclick = () => {
    bossRoom = Number(b.dataset.boss);
    document.getElementById('roomMenu').classList.add('hidden');
    setArea('boss');
  });
}
function openRoomMenu() {
  renderRoomMenu();
  document.getElementById('roomMenu').classList.remove('hidden');
}

function setArea(name) {
  if (!areas[name]) return;
  const fade = document.getElementById('fade');
  fade.classList.add('on');
  setTimeout(() => {
    for (const [k, g] of Object.entries(areas)) g.visible = k === name;
    area = name;
    document.getElementById('areaName').textContent = name === 'training'
      ? `${TRAINING_ROOMS[trainingRoom - 1].name} · ${TRAINING_ROOMS[trainingRoom - 1].owner}`
      : name === 'boss'
        ? `${BOSS_ROOMS[bossRoom - 1].title} · ${BOSS_ROOMS[bossRoom - 1].name}`
        : '主城广场';
    if (name === 'boss') updateBossInfo();
    document.querySelectorAll('#tp button').forEach(b => b.classList.toggle('here', b.dataset.area === name));
    if (hero) {
      areas[name].add(hero);
      hero.position.set(0, 0.3, name === 'boss' ? 3.3 : name === 'training' ? 2.8 : 0.6);
      hero.rotation.y = Math.PI;
    }
    if (name === 'training') { target.set(0, 1.1, 0); view = 9.6; }
    else if (name === 'city') { target.set(0, 1.5, -1.0); view = 20.5; }
    else { target.set(0, 1.4, -0.6); view = 12.5; }
    updateCamera();
    fade.classList.remove('on');
  }, 180);
}

function animateHero() {
  if (!hero) return;
  let dx = 0, dz = 0;
  if (held.has('KeyW')) dz -= 1;
  if (held.has('KeyS')) dz += 1;
  if (held.has('KeyA')) dx -= 1;
  if (held.has('KeyD')) dx += 1;
  if (dx || dz) {
    const len = Math.hypot(dx, dz);
    hero.position.x += (dx / len) * 2.6 / 60;
    hero.position.z += (dz / len) * 2.6 / 60;
    const lim = area === 'training' ? 4.2 : area === 'boss' ? 6 : 8;
    hero.position.x = Math.max(-lim, Math.min(lim, hero.position.x));
    hero.position.z = Math.max(-lim + 1, Math.min(lim, hero.position.z));
    if (actions.walk && !actions.walk.isRunning()) {
      for (const a of Object.values(actions)) a.fadeOut(0.15);
      actions.walk.reset().fadeIn(0.15).play();
    }
  } else if (actions.idle && !actions.idle.isRunning()) {
    for (const a of Object.values(actions)) a.fadeOut(0.15);
    actions.idle.reset().fadeIn(0.15).play();
  }
}

async function main() {
  const [heroGltf, gateGltf, qingGltf] = await Promise.all([
    load('/assets/models/ai3d/ming-general-v2-anim.glb'),
    load('/assets/models/ming/gate.glb'),
    load('/assets/models/ai3d/qing-soldier-v1.glb')
  ]);

  // 城门放主城
  {
    const gate = gateGltf.scene.clone(true);
    const b = new THREE.Box3().setFromObject(gate); const s = new THREE.Vector3(); b.getSize(s);
    gate.scale.setScalar(4.5 / s.y);
    const b2 = new THREE.Box3().setFromObject(gate); const c = new THREE.Vector3(); b2.getCenter(c);
    gate.position.x -= c.x; gate.position.z -= c.z;
    gate.position.y -= b2.min.y; gate.position.z = -7.4; gate.rotation.y = 0;
    gate.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
    areas.city.add(gate);
  }

  // 玩家
  hero = new THREE.Group();
  heroModel = skeletonClone(heroGltf.scene);
  const hb = new THREE.Box3().setFromObject(heroModel); const hs = new THREE.Vector3(); hb.getSize(hs);
  heroModel.scale.setScalar(2.65 / hs.y);
  const hb2 = new THREE.Box3().setFromObject(heroModel); const hc = new THREE.Vector3(); hb2.getCenter(hc);
  heroModel.position.y -= hb2.min.y; heroModel.position.x -= hc.x; heroModel.position.z -= hc.z;
  heroModel.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  hero.add(heroModel);
  mixer = new THREE.AnimationMixer(heroModel);
  for (const clip of heroGltf.animations) actions[clip.name] = mixer.clipAction(clip);
  if (actions.idle) actions.idle.play();

  // BOSS 房：BOSS 使用八旗兵放大
  boss = new THREE.Group();
  const bm = skeletonClone(qingGltf.scene);
  const bb = new THREE.Box3().setFromObject(bm); const bs = new THREE.Vector3(); bb.getSize(bs);
  bm.scale.setScalar(3.2 / bs.y);
  const bb2 = new THREE.Box3().setFromObject(bm); const bc = new THREE.Vector3(); bb2.getCenter(bc);
  bm.position.y -= bb2.min.y; bm.position.x -= bc.x; bm.position.z -= bc.z;
  bm.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  boss.add(bm);
  boss.position.set(0, 0.25, -2.7);
  bossMixer = new THREE.AnimationMixer(bm);
  if (qingGltf.animations[0]) bossMixer.clipAction(qingGltf.animations[0]).play();
  areas.boss.add(boss);

  setArea(new URLSearchParams(location.search).get('area') || 'city');
  document.getElementById('load').classList.add('off');
}

addEventListener('keydown', e => {
  if (['KeyW','KeyA','KeyS','KeyD'].includes(e.code)) { e.preventDefault(); held.add(e.code); }
  if (e.code === 'KeyT') setArea('training');
  if (e.code === 'KeyH') setArea('city');
  if (e.code === 'KeyB') openRoomMenu();
});
addEventListener('keyup', e => held.delete(e.code));
addEventListener('blur', () => held.clear());
document.querySelectorAll('#tp button').forEach(b => b.onclick = () => {
  if (b.dataset.area === 'boss' || b.dataset.area === 'training') openRoomMenu();
  else setArea(b.dataset.area);
});
document.getElementById('roomClose').onclick = () => document.getElementById('roomMenu').classList.add('hidden');

let dragging = false, lx = 0, ly = 0;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - lx, dy = e.clientY - ly;
  target.x = Math.max(-7, Math.min(7, target.x - dx * 0.02));
  target.z = Math.max(-5, Math.min(6, target.z - dy * 0.03));
  lx = e.clientX; ly = e.clientY; updateCamera();
});
addEventListener('wheel', e => {
  e.preventDefault();
  zoom = Math.max(0.75, Math.min(2.0, zoom * (e.deltaY > 0 ? 0.94 : 1.06)));
  updateCamera();
}, { passive: false });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); updateCamera(); });

const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(0.05, clock.getDelta());
  if (mixer) { animateHero(); mixer.update(dt); }
  if (bossMixer) bossMixer.update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
main().catch(err => {
  console.error(err);
  const el = document.getElementById('load');
  el.textContent = '加载失败：' + err.message;
});






