'use strict';

/**
 * 读书系统测试（Node 内置 assert，不装测试框架）。
 * 运行：node tests/books.test.js
 */

const assert = require('assert');

const {
  SPEED_CAP,
  PAGE_COUNT,
  BOOKS_PER_PAGE,
  PAGES,
  BOOKS,
  TOTAL_COST,
  TOTAL_ATTACK,
  TOTAL_SPEED,
  createBooksState,
  getBookPage,
  buyBook,
  buyBatch,
  snapshot
} = require('../systems/books');

const NEARLY_INFINITE = 1e9;
const EXPECTED_PAGE_TOTALS = [2030, 7210, 19980, 54300, 139800, 337900];

// ---------------------------------------------------------------------------
// 0. 数值表本身：6 页 × 8 本，每页 4 攻 + 4 速，只加攻击 / 攻速，没有打金效率
// ---------------------------------------------------------------------------
assert.strictEqual(PAGE_COUNT, 6);
assert.strictEqual(BOOKS_PER_PAGE, 8);
assert.strictEqual(PAGES.length, 6);
assert.strictEqual(BOOKS.length, 48);
assert.strictEqual(new Set(BOOKS.map(b => b.key)).size, 48, '书的 key 必须唯一');
assert.strictEqual(BOOKS[0].key, 'p1b1');
assert.strictEqual(BOOKS[47].key, 'p6b8');

PAGES.forEach((page, i) => {
  assert.strictEqual(page.page, i + 1, '页号必须连续');
  assert.strictEqual(page.books.length, 8, `第 ${page.page} 页必须 8 本`);
  assert.strictEqual(page.books.filter(b => b.stat === 'attack').length, 4, `第 ${page.page} 页必须 4 本攻击`);
  assert.strictEqual(page.books.filter(b => b.stat === 'speed').length, 4, `第 ${page.page} 页必须 4 本攻速`);
  for (const book of page.books) {
    assert.ok(book.stat === 'attack' || book.stat === 'speed', `《${book.name}》属性只能是攻击/攻速`);
    assert.strictEqual('gain' in book, false, '书绝对不能有打金效率字段');
    assert.ok(book.cost > 0 && Number.isInteger(book.cost), `《${book.name}》价格必须是正整数`);
    assert.ok(book.value > 0, `《${book.name}》增量必须大于 0`);
    if (book.stat === 'attack') assert.ok(Number.isInteger(book.value), '攻击增量必须是整数');
  }
  for (let j = 1; j < page.books.length; j++) {
    assert.ok(page.books[j].cost > page.books[j - 1].cost, `第 ${page.page} 页价格必须页内递增`);
  }
  assert.strictEqual(page.totalCost, EXPECTED_PAGE_TOTALS[i], `第 ${page.page} 页总价`);
});

// 越往后越贵：第 1 页便宜，第 6 页贵
for (let i = 1; i < PAGES.length; i++) {
  assert.ok(PAGES[i].totalCost > PAGES[i - 1].totalCost, '页总价必须递增');
}
assert.ok(PAGES[0].totalCost <= 3000, '第 1 页要便宜');
assert.ok(PAGES[5].totalCost >= 300000, '第 6 页要贵，做后期金币回收');

assert.strictEqual(TOTAL_ATTACK, 420);
assert.strictEqual(TOTAL_SPEED, 3.64);
assert.strictEqual(TOTAL_COST, 561220);
assert.strictEqual(EXPECTED_PAGE_TOTALS.reduce((s, v) => s + v, 0), TOTAL_COST);
assert.ok(1 + TOTAL_SPEED <= SPEED_CAP, '读满攻速不能超过上限 5.0');

// 取页面数据不能污染内部数值表
const dirtyPage = getBookPage(createBooksState(), 1);
dirtyPage.books[0].cost = 1;
dirtyPage.books[0].name = '被改坏了';
assert.strictEqual(getBookPage(createBooksState(), 1).books[0].cost, 50);
assert.strictEqual(getBookPage(createBooksState(), 1).books[0].name, '启蒙·剑术');

