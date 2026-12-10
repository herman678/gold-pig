'use strict';

/**
 * 读书系统 —— 纯逻辑模块。
 *
 * 规则（必须遵守）：
 * - 6 页 × 8 本 = 48 本，书只加「攻击力 / 攻速」，绝不加打金效率。
 * - 每页 8 本按顺序解锁，不能跳页，也不能在本页里跳书。
 * - 单本购买只能买「当前页下一本未学习」的书。
 * - 一键学习从当前页第一本未学习的书开始，按顺序扣金币；
 *   金币不够买下一本时停止，允许只买一半，允许剩下金币。
 * - 已购书不能重复扣费。
 * - 一页 8 本全部学完才解锁下一页。
 * - 攻速上限 5.0（基础 1.0，全部读满 4.64，留 0.36 给后续其它来源）。
 * - 每局开始重置：每局由服务端调用 createBooksState() 生成新状态。
 *
 * 纯逻辑：不依赖网络 / DOM / 第三方库。
 * 本模块不持有金币：金币由调用方（服务端）传入并扣除，
 * buyBook / buyBatch 只负责校验、记账并返回本次花费。
 *
 * 数值设计参考的金币包经济（server.js 现有）：
 * - 1 级：5 只 4 HP，1 刀清，整包 100 金
 * - 2 级：5 只 25 HP，约 5 刀清，整包 250 金
 * - 3 级：5 只 35 HP，约 7 刀清，整包 600 金
 * 满攻速 + 高攻击后，金币/秒 会随「每刀金币」上升，
 * 所以第 6 页价格做到全游戏金币总量的量级，作为后期金币回收。
 * 整张表总价 561,220 金：单局基本只能读完全部或差最后一两本。
 */

const SPEED_CAP = 5;
const PAGE_COUNT = 6;
const BOOKS_PER_PAGE = 8;
const BASE_SPEED = 1;

/**
 * 6 页 × 8 本数值表。
 * 每页固定 4 本攻击 + 4 本攻速，攻击 / 攻速交替排列，读起来节奏稳定。
 * stat: 'attack' 加攻击力（整数），'speed' 加攻速（小数）。
 */
