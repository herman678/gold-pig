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
  cloth1: new THREE.MeshStandardMaterial({ color: 0x4d6c7d, roughness: 0.9 }),
  cloth2: new THREE.MeshStandardMaterial({ color: 0x5a3d72, roughness: 0.9 })
};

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
function npc(g, x, z, name, cloth) {
  const p = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.2, 0.34, 1.0, 7), cloth, 0, 0.6, 0, p);
  mesh(new THREE.SphereGeometry(0.16, 10, 8), M.skin, 0, 1.22, 0, p);
  mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.09, 8), M.dark, 0, 1.37, 0, p);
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
  p.position.set(x, 0.12, z); g.add(p);
}

const areas = {
  training: new THREE.Group(),
  city: new THREE.Group(),
  boss: new THREE.Group()
};
for (const g of Object.values(areas)) { g.visible = false; scene.add(g); }

// 练功房
{
  const g = areas.training;
  floor(g, 11, 8.5);
  wall(g, 0, -4.1, 11);
  wall(g, -5.35, -1.1, 5.7, 1.1, 0.35, Math.PI / 2);
  wall(g, 5.35, -1.1, 5.7, 1.1, 0.35, Math.PI / 2);
  wall(g, -3, 4.1, 5.3); wall(g, 3, 4.1, 5.3);
  // 院门
  wall(g, -3.9, 4.1, 1.2, 1.8, 0.4); wall(g, 3.9, 4.1, 1.2, 1.8, 0.4);
  goldPile(g, 0, -1.3);
  npc(g, -3.2, 0.5, '书童', M.cloth1);
  npc(g, 3.2, 0.5, '赌狗', M.cloth2);
  dummy(g, 0, 2.3);
  label('练功房', 0, 3.4, -3.4, '#e6c579', 2.4);
  brazier(g, -4.6, -3.1); brazier(g, 4.6, -3.1);
}

// 主城广场：神坛后置，前方整片开阔交战区
{
  const g = areas.city;
  floor(g, 22, 22);
  // 背墙（神坛靠墙）
  for (const x of [-10, -6, -2, 2, 6, 10]) wall(g, x, -7.6, 4.1, 2.2, 0.8);
  for (const x of [-12.5, 12.5]) wall(g, x, 0, 16, 2.2, 0.8, Math.PI / 2);
  // 神坛贴后方高台
  mesh(new THREE.CylinderGeometry(3.2, 3.45, 0.3, 40), M.stone, 0, 0.2, -6.0, g);
  mesh(new THREE.CylinderGeometry(2.35, 2.5, 0.3, 40), M.stone, 0, 0.43, -6.0, g);
  mesh(new THREE.BoxGeometry(1.3, 0.8, 1.3), M.dark, 0, 0.95, -6.0, g);
  mesh(new THREE.IcosahedronGeometry(0.5, 1), M.gold, 0, 1.65, -6.0, g);
  g.add(label('镇国神坛', 0, 2.7, -6.0, '#ffd77a', 2.3));
  // 功能 NPC 全部靠边
  npc(g, -9.2, -2.0, '书童', M.cloth1);
  npc(g, 9.2, -2.0, '赌狗', M.cloth2);
  npc(g, 8.2, -5.2, 'BOSS 使者', M.cloth1);
  // 边缘火盆
  brazier(g, -9.5, 2.8); brazier(g, 9.5, 2.8);
  brazier(g, -9.5, -5.0); brazier(g, 9.5, -5.0);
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
    gate.position.y -= b2.min.y; gate.position.z = 7.4; gate.rotation.y = Math.PI;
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


