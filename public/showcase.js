import * as THREE from '/vendor/three/three.module.js';
import { GLTFLoader } from '/vendor/three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '/vendor/three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from '/vendor/three/addons/utils/SkeletonUtils.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9db8c9);
scene.fog = new THREE.Fog(0x9db8c9, 26, 62);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120);
let zoom = 1;
const target = new THREE.Vector3(0, 1.7, -2.7);
let theta = 1.24, phi = 0.95, radius = 28;

function updateCamera() {
  camera.position.set(
    target.x + radius * Math.sin(phi) * Math.cos(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * Math.sin(phi) * Math.sin(theta)
  );
  camera.lookAt(target);
  const aspect = innerWidth / innerHeight;
  const v = 13.8 / zoom;
  camera.left = -v * aspect / 2;
  camera.right = v * aspect / 2;
  camera.top = v / 2;
  camera.bottom = -v / 2;
  camera.updateProjectionMatrix();
}
updateCamera();

scene.add(new THREE.HemisphereLight(0xc4d9e8, 0x6b5a42, 2.6));
const sun = new THREE.DirectionalLight(0xfff0d2, 5.2);
sun.position.set(-8, 15, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
sun.shadow.bias = -0.0008;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x9fb7d6, 1.1);
rim.position.set(9, 7, -9);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xd8e4ef, 0.55);
fill.position.set(3, 3, 10);
scene.add(fill);
const gateLight = new THREE.PointLight(0xffd8a8, 0.8, 14, 2);
gateLight.position.set(0, 3.2, -7.4);
scene.add(gateLight);
const heroLight = new THREE.PointLight(0xffe0b8, 1.1, 9, 2);
heroLight.position.set(0, 4.2, 2.2);
scene.add(heroLight);

