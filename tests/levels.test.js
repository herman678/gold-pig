'use strict';

const assert = require('assert');
const L = require('../systems/levels');

assert.strictEqual(L.MAX_LEVEL, 100);
assert.strictEqual(L.xpToNext(1), 50);
assert.strictEqual(L.xpToNext(20), 1000);
assert.strictEqual(L.xpToNext(21), 21 * 120 + 15);
assert.strictEqual(L.xpToNext(50), 50 * 120 + 30 ** 2 * 15);
assert.strictEqual(L.xpToNext(51), 51 * 300 + 40);
assert.strictEqual(L.xpToNext(100), 0);

let s = { level: 1, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
assert.strictEqual(L.levelCap(s), 10);
assert.strictEqual(L.isCapped(s), false);

// 升到 10 级时多余经验直接丢弃，xp 严格为 0
s = { level: 9, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
const r = L.addXp(s, 100000);
assert.strictEqual(s.level, 10);
assert.strictEqual(s.xp, 0);
assert.strictEqual(r.capped, true);

// 卡级期间不再获得经验
const r2 = L.addXp(s, 500);
assert.strictEqual(s.level, 10);
assert.strictEqual(s.xp, 0);
assert.strictEqual(r2.expLost, 500);

// 普通多级升级保留余量（未到上限时）
s = { level: 1, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
L.addXp(s, 120); // 50+70，升到2级余70
assert.strictEqual(s.level, 2);
assert.strictEqual(s.xp, 70);

// 晋升解锁上限
s = { level: 10, xp: 0, rank: 0, rankAttack: 0, rankHp: 0 };
assert.strictEqual(L.canExam(s), true);
const p = L.promote(s);
assert.ok(p);
assert.strictEqual(L.levelCap(s), 30);
assert.strictEqual(L.isCapped(s), false);

console.log('LEVELS_TESTS_OK', { caps: L.RANKS.map(x => x.cap), xp20: L.xpToNext(20), xp21: L.xpToNext(21) });
