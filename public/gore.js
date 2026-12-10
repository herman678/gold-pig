import * as THREE from '/vendor/three/three.module.js';

const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0a08);
scene.fog = new THREE.Fog(0x0b0a08, 18, 40);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(8, 10, 13);
camera.lookAt(0, 1.1, 0);

scene.add(new THREE.HemisphereLight(0x9fb4d0, 0x2a1c10, 2.0));
const sun = new THREE.DirectionalLight(0xffd9a0, 4.0);
sun.position.set(-7, 13, -5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
scene.add(sun);
const fill = new THREE.DirectionalLight(0x6688bb, 0.8);
fill.position.set(8, 6, 10);
scene.add(fill);

// 场地
const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshStandardMaterial({ color: 0x241d13, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const stone = new THREE.MeshStandardMaterial({ color: 0x4a3b2a, roughness: 0.95 });
for (let x = -4; x <= 4; x += 2) for (let z = -3; z <= 3; z += 2) {
  const tile = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.06, 1.9), stone);
  tile.position.set(x, 0.02, z); tile.receiveShadow = true; scene.add(tile);
}
// 背景城墙
for (let x = -8; x <= 8; x += 2) {
  const w = new THREE.Mesh(new THREE.BoxGeometry(2, 2.6, 0.8), stone);
  w.position.set(x, 1.3, -6); w.castShadow = true; w.receiveShadow = true; scene.add(w);
}
for (const x of [-5, 0, 5]) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 6), new THREE.MeshStandardMaterial({ color: 0x4a3424 }));
  pole.position.set(x, 1.5, -5.2); scene.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ color: 0x8c2b2e, side: THREE.DoubleSide }));
  flag.position.set(x + 0.65, 2.4, -5.2); scene.add(flag);
}
for (const x of [-3.5, 3.5]) {
  const l = new THREE.PointLight(0xff8a3d, 2.2, 8, 2);
  l.position.set(x, 2.2, -4.6); scene.add(l);
}

