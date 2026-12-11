// 练功房 5 只饷银怪：复用 Long Wind 的 bandit 骨骼/动作，金色材质，围绕场地站桩。
// 单位间不碰撞（game._separate 已关闭），边界碰撞仍生效。
export function spawnTrainingMobs(game) {
  if (!game || game.__trainingMobs) return;
  game.__trainingMobs = true;
  const spots = [
    [-1.2, -4.6], [0, -5.4], [1.2, -4.6], [-0.6, -6.4], [0.6, -6.4]
  ];
  const gold = 0xc79a36;
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    const e = game.spawnEnemy('bandit', x, z, Math.atan2(-x, -z), { name: '饷银怪', sub: `${i + 1}/5` });
    if (!e) continue;
    e.hp = e.maxHp = 260;
    // 经济怪：站桩聚集，不追人、不走位，只有玩家靠近才挨打
    e.holdUntil = 1e9;
    e.group.scale.setScalar(0.92);
    e.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const c = m.clone();
        if (c.color) c.color.setHex(gold);
        if ('metalness' in c) c.metalness = 0.25;
        if ('roughness' in c) c.roughness = 0.55;
        if ('emissive' in c) { c.emissive.setHex(0x3a2205); c.emissiveIntensity = 0.3; }
        return c;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
  }
}