// 非法页数 / 非法状态
assert.strictEqual(getBookPage(createBooksState(), 0), null);
assert.strictEqual(getBookPage(createBooksState(), 7), null);
assert.strictEqual(getBookPage(null, 1), null);

// ---------------------------------------------------------------------------
// 1. 初始状态：第 1 页、一本书都没学
// ---------------------------------------------------------------------------
let state = createBooksState();
assert.deepStrictEqual(state, { page: 1, learned: [], attack: 0, speed: 0, spent: 0 });

let page1 = getBookPage(state, 1);
assert.strictEqual(page1.unlocked, true);
assert.strictEqual(page1.cleared, false);
assert.strictEqual(page1.learnedCount, 0);
assert.strictEqual(page1.nextIndex, 0);
assert.strictEqual(page1.books.every(b => b.learned === false), true);

let snap = snapshot(state);
assert.strictEqual(snap.page, 1);
assert.strictEqual(snap.learnedCount, 0);
assert.strictEqual(snap.attack, 0);
assert.strictEqual(snap.speed, 0);
assert.strictEqual(snap.spent, 0);
assert.strictEqual(snap.allLearned, false);
assert.strictEqual(snap.currentPageCleared, false);
assert.strictEqual(snap.speedCap, SPEED_CAP);
assert.strictEqual(snap.totalBooks, 48);
assert.strictEqual(snap.next.key, 'p1b1');
assert.strictEqual(snap.pages.length, 6);
assert.strictEqual(snap.pages[0].unlocked, true);
assert.strictEqual(snap.pages[1].unlocked, false);
assert.strictEqual('gain' in snap, false, '快照里不能出现打金效率');

// ---------------------------------------------------------------------------
// 2. 单本购买必须按顺序，不能跳书
// ---------------------------------------------------------------------------
state = createBooksState();
let r = buyBook(state, 1, 3, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.needIndex, 0);
assert.strictEqual(state.learned.length, 0, '失败不能改状态');
assert.strictEqual(state.spent, 0);

r = buyBook(state, 1, 0, NEARLY_INFINITE);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.book.key, 'p1b1');
assert.strictEqual(r.book.name, '启蒙·剑术');
assert.strictEqual(r.cost, 50);
assert.strictEqual(r.attack, 1);
assert.strictEqual(r.speed, 0);
assert.strictEqual(r.remainingGold, NEARLY_INFINITE - 50);
assert.deepStrictEqual(state.learned, ['p1b1']);
assert.strictEqual(state.spent, 50);

r = buyBook(state, 1, 2, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.needIndex, 1, '下一本必须是第 2 本');

r = buyBook(state, 1, 1, NEARLY_INFINITE);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.book.key, 'p1b2');
assert.strictEqual(r.speed, 0.05);
assert.strictEqual(r.attack, 1);
assert.strictEqual(state.spent, 130);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2']);

// 已购的书再买：不扣费、不加属性
r = buyBook(state, 1, 1, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.cost, 0);
assert.strictEqual(state.spent, 130, '已购书不能重复扣费');
assert.strictEqual(state.speed, 0.05);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2']);

// 非法序号 / 非法页数 / 非法金币
assert.strictEqual(buyBook(state, 1, 8, 1000).ok, false);
assert.strictEqual(buyBook(state, 1, -1, 1000).ok, false);
assert.strictEqual(buyBook(state, 1, 1.5, 1000).ok, false);
assert.strictEqual(buyBook(state, 0, 0, 1000).error, '页数无效');
assert.strictEqual(buyBook(state, 7, 0, 1000).error, '页数无效');
assert.strictEqual(buyBook(state, 1, 2, 'lots').error, '金币参数无效');
assert.strictEqual(buyBook(null, 1, 0, 1000).ok, false);

// 单本金币不够：报差额，不改状态
state = createBooksState();
r = buyBook(state, 1, 0, 49);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.need, 1);
assert.strictEqual(r.cost, 50);
assert.strictEqual(state.learned.length, 0);
assert.strictEqual(state.spent, 0);

// 不传金币时只返回 cost，由服务端扣（不能重复扣）
state = createBooksState();
r = buyBook(state, 1, 0);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.cost, 50);
assert.strictEqual('remainingGold' in r, false);
assert.strictEqual(state.spent, 50);