const PAGE_DEFS = [
  {
    page: 1,
    name: '入门·戚家刀法初解',
    note: '开局卷：先读攻击，再补攻速，几刀清 1 级饷银包',
    books: [
      { name: '戚家刀法·起手', stat: 'attack', value: 3, cost: 35 },
      { name: '戚家刀法·架招', stat: 'attack', value: 4, cost: 45 },
      { name: '戚家刀法·劈砍', stat: 'attack', value: 5, cost: 55 },
      { name: '戚家刀法·连斩', stat: 'attack', value: 6, cost: 65 },
      { name: '戚家刀法·疾步', stat: 'speed', value: 0.03, cost: 75 },
      { name: '戚家刀法·闪身', stat: 'speed', value: 0.04, cost: 85 },
      { name: '戚家刀法·追风', stat: 'speed', value: 0.05, cost: 95 },
      { name: '戚家刀法·残影', stat: 'speed', value: 0.06, cost: 110 }
    ]
  },
  {
    page: 2,
    name: '刷钱·营啸筹饷策',
    note: '开始能稳定刷 2 级饷银包，攻击破 120',
    books: [
      { name: '营啸筹饷·算盘', stat: 'attack', value: 8, cost: 140 },
      { name: '营啸筹饷·军账', stat: 'attack', value: 10, cost: 165 },
      { name: '营啸筹饷·征粮', stat: 'attack', value: 12, cost: 190 },
      { name: '营啸筹饷·盐引', stat: 'attack', value: 14, cost: 220 },
      { name: '营啸筹饷·急令', stat: 'speed', value: 0.05, cost: 250 },
      { name: '营啸筹饷·轻装', stat: 'speed', value: 0.06, cost: 280 },
      { name: '营啸筹饷·传令', stat: 'speed', value: 0.08, cost: 310 },
      { name: '营啸筹饷·疾行', stat: 'speed', value: 0.1, cost: 350 }
    ]
  },
  {
    page: 3,
    name: '清怪·三眼铳连击谱',
    note: '清怪提速，攻击逼近 200',
    books: [
      { name: '三眼铳·装填', stat: 'attack', value: 18, cost: 420 },
      { name: '三眼铳·齐射', stat: 'attack', value: 22, cost: 480 },
      { name: '三眼铳·连发', stat: 'attack', value: 26, cost: 540 },
      { name: '三眼铳·破阵', stat: 'attack', value: 30, cost: 620 },
      { name: '三眼铳·快步', stat: 'speed', value: 0.07, cost: 700 },
      { name: '三眼铳·转身', stat: 'speed', value: 0.09, cost: 780 },
      { name: '三眼铳·追击', stat: 'speed', value: 0.11, cost: 880 },
      { name: '三眼铳·疾风', stat: 'speed', value: 0.13, cost: 1000 }
    ]
  },
  {
    page: 4,
    name: '中期·关宁铁骑破阵录',
    note: '中期卷：3 级饷银包开始稳定，攻速接近 2.0',
    books: [
      { name: '关宁铁骑·列阵', stat: 'attack', value: 36, cost: 1150 },
      { name: '关宁铁骑·冲阵', stat: 'attack', value: 42, cost: 1300 },
      { name: '关宁铁骑·破甲', stat: 'attack', value: 48, cost: 1480 },
      { name: '关宁铁骑·踏营', stat: 'attack', value: 72, cost: 1680 },
      { name: '关宁铁骑·疾驰', stat: 'speed', value: 0.09, cost: 1900 },
      { name: '关宁铁骑·回马', stat: 'speed', value: 0.11, cost: 2150 },
      { name: '关宁铁骑·追亡', stat: 'speed', value: 0.14, cost: 2450 },
      { name: '关宁铁骑·破阵', stat: 'speed', value: 0.16, cost: 2800 }
    ]
  },
  {
    page: 5,
    name: '守家·京师城防御敌经',
    note: '守家卷：攻击破 600，开始吃满一局军饷',
    books: [
      { name: '京师城防·垛口', stat: 'attack', value: 65, cost: 3100 },
      { name: '京师城防·箭楼', stat: 'attack', value: 75, cost: 3450 },
      { name: '京师城防·瓮城', stat: 'attack', value: 85, cost: 3850 },
      { name: '京师城防·炮台', stat: 'attack', value: 125, cost: 4300 },
      { name: '京师城防·巡城', stat: 'speed', value: 0.12, cost: 4800 },
      { name: '京师城防·换防', stat: 'speed', value: 0.15, cost: 5400 },
      { name: '京师城防·急援', stat: 'speed', value: 0.18, cost: 6100 },
      { name: '京师城防·死守', stat: 'speed', value: 0.2, cost: 7000 }
    ]
  },
  {
    page: 6,
    name: '后期·镇国武穆遗篇',
    note: '终章卷：单本上万，读完攻速 3.82，给抽奖留空间',
    books: [
      { name: '镇国武穆·兵法', stat: 'attack', value: 110, cost: 4200 },
      { name: '镇国武穆·军阵', stat: 'attack', value: 130, cost: 5000 },
      { name: '镇国武穆·破军', stat: 'attack', value: 150, cost: 5900 },
      { name: '镇国武穆·镇国', stat: 'attack', value: 220, cost: 6900 },
      { name: '镇国武穆·疾行', stat: 'speed', value: 0.15, cost: 7800 },
      { name: '镇国武穆·追风', stat: 'speed', value: 0.18, cost: 8800 },
      { name: '镇国武穆·神速', stat: 'speed', value: 0.22, cost: 9800 },
      { name: '镇国武穆·无双', stat: 'speed', value: 0.25, cost: 11000 }
    ]
  }
];

function round2(value) {
  return Math.round(value * 100) / 100;
}

const PAGES = [];
const BOOKS = [];

for (const def of PAGE_DEFS) {
  const books = def.books.map((book, index) => ({
    key: `p${def.page}b${index + 1}`,
    page: def.page,
    index,
    name: book.name,
    stat: book.stat,
    value: book.value,
    cost: book.cost
  }));
  PAGES.push({
    page: def.page,
    name: def.name,
    note: def.note,
    books,
    totalCost: books.reduce((sum, book) => sum + book.cost, 0),
    attackTotal: books.filter(book => book.stat === 'attack').reduce((sum, book) => sum + book.value, 0),
    speedTotal: round2(books.filter(book => book.stat === 'speed').reduce((sum, book) => sum + book.value, 0))
  });
  BOOKS.push(...books);
}

const PAGE_BY_NUMBER = new Map(PAGES.map(page => [page.page, page]));
const BOOK_BY_KEY = new Map(BOOKS.map(book => [book.key, book]));
const TOTAL_COST = PAGES.reduce((sum, page) => sum + page.totalCost, 0);
const TOTAL_ATTACK = PAGES.reduce((sum, page) => sum + page.attackTotal, 0);
const TOTAL_SPEED = round2(PAGES.reduce((sum, page) => sum + page.speedTotal, 0));

