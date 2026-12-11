'use strict';

const CONFIG = require('../config/game-config.json');
const MAX_LEVEL = CONFIG.playerConfig.maxLevel;
const CAP_DEFS = CONFIG.levelCaps;
const EXAM_BOSSES = require('../config/exam-bosses.json').examBosses;

// 四段官职：每个官职对应一个等级上限；完成后解锁下一上限
const RANKS = [
  { name: '新兵', cap: 10, exam: { bossName: EXAM_BOSSES[0].name, hp: EXAM_BOSSES[0].hp, damage: EXAM_BOSSES[0].atk, interval: EXAM_BOSSES[0].attackInterval, rewardAttack: 10, rewardHp: 80 } },
  { name: '百户', cap: 30, exam: { bossName: EXAM_BOSSES[1].name, hp: EXAM_BOSSES[1].hp, damage: EXAM_BOSSES[1].atk, interval: EXAM_BOSSES[1].attackInterval, rewardAttack: 30, rewardHp: 300 } },
  { name: '千总', cap: 50, exam: { bossName: EXAM_BOSSES[2].name, hp: EXAM_BOSSES[2].hp, damage: EXAM_BOSSES[2].atk, interval: EXAM_BOSSES[2].attackInterval, rewardAttack: 80, rewardHp: 800 } },
  { name: '游击将军', cap: 80, exam: { bossName: EXAM_BOSSES[3].name, hp: EXAM_BOSSES[3].hp, damage: EXAM_BOSSES[3].atk, interval: EXAM_BOSSES[3].attackInterval, rewardAttack: 200, rewardHp: 2500 } },
  { name: '镇国大将军', cap: 100, exam: null }
];
const XP_RULES = {
  pack: { 1: 10, 2: 40, 3: 150 },
  wave: 15,
  boss5: 300,
  boss10: 1200,
  savedBoss: 500
};

function xpToNext(level) {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  if (lv >= MAX_LEVEL) return 0;
  if (lv <= 20) return lv * 50;
  if (lv <= 50) return lv * 120 + (lv - 20) ** 2 * 15;
  return lv * 300 + (lv - 50) ** 2 * 40;
}
function rankOf(state) {
  const i = Math.max(0, Math.min(RANKS.length - 1, Number(state.rank) || 0));
  state.rank = i;
  return RANKS[i];
}
function levelCap(state) { return rankOf(state).cap; }
function nextCap(state) {
  const def = CAP_DEFS.find((c) => c.capLevel === levelCap(state));
  return def ? def.nextCap : null;
}
function capRequirement(state) {
  return CAP_DEFS.find((c) => c.capLevel === levelCap(state)) || null;
}
function isCapped(state) { return state.level >= levelCap(state) || state.level >= MAX_LEVEL; }
function canLevel(state) { return !isCapped(state); }
function canExam(state) {
  const rank = rankOf(state);
  return !!rank.exam && state.level >= rank.cap && !state.examActive;
}
function titleFor(state) { return rankOf(state).name; }
function attackBonus(state) { return (Math.max(1, state.level) - 1) * 3 + (state.rankAttack || 0); }
function hpBonus(state) { return (Math.max(1, state.level) - 1) * 25 + (state.rankHp || 0); }

/**
 * 严格卡级：
 * - 达到上限后不再获得经验，xp 强制 0。
 * - 升级瞬间到达上限时，多余经验直接丢弃，xp 严格 0。
 */
function addXp(state, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  if (!state) return { levels: 0, capped: false, expLost: 0 };
  if (isCapped(state)) {
    state.xp = 0;
    return { levels: 0, capped: true, level: state.level, xp: 0, need: 0, expLost: gain };
  }
  state.xp = (state.xp || 0) + gain;
  let levels = 0;
  let expLost = 0;
  while (canLevel(state)) {
    const need = xpToNext(state.level);
    if (state.xp < need) break;
    state.xp -= need;
    state.level += 1;
    levels += 1;
    if (isCapped(state)) {
      expLost = state.xp;
      state.xp = 0;
      break;
    }
  }
  return {
    levels, capped: isCapped(state), level: state.level, xp: state.xp,
    need: isCapped(state) ? 0 : xpToNext(state.level), expLost
  };
}
function promote(state) {
  if (!canExam(state)) return null;
  const rank = rankOf(state);
  state.rank = Math.min(RANKS.length - 1, state.rank + 1);
  state.rankAttack = (state.rankAttack || 0) + rank.exam.rewardAttack;
  state.rankHp = (state.rankHp || 0) + rank.exam.rewardHp;
  state.xp = 0;
  return {
    rank: state.rank,
    name: RANKS[state.rank].name,
    cap: RANKS[state.rank].cap,
    attack: rank.exam.rewardAttack,
    hp: rank.exam.rewardHp
  };
}
function snapshot(state) {
  const rank = rankOf(state);
  const cap = rank.cap;
  const capped = isCapped(state);
  return {
    level: state.level || 1,
    xp: capped ? 0 : (state.xp || 0),
    need: capped ? 0 : xpToNext(state.level),
    cap,
    capped,
    nextCap: nextCap(state),
    capRequirement: capRequirement(state),
    rank: state.rank,
    rankName: rank.name,
    canExam: canExam(state),
    examActive: !!state.examActive,
    exam: rank.exam ? { bossName: rank.exam.bossName, hp: rank.exam.hp, damage: rank.exam.damage, rewardAttack: rank.exam.rewardAttack, rewardHp: rank.exam.rewardHp } : null,
    rankAttack: state.rankAttack || 0,
    rankHp: state.rankHp || 0,
    levelAttack: attackBonus(state),
    levelHp: hpBonus(state)
  };
}

module.exports = {
  MAX_LEVEL, RANKS, XP_RULES,
  xpToNext, rankOf, levelCap, nextCap, capRequirement, isCapped, canLevel, canExam, titleFor,
  attackBonus, hpBonus, addXp, promote, snapshot
};