// ---------------------------------------------------------------------------
// 3. 不能买未解锁页（不能跳页）
// ---------------------------------------------------------------------------
state = createBooksState();
assert.strictEqual(getBookPage(state, 2).unlocked, false);
r = buyBook(state, 2, 0, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.unlockPage, 1);
assert.strictEqual(state.learned.length, 0);

r = buyBatch(state, 2, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.unlockPage, 1);
assert.deepStrictEqual(r.bought, []);
assert.strictEqual(state.learned.length, 0);
assert.strictEqual(snapshot(state).pages[1].unlocked, false);

// 学了 7 本（差 1 本）也解锁不了第 2 页
state = createBooksState();
for (let i = 0; i < 7; i++) {
  assert.strictEqual(buyBook(state, 1, i, NEARLY_INFINITE).ok, true);
}
assert.strictEqual(state.page, 1, '第 1 页没学完不能翻页');
assert.strictEqual(getBookPage(state, 1).learnedCount, 7);
assert.strictEqual(getBookPage(state, 1).cleared, false);
assert.strictEqual(buyBook(state, 2, 0, NEARLY_INFINITE).ok, false);

// 第 8 本学完立刻解锁第 2 页
assert.strictEqual(buyBook(state, 1, 7, NEARLY_INFINITE).ok, true);
assert.strictEqual(state.page, 2);
assert.strictEqual(getBookPage(state, 1).cleared, true);
assert.strictEqual(getBookPage(state, 2).unlocked, true);

// ---------------------------------------------------------------------------
// 4. 一键学习：金币不够时只买一部分，允许剩下金币
// ---------------------------------------------------------------------------
state = createBooksState();
// 第 1 页前两本 50 + 80 = 130，第 3 本 110
let gold = 200;
r = buyBatch(state, 1, gold);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.bought.length, 2, '200 金只够买 2 本');
assert.deepStrictEqual(r.bought.map(b => b.key), ['p1b1', 'p1b2']);
assert.deepStrictEqual(r.bought.map(b => b.cost), [50, 80]);
assert.strictEqual(r.spent, 130);
assert.strictEqual(r.cost, 130);
assert.strictEqual(r.remainingGold, 70, '允许剩下金币');
assert.strictEqual(r.stopped, 'insufficient-gold');
assert.strictEqual(state.page, 1, '只买一半不能解锁下一页');
assert.strictEqual(state.spent, 130);
assert.strictEqual(state.attack, 1);
assert.strictEqual(state.speed, 0.05);
assert.strictEqual(getBookPage(state, 1).learnedCount, 2);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2']);

// 零花钱：一本都买不起 -> ok:false 并报差额，状态不变
state = createBooksState();
r = buyBatch(state, 1, 49);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.need, 1);
assert.deepStrictEqual(r.bought, []);
assert.strictEqual(r.spent, 0);
assert.strictEqual(r.remainingGold, 49);
assert.strictEqual(state.learned.length, 0);

// 0 金
r = buyBatch(createBooksState(), 1, 0);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.need, 50);

// 没传金币 / 金币非法：直接报参数错误，不能白送书
state = createBooksState();
assert.strictEqual(buyBatch(state, 1).ok, false);
assert.strictEqual(buyBatch(state, 1, '1000').ok, false);
assert.strictEqual(buyBatch(state, 1, NaN).ok, false);
assert.strictEqual(state.learned.length, 0);

// 金币正好够第一本：只买 1 本，剩 0
state = createBooksState();
r = buyBatch(state, 1, 50);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.bought.length, 1);
assert.strictEqual(r.remainingGold, 0);

// 学了一半后继续一键：从下一本接着买，不重复扣费
state = createBooksState();
buyBatch(state, 1, 200); // 买 p1b1 + p1b2，本次剩 70（不留在状态里）
r = buyBatch(state, 1, 180); // 只认本次传入的 180：够 110，不够 160
assert.strictEqual(r.ok, true);
assert.deepStrictEqual(r.bought.map(b => b.key), ['p1b3']);
assert.strictEqual(r.spent, 110);
assert.strictEqual(r.remainingGold, 70);
assert.strictEqual(state.spent, 240);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2', 'p1b3']);