/** 新的一局：从第 1 页、0 本书开始。 */
function createBooksState() {
  return { page: 1, learned: [], attack: 0, speed: 0, spent: 0 };
}

function isBooksState(state) {
  return !!state && typeof state === 'object' && Array.isArray(state.learned);
}

function learnedSet(state) {
  return new Set(state.learned);
}

function isAllLearned(state) {
  return learnedSet(state).size >= BOOKS.length;
}

function nextUnlearnedIndex(state, page) {
  const pageDef = PAGE_BY_NUMBER.get(page);
  if (!pageDef) return -1;
  const learned = learnedSet(state);
  return pageDef.books.findIndex(book => !learned.has(book.key));
}

function toGold(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.floor(value));
}

function pageLockError(state, page) {
  if (page > state.page) {
    return {
      ok: false,
      error: `第 ${page} 页尚未解锁，先学完第 ${state.page} 页`,
      unlockPage: state.page
    };
  }
  return { ok: false, error: `第 ${page} 页已全部学完` };
}

/**
 * 取某一页的完整信息（供 UI / 服务端广播）。
 * 返回的 books 是副本，改了不会污染内部数值表。
 * 页数非法返回 null。
 */
function getBookPage(state, page) {
  if (!isBooksState(state)) return null;
  const pageDef = PAGE_BY_NUMBER.get(page);
  if (!pageDef) return null;

  const learned = learnedSet(state);
  const books = pageDef.books.map(book => ({ ...book, learned: learned.has(book.key) }));
  const learnedCount = books.filter(book => book.learned).length;
  const nextIndex = books.findIndex(book => !book.learned);

  return {
    page: pageDef.page,
    name: pageDef.name,
    note: pageDef.note,
    unlocked: page <= state.page,
    cleared: learnedCount === BOOKS_PER_PAGE,
    learnedCount,
    totalCount: BOOKS_PER_PAGE,
    nextIndex,
    spentOnPage: books.filter(book => book.learned).reduce((sum, book) => sum + book.cost, 0),
    totalCost: pageDef.totalCost,
    attackTotal: pageDef.attackTotal,
    speedTotal: pageDef.speedTotal,
    books
  };
}

/**
 * 单本购买：只能买当前页的下一本未学习的书。
 * gold 可选：服务端传入当前金币时，本模块校验并在返回值里给 remainingGold；
 * 不传则只返回 cost，由调用方自己扣金币（两处都不能重复扣）。
 */
function buyBook(state, page, index, gold) {
  if (!isBooksState(state)) return { ok: false, error: '读书状态无效' };
  const pageDef = PAGE_BY_NUMBER.get(page);
  if (!pageDef) return { ok: false, error: '页数无效' };
  if (page !== state.page) return pageLockError(state, page);

  if (!Number.isInteger(index) || index < 0 || index >= BOOKS_PER_PAGE) {
    return { ok: false, error: '书序号无效' };
  }

  const book = pageDef.books[index];
  const learned = learnedSet(state);
  if (learned.has(book.key)) {
    return { ok: false, error: `《${book.name}》已经学过，不会重复扣费`, book: { ...book }, cost: 0 };
  }

  const nextIndex = pageDef.books.findIndex(item => !learned.has(item.key));
  if (index !== nextIndex) {
    const nextBook = pageDef.books[nextIndex];
    return {
      ok: false,
      error: `必须按顺序学习，下一本是《${nextBook.name}》`,
      needIndex: nextIndex,
      book: { ...nextBook }
    };
  }

  let goldNum = null;
  if (gold !== undefined) {
    goldNum = toGold(gold);
    if (goldNum === null) return { ok: false, error: '金币参数无效' };
    if (goldNum < book.cost) {
      return {
        ok: false,
        error: `金币不足，还差 ${book.cost - goldNum}`,
        need: book.cost - goldNum,
        cost: book.cost,
        book: { ...book }
      };
    }
  }

  state.learned.push(book.key);
  state.spent += book.cost;

  let speedApplied = 0;
  if (book.stat === 'attack') {
    state.attack += book.value;
  } else {
    const before = state.speed;
    state.speed = Math.min(SPEED_CAP, round2(state.speed + book.value));
    speedApplied = round2(state.speed - before);
  }

  const nowLearned = learnedSet(state);
  const pageCleared = pageDef.books.every(item => nowLearned.has(item.key));
  if (pageCleared && state.page < PAGE_COUNT) state.page = page + 1;

  const result = {
    ok: true,
    page,
    book: { ...book },
    cost: book.cost,
    attack: state.attack,
    speed: state.speed,
    spent: state.spent,
    pageCleared,
    nextPage: state.page,
    allLearned: nowLearned.size >= BOOKS.length
  };
  if (book.stat === 'speed') {
    result.speedApplied = speedApplied;
    result.speedCapped = speedApplied < book.value;
  }
  if (goldNum !== null) result.remainingGold = goldNum - book.cost;
  return result;
}

