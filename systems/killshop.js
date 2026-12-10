'use strict';

/**
 * 杀敌数兑换 / 打金效率抽奖。
 * 纯逻辑模块，不依赖网络和 DOM，方便先测数值，再接服务端。
 */

const KILL_SHOP = {
  costPerRoll: 10,
  maxBonus: 3.0,
  pityAfter: 10, // 连续 10 次没出 A 及以上，下一次保底 A
  rarities: [
    { key: 'C', name: '小赚', bonus: 0.02, weight: 45, color: '#b9a887' },
    { key: 'B', name: '手气不错', bonus: 0.04, weight: 25, color: '#7ee36b' },
    { key: 'A', name: '赌对了', bonus: 0.07, weight: 15, color: '#59c3ff' },
    { key: 'S', name: '大赚', bonus: 0.12, weight: 8, color: '#c084ff' },
    { key: 'SS', name: '暴富', bonus: 0.20, weight: 5, color: '#ffb84b' },
    { key: 'SSS', name: '赌神附体', bonus: 0.35, weight: 2, color: '#ff5c3d' }
  ]
};

const A_PLUS = new Set(['A', 'S', 'SS', 'SSS']);

function createState() {
  return { kills: 0, rolls: 0, bonus: 0, pity: 0, last: null, history: [] };
}

function addKills(state, amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  state.kills += n;
  return state.kills;
}

function canRoll(state) {
  return state.kills >= KILL_SHOP.costPerRoll && state.bonus < KILL_SHOP.maxBonus;
}

function pickWeighted(items, rng) {
  const total = items.reduce((s, x) => s + x.weight, 0);
  let r = rng() * total;
  for (const item of items) {
    r -= item.weight;
    if (r < 0) return item;
  }
  return items[items.length - 1];
}

function roll(state, rng = Math.random) {
  if (state.bonus >= KILL_SHOP.maxBonus) {
    return { ok: false, error: '打金效率已达上限' };
  }
  if (state.kills < KILL_SHOP.costPerRoll) {
    return { ok: false, error: `需要 ${KILL_SHOP.costPerRoll} 杀敌数` };
  }

  state.kills -= KILL_SHOP.costPerRoll;
  state.rolls += 1;

  const forced = state.pity >= KILL_SHOP.pityAfter;
  const pool = forced
    ? KILL_SHOP.rarities.filter(x => A_PLUS.has(x.key))
    : KILL_SHOP.rarities;

  const rarity = pickWeighted(pool, rng);
  const before = state.bonus;
  state.bonus = Math.min(KILL_SHOP.maxBonus, state.bonus + rarity.bonus);

  if (A_PLUS.has(rarity.key)) state.pity = 0;
  else state.pity += 1;

  const result = {
    ok: true,
    rarity: rarity.key,
    name: rarity.name,
    bonus: rarity.bonus,
    color: rarity.color,
    forced,
    before,
    after: state.bonus,
    capped: state.bonus >= KILL_SHOP.maxBonus
  };
  state.last = result;
  state.history.unshift(result);
  state.history = state.history.slice(0, 20);
  return result;
}

function snapshot(state) {
  return {
    kills: state.kills,
    costPerRoll: KILL_SHOP.costPerRoll,
    rolls: state.rolls,
    bonus: state.bonus,
    pity: state.pity,
    pityAfter: KILL_SHOP.pityAfter,
    maxBonus: KILL_SHOP.maxBonus,
    last: state.last,
    canRoll: canRoll(state)
  };
}

module.exports = { KILL_SHOP, createState, addKills, canRoll, roll, snapshot };
