'use strict';

const assert = require('assert');
const {
  SPEED_CAP, PAGE_COUNT, BOOKS_PER_PAGE, PAGES, BOOKS,
  TOTAL_COST, TOTAL_ATTACK, TOTAL_SPEED,
  createBooksState, getBookPage, buyBook, buyBatch, snapshot
} = require('../systems/books');

const INF = 1e9;
const PAGE_TOTALS = [565, 1905, 5420, 14910, 38000, 59400];

// 1. 数值表：6×8，每页 4 攻 + 4 速，只加攻击/攻速
assert.strictEqual(PAGE_COUNT, 6);
assert.strictEqual(BOOKS_PER_PAGE, 8);
assert.strictEqual(PAGES.length, 6);
assert.strictEqual(BOOKS.length, 48);
assert.strictEqual(new Set(BOOKS.map(b => b.key)).size, 48);

PAGES.forEach((page, i) => {
  assert.strictEqual(page.page, i + 1);
  assert.strictEqual(page.books.length, 8);
  assert.strictEqual(page.books.filter(b => b.stat === 'attack').length, 4);
  assert.strictEqual(page.books.filter(b => b.stat === 'speed').length, 4);
  for (const b of page.books) {
    assert.ok(b.stat === 'attack' || b.stat === 'speed');
    assert.ok(!('gain' in b), '书不能有打金效率');
    assert.ok(Number.isInteger(b.cost) && b.cost > 0);
    if (b.stat === 'attack') assert.ok(Number.isInteger(b.value) && b.value > 0);
    else assert.ok(b.value > 0);
  }
  for (let j = 1; j < page.books.length; j++) assert.ok(page.books[j].cost > page.books[j - 1].cost);
  assert.strictEqual(page.totalCost, PAGE_TOTALS[i], `第 ${page.page} 页总价`);
});

assert.strictEqual(TOTAL_COST, 120200);
assert.strictEqual(TOTAL_ATTACK, 1230);
assert.strictEqual(TOTAL_SPEED, 2.82);
assert.strictEqual(PAGE_TOTALS.reduce((a, b) => a + b, 0), TOTAL_COST);
assert.ok(1 + TOTAL_SPEED <= SPEED_CAP);

// 2. 初始状态 + 单本按顺序
let s = createBooksState();
assert.deepStrictEqual(s, { page: 1, learned: [], attack: 0, speed: 0, spent: 0 });
assert.strictEqual(buyBook(s, 1, 1, INF).ok, false, '不能跳书');
assert.strictEqual(buyBook(s, 2, 0, INF).ok, false, '不能跳页');
let r = buyBook(s, 1, 0, 100);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.cost, 35);
assert.strictEqual(r.remainingGold, 65);
assert.strictEqual(s.attack, 3);
assert.strictEqual(s.spent, 35);
assert.strictEqual(buyBook(s, 1, 0, INF).ok, false, '不能重复买');

// 3. 一键学习买一半：100 金买 2 本（35+45=80），剩 20
s = createBooksState();
r = buyBatch(s, 1, 100);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.bought.length, 2);
assert.strictEqual(r.spent, 80);
assert.strictEqual(r.remainingGold, 20);
assert.strictEqual(r.pageCleared, false);

// 4. 金币不够第一本
s = createBooksState();
r = buyBatch(s, 1, 30);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.bought.length, 0);
assert.strictEqual(s.learned.length, 0);

// 5. 买完整页 + 解锁下一页；第 1 页属性 = 18 攻击 + 0.18 攻速
s = createBooksState();
const p1 = getBookPage(s, 1);
assert.strictEqual(p1.totalCost, 565);
r = buyBatch(s, 1, 1000);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.bought.length, 8);
assert.strictEqual(r.spent, 565);
assert.strictEqual(r.remainingGold, 435);
assert.strictEqual(r.pageCleared, true);
assert.strictEqual(s.page, 2);
assert.strictEqual(s.attack, 18);
assert.strictEqual(s.speed, 0.18);
assert.strictEqual(getBookPage(s, 2).unlocked, true);
assert.strictEqual(buyBatch(s, 1, INF).ok, false, '旧页不能重买');

// 6. 第 2 页第一本 +8 攻击
r = buyBook(s, 2, 0, INF);
assert.strictEqual(r.ok, true);
assert.strictEqual(s.attack, 26);

// 7. 攻速上限：先手动补齐第 1 页前 4 本攻击，再买第 5 本攻速
s = createBooksState();
s.learned = ['p1b1', 'p1b2', 'p1b3', 'p1b4'];
s.speed = 4.98;
r = buyBook(s, 1, 4, INF);
assert.strictEqual(r.ok, true);
assert.strictEqual(s.speed, SPEED_CAP);
assert.strictEqual(r.speedCapped, true);

// 8. 读满 48 本
s = createBooksState();
let guard = 0;
while (!snapshot(s).allLearned && guard++ < 10) {
  const b = buyBatch(s, s.page, INF);
  assert.strictEqual(b.ok, true, b.error);
  assert.ok(b.bought.length > 0);
}
assert.strictEqual(guard, 6);
assert.strictEqual(s.learned.length, 48);
assert.strictEqual(s.attack, 1230);
assert.strictEqual(s.speed, 2.82);
assert.strictEqual(s.spent, 120200);
assert.strictEqual(snapshot(s).allLearned, true);
assert.strictEqual(snapshot(s).next, null);
assert.strictEqual(buyBatch(s, 6, INF).ok, false);

// 9. 新局重置
const fresh = createBooksState();
assert.deepStrictEqual(fresh, { page: 1, learned: [], attack: 0, speed: 0, spent: 0 });
assert.notStrictEqual(fresh, s);

console.log('BOOKS_TESTS_OK', {
  pages: PAGE_COUNT,
  books: BOOKS.length,
  totalCost: TOTAL_COST,
  totalAttack: TOTAL_ATTACK,
  totalSpeed: TOTAL_SPEED,
  finalSpeed: 1 + TOTAL_SPEED,
  speedCap: SPEED_CAP,
  pageTotals: PAGE_TOTALS.join(',')
});
