'use strict';

const assert = require('assert');
const L = require('../systems/levels');

assert.strictEqual(L.RANKS.length, 7);
assert.strictEqual(L.xpToNext(1), 50);
assert.strictEqual(L.xpToNext(2), 75);
assert.strictEqual(L.xpToNext(100), 2525);

let s = { level: 1, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
assert.strictEqual(L.titleFor(s), '新兵');
assert.strictEqual(L.levelCap(s), 15);
assert.strictEqual(L.canExam(s), false);
s.level = 15; s.xp = L.xpToNext(15);
assert.strictEqual(L.canExam(s), true);
const before = L.attackBonus(s);
const p = L.promote(s);
assert.ok(p);
assert.strictEqual(s.rank, 1);
assert.strictEqual(L.titleFor(s), '百户');
assert.strictEqual(L.levelCap(s), 30);
assert.strictEqual(L.attackBonus(s), before + 25);
assert.strictEqual(s.rankHp, 200);
assert.strictEqual(L.canExam(s), false);
assert.strictEqual(s.xp, 0);

// 卡级：15 级后经验封顶，不再升级
s = { level: 14, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
L.addXp(s, 400);
assert.strictEqual(s.level, 15);
assert.ok(s.xp <= L.xpToNext(15));
const r = L.addXp(s, 9999);
assert.strictEqual(r.capped, true);
assert.strictEqual(s.level, 15);

// 最终官职不再有考官
s = { level: 90, xp: 0, rank: 5, rankAttack: 0, rankHp: 0 };
assert.strictEqual(L.canExam(s), true);
L.promote(s);
assert.strictEqual(L.titleFor(s), '镇国大将军');
assert.strictEqual(L.canExam(s), false);
assert.strictEqual(L.levelCap(s), 100);

console.log('LEVELS_TESTS_OK', { ranks: L.RANKS.length, xp1: L.xpToNext(1), max: L.MAX_LEVEL });