// ---------------------------------------------------------------------------
// 5. 金币足够时买完整页并解锁下一页
// ---------------------------------------------------------------------------
state = createBooksState();
const page1Total = getBookPage(state, 1).totalCost;
assert.strictEqual(page1Total, 2030);

r = buyBatch(state, 1, page1Total + 1000);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.bought.length, 8, '金币够就买完整页');
assert.strictEqual(r.spent, page1Total);
assert.strictEqual(r.remainingGold, 1000);
assert.strictEqual(r.pageCleared, true);
assert.strictEqual(r.stopped, 'page-cleared');
assert.strictEqual(state.page, 2, '学完 8 本解锁下一页');
assert.strictEqual(state.learned.length, 8);
assert.strictEqual(state.attack, 5);
assert.strictEqual(state.speed, 0.22);
assert.strictEqual(state.spent, page1Total);

// 第 1 页已学完：不能再买、不能重复扣费
assert.strictEqual(buyBook(state, 1, 0, NEARLY_INFINITE).ok, false);
assert.strictEqual(buyBatch(state, 1, NEARLY_INFINITE).ok, false);
assert.strictEqual(state.spent, page1Total, '重复操作不能扣费');
assert.strictEqual(state.learned.length, 8);

// 第 2 页已解锁，可以接着买
const page2 = getBookPage(state, 2);
assert.strictEqual(page2.unlocked, true);
assert.strictEqual(page2.cleared, false);
assert.strictEqual(page2.nextIndex, 0);
r = buyBook(state, 2, 0, NEARLY_INFINITE);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.attack, 7, '第 2 页第 1 本 +2 攻击');

// snapshot 反映翻页
snap = snapshot(state);
assert.strictEqual(snap.page, 2);
assert.strictEqual(snap.pageName, '兵法卷');
assert.strictEqual(snap.learnedCount, 9);
assert.strictEqual(snap.pages[0].cleared, true);
assert.strictEqual(snap.pages[0].learnedCount, 8);
assert.strictEqual(snap.pages[1].unlocked, true);
assert.strictEqual(snap.pages[2].unlocked, false);
assert.strictEqual(snap.currentPageCleared, false);

// ---------------------------------------------------------------------------
// 6. 攻速上限 5.0：超出部分被截断，但书仍然算学过、可以继续翻页
// ---------------------------------------------------------------------------
state = createBooksState();
state.speed = 4.98; // 模拟其它来源的攻速加成
r = buyBook(state, 1, 0, NEARLY_INFINITE); // p1b1 攻击书
assert.strictEqual(r.ok, true);
assert.strictEqual(r.speed, 4.98, '攻击书不影响攻速');

r = buyBook(state, 1, 1, NEARLY_INFINITE); // p1b2 攻速 +0.05 -> 4.98 + 0.05 = 5.03
assert.strictEqual(r.ok, true);
assert.strictEqual(r.speed, SPEED_CAP, '攻速必须截断到 5.0');
assert.strictEqual(r.speedApplied, 0.02);
assert.strictEqual(r.speedCapped, true);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2']);

// 已经到上限还继续读攻速书：不超上限，但书照样算学过
assert.strictEqual(buyBook(state, 1, 2, NEARLY_INFINITE).ok, true); // p1b3 攻击书
r = buyBook(state, 1, 3, NEARLY_INFINITE); // p1b4 攻速 +0.05
assert.strictEqual(r.ok, true);
assert.strictEqual(r.speed, SPEED_CAP);
assert.strictEqual(r.speedApplied, 0);
assert.strictEqual(r.speedCapped, true);
assert.deepStrictEqual(state.learned, ['p1b1', 'p1b2', 'p1b3', 'p1b4']);

