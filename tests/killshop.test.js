'use strict';

const assert = require('assert');
const {
  ROLL_COST, HIGH_COST, LUCKY_CHANCE, PAGE1, PAGE2, CAPS,
  createState, addKills, isPage2Unlocked, roll, lucky, rollHigh, snapshot
} = require('../systems/killshop');

assert.strictEqual(PAGE1.length, 8);
assert.strictEqual(PAGE1.reduce((s, e) => s + e.weight, 0), 100);
assert.strictEqual(PAGE2.reduce((s, e) => s + e.weight, 0), 100);
assert.strictEqual(ROLL_COST, 20);
assert.strictEqual(HIGH_COST, 60);

let s = createState();
assert.strictEqual(roll(s).ok, false);
addKills(s, ROLL_COST);
let r = roll(s, () => 0);
assert.strictEqual(r.ok, true);
assert.strictEqual(s.kills, 0);
assert.strictEqual(s.collected.filter(Boolean).length, 1);

// 8 抽集齐
s = createState();
addKills(s, 8 * ROLL_COST);
for (let i = 0; i < 8; i++) {
  const x = roll(s, () => 0.999);
  assert.strictEqual(x.ok, true);
  assert.strictEqual(x.isNew, true);
}
assert.strictEqual(isPage2Unlocked(s), true);
assert.strictEqual(snapshot(s).page2Unlocked, true);

// 一发入魂免费，每局一次
s = createState();
r = lucky(s, () => 0);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.triggered, true);
assert.strictEqual(s.kills, 0);
assert.strictEqual(s.luckyUsed, true);
assert.strictEqual(lucky(s, () => 0).ok, false);

// 未触发
s = createState();
r = lucky(s, () => 0.99);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.triggered, false);
assert.strictEqual(r.luckyUsed, undefined);

// 第 2 页高阶抽奖：解锁前拒绝
s = createState();
addKills(s, 1000);
assert.strictEqual(rollHigh(s).ok, false);

// 解锁后 60 杀敌，能出大奖
for (let i = 0; i < 8; i++) roll(s, () => 0.5);
addKills(s, HIGH_COST);
assert.strictEqual(isPage2Unlocked(s), true);
r = rollHigh(s, () => 0.999);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.jackpot, true);
assert.strictEqual(s.kills, 840);

// 上限
s = createState();
addKills(s, 999999);
for (let i = 0; i < 8; i++) roll(s, () => 0.5);
for (let i = 0; i < 20; i++) rollHigh(s, () => 0.999);
assert.ok(s.bonuses.gold <= CAPS.gold);
assert.ok(s.bonuses.kill <= CAPS.kill);
assert.ok(s.bonuses.crit <= CAPS.crit);

console.log('KILLSHOP_TESTS_OK', {
  page1: PAGE1.length,
  page2: PAGE2.length,
  rollCost: ROLL_COST,
  highCost: HIGH_COST,
  luckyChance: LUCKY_CHANCE,
  caps: CAPS
});
