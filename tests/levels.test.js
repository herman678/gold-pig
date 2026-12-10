'use strict';

const assert = require('assert');
const L = require('../systems/levels');

assert.strictEqual(L.xpToNext(1), 50);
assert.strictEqual(L.xpToNext(2), 75);
assert.strictEqual(L.xpToNext(100), 2525);
assert.strictEqual(L.titleFor(1), '哨官');
assert.strictEqual(L.titleFor(14), '哨官');
assert.strictEqual(L.titleFor(15), '千总');
assert.strictEqual(L.titleFor(30), '游击将军');
assert.strictEqual(L.titleFor(50), '参将');
assert.strictEqual(L.titleFor(70), '副总兵');
assert.strictEqual(L.titleFor(90), '镇国大将军');
assert.strictEqual(L.titleFor(100), '镇国大将军');
assert.strictEqual(L.attackBonus(1), 0);
assert.strictEqual(L.attackBonus(10), 27);
assert.strictEqual(L.hpBonus(10), 225);

const s = { level: 1, xp: 0 };
let r = L.addXp(s, 50);
assert.strictEqual(r.levels, 1);
assert.strictEqual(s.level, 2);
assert.strictEqual(s.xp, 0);
r = L.addXp(s, 80);
assert.strictEqual(r.levels, 1);
assert.strictEqual(s.level, 3);
assert.strictEqual(s.xp, 5); // 80 - 75

const max = { level: 100, xp: 0 };
r = L.addXp(max, 9999);
assert.strictEqual(max.level, 100);
assert.strictEqual(max.xp, 0);
assert.strictEqual(r.levels, 0);

console.log('LEVELS_TESTS_OK', { xp1: L.xpToNext(1), xp2: L.xpToNext(2), titles: L.TITLES.length, max: L.MAX_LEVEL });
