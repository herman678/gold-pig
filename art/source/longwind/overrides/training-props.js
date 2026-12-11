// 练功房道具：兵器架、木人桩、饷银堆、香炉、沙袋。
// 用 Long Wind 的 PBR 贴图与光照，避免再出现纯色盒子。
import * as THREE from 'three';
import { loadPBR } from '../core/assets.js';
import { LAYERS } from '../core/globals.js';
import { patchMaterial } from '../core/atmosphere.js';

function mat(set, opts = {}) {
  return patchMaterial(new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap, roughnessMap: set.armMap,
    roughness: 1, metalness: 0, ...opts
  }));
}

export async function createTrainingProps(app) {
  const heightAt = app.world.heightAt;
  const root = new THREE.Group(); root.name = 'training-props';
  const wood = await loadPBR('weathered_planks');
  const linen = await loadPBR('rough_linen');
  const stone = await loadPBR('japanese_stone_wall');
  const leather = await loadPBR('brown_leather');
  const mWood = mat(wood, { color: 0x9c825f });
  const mLinen = mat(linen, { color: 0xcfc2a2 });
  const mStone = mat(stone, { color: 0x8b877d });
  const mLeather = mat(leather, { color: 0x6f4d33 });
  const mMetal = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x888a83, metalness: 0.65, roughness: 0.35 }));
  const mGold = patchMaterial(new THREE.MeshStandardMaterial({ color: 0xc79a36, metalness: 0.55, roughness: 0.32 }));
  const mRed = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x7d231d, roughness: 0.85 }));

  const add = (geo, m, x, y, z, parent = root, ry = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z); o.rotation.y = ry;
    o.castShadow = true; o.receiveShadow = true; o.layers.set(LAYERS.WORLD);
    parent.add(o); return o;
  };
  const y0 = (x, z) => heightAt(x, z);

  // ---------------- 兵器架 ×2
  function rack(x, z, ry) {
    const g = new THREE.Group(); g.position.set(x, y0(x, z) + 0.02, z); g.rotation.y = ry;
    add(new THREE.BoxGeometry(2.4, 0.14, 0.55), mWood, 0, 0.08, 0, g);
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.13, 2.0, 0.13), mWood, sx * 1.08, 1.02, 0, g);
      add(new THREE.BoxGeometry(0.18, 0.18, 0.38), mStone, sx * 1.08, 0.1, 0, g);
    }
    add(new THREE.BoxGeometry(2.35, 0.1, 0.12), mWood, 0, 0.55, 0, g);
    add(new THREE.BoxGeometry(2.35, 0.1, 0.12), mWood, 0, 1.55, 0, g);
    for (let i = 0; i < 5; i++) {
      const sx = -0.8 + i * 0.4;
      const shaft = add(new THREE.CylinderGeometry(0.025, 0.032, 2.05, 6), mWood, sx, 1.03, 0, g);
      shaft.rotation.z = (i - 2) * 0.02;
      add(new THREE.ConeGeometry(0.055, 0.25, 6), mMetal, sx, 2.15, 0, g);
      add(new THREE.BoxGeometry(0.06, 0.28, 0.06), mRed, sx, 1.72, 0.04, g);
    }
    root.add(g);
  }
  rack(-8.2, -4.2, Math.PI / 2);
  rack(8.2, -4.2, -Math.PI / 2);

  // ---------------- 木人桩 ×3
  function dummy(x, z, ry = 0) {
    const g = new THREE.Group(); g.position.set(x, y0(x, z) + 0.02, z); g.rotation.y = ry;
    add(new THREE.CylinderGeometry(0.42, 0.5, 0.18, 12), mStone, 0, 0.09, 0, g);
    add(new THREE.CylinderGeometry(0.1, 0.13, 1.5, 8), mWood, 0, 0.85, 0, g);
    add(new THREE.BoxGeometry(1.15, 0.12, 0.12), mWood, 0, 1.45, 0, g);
    const body = add(new THREE.CylinderGeometry(0.3, 0.23, 0.72, 10), mLinen, 0, 1.16, 0, g);
    add(new THREE.BoxGeometry(0.7, 0.1, 0.12), mLeather, 0, 0.95, 0, g);
    add(new THREE.SphereGeometry(0.18, 10, 8), mLinen, 0, 1.62, 0, g);
    for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5), mWood, 0, 0.8 + i * 0.3, 0.3, g);
    root.add(g);
  }
  dummy(-6.0, -1.5, 0.3);
  dummy(0, -6.0, 0);
  dummy(6.0, -1.5, -0.3);

  // 饷银堆已移除：金币直接由人形饷银怪死亡结算

  // ---------------- 香炉
  const bx = 0, bz = -10.4, by = y0(bx, bz);
  add(new THREE.CylinderGeometry(0.55, 0.7, 0.45, 12), mStone, bx, by + 0.24, bz, root);
  add(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 12), mStone, bx, by + 0.51, bz, root);
  for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(0.015, 0.018, 0.55, 6), mWood, bx - 0.12 + i * 0.12, by + 0.8, bz, root);
  const smoke = new THREE.PointLight(0xff8a3c, 1.4, 5, 2); smoke.position.set(bx, by + 1.1, bz); root.add(smoke);

  // ---------------- 沙袋架
  const sx = 6.2, sz = 5.2, sy = y0(sx, sz);
  add(new THREE.BoxGeometry(0.14, 2.4, 0.14), mWood, sx - 0.9, sy + 1.2, sz, root);
  add(new THREE.BoxGeometry(0.14, 2.4, 0.14), mWood, sx + 0.9, sy + 1.2, sz, root);
  add(new THREE.BoxGeometry(2.0, 0.14, 0.14), mWood, sx, sy + 2.4, sz, root);
  for (const dx of [-0.55, 0, 0.55]) {
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), mLeather, sx + dx, sy + 2.05, sz, root);
    add(new THREE.CylinderGeometry(0.16, 0.2, 0.65, 10), mLinen, sx + dx, sy + 1.4, sz, root);
  }
  // ---------------- 书案 / 赌桌（NPC 交互点）
  function desk(x, z, kind) {
    const y = y0(x, z);
    add(new THREE.BoxGeometry(1.7, 0.1, 0.75), mWood, x, y + 0.76, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 6), mWood, x + sx * 0.7, y + 0.38, z + sz * 0.28);
    }
    if (kind === 'book') {
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 0.05, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x8b6b3e, roughness: 0.9 }), x - 0.3 + i * 0.18, y + 0.84, z);
      add(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 8), mGold, x + 0.55, y + 0.88, z);
    } else {
      for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.07, 0.07, 0.07), mGold, x - 0.16 + i * 0.08, y + 0.84, z + (i % 2) * 0.1);
      add(new THREE.CylinderGeometry(0.08, 0.09, 0.13, 10), mLinen, x + 0.45, y + 0.87, z);
    }
  }
  desk(-6.3, -7.4, 'book');
  desk(-2.1, -7.4, 'dice');

  // ---------------- 回城光圈
  {
    const px = -3.8, pz = 3.6, py = y0(px, pz) + 0.03;
    const portal = new THREE.Group();
    portal.position.set(px, py, pz);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd47a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 64), ringMat);
    ring.rotation.x = -Math.PI / 2; portal.add(ring);
    const discMat = new THREE.MeshBasicMaterial({ color: 0xffc85a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.94, 48), discMat);
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; portal.add(disc);
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.98, 3.2, 32, 1, true), beamMat);
    beam.position.y = 1.6; portal.add(beam);
    const light = new THREE.PointLight(0xffcf72, 1.6, 6, 2); light.position.y = 0.8; portal.add(light);
    app.scene.add(portal);
    portal.traverse((o) => { if (o.isMesh) o.layers.set(LAYERS.WORLD); });
    app.trainingPortal = { x: px, z: pz };
    let pt = 0;
    app.add({
      update(dt) {
        pt += dt;
        portal.rotation.y += dt * 0.55;
        const k = 0.5 + 0.5 * Math.sin(pt * 2.4);
        ringMat.opacity = 0.62 + k * 0.3;
        discMat.opacity = 0.1 + k * 0.12;
        light.intensity = 1.1 + k * 1.1;
      }
    });
  }

  app.scene.add(root);

  // ---------------- 正堂牌匾：镇武馆
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 180;
    const g = c.getContext('2d');
    g.fillStyle = '#24170d'; g.fillRect(0, 0, 512, 180);
    g.strokeStyle = '#a47a35'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 164);
    g.fillStyle = '#e8c477'; g.font = 'bold 96px "Noto Serif SC", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('镇武馆', 256, 96);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, 0.12), mWood);
    plaque.position.set(0, 5.2, -10.15); plaque.castShadow = true; plaque.layers.set(LAYERS.WORLD);
    root.add(plaque);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.05),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.05 }));
    face.position.set(0, 5.2, -10.08); face.layers.set(LAYERS.WORLD); root.add(face);
  }

  return { root };
}
