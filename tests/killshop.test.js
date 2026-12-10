'use strict';

const assert = require('assert');
const { KILL_SHOP, createState, addKills, canRoll, roll, snapshot } = require('../systems/killshop');

function seq(values) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

// 1. 初始不能抽
let s = createState();
assert.strictEqual(canRoll(s), false);
assert.strictEqual(roll(s).ok, false);

// 2. 加杀敌数后可抽
addKills(s, 10);
assert.strictEqual(canRoll(s), true);
assert.strictEqual(s.kills, 10);

// 3. 最低随机 -> C
let r = roll(s, () => 0);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.rarity, 'C');
assert.strictEqual(s.kills, 0);
assert.strictEqual(s.rolls, 1);
assert.strictEqual(s.bonus, 0.02);

// 4. 最高随机 -> SSS
s = createState(); addKills(s, 10);
r = roll(s, () => 0.999999);
assert.strictEqual(r.rarity, 'SSS');
assert.strictEqual(s.bonus, 0.35);
assert.strictEqual(s.pity, 0);

// 5. 保底：连续 10 次 C 后，第 11 次强制 A+
s = createState(); addKills(s, 200);
for (let i = 0; i < 10; i++) {
  const rr = roll(s, () => 0);
  assert.strictEqual(rr.rarity, 'C', `roll ${i + 1} should be C`);
}
assert.strictEqual(s.pity, 10);
const forced = roll(s, () => 0);
assert.strictEqual(forced.ok, true);
assert.strictEqual(forced.forced, true);
assert.ok(['A', 'S', 'SS', 'SSS'].includes(forced.rarity));
assert.strictEqual(s.pity, 0);

// 6. 达到上限后不能继续
s = createState(); addKills(s, 100000);
let guard = 0;
while (s.bonus < KILL_SHOP.maxBonus && guard++ < 10000) roll(s, () => 0.999999);
assert.strictEqual(s.bonus, KILL_SHOP.maxBonus);
assert.strictEqual(canRoll(s), false);
assert.strictEqual(roll(s).ok, false);

// 7. snapshot 字段
const snap = snapshot(s);
assert.strictEqual(typeof snap.kills, 'number');
assert.strictEqual(snap.costPerRoll, KILL_SHOP.costPerRoll);
assert.strictEqual(snap.maxBonus, KILL_SHOP.maxBonus);

console.log('KILLSHOP_TESTS_OK', {
  costPerRoll: KILL_SHOP.costPerRoll,
  maxBonus: KILL_SHOP.maxBonus,
  pityAfter: KILL_SHOP.pityAfter,
  rarities: KILL_SHOP.rarities.map(x => `${x.key}:${x.weight}`).join(',')
});
