'use strict';

/**
 * 斩首杀敌兑换 / 军机赌局（两页）
 * 第 1 页：8 个固定条目抽奖，未收集优先；集齐 8 条解锁第 2 页。
 * 第 2 页：每人独立库存 + 限购，售罄锁定。
 * 纯逻辑，不依赖网络/DOM。
 */

const ROLL_COST = 15;
const FIVE_COST = 70;
const PAGE1_COUNT = 8;

const PAGE1 = [
  { key: 'grain', name: '漕运催饷令', weight: 22, desc: '金币效率 +8%', effect: { gold: 0.08 } },
  { key: 'salt', name: '盐铁专营批文', weight: 12, desc: '金币效率 +18%', effect: { gold: 0.18 } },
  { key: 'kill15', name: '连营斩首令', weight: 18, desc: '杀敌加成 +15%', effect: { kill: 0.15 } },
  { key: 'kill30', name: '百战功勋簿', weight: 10, desc: '杀敌加成 +30%', effect: { kill: 0.30 } },
  { key: 'crit6', name: '戚家锋刃诀', weight: 16, desc: '暴击率 +6%', effect: { crit: 0.06 } },
  { key: 'crit14', name: '破军会心谱', weight: 8, desc: '暴击率 +14%', effect: { crit: 0.14 } },
  { key: 'silver', name: '随军散碎银两', weight: 9, desc: '立刻获得 150 × 当前波数 饷银', effect: { silverPerWave: 150 } },
  { key: 'treasure', name: '聚宝金盆附体', weight: 5, desc: '金币效率 +25% + 暴击率 +8%', effect: { gold: 0.25, crit: 0.08 } }
];

const PAGE2 = [
  { key: 'seal', name: '皇商金印', cost: 45, limit: 2, stock: 6, desc: '金币效率 +20%', effect: { gold: 0.20 } },
  { key: 'archive', name: '锦衣卫密档', cost: 40, limit: 2, stock: 6, desc: '杀敌加成 +25%', effect: { kill: 0.25 } },
  { key: 'dragon', name: '龙渊点睛录', cost: 40, limit: 2, stock: 6, desc: '暴击率 +12%', effect: { crit: 0.12 } },
  { key: 'cannon', name: '镇国神机炮台令', cost: 60, limit: 1, stock: 4, desc: '攻击力 +180', effect: { attack: 180 } },
  { key: 'wind', name: '疾风骤雨卷', cost: 55, limit: 1, stock: 4, desc: '攻速 +0.35', effect: { speed: 0.35 } },
  { key: 'jade', name: '明末传国玉玺碎片', cost: 90, limit: 1, stock: 2, desc: '金币效率 +30% + 暴击率 +10% + 杀敌加成 +20%', effect: { gold: 0.30, crit: 0.10, kill: 0.20 } }
];

const CAPS = { gold: 3.0, kill: 1.0, crit: 0.75 };

function createState() {
  return {
    kills: 0,
    rolls: 0,
    collected: PAGE1.map(() => false),
    bonuses: { kill: 0, gold: 0, crit: 0 },
    extras: { attack: 0, speed: 0 },
    stock: Object.fromEntries(PAGE2.map(i => [i.key, i.stock])),
    bought: Object.fromEntries(PAGE2.map(i => [i.key, 0])),
    history: [],
    last: null
  };
}

function addKills(state, amount) {
  state.kills += Math.max(0, Math.floor(Number(amount) || 0));
  return state.kills;
}

function isPage2Unlocked(state) {
  return state.collected.every(Boolean);
}

function canRoll(state) {
  return state.kills >= ROLL_COST;
}
function canRollFive(state) {
  return state.kills >= FIVE_COST;
}

function clampBonus(key, value) {
  const cap = CAPS[key];
  return Math.min(cap, Math.round(value * 100) / 100);
}

function applyEffect(state, effect) {
  const before = { ...state.bonuses };
  if (effect.gold) state.bonuses.gold = clampBonus('gold', state.bonuses.gold + effect.gold);
  if (effect.kill) state.bonuses.kill = clampBonus('kill', state.bonuses.kill + effect.kill);
  if (effect.crit) state.bonuses.crit = clampBonus('crit', state.bonuses.crit + effect.crit);
  if (effect.attack) state.extras.attack += effect.attack;
  if (effect.speed) state.extras.speed = Math.round((state.extras.speed + effect.speed) * 100) / 100;
  return { before, after: { ...state.bonuses } };
}

function pickIndex(items, weights, rng) {
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r < 0) return i;
  }
  return items.length - 1;
}