/**
 * 一键学习：从当前页第一本未学习的书开始按顺序扣金币。
 * 金币不够买下一本时停止；允许只买一半，允许剩余金币。
 * 必须传本局可用金币（不传视为参数错误），本模块不持有金币、不改金币。
 *
 * 返回：
 *   ok: true  -> { bought: [...], spent, cost(=spent), remainingGold, pageCleared, nextPage, stopped }
 *   ok: false -> { error, need?, bought: [], spent: 0, remainingGold }
 */
function buyBatch(state, page, gold) {
  if (!isBooksState(state)) return { ok: false, error: '读书状态无效' };
  const pageDef = PAGE_BY_NUMBER.get(page);
  if (!pageDef) return { ok: false, error: '页数无效' };
  if (page !== state.page) return { ...pageLockError(state, page), bought: [], spent: 0 };

  const goldNum = toGold(gold);
  if (goldNum === null) {
    return { ok: false, error: '一键学习需要传入本局可用金币' };
  }

  const firstIndex = nextUnlearnedIndex(state, page);
  if (firstIndex < 0) {
    return {
      ok: false,
      error: '本页已全部学完',
      bought: [],
      spent: 0,
      remainingGold: goldNum
    };
  }

  const firstBook = pageDef.books[firstIndex];
  if (goldNum < firstBook.cost) {
    return {
      ok: false,
      error: `金币不足，还差 ${firstBook.cost - goldNum}`,
      need: firstBook.cost - goldNum,
      next: { ...firstBook },
      bought: [],
      spent: 0,
      remainingGold: goldNum
    };
  }

  const bought = [];
  let remaining = goldNum;
  let stopped = 'insufficient-gold';

  for (;;) {
    const index = nextUnlearnedIndex(state, page);
    if (index < 0) {
      stopped = isAllLearned(state) ? 'all-learned' : 'page-cleared';
      break;
    }
    const book = pageDef.books[index];
    if (remaining < book.cost) {
      stopped = 'insufficient-gold';
      break;
    }
    const one = buyBook(state, page, index, remaining);
    if (!one.ok) {
      stopped = 'error';
      break;
    }
    remaining = one.remainingGold;
    bought.push(one.book);
  }

  const nowLearned = learnedSet(state);
  return {
    ok: true,
    page,
    bought,
    spent: goldNum - remaining,
    cost: goldNum - remaining,
    remainingGold: remaining,
    attack: state.attack,
    speed: state.speed,
    pageCleared: pageDef.books.every(book => nowLearned.has(book.key)),
    nextPage: state.page,
    allLearned: nowLearned.size >= BOOKS.length,
    stopped
  };
}

/** 给服务端广播 / 存档用的只读快照。 */
function snapshot(state) {
  if (!isBooksState(state)) return null;
  const learned = learnedSet(state);
  const current = PAGE_BY_NUMBER.get(state.page);
  const nextIndex = current.books.findIndex(book => !learned.has(book.key));

  return {
    page: state.page,
    pageName: current.name,
    learned: [...state.learned],
    learnedCount: learned.size,
    totalBooks: BOOKS.length,
    attack: state.attack,
    speed: state.speed,
    speedCap: SPEED_CAP,
    spent: state.spent,
    allLearned: learned.size >= BOOKS.length,
    currentPageCleared: nextIndex < 0,
    next: nextIndex >= 0 ? { ...current.books[nextIndex] } : null,
    pages: PAGES.map(page => ({
      page: page.page,
      name: page.name,
      unlocked: page.page <= state.page,
      cleared: page.books.every(book => learned.has(book.key)),
      learnedCount: page.books.filter(book => learned.has(book.key)).length,
      totalCost: page.totalCost
    }))
  };
}

module.exports = {
  SPEED_CAP,
  BASE_SPEED,
  PAGE_COUNT,
  BOOKS_PER_PAGE,
  PAGES,
  BOOKS,
  PAGE_BY_NUMBER,
  BOOK_BY_KEY,
  TOTAL_COST,
  TOTAL_ATTACK,
  TOTAL_SPEED,
  createBooksState,
  getBookPage,
  buyBook,
  buyBatch,
  snapshot
};
