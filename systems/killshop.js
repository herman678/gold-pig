'use strict';

/**
 * 杀敌数双页系统 v2
 * 第一页：20 杀敌抽一次；一发入魂每局免费 1 次（有概率不触发）
 * 第二页：全收集解锁；60 杀敌抽一次，均衡池 + 小概率大奖
 * 纯逻辑，不依赖网络/DOM。
 */

const ROLL_COST = 20;
const HIGH_COST = 60;
const LUCKY_CHANCE = 0.35;

const PAGE1 = [
  { key: 'gold8', name: '漕运催饷令', weight: 22, desc: '金币效率 +8%', effect: { gold: 0.08 } },
  { key: 'gold18', name: '盐铁专营批文', weight: 12, desc: '金币效率 +18%', effect: { gold: 0.18 } },
  { key: 'kill15', name: '连营斩首令', weight: 18, desc: '杀敌加成 +15%', effect: { kill: 0.15 } },
  { key: 'kill30', name: '百战功勋簿', weight: 10, desc: '杀敌加成 +30%', effect: { kill: 0.30 } },
  { key: 'crit6', name: '戚家锋刃诀', weight: 16, desc: '暴击率 +6%', effect: { crit: 0.06 } },
  { key: 'crit14', name: '破军会心谱', weight: 8, desc: '暴击率 +14%', effect: { crit: 0.14 } },
  { key: 'atk50', name: '百炼刀谱', weight: 9, desc: '攻击力 +50', effect: { attack: 50 } },
  { key: 'spd15', name: '疾风步法', weight: 5, desc: '攻速 +0.15', effect: { speed: 0.15 } }
];

const PAGE2 = [
  { key: 'h_gold20', name: '皇商密约', weight: 30, desc: '金币效率 +20%', effect: { gold: 0.20 } },
  { key: 'h_kill25', name: '军功世袭状', weight: 24, desc: '杀敌加成 +25%', effect: { kill: 0.25 } },
  { key: 'h_crit12', name: '百步穿杨诀', weight: 20, desc: '暴击率 +12%', effect: { crit: 0.12 } },
  { key: 'h_atk120', name: '神机武备志', weight: 14, desc: '攻击力 +120', effect: { attack: 120 } },
  { key: 'h_spd25', name: '踏阵疾行术', weight: 10, desc: '攻速 +0.25', effect: { speed: 0.25 } },
  { key: 'h_jackpot', name: '天命所归', weight: 2, desc: '金币效率 +60% + 暴击率 +20% + 攻击力 +300', effect: { gold: 0.60, crit: 0.20, attack: 300 }, jackpot: true }
];

const CAPS = { gold: 3.0, kill: 1.0, crit: 0.75 };
const PAGE1_COUNT = PAGE1.length;

function createState() {
  return {
    kills: 0,
    luckyUsed: false,
    collected: PAGE1.map(() => false),
    bonuses: { kill: 0, gold: 0, crit: 0 },
    extras: { attack: 0, speed: 0 },
    rolls: 0,
    history: [],
    last: null
  };
}
function addKills(state, amount) {
  state.kills += Math.max(0, Math.floor(Number(amount) || 0));
  return state.kills;
}
function isPage2Unlocked(state) { return state.collected.every(Boolean); }
function canRoll(state) { return state.kills >= ROLL_COST; }
function canLucky(state) { return !state.luckyUsed; }
function canHigh(state) { return isPage2Unlocked(state) && state.kills >= HIGH_COST; }