function drawOne(state, wave, rng) {
  const missing = PAGE1.map((e, i) => i).filter(i => !state.collected[i]);
  const pool = missing.length ? missing : PAGE1.map((e, i) => i);
  const weights = pool.map(i => PAGE1[i].weight);
  const idx = pool[pickIndex(pool, weights, rng)];
  const entry = PAGE1[idx];
  const isNew = !state.collected[idx];

  let silver = 0;
  let bonus = null;
  if (isNew) {
    if (entry.effect.silverPerWave) silver += entry.effect.silverPerWave * Math.max(1, Number(wave) || 1);
    bonus = applyEffect(state, entry.effect);
    state.collected[idx] = true;
  } else {
    // 重复只给安慰饷银，不再叠永久属性
    silver += 50 * Math.max(1, Number(wave) || 1);
  }

  const result = {
    ok: true,
    entry: entry.key,
    name: entry.name,
    desc: entry.desc,
    isNew,
    silver,
    page2Unlocked: isPage2Unlocked(state),
    collectedCount: state.collected.filter(Boolean).length,
    totalCount: PAGE1_COUNT,
    bonuses: { ...state.bonuses },
    bonusChange: bonus
  };
  state.last = result;
  state.history.unshift(result);
  state.history = state.history.slice(0, 20);
  return result;
}

function roll(state, wave = 1, rng = Math.random) {
  if (state.kills < ROLL_COST) return { ok: false, error: `需要 ${ROLL_COST} 斩首数` };
  state.kills -= ROLL_COST;
  state.rolls += 1;
  return drawOne(state, wave, rng);
}

function rollFive(state, wave = 1, rng = Math.random) {
  if (state.kills < FIVE_COST) return { ok: false, error: `需要 ${FIVE_COST} 斩首数` };
  state.kills -= FIVE_COST;
  const results = [];
  for (let i = 0; i < 5; i++) {
    state.rolls += 1;
    results.push(drawOne(state, wave, rng));
  }
  return {
    ok: true,
    results,
    totalSilver: results.reduce((s, r) => s + r.silver, 0),
    page2Unlocked: isPage2Unlocked(state),
    collectedCount: state.collected.filter(Boolean).length,
    totalCount: PAGE1_COUNT
  };
}

function exchange(state, key) {
  if (!isPage2Unlocked(state)) return { ok: false, error: '第 2 页尚未解锁，先集齐第 1 页 8 个条目' };
  const item = PAGE2.find(i => i.key === key);
  if (!item) return { ok: false, error: '兑换物不存在' };
  const stock = state.stock[item.key] || 0;
  const bought = state.bought[item.key] || 0;
  if (stock <= 0) return { ok: false, error: `${item.name} 已售罄` };
  if (bought >= item.limit) return { ok: false, error: `${item.name} 已达个人限购 ${item.limit} 次` };
  if (state.kills < item.cost) return { ok: false, error: `需要 ${item.cost} 斩首数` };

  state.kills -= item.cost;
  state.stock[item.key] = stock - 1;
  state.bought[item.key] = bought + 1;
  const bonus = applyEffect(state, item.effect);
  return {
    ok: true,
    item: item.key,
    name: item.name,
    cost: item.cost,
    desc: item.desc,
    bonusChange: bonus,
    stockLeft: state.stock[item.key],
    bought: state.bought[item.key]
  };
}

function snapshot(state) {
  return {
    kills: state.kills,
    rollCost: ROLL_COST,
    fiveCost: FIVE_COST,
    rolls: state.rolls,
    page2Unlocked: isPage2Unlocked(state),
    collectedCount: state.collected.filter(Boolean).length,
    totalCount: PAGE1_COUNT,
    bonuses: { ...state.bonuses },
    caps: { ...CAPS },
    extras: { ...state.extras },
    canRoll: canRoll(state),
    canRollFive: canRollFive(state),
    page1: PAGE1.map((e, i) => ({
      key: e.key, name: e.name, desc: e.desc, weight: e.weight, collected: state.collected[i]
    })),
    page2: PAGE2.map(item => ({
      key: item.key, name: item.name, desc: item.desc, cost: item.cost,
      limit: item.limit, stock: state.stock[item.key], bought: state.bought[item.key] || 0
    })),
    last: state.last,
    history: state.history
  };
}

module.exports = {
  ROLL_COST, FIVE_COST, PAGE1, PAGE2, CAPS,
  createState, addKills, isPage2Unlocked, canRoll, canRollFive,
  roll, rollFive, exchange, snapshot
};
