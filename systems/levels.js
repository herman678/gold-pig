'use strict';

const MAX_LEVEL = 100;
const TITLES = [
  { min: 1, max: 14, name: '哨官' },
  { min: 15, max: 29, name: '千总' },
  { min: 30, max: 49, name: '游击将军' },
  { min: 50, max: 69, name: '参将' },
  { min: 70, max: 89, name: '副总兵' },
  { min: 90, max: 100, name: '镇国大将军' }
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
function titleFor(level) {
  const n = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return (TITLES.find(t => n >= t.min && n <= t.max) || TITLES[TITLES.length - 1]).name;
}
function attackBonus(level) { return (Math.max(1, level) - 1) * 3; }
function hpBonus(level) { return (Math.max(1, level) - 1) * 25; }

function addXp(state, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  if (!state || state.level >= MAX_LEVEL) {
    if (state) { state.level = Math.min(MAX_LEVEL, state.level); state.xp = 0; }
    return { levels: 0, level: state ? state.level : 1, xp: 0, need: 0 };
  }
  state.xp = (state.xp || 0) + gain;
  let levels = 0;
  while (state.level < MAX_LEVEL && state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level += 1;
    levels += 1;
  }
  if (state.level >= MAX_LEVEL) state.xp = 0;
  return {
    levels,
    level: state.level,
    xp: state.xp,
    need: state.level >= MAX_LEVEL ? 0 : xpToNext(state.level)
  };
}
function snapshot(state) {
  const level = state.level || 1;
  return {
    level,
    xp: state.xp || 0,
    need: level >= MAX_LEVEL ? 0 : xpToNext(level),
    title: titleFor(level),
    levelAttack: attackBonus(level),
    levelHp: hpBonus(level)
  };
}

module.exports = {
  MAX_LEVEL, TITLES, XP_RULES,
  xpToNext, titleFor, attackBonus, hpBonus, addXp, snapshot
};