// 程序化石土 / 石板地面
function groundTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#4f3f2b'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const s = 1 + Math.random() * 7;
    g.fillStyle = `rgba(${95 + Math.random() * 40},${76 + Math.random() * 32},${50 + Math.random() * 22},${0.15 + Math.random() * 0.28})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, s, s);
  }
  g.strokeStyle = 'rgba(45,34,21,.28)'; g.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      g.strokeRect(x + (Math.random() * 5), y + (Math.random() * 5), 60, 60);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 28),
  new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, color: 0xe0cba6 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// 中央石台
const stone = new THREE.MeshStandardMaterial({ color: 0x77664e, roughness: 0.96 });
for (const [r, y] of [[4.1, 0.08], [3.35, 0.16], [2.6, 0.24]]) {
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.15, 0.16, 48), stone);
  dais.position.set(0, y, -1.8); dais.receiveShadow = true; scene.add(dais);
}
const daisTop = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.1, 48), stone);
daisTop.position.set(0, 0.3, -1.8); daisTop.receiveShadow = true; scene.add(daisTop);

// 火盆
function brazier(x, z) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.8, 8), new THREE.MeshStandardMaterial({ color: 0x3a2b1a, roughness: 0.9 }));
  pole.position.set(x, 0.9, z); pole.castShadow = true; scene.add(pole);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.25, 10), new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 0.8, metalness: 0.4 }));
  bowl.position.set(x, 1.84, z); bowl.castShadow = true; scene.add(bowl);
  const light = new THREE.PointLight(0xff7a2f, 0.9, 7, 2);
  light.position.set(x, 2.25, z); scene.add(light);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.32, 8), new THREE.MeshBasicMaterial({ color: 0xffa04d, transparent: true, opacity: 0.55 }));
  flame.position.set(x, 2.12, z); scene.add(flame);
  return { light, flame };
}
const braziers = [brazier(-2.9, -1.8), brazier(2.9, -1.8), brazier(-6.2, -6.2), brazier(6.2, -6.2)];

// 旗（程序化）
function bannerTexture(mark, bg = '#7f1f20') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#b58a3c'; g.lineWidth = 5; g.strokeRect(8, 8, 112, 240);
  g.strokeStyle = 'rgba(181,138,60,.45)'; g.lineWidth = 1;
  for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(64, 100, 22 + i * 4, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = '#e4c37a'; g.font = 'bold 54px "Microsoft YaHei",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(mark, 64, 100);
  g.font = 'bold 16px serif'; g.fillStyle = '#d8b46c'; g.fillText('鎮國', 64, 200);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function banner(x, z, mark = '明', bg = '#7f1f20') {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 3.4, 6), new THREE.MeshStandardMaterial({ color: 0x342516 }));
  pole.position.set(x, 1.7, z); pole.castShadow = true; scene.add(pole);
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 2.0),
    new THREE.MeshStandardMaterial({ map: bannerTexture(mark, bg), roughness: 0.95, side: THREE.DoubleSide })
  );
  cloth.position.set(x + 0.63, 2.35, z); cloth.castShadow = true; scene.add(cloth);
  return cloth;
}
const banners = [banner(-6.2, -7.4), banner(6.2, -7.4), banner(-3.0, -8.6, '明', '#6f1b1c'), banner(3.0, -8.6, '明', '#6f1b1c')];

// 程序化城墙 / 敌台（替代不合适的拱墙）
const wallMat = new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0x9a876d, roughness: 0.98 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x3b352b, roughness: 1 });
function wallSegment(x, z, width = 4, height = 2.5, depth = 0.85) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.18, depth + 0.25), darkStone);
  cap.position.y = height + 0.05; cap.castShadow = true; g.add(cap);
  for (let i = -width / 2 + 0.35; i <= width / 2 - 0.2; i += 0.7) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, depth + 0.18), wallMat);
    c.position.set(i, height + 0.32, 0); c.castShadow = true; g.add(c);
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
function watchTower(x, z) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.2), wallMat);
  body.position.y = 1.6; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 2.6), darkStone);
  top.position.y = 3.3; top.castShadow = true; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.45), wallMat);
    c.position.set(sx * 0.95, 3.55, sz * 0.95); c.castShadow = true; g.add(c);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 4), darkStone);
  roof.position.y = 4.0; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}
for (const x of [-8.2, -4.2, 4.2, 8.2]) wallSegment(x, -9.6);
watchTower(-11.2, -9.6); watchTower(11.2, -9.6);

// 边角暗色岩石
for (const [x, z, s] of [[-11, 3, 0.9], [11, 3, 0.8], [-9.5, 7, 0.55], [9.5, 7, 0.6]]) {
  const r = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), darkStone);
  r.position.set(x, s * 0.55, z); r.scale.set(1.2, 0.7, 1); r.rotation.set(Math.random(), Math.random(), Math.random());
  r.castShadow = true; r.receiveShadow = true; scene.add(r);
}

// 兵器架
function spearRack(x, z) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x3e2b17, roughness: 0.95 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 0.45, metalness: 0.6 });
  for (const sx of [-0.55, 0, 0.55]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 2.4, 6), wood);
    pole.position.set(sx, 1.1, 0); pole.rotation.z = sx * 0.16; pole.castShadow = true; g.add(pole);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), iron);
    tip.position.set(sx - sx * 0.16 * 2.4, 2.3, 0); tip.rotation.z = sx * 0.16; tip.castShadow = true; g.add(tip);
  }
  g.position.set(x, 0, z); scene.add(g);
}
spearRack(-7.4, -0.4); spearRack(7.4, -0.4);

// 尘埃
const dustGeo = new THREE.BufferGeometry();
const dustCount = 180;
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 26;
  dustPos[i * 3 + 1] = 0.5 + Math.random() * 6;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 22;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xd8b67c, size: 0.035, transparent: true, opacity: 0.32, depthWrite: false }));
scene.add(dust);

// 城门后的暖色雾光
const hazeCanvas = document.createElement('canvas');
hazeCanvas.width = 256; hazeCanvas.height = 256;
const hg = hazeCanvas.getContext('2d');
const grad = hg.createRadialGradient(128, 128, 8, 128, 128, 128);
grad.addColorStop(0, 'rgba(228,216,190,.32)');
grad.addColorStop(0.45, 'rgba(150,145,126,.10)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
hg.fillStyle = grad; hg.fillRect(0, 0, 256, 256);
const hazeTex = new THREE.CanvasTexture(hazeCanvas);
const haze = new THREE.Mesh(new THREE.PlaneGeometry(17, 11), new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
haze.position.set(0, 5.2, -16);
scene.add(haze);

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const load = path => loader.loadAsync(path);
const progressEl = document.querySelector('#load span');
const assets = {};

function fitStatic(obj, height) {
  const b = new THREE.Box3().setFromObject(obj);
  const s = new THREE.Vector3(); b.getSize(s);
  const scale = height / Math.max(0.001, s.y);
  obj.scale.setScalar(scale);
  const b2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= b2.min.y;
  return obj;
}
function placeStatic(gltf, x, z, height, rotY = 0) {
  const o = gltf.scene.clone(true);
  fitStatic(o, height);
  const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  o.position.x -= c.x; o.position.z -= c.z;
  o.position.x += x; o.position.z += z; o.rotation.y = rotY;
  o.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  scene.add(o);
  return o;
}
function unit(gltf, height, x, z, rotY, clipName = null) {
  const model = skeletonClone(gltf.scene);
  const b = new THREE.Box3().setFromObject(model);
  const s = new THREE.Vector3(); b.getSize(s);
  model.scale.setScalar(height / Math.max(0.001, s.y));
  const b2 = new THREE.Box3().setFromObject(model);
  model.position.y -= b2.min.y;
  const c = new THREE.Vector3(); b2.getCenter(c);
  model.position.x -= c.x; model.position.z -= c.z;
  const root = new THREE.Group();
  root.position.set(x, 0.3, z);
  root.rotation.y = rotY;
  root.add(model);
  model.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  const mixer = new THREE.AnimationMixer(model);
  const clips = gltf.animations || [];
  const clip = clipName ? clips.find(a => a.name === clipName) : clips[0];
  if (clip) mixer.clipAction(clip).play();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.56, 32),
    new THREE.MeshBasicMaterial({ color: 0xb88a3b, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; root.add(ring);
  scene.add(root);
  return { root, mixer };
}

async function main() {
  const list = [
    ['gate', '/assets/models/ming/gate.glb'],
    ['hero', '/assets/models/ai3d/ming-general-v2-anim.glb'],
    ['qing', '/assets/models/ai3d/qing-soldier-v1.glb']
  ];
  let done = 0;
  await Promise.all(list.map(async ([key, url]) => {
    try {
      assets[key] = await load(url);
    } catch (e) {
      console.warn('load failed', key, e);
      assets[key] = null;
    }
    done++;
    progressEl.textContent = `正在列阵… ${done}/${list.length}`;
  }));

  if (assets.gate) placeStatic(assets.gate, 0, -9.2, 4.7);
  const units = [];
  if (assets.hero) units.push(unit(assets.hero, 2.65, 0, 1.6, Math.PI, 'idle'));
  if (assets.qing) {
    units.push(unit(assets.qing, 1.9, -2.6, -1.0, 0, null));
    units.push(unit(assets.qing, 1.9, 2.6, -1.0, 0, null));
    units.push(unit(assets.qing, 1.9, 0, -4.2, 0, null));
    // 背景压阵的八旗兵
    [[-6.2, -6.2], [-3.1, -6.6], [3.1, -6.6], [6.2, -6.2]].forEach(([x, z]) => {
      units.push(unit(assets.qing, 1.6, x, z, 0, null));
    });
  }
  return units;
}

const clock = new THREE.Clock();
let units = [];
main().then(u => {
  units = u;
  document.getElementById('load').classList.add('off');
}).catch(err => {
  console.error(err);
  progressEl.textContent = '加载失败：' + err.message;
});

let dragging = false, lx = 0, ly = 0;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', e => {
  if (!dragging) return;
  theta -= (e.clientX - lx) * 0.006;
  phi = Math.max(0.6, Math.min(1.25, phi - (e.clientY - ly) * 0.005));
  lx = e.clientX; ly = e.clientY; updateCamera();
});
addEventListener('wheel', e => {
  e.preventDefault();
  zoom = Math.max(0.75, Math.min(1.9, zoom * (e.deltaY > 0 ? 0.94 : 1.06)));
  updateCamera();
}, { passive: false });
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  updateCamera();
});

function animate() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  for (const u of units) u.mixer.update(dt);
  for (const b of braziers) b.flame.scale.y = 0.9 + Math.sin(t * 9 + b.flame.position.x) * 0.18;
  for (let i = 0; i < banners.length; i++) {
    banners[i].rotation.y = Math.sin(t * 1.4 + i) * 0.08;
  }
  const dp = dust.geometry.attributes.position.array;
  for (let i = 0; i < dustCount; i++) {
    dp[i * 3 + 1] += dt * (0.05 + (i % 5) * 0.015);
    if (dp[i * 3 + 1] > 6.5) dp[i * 3 + 1] = 0.4;
  }
  dust.geometry.attributes.position.needsUpdate = true;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();