function clamp(key, value) {
  return Math.min(CAPS[key], Math.round(value * 100) / 100);
}
function applyEffect(state, effect) {
  if (effect.gold) state.bonuses.gold = clamp('gold', state.bonuses.gold + effect.gold);
  if (effect.kill) state.bonuses.kill = clamp('kill', state.bonuses.kill + effect.kill);
  if (effect.crit) state.bonuses.crit = clamp('crit', state.bonuses.crit + effect.crit);
  if (effect.attack) state.extras.attack += effect.attack;
  if (effect.speed) state.extras.speed = Math.round((state.extras.speed + effect.speed) * 100) / 100;
}
function weightedPick(items, rng) {
  const total = items.reduce((s, x) => s + x.weight, 0);
  let r = rng() * total;
  for (const item of items) { r -= item.weight; if (r < 0) return item; }
  return items[items.length - 1];
}
function drawPage1(state, rng) {
  const missing = PAGE1.map((e, i) => i).filter(i => !state.collected[i]);
  const pool = missing.length ? missing.map(i => PAGE1[i]) : PAGE1;
  const entry = weightedPick(pool, rng);
  const isNew = !state.collected[PAGE1.indexOf(entry)];
  applyEffect(state, entry.effect);
  if (isNew) state.collected[PAGE1.indexOf(entry)] = true;
  const result = {
    ok: true, entry: entry.key, name: entry.name, desc: entry.desc, isNew,
    bonuses: { ...state.bonuses }, extras: { ...state.extras },
    collectedCount: state.collected.filter(Boolean).length, totalCount: PAGE1_COUNT,
    page2Unlocked: isPage2Unlocked(state)
  };
  state.last = result;
  state.history.unshift(result);
  state.history = state.history.slice(0, 20);
  return result;
}
function roll(state, rng = Math.random) {
  if (state.kills < ROLL_COST) return { ok: false, error: `需要 ${ROLL_COST} 杀敌数` };
  state.kills -= ROLL_COST;
  state.rolls += 1;
  return drawPage1(state, rng);
}
function lucky(state, rng = Math.random) {
  if (state.luckyUsed) return { ok: false, error: '本局一发入魂已用过' };
  state.luckyUsed = true;
  if (rng() > LUCKY_CHANCE) return { ok: true, triggered: false, text: '一发入魂未触发' };
  state.rolls += 1;
  const r = drawPage1(state, rng);
  r.triggered = true;
  return r;
}
function rollHigh(state, rng = Math.random) {
  if (!isPage2Unlocked(state)) return { ok: false, error: '第 2 页尚未解锁，先集齐第 1 页 8 个条目' };
  if (state.kills < HIGH_COST) return { ok: false, error: `需要 ${HIGH_COST} 杀敌数` };
  state.kills -= HIGH_COST;
  state.rolls += 1;
  const entry = weightedPick(PAGE2, rng);
  applyEffect(state, entry.effect);
  const result = {
    ok: true, entry: entry.key, name: entry.name, desc: entry.desc,
    jackpot: !!entry.jackpot, bonuses: { ...state.bonuses }, extras: { ...state.extras }
  };
  state.last = result;
  state.history.unshift(result);
  state.history = state.history.slice(0, 20);
  return result;
}

function snapshot(state) {
  return {
    kills: state.kills,
    rollCost: ROLL_COST,
    highCost: HIGH_COST,
    rolls: state.rolls,
    luckyUsed: state.luckyUsed,
    page2Unlocked: isPage2Unlocked(state),
    collectedCount: state.collected.filter(Boolean).length,
    totalCount: PAGE1_COUNT,
    bonuses: { ...state.bonuses },
    extras: { ...state.extras },
    caps: { ...CAPS },
    canRoll: canRoll(state),
    canLucky: canLucky(state),
    canHigh: canHigh(state),
    page1: PAGE1.map((e, i) => ({ key: e.key, name: e.name, desc: e.desc, weight: e.weight, collected: state.collected[i] })),
    page2: PAGE2.map(e => ({ key: e.key, name: e.name, desc: e.desc, weight: e.weight, jackpot: !!e.jackpot })),
    last: state.last,
    history: state.history
  };
}

module.exports = {
  ROLL_COST, HIGH_COST, LUCKY_CHANCE, PAGE1, PAGE2, CAPS,
  createState, addKills, isPage2Unlocked, canRoll, canLucky, canHigh,
  roll, lucky, rollHigh, snapshot
};