const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.55, metalness: 0.45 }),
  plate: new THREE.MeshStandardMaterial({ color: 0x5b5145, roughness: 0.7, metalness: 0.25 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: 0.95 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8c2b2e, roughness: 0.9, side: THREE.DoubleSide }),
  grey: new THREE.MeshStandardMaterial({ color: 0x4e5a63, roughness: 0.9, side: THREE.DoubleSide }),
  skin: new THREE.MeshStandardMaterial({ color: 0xb98a62, roughness: 1 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xb68b3e, roughness: 0.5, metalness: 0.4 }),
  blood: new THREE.MeshBasicMaterial({ color: 0x8b0f12, transparent: true, opacity: 0.8 }),
  bloodDecal: new THREE.MeshBasicMaterial({ color: 0x5e0b0d, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
};

function addPartMesh(parent, part, mesh) {
  mesh.userData.part = part;
  mesh.castShadow = true; mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function box(w, h, d, mat, x, y, z, part, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return addPartMesh(parent, part, m);
}
function cyl(rt, rb, h, mat, x, y, z, part, parent, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return addPartMesh(parent, part, m);
}

function makeWarrior(team = 'ming') {
  const root = new THREE.Group();
  const parts = {};
  const enemy = team === 'qing';
  const armor = enemy ? MAT.steel : MAT.plate;
  const cloth = enemy ? MAT.grey : MAT.red;

  // 腿（左右独立，方便断脚）
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.17, 0, 0);
    const key = s < 0 ? 'legL' : 'legR';
    parts[key] = leg;
    cyl(0.1, 0.12, 0.82, MAT.leather, 0, 0.42, 0, key, leg, 6);
    box(0.18, 0.22, 0.3, MAT.leather, 0, 0.1, 0.04, key, leg);
    root.add(leg);
  }
  // 战裙
  for (let i = -2; i <= 2; i++) {
    const plate = box(0.18, 0.3, 0.05, cloth, i * 0.1, 0.78, 0.17, 'torso', root);
    plate.rotation.x = 0.08;
  }

  // 躯干
  const torso = new THREE.Group();
  parts.torso = torso;
  box(0.5, 0.58, 0.3, armor, 0, 1.12, 0, 'torso', torso);
  for (let row = 0; row < 4; row++) {
    for (let col = -2; col <= 2; col++) {
      box(0.09, 0.09, 0.04, MAT.plate, col * 0.095, 0.95 + row * 0.105, 0.17, 'torso', torso);
    }
  }
  box(0.28, 0.16, 0.34, MAT.leather, 0, 0.82, 0, 'torso', torso);
  // 肩甲
  for (const s of [-1, 1]) {
    box(0.18, 0.14, 0.32, MAT.plate, s * 0.3, 1.38, 0, 'torso', torso);
  }
  root.add(torso);

  // 头
  const head = new THREE.Group();
  head.position.set(0, 1.47, 0);
  parts.head = head;
  cyl(0.075, 0.085, 0.12, MAT.skin, 0, 0.05, 0, 'head', head, 8);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), MAT.skin);
  skull.position.set(0, 0.2, 0.01); addPartMesh(head, 'head', skull);
  const helm = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.28, 8), MAT.steel);
  helm.position.set(0, 0.36, 0); addPartMesh(head, 'head', helm);
  box(0.13, 0.08, 0.18, MAT.steel, 0, 0.14, 0.1, 'head', head); // 面甲
  box(0.04, 0.12, 0.04, MAT.red, 0, 0.5, 0, 'head', head); // 盔缨
  root.add(head);

  // 手臂
  function arm(side) {
    const g = new THREE.Group();
    g.position.set(side * 0.36, 1.36, 0);
    const key = side < 0 ? 'armL' : 'armR';
    parts[key] = g;
    cyl(0.075, 0.085, 0.34, MAT.leather, 0, -0.17, 0, key, g, 6);
    box(0.13, 0.16, 0.15, MAT.plate, 0, -0.34, 0, key, g);
    cyl(0.06, 0.07, 0.3, MAT.leather, 0, -0.5, 0, key, g, 6);
    box(0.1, 0.12, 0.1, MAT.skin, 0, -0.66, 0, key, g);
    if (side > 0) {
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.95, 0.06), MAT.steel);
      sword.position.set(0, -0.86, 0.04); sword.rotation.z = -0.12;
      addPartMesh(g, key, sword);
      box(0.14, 0.04, 0.08, MAT.gold, 0, -0.72, 0.04, key, g);
    }
    g.rotation.z = side * -0.04;
    root.add(g);
    return g;
  }
  arm(-1); arm(1);

  // 披风
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.85), cloth);
  cape.position.set(0, 1.05, -0.2); cape.rotation.y = Math.PI; addPartMesh(torso, 'torso', cape);

  root.userData.parts = parts;
  root.userData.team = team;
  root.userData.swing = 0;
  return root;
}

const player = makeWarrior('ming');
player.position.set(0, 0, 2.6);
scene.add(player);
const enemy = makeWarrior('qing');
enemy.position.set(0, 0, -1.1);
enemy.rotation.y = Math.PI;
scene.add(enemy);

// 敌人固定 3 刀死亡；断肢纯视觉，不影响任何数值
// 数值演示：第 1 波斥候 120 HP，玩家基础攻击 20；实际游戏由服务端兵书/装备属性决定
const PLAYER_ATTACK = 20;
const ENEMY_MAX_HP = 120;
let enemyHp = ENEMY_MAX_HP;
const detached = [];
const bursts = [];
const decals = [];
let playerHp = 100;
let kills = 0;
let dismembered = 0;
let goreOn = true;
let attackCooldown = 0;
let started = false;
let toastTimer = 0;

function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 1400);
}

function updateHud() {
  document.getElementById('hp').textContent = Math.max(0, Math.round(playerHp));
  const ehp = document.getElementById('ehp');
  if (ehp) ehp.textContent = Math.max(0, Math.round(enemyHp));
  document.getElementById('kills').textContent = kills;
  document.getElementById('parts').textContent = dismembered;
}