// 全部读满：书带来的攻速加成 3.64，加上基础 1.0 后 4.64，仍不超过 5.0
state = createBooksState();
let guard = 0;
while (!snapshot(state).allLearned && guard++ < 20) {
  const batch = buyBatch(state, state.page, NEARLY_INFINITE);
  assert.strictEqual(batch.ok, true, `一键学习失败：${batch.error}`);
  assert.ok(batch.bought.length > 0);
}
assert.strictEqual(guard, 6, '6 页应该刚好 6 次一键学习');
assert.strictEqual(snapshot(state).allLearned, true);
assert.strictEqual(state.learned.length, 48);
assert.strictEqual(new Set(state.learned).size, 48, '48 本书的 key 不能重复');
assert.ok(state.speed <= SPEED_CAP, '读满后攻速必须 <= 5.0');
assert.ok(1 + state.speed <= SPEED_CAP, '基础 1.0 + 书加成 后仍不超过 5.0');
assert.strictEqual(state.speed, 3.64, '48 本书合计 +3.64 攻速');
assert.strictEqual(state.page, 6);
assert.strictEqual(getBookPage(state, 6).cleared, true);
assert.strictEqual(snapshot(state).pages.every(p => p.cleared), true);

// 48 本读完后一键学习：没有书可买，也不扣费
r = buyBatch(state, 6, NEARLY_INFINITE);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.bought.length, 0);
assert.strictEqual(r.spent, 0);
assert.strictEqual(state.spent, TOTAL_COST);

// ---------------------------------------------------------------------------
// 7. 读完后攻击 / 攻速加成正确（逐本累加 = 数值表总和）
// ---------------------------------------------------------------------------
state = createBooksState();
for (const page of PAGES) {
  for (const book of page.books) {
    const res = buyBook(state, page.page, book.index, NEARLY_INFINITE);
    assert.strictEqual(res.ok, true, `${book.key} 购买失败：${res.error}`);
    assert.strictEqual(res.cost, book.cost);
  }
}
const expectedAttack = BOOKS.filter(b => b.stat === 'attack').reduce((s, b) => s + b.value, 0);
const expectedSpeed = BOOKS.filter(b => b.stat === 'speed').reduce((s, b) => s + b.value, 0);
assert.strictEqual(state.attack, expectedAttack);
assert.strictEqual(state.attack, 420);
assert.strictEqual(state.speed, Math.round(expectedSpeed * 100) / 100);
assert.strictEqual(state.speed, 3.64);
assert.strictEqual(state.spent, TOTAL_COST);
assert.strictEqual(state.spent, BOOKS.reduce((s, b) => s + b.cost, 0));
assert.strictEqual(state.learned.length, 48);
assert.strictEqual(snapshot(state).next, null);

// ---------------------------------------------------------------------------
// 8. 新状态重置（每局开始）
// ---------------------------------------------------------------------------
const fresh = createBooksState();
assert.deepStrictEqual(fresh, { page: 1, learned: [], attack: 0, speed: 0, spent: 0 });
assert.notStrictEqual(fresh, state, '必须是新对象');
assert.notStrictEqual(fresh.learned, state.learned, 'learned 必须是新数组');
assert.strictEqual(fresh.learned.length, 0);
assert.strictEqual(fresh.attack, 0);
assert.strictEqual(fresh.speed, 0);
assert.strictEqual(fresh.spent, 0);
assert.strictEqual(snapshot(fresh).page, 1);
assert.strictEqual(snapshot(fresh).allLearned, false);
assert.strictEqual(getBookPage(fresh, 2).unlocked, false);
assert.strictEqual(state.learned.length, 48, '旧状态不受影响（未共享引用）');

// 新状态可以正常从第 1 页第 1 本重新开始
assert.strictEqual(buyBook(fresh, 1, 0, 1000).ok, true);
assert.strictEqual(fresh.attack, 1);
assert.strictEqual(fresh.spent, 50);

// ---------------------------------------------------------------------------
// 汇总输出
// ---------------------------------------------------------------------------
console.log('BOOKS_TESTS_OK', {
  pages: PAGES.length,
  books: BOOKS.length,
  totalCost: TOTAL_COST,
  totalAttack: TOTAL_ATTACK,
  totalSpeed: TOTAL_SPEED,
  finalSpeed: Math.round((1 + TOTAL_SPEED) * 100) / 100,
  speedCap: SPEED_CAP
});
console.log('每页总价:', PAGES.map(p => `P${p.page}${p.name}=${p.totalCost}`).join(' '));
