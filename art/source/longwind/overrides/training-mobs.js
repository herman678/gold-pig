// 练功房 5 只饷银怪：Long Wind 人形 bandit 染金，集中站桩，不追人。
// 经济怪：死亡直接掉金币；单位间不碰撞（game._separate 已关闭）。
import { bus } from '../core/bus.js';

const SPOTS = [
  [-1.25, -4.6], [0, -5.35], [1.25, -4.6], [-0.6, -6.45], [0.6, -6.45]
];
const TIERS = {
  1: { hp: 260, gold: 20, dmg: 6 },
  2: { hp: 520, gold: 45, dmg: 9 },
  3: { hp: 900, gold: 90, dmg: 13 }
};
let tier = 1;

export function spawnTrainingMobs(game) {
  if (!game || game.__trainingMobs) return;
  game.__trainingMobs = true;
  const rewards = new Map();
  const list = [];
  const gold = 0xc79a36;

  function tune(e, cfg) {
    e.hp = e.maxHp = cfg.hp;
    e.__gold = cfg.gold;
    e.__dmg = cfg.dmg;
    e.holdUntil = 1e9;
  }

  for (let i = 0; i < SPOTS.length; i++) {
    const [x, z] = SPOTS[i];
    const e = game.spawnEnemy('bandit', x, z, Math.atan2(-x, -z), { name: '饷银怪', sub: `${i + 1}/5` });
    if (!e) continue;
    tune(e, TIERS[1]);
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
    rewards.set(e.id, i);
    list.push(e);
  }

  // 死亡结算：直接加金币
  bus.on('enemy:death', ({ id }) => {
    const e = list.find((x) => x.id === id);
    if (!e || !e.__gold) return;
    const total = (window.__trainingGold || 0) + e.__gold;
    window.__trainingGold = total;
    dispatchEvent(new CustomEvent('training:gold', { detail: { amount: e.__gold, total } }));
  });

  // 档位切换：改 HP/金币/伤害
  addEventListener('training:tier', (ev) => {
    tier = Number(ev.detail?.tier) || 1;
    const cfg = TIERS[tier] || TIERS[1];
    for (const e of list) if (e.active && e.alive) tune(e, cfg);
  });

  // 站桩输出：玩家靠近金币堆时持续掉血
  let tick = 0;
  game.app.add({
    update(dt) {
      tick += dt;
      if (tick < 1.2) return;
      tick = 0;
      const P = game.player;
      if (!P || !P.alive || P.invulnerable) return;
      for (const e of list) {
        if (!e.active || !e.alive) continue;
        const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
        if (dx * dx + dz * dz > 2.4 * 2.4) continue;
        const d = Math.hypot(dx, dz) || 1;
        P.onHurt({ damage: e.__dmg || 6, dirX: dx / d, dirZ: dz / d, heavy: false, knockdown: false });
        break;
      }
    }
  });
}
