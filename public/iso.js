import * as THREE from '/vendor/three/three.module.js';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from '/vendor/three/addons/utils/SkeletonUtils.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a08);
scene.fog = new THREE.Fog(0x0b0a08, 32, 72);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
let zoom = 1;
const viewSize = 16;

const hemi = new THREE.HemisphereLight(0x9fb4d0, 0x2a1c10, 2.1);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a0, 4.2);
sun.position.set(-10, 18, -8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
scene.add(sun);
const fill = new THREE.DirectionalLight(0x6688bb, 0.8);
fill.position.set(12, 10, 14);
scene.add(fill);

const M = {
  ground: new THREE.MeshStandardMaterial({ color: 0x2b2115, roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ color: 0x211a12, roughness: 1 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x5a4024, roughness: 0.9 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd6a64a, roughness: 0.45, metalness: 0.35 }),
  banner: new THREE.MeshStandardMaterial({ color: 0x9c2f24, roughness: 1, side: THREE.DoubleSide }),
  ring: new THREE.MeshBasicMaterial({ color: 0xf2b84b, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
};

function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  scene.add(m); return m;
}

// 地面 / 街道
const ground = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), M.ground);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
box(2.6, 0.08, 18, M.road, 0, 0.04, 1);
box(18, 0.08, 2.4, M.road, 0, 0.04, 2.5);

function makeLabel(text, x, y, z, color = '#f2b84b', scale = 3.0) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,7,5,.78)'; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#7a5a2e'; g.lineWidth = 3; g.strokeRect(2, 2, c.width - 4, c.height - 4);
  g.font = 'bold 38px "Microsoft YaHei", system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color; g.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.position.set(x, y, z); sp.scale.set(scale, scale * 96 / 512, 1); scene.add(sp);
  return sp;
}

const loader = new GLTFLoader();
const mixers = [];
const chars = [];

async function load(path) { return loader.loadAsync(path); }

function fit(obj, height) {
  const b = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3(); b.getSize(size);
  const s = height / Math.max(0.001, size.y);
  obj.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= b2.min.y;
  return obj;
}

function addStatic(gltf, x, z, height, rot = 0) {
  const o = gltf.scene.clone(true);
  fit(o, height); o.position.x = x; o.position.z = z; o.rotation.y = rot;
  o.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  scene.add(o); return o;
}

function addChar(gltf, x, z, height, ringColor = null) {
  const model = skeletonClone(gltf.scene);
  fit(model, height);
  const root = new THREE.Group();
  root.position.set(x, 0, z);
  root.add(model);
  model.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  if (ringColor) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.52, 24), new THREE.MeshBasicMaterial({ color: ringColor, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; root.add(ring);
  }
  const mixer = new THREE.AnimationMixer(model);
  const clip = gltf.animations.find(a => /idle/i.test(a.name)) || gltf.animations[0];
  if (clip) mixer.clipAction(clip).play();
  mixers.push(mixer);
  scene.add(root);
  chars.push({ root, model, mixer });
  return root;
}

