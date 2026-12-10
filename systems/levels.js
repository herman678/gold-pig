'use strict';

const MAX_LEVEL = 100;
const RANKS = [
  {
    name: '新兵', cap: 15,
    exam: { bossName: '百户考官', hp: 2200, damage: 35, rewardAttack: 25, rewardHp: 200 }
  },
  {
    name: '百户', cap: 30,
    exam: { bossName: '千总考官', hp: 9500, damage: 85, rewardAttack: 65, rewardHp: 550 }
  },
  {
    name: '千总', cap: 45,
    exam: { bossName: '游击将军考官', hp: 36000, damage: 175, rewardAttack: 150, rewardHp: 1300 }
  },
  {
    name: '游击将军', cap: 60,
    exam: { bossName: '参将考官', hp: 120000, damage: 320, rewardAttack: 320, rewardHp: 2800 }
  },
  {
    name: '参将', cap: 75,
    exam: { bossName: '副总兵考官', hp: 360000, damage: 540, rewardAttack: 650, rewardHp: 5500 }
  },
  {
    name: '副总兵', cap: 90,
    exam: { bossName: '镇国大将军考官', hp: 950000, damage: 850, rewardAttack: 1300, rewardHp: 11000 }
  },
  {
    name: '镇国大将军', cap: 100, exam: null
  }
];
const XP_RULES = {
  pack: { 1: 10, 2: 22, 3: 45 },
  wave: 15,
  boss5: 300,
  boss10: 1200,
  savedBoss: 500
};

function xpToNext(level) {
  return 50 + (Math.max(1, Math.min(MAX_LEVEL, level)) - 1) * 25;
}
function rankOf(state) {
  const i = Math.max(0, Math.min(RANKS.length - 1, Number(state.rank) || 0));
  state.rank = i;
  return RANKS[i];
}
function levelCap(state) { return rankOf(state).cap; }
function canLevel(state) { return state.level < levelCap(state); }
function canExam(state) {
  const rank = rankOf(state);
  return !!rank.exam && state.level >= rank.cap && !state.examActive;
}
function titleFor(state) { return rankOf(state).name; }
function attackBonus(state) { return (Math.max(1, state.level) - 1) * 3 + (state.rankAttack || 0); }
function hpBonus(state) { return (Math.max(1, state.level) - 1) * 25 + (state.rankHp || 0); }

function addXp(state, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  if (!state) return { levels: 0, capped: false };
  state.xp = (state.xp || 0) + gain;
  let levels = 0;
  while (canLevel(state) && state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level += 1;
    levels += 1;
  }
  const capped = !canLevel(state);
  if (capped) state.xp = Math.min(state.xp, xpToNext(state.level));
  return { levels, capped, level: state.level, xp: state.xp, need: xpToNext(state.level) };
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
  const exam = rank.exam;
  return {
    level: state.level || 1,
    xp: state.xp || 0,
    need: xpToNext(state.level),
    cap: rank.cap,
    rank: state.rank,
    rankName: rank.name,
    canExam: canExam(state),
    examActive: !!state.examActive,
    exam: exam ? { bossName: exam.bossName, hp: exam.hp, damage: exam.damage, rewardAttack: exam.rewardAttack, rewardHp: exam.rewardHp } : null,
    rankAttack: state.rankAttack || 0,
    rankHp: state.rankHp || 0,
    levelAttack: attackBonus(state),
    levelHp: hpBonus(state)
  };
}

module.exports = {
  MAX_LEVEL, RANKS, XP_RULES,
  xpToNext, rankOf, levelCap, canLevel, canExam, titleFor,
  attackBonus, hpBonus, addXp, promote, snapshot
};