function bloodBurst(pos, amount = 1) {
  if (!goreOn) return;
  const n = Math.round(70 * amount);
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(n * 3);
  const vel = [];
  for (let i = 0; i < n; i++) {
    arr[i * 3] = pos.x + (Math.random() - 0.5) * 0.12;
    arr[i * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.12;
    arr[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.12;
    vel.push(new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 2.8 + 0.5, (Math.random() - 0.5) * 2.4));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({ color: 0x7d0b10, size: 0.065, transparent: true, opacity: 0.95, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
  bursts.push({ pts, vel, life: 1.2 });
}

function bloodDecal(pos) {
  if (!goreOn) return;
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.22 + Math.random() * 0.25, 12), MAT.bloodDecal.clone());
  d.rotation.x = -Math.PI / 2;
  d.position.set(pos.x + (Math.random() - 0.5) * 0.3, 0.045, pos.z + (Math.random() - 0.5) * 0.3);
  d.scale.set(1, 0.6 + Math.random() * 0.8, 1);
  scene.add(d);
  decals.push({ obj: d, life: 12 });
  if (decals.length > 30) { const old = decals.shift(); scene.remove(old.obj); }
}

function detachRandomPart(hitPoint) {
  if (!goreOn) {
    enemy.visible = false;
    return;
  }
  const available = ['head', 'armL', 'armR', 'legL', 'legR'].filter(k => enemy.userData.parts[k]);
  if (!available.length) return;
  const partKey = available[Math.floor(Math.random() * available.length)];
  const part = enemy.userData.parts[partKey];
  const world = new THREE.Vector3();
  part.getWorldPosition(world);
  scene.attach(part);
  part.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 3, 2.5 + Math.random() * 2, (Math.random() - 0.5) * 3);
  part.userData.spin = new THREE.Vector3(Math.random() * 4, Math.random() * 4, Math.random() * 4);
  part.userData.life = 8;
  detached.push(part);
  delete enemy.userData.parts[partKey];
  dismembered++;
  bloodBurst(world, partKey === 'head' ? 1.7 : 1.15);
  bloodDecal(world);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.08, 8), MAT.blood);
  stump.position.copy(world); stump.position.y = Math.max(0.1, world.y);
  scene.add(stump);
  updateHud();
  if (partKey === 'head') toast('斩首！');
  else if (partKey.startsWith('arm')) toast('断臂！');
  else toast('断脚！');
}

function killEnemy(hitPoint) {
  if (enemy.userData.dead) return;
  enemy.userData.dead = true;
  kills++;
  enemy.rotation.z = 1.45;
  detachRandomPart(hitPoint);
  updateHud();
}

function attackAt(point) {
  if (!started || attackCooldown > 0 || enemy.userData.dead) return;
  attackCooldown = 1.0; // 基础攻速 1 次/秒；实际由服务端属性决定
  player.userData.swing = 0.25;
  const d = player.position.distanceTo(enemy.position);
  if (d > 2.4) { toast('太远了，靠近再砍'); return; }
  const p = new THREE.Vector3();
  if (point) p.copy(point); else p.set(enemy.position.x, 1.2, enemy.position.z);
  if (goreOn) bloodBurst(p, 0.55);
  enemyHp -= PLAYER_ATTACK; // 伤害由攻击力决定；断肢只在死亡时随机触发
  updateHud();
  if (enemyHp <= 0) killEnemy(p);
}

// 点击/触摸：射线命中哪个部位
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', e => {
  if (!started || e.button !== 0) return;
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(enemy, true);
  if (hits.length) {
    const mesh = hits[0].object;
    attackAt(hits[0].point, mesh.userData.part || 'torso');
  } else {
    attackAt(null, null);
  }
});
window.addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); attackAt(null, null); }
});

const keys = {};
window.addEventListener('keydown', e => { keys[e.code] = true; });
window.addEventListener('keyup', e => { keys[e.code] = false; });

