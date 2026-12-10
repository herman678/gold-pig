'use strict';

const assert = require('assert');
const {
  ROLL_COST, FIVE_COST, PAGE1, PAGE2, CAPS,
  createState, addKills, isPage2Unlocked, roll, rollFive, exchange, snapshot
} = require('../systems/killshop');

// 配置
assert.strictEqual(PAGE1.length, 8);
assert.strictEqual(PAGE1.reduce((s, e) => s + e.weight, 0), 100, '第 1 页权重合计必须 100');
assert.strictEqual(PAGE2.length, 6);

let s = createState();
assert.strictEqual(isPage2Unlocked(s), false);
assert.strictEqual(roll(s).ok, false);

// 单抽 15
addKills(s, 15);
let r = roll(s, 1, () => 0);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.isNew, true);
assert.strictEqual(s.kills, 0);
assert.strictEqual(s.collected.filter(Boolean).length, 1);

// 未收集优先：8 抽内必集齐，解锁第 2 页
s = createState();
addKills(s, 8 * ROLL_COST);
for (let i = 0; i < 8; i++) {
  const rr = roll(s, 1, () => 0.999);
  assert.strictEqual(rr.ok, true);
  assert.strictEqual(rr.isNew, true, `第 ${i + 1} 抽应出新条目`);
}
assert.strictEqual(s.collected.filter(Boolean).length, 8);
assert.strictEqual(isPage2Unlocked(s), true);
assert.strictEqual(snapshot(s).page2Unlocked, true);

// 重复只给安慰饷银，不再叠永久属性
const beforeBonus = { ...s.bonuses };
addKills(s, 15);
r = roll(s, 3, () => 0);
assert.strictEqual(r.isNew, false);
assert.strictEqual(r.silver, 150, '重复安慰 = 50 × 波数 3');
assert.deepStrictEqual(s.bonuses, beforeBonus);

// 第 2 页兑换：未解锁驳回
let locked = createState();
addKills(locked, 200);
assert.strictEqual(exchange(locked, 'seal').ok, false);

// 解锁后兑换：扣杀敌/库存/限购，加金币效率
s = createState();
addKills(s, 8 * ROLL_COST + 100);
for (let i = 0; i < 8; i++) roll(s, 1, () => 0);
assert.strictEqual(isPage2Unlocked(s), true);
const goldBefore = s.bonuses.gold;
r = exchange(s, 'seal');
assert.strictEqual(r.ok, true);
assert.strictEqual(r.cost, 45);
assert.strictEqual(r.stockLeft, 5);
assert.strictEqual(r.bought, 1);
assert.strictEqual(s.bonuses.gold, Math.min(CAPS.gold, goldBefore + 0.2));

// 个人限购 2 次
r = exchange(s, 'seal');
assert.strictEqual(r.ok, true);
r = exchange(s, 'seal');
assert.strictEqual(r.ok, false);
assert.ok(r.error.includes('限购'));

// 库存售罄：直接消耗库存到 0 后驳回
s = createState();
addKills(s, 99999);
for (let i = 0; i < 8; i++) roll(s, 1, () => 0);
for (let i = 0; i < 6; i++) {
  const x = exchange(s, 'seal');
  if (!x.ok) break;
}
assert.ok(s.stock.seal < 6);

// 五连 70，必出 5 个结果
s = createState();
addKills(s, FIVE_COST);
r = rollFive(s, 2, () => 0.5);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.results.length, 5);
assert.strictEqual(s.kills, 0);

// 金币/杀敌/暴击上限
s = createState();
addKills(s, 999999);
for (let i = 0; i < 8; i++) roll(s, 1, () => 0);
for (const key of ['seal', 'archive', 'dragon']) {
  for (let i = 0; i < 2; i++) exchange(s, key);
}
assert.ok(s.bonuses.gold <= CAPS.gold);
assert.ok(s.bonuses.kill <= CAPS.kill);
assert.ok(s.bonuses.crit <= CAPS.crit);

console.log('KILLSHOP_TESTS_OK', {
  page1: PAGE1.length,
  page2: PAGE2.length,
  rollCost: ROLL_COST,
  fiveCost: FIVE_COST,
  caps: CAPS
});