async function main() {
  const [gate, wall, corner, tower, roof, fence, flag, tree, rock, soldier, knight, raider, male, female, mingGate, mingWall] = await Promise.all([
    load('/assets/models/castle/gate.glb'),
    load('/assets/models/castle/wall.glb'),
    load('/assets/models/castle/wall-corner.glb'),
    load('/assets/models/castle/tower-square.glb'),
    load('/assets/models/castle/tower-roof.glb'),
    load('/assets/models/castle/fence.glb'),
    load('/assets/models/castle/flag-banner-long.glb'),
    load('/assets/models/castle/tree-large.glb'),
    load('/assets/models/castle/rocks-large.glb'),
    load('/assets/models/characters/character-soldier.glb'),
    load('/assets/models/characters/character-knight.glb'),
    load('/assets/models/characters/character-raider.glb'),
    load('/assets/models/characters/character-male-b.glb'),
    load('/assets/models/characters/character-female-b.glb'),
    load('/assets/models/ming/gate.glb'),
    load('/assets/models/ming/wall.glb')
  ]);

  // 明代城门 + 城墙（Summer Engine CC0）
  addStatic(mingGate, 0, -10.2, 5.2);
  for (const x of [-11.5, -6, 6, 11.5]) addStatic(mingWall, x, -10.6, 2.6);
  for (const x of [-6, 6]) addStatic(flag, x, -9.6, 3.0);

  // 四座院落
  const rooms = [
    { x: -7.2, z: -3.8, name: '练功房 1' },
    { x: 7.2, z: -3.8, name: '练功房 2' },
    { x: -7.2, z: 6.0, name: '练功房 3' },
    { x: 7.2, z: 6.0, name: '练功房 4' }
  ];
  for (const r of rooms) {
    box(5.0, 0.16, 3.8, M.stone, r.x, 0.08, r.z);
    for (const z of [r.z - 1.9, r.z + 1.9]) {
      for (const dx of [-1.6, 1.6]) addStatic(fence, r.x + dx, z, 0.75, 0);
    }
    for (const x of [r.x - 2.4, r.x + 2.4]) {
      addStatic(fence, x, r.z - 0.9, 0.75, Math.PI / 2);
      addStatic(fence, x, r.z + 0.9, 0.75, Math.PI / 2);
    }
    // 木人桩
    for (let i = 0; i < 3; i++) {
      const tx = r.x - 1.2 + i * 1.2;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.4, 6), M.wood);
      p.position.set(tx, 0.75, r.z + 0.3); p.castShadow = true; scene.add(p);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.1), M.wood);
      arm.position.set(tx, 1.2, r.z + 0.3); scene.add(arm);
    }
    makeLabel(r.name, r.x, 3.0, r.z, '#d8c49a', 2.6);
  }

  // 中央神坛（保留金色石雕，换掉方块基座）
  box(3.6, 0.4, 3.0, M.stone, 0, 0.2, 0);
  box(2.8, 0.4, 2.4, M.stone, 0, 0.6, 0);
  const lion = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 9), M.gold);
  lion.position.set(0, 2.3, 0); lion.castShadow = true; scene.add(lion);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), M.gold);
  head.position.set(0, 2.95, -0.35); head.castShadow = true; scene.add(head);
  makeLabel('镇国神坛', 0, 4.0, 0, '#ffd77a', 3.2);

  // 玩家四色
  const team = [0xb8452f, 0x367d75, 0xbc8c38, 0x595e9c];
  addChar(soldier, -1.6, 2.2, 1.8, team[0]);
  addChar(soldier, 1.6, 2.2, 1.8, team[1]);
  addChar(soldier, -1.6, 3.5, 1.8, team[2]);
  addChar(soldier, 1.6, 3.5, 1.8, team[3]);

  // 书童 / 赌狗
  addChar(female, -7.2, -2.6, 1.6, 0x9fd8ff);
  addChar(male, -7.2, -4.9, 1.6, 0xe0b3ff);
  makeLabel('书童', -7.2, 2.5, -2.6, '#9fd8ff', 2.0);
  makeLabel('赌狗', -7.2, 2.5, -4.9, '#e0b3ff', 2.0);

  // 入关敌军
  for (let i = 0; i < 14; i++) {
    const x = -6 + (i % 7) * 1.7;
    const z = -10.5 - Math.floor(i / 7) * 1.5;
    addChar(raider, x, z, 1.7, 0x5e7180);
  }
  addChar(knight, 0, -11.5, 3.2, 0xff5c3d);
  makeLabel('关隘大将', 0, 4.5, -11.5, '#ff9a7a', 3.0);

  // 装饰
  for (const [x, z] of [[-12, 2], [12, 2], [-12, 9], [12, 9], [-12, -3], [12, -3]]) addStatic(tree, x, z, 2.8);
  for (const [x, z] of [[-9, -12], [9, -12], [-13, 4], [13, 4]]) addStatic(rock, x, z, 1.0);

  // 灯火
  for (const [x, z] of [[-3, -5.8], [3, -5.8], [-3, 3.8], [3, 3.8]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), M.wood);
    p.position.set(x, 1.2, z); scene.add(p);
    const light = new THREE.PointLight(0xff8a3d, 2.0, 8, 2);
    light.position.set(x, 2.5, z); scene.add(light);
  }

  updateCamera();
  animate();
}

const target = new THREE.Vector3(0, 1.2, 0);
let theta = 0.78, phi = 0.94, radius = 32;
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
  camera.left = -v * aspect / 2; camera.right = v * aspect / 2;
  camera.top = v / 2; camera.bottom = -v / 2;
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
renderer.domElement.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('wheel', e => {
  e.preventDefault();
  zoom = Math.max(0.65, Math.min(2.2, zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
  updateCamera();
}, { passive: false });
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateCamera();
});
updateCamera();

const clock = new THREE.Clock();
function animate() {
  const dt = clock.getDelta();
  for (const m of mixers) m.update(dt);
  for (let i = 0; i < chars.length; i++) {
    chars[i].root.position.y = Math.sin(performance.now() / 700 + i) * 0.02;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

main().catch(err => {
  console.error(err);
  const p = document.createElement('pre');
  p.style.cssText = 'position:fixed;left:20px;bottom:20px;color:#ff9a7a;background:#000c;padding:10px;max-width:80vw;white-space:pre-wrap';
  p.textContent = '模型加载失败：' + err.message;
  document.body.appendChild(p);
});