// 开始 / 血腥开关
document.getElementById('enter').onclick = () => { started = true; document.getElementById('age').style.display = 'none'; };
document.getElementById('noGore').onclick = () => { started = true; goreOn = false; document.getElementById('age').style.display = 'none'; };

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  const aspect = innerWidth / innerHeight;
  const v = 5.4;
  camera.left = -v * aspect / 2; camera.right = v * aspect / 2; camera.top = v / 2; camera.bottom = -v / 2;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = performance.now() / 1000;

  if (started) {
    const speed = 2.6 * dt;
    let dx = 0, dz = 0;
    if (keys['KeyW']) dz -= 1;
    if (keys['KeyS']) dz += 1;
    if (keys['KeyA']) dx -= 1;
    if (keys['KeyD']) dx += 1;
    if (dx || dz) {
      const len = Math.hypot(dx, dz);
      player.position.x += (dx / len) * speed;
      player.position.z += (dz / len) * speed;
      player.position.x = Math.max(-4, Math.min(4, player.position.x));
      player.position.z = Math.max(-1, Math.min(4.2, player.position.z));
    }
    // 敌人缓慢逼近
    if (!enemy.userData.dead) {
      const to = new THREE.Vector3().subVectors(player.position, enemy.position);
      const dist = to.length();
      if (dist > 1.6) {
        to.normalize();
        enemy.position.x += to.x * 0.7 * dt;
        enemy.position.z += to.z * 0.7 * dt;
      }
      enemy.lookAt(player.position.x, 0, player.position.z);
      enemy.rotation.y += Math.PI;
    }
    // 挥刀
    if (player.userData.swing > 0) {
      player.userData.swing -= dt;
      const arm = player.userData.parts.armR;
      if (arm) arm.rotation.x = -Math.sin((0.25 - player.userData.swing) * 12) * 1.2;
    }
    attackCooldown = Math.max(0, attackCooldown - dt);
  }

  // 玩家/敌人呼吸
  player.position.y = Math.sin(t * 2) * 0.02;
  enemy.position.y = enemy.userData.dead ? enemy.position.y : Math.sin(t * 1.8 + 1) * 0.02;

  // 断肢物理
  for (let i = detached.length - 1; i >= 0; i--) {
    const p = detached[i];
    p.userData.life -= dt;
    p.userData.vel.y -= 9 * dt;
    p.position.addScaledVector(p.userData.vel, dt);
    p.rotation.x += p.userData.spin.x * dt;
    p.rotation.y += p.userData.spin.y * dt;
    p.rotation.z += p.userData.spin.z * dt;
    if (p.position.y < 0.15) {
      p.position.y = 0.15;
      p.userData.vel.y *= -0.3;
      p.userData.vel.x *= 0.7; p.userData.vel.z *= 0.7;
      p.userData.spin.multiplyScalar(0.7);
    }
    if (p.userData.life <= 0) { scene.remove(p); detached.splice(i, 1); }
  }
  // 血粒子
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i]; b.life -= dt;
    const arr = b.pts.geometry.attributes.position.array;
    for (let j = 0; j < b.vel.length; j++) {
      b.vel[j].y -= 7 * dt;
      arr[j * 3] += b.vel[j].x * dt;
      arr[j * 3 + 1] += b.vel[j].y * dt;
      arr[j * 3 + 2] += b.vel[j].z * dt;
      if (arr[j * 3 + 1] < 0.03) { arr[j * 3 + 1] = 0.03; b.vel[j].set(0, 0, 0); }
    }
    b.pts.geometry.attributes.position.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, b.life / 1.2);
    if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
  }
  // 血迹淡出
  for (let i = decals.length - 1; i >= 0; i--) {
    const d = decals[i]; d.life -= dt;
    d.obj.material.opacity = Math.max(0, d.life / 12 * 0.65);
    if (d.life <= 0) { scene.remove(d.obj); d.obj.material.dispose(); decals.splice(i, 1); }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
animate();
updateHud();
