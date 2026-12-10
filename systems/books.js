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
    name: '启蒙卷',
    note: '开局卷：第一本 50 金，几分钟内就能连买几本',
    books: [
      { name: '启蒙·剑术', stat: 'attack', value: 1, cost: 50 },
      { name: '启蒙·步法', stat: 'speed', value: 0.05, cost: 80 },
      { name: '启蒙·挥砍', stat: 'attack', value: 1, cost: 110 },
      { name: '启蒙·疾行', stat: 'speed', value: 0.05, cost: 160 },
      { name: '启蒙·破防', stat: 'attack', value: 1, cost: 220 },
      { name: '启蒙·轻身', stat: 'speed', value: 0.06, cost: 320 },
      { name: '启蒙·重斩', stat: 'attack', value: 2, cost: 450 },
      { name: '启蒙·残影', stat: 'speed', value: 0.06, cost: 640 }
    ]
  },
  {
    page: 2,
    name: '兵法卷',
    note: '第一个小台阶：攻击开始能一刀清 2 级金币包',
    books: [
      { name: '兵法·阵型', stat: 'attack', value: 2, cost: 200 },
      { name: '兵法·急行', stat: 'speed', value: 0.07, cost: 280 },
      { name: '兵法·连击', stat: 'attack', value: 3, cost: 400 },
      { name: '兵法·追风', stat: 'speed', value: 0.08, cost: 560 },
      { name: '兵法·蓄力', stat: 'attack', value: 3, cost: 800 },
      { name: '兵法·闪避', stat: 'speed', value: 0.08, cost: 1120 },
      { name: '兵法·撕裂', stat: 'attack', value: 4, cost: 1600 },
      { name: '兵法·风卷', stat: 'speed', value: 0.09, cost: 2250 }
    ]
  },
  {
    page: 3,
    name: '战意卷',
    note: '中期卷：攻击逼近 35，3 级金币包开始 1 刀',
    books: [
      { name: '战意·压制', stat: 'attack', value: 5, cost: 550 },
      { name: '战意·迅捷', stat: 'speed', value: 0.1, cost: 780 },
      { name: '战意·碎甲', stat: 'attack', value: 6, cost: 1100 },
      { name: '战意·游龙', stat: 'speed', value: 0.11, cost: 1550 },
      { name: '战意·强攻', stat: 'attack', value: 8, cost: 2200 },
      { name: '战意·疾风', stat: 'speed', value: 0.12, cost: 3100 },
      { name: '战意·血怒', stat: 'attack', value: 9, cost: 4400 },
      { name: '战意·风卷残云', stat: 'speed', value: 0.13, cost: 6300 }
    ]
  },
  {
    page: 4,
    name: '杀伐卷',
    note: '后期卷：3 级金币包稳定 1 刀，攻速开始接近 2.0',
    books: [
      { name: '杀伐·斩铁', stat: 'attack', value: 11, cost: 1500 },
      { name: '杀伐·电光', stat: 'speed', value: 0.14, cost: 2100 },
      { name: '杀伐·断岳', stat: 'attack', value: 14, cost: 3000 },
      { name: '杀伐·雷步', stat: 'speed', value: 0.15, cost: 4200 },
      { name: '杀伐·血怒', stat: 'attack', value: 18, cost: 6000 },
      { name: '杀伐·影袭', stat: 'speed', value: 0.16, cost: 8500 },
      { name: '杀伐·湮灭', stat: 'attack', value: 22, cost: 12000 },
      { name: '杀伐·疾雷', stat: 'speed', value: 0.17, cost: 17000 }
    ]
  },
  {
    page: 5,
    name: '屠龙卷',
    note: '大后期卷：单本上万，开始吃满一局的金币',
    books: [
      { name: '屠龙·裂空', stat: 'attack', value: 22, cost: 3800 },
      { name: '屠龙·踏云', stat: 'speed', value: 0.18, cost: 5400 },
      { name: '屠龙·天崩', stat: 'attack', value: 28, cost: 7600 },
      { name: '屠龙·流星', stat: 'speed', value: 0.2, cost: 10800 },
      { name: '屠龙·灭界', stat: 'attack', value: 32, cost: 15400 },
      { name: '屠龙·瞬身', stat: 'speed', value: 0.22, cost: 21800 },
      { name: '屠龙·斩神', stat: 'attack', value: 38, cost: 31000 },
      { name: '屠龙·流光', stat: 'speed', value: 0.24, cost: 44000 }
    ]
  },
  {
    page: 6,
    name: '天书卷',
    note: '终章卷：单本 9k–106k，纯后期金币回收，读完攻速 4.64',
    books: [
      { name: '天书·斩世', stat: 'attack', value: 38, cost: 9200 },
      { name: '天书·无影', stat: 'speed', value: 0.26, cost: 13000 },
      { name: '天书·焚天', stat: 'attack', value: 44, cost: 18500 },
      { name: '天书·时空', stat: 'speed', value: 0.28, cost: 26200 },
      { name: '天书·灭界', stat: 'attack', value: 50, cost: 37200 },
      { name: '天书·极速', stat: 'speed', value: 0.3, cost: 52800 },
      { name: '天书·终焉', stat: 'attack', value: 58, cost: 75000 },
      { name: '天书·刹那', stat: 'speed', value: 0.34, cost: 106000 }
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
