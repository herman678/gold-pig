'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const killshop = require('./systems/killshop');
const books = require('./systems/books');
const accounts = require('./systems/accounts');
const levels = require('./systems/levels');
const GAME_CONFIG = require('./config/game-config.json');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC = path.join(__dirname, 'public');
const TICK = 1 / 20;
const BROADCAST = 1 / 10;
const PREP_TIME = Number(process.env.PREP_TIME || 240);
const WAVE_INTERVAL = Number(process.env.WAVE_INTERVAL || 180);
const TOTAL_WAVES = 10;
const RESPAWN_TIME = Number(GAME_CONFIG.playerConfig.respawnSeconds) || 5;
const PLAZA_RESPAWN = GAME_CONFIG.playerConfig.respawnPos || { x: 800, y: 610 };
// 雕像按“被攻击次数”扣血，和小怪攻击力无关。
// 小怪 1 点/次，BOSS 4 点/次。
// 400 点：第 1 波不守约 1 分钟掉完，后期波次约 20–30 秒。
const STATUE_MAX = 400;

const rooms = [
  { id: 'r1', name: '练功房 1', x: 70, y: 80, w: 390, h: 260, node: 'n1' },
  { id: 'r2', name: '练功房 2', x: 1140, y: 80, w: 390, h: 260, node: 'n2' },
  { id: 'r3', name: '练功房 3', x: 70, y: 660, w: 390, h: 260, node: 'n3' },
  { id: 'r4', name: '练功房 4', x: 1140, y: 660, w: 390, h: 260, node: 'n4' }
];
// 练功房经济兵：每只独立计时补怪，数量按配置上限
const GOLD_TIERS = Object.fromEntries(GAME_CONFIG.expMobs.map((m) => [m.tier, m]));
const PACK_COUNT = Math.max(...GAME_CONFIG.expMobs.map((m) => m.maxCount));

// 十波清兵入关表（单人基础值；多人按人数缩放血量）
const WAVES = {
  1: { count: 20, hp: 120, damage: 15, name: '建州前哨斥候' },
  2: { count: 22, hp: 260, damage: 25, name: '辽东轻骑兵' },
  3: { count: 25, hp: 520, damage: 40, name: '红衣炮手小队' },
  4: { count: 25, hp: 1050, damage: 60, name: '八旗披甲悍卒' },
  5: { guards: 15, guardHp: 1300, guardDamage: 60, bossHp: 18000, bossDamage: 120, bossName: '关隘大将·莽古尔泰先锋' },
  6: { count: 28, hp: 2400, damage: 95, name: '漠南精锐马队' },
  7: { count: 28, hp: 4800, damage: 135, name: '铁浮屠重甲营' },
  8: { count: 30, hp: 9500, damage: 185, name: '关外神箭营' },
  9: { count: 32, hp: 18000, damage: 240, name: '正白旗铁骑军' },
  10: { guards: 20, guardHp: 24000, guardDamage: 185, bossHp: 120000, bossDamage: 350, bossName: '摄政亲王·多尔衮' }
};
const MULTI_HP = (online) => 1 + 0.65 * (Math.max(1, online) - 1);

function makePack(roomId, tier = 1) {
  const cfg = GOLD_TIERS[tier] || GOLD_TIERS[1];
  return {
    id: 'p_' + roomId, room: roomId, tier,
    x: rooms.find(r => r.id === roomId).x + 195,
    y: rooms.find(r => r.id === roomId).y + 130,
    monsters: Array.from({ length: cfg.maxCount }, (_, i) => ({
      i, hp: cfg.hp, maxHp: cfg.hp, alive: true, respawnAt: 0
    })),
    clears: 0
  };
}
const packs = Object.fromEntries(rooms.map(r => [r.id, makePack(r.id, 1)]));
const bookNpcs = rooms.map(r => ({ room: r.id, x: r.x + 60, y: r.y + 215, name: '书童' }));
const killNpcs = rooms.map(r => ({ room: r.id, x: r.x + 330, y: r.y + 215, name: '赌狗' }));

const game = {
  phase: 'lobby',
  ready: new Set(),
  countdown: 0,
  prep: PREP_TIME,
  wave: 0,
  waveTimer: 0,
  waveCleared: false,
  statue: { x: 800, y: 500, hp: STATUE_MAX, maxHp: STATUE_MAX },
  monsters: [],
  nextMonsterId: 1,
  victory: false,
  defeat: false,
  savedBoss: null,
  savedBossSummoned: false,
  savedBossActive: false,
  statueInvincible: false,
  lockFarm: false,
  crowdPool: 0,
  crowdUsed: false,
  crowdPause: 0,
  earlyVotes: new Set(),
  lastEvent: ''
};

const players = new Map();
let nextId = 1;

const HEROES = {
  warrior: { name: '明军将领', attack: 20, speed: 1.0, gain: 2, hp: 500, color: '#f2b84b' }
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function safeName(raw) {
  const s = String(raw || '').replace(/[<>]/g, '').trim().slice(0, 12);
  return s || `玩家${nextId}`;
}
function colorFor(id) { return ['#f2b84b', '#59c3ff', '#ff6b8a', '#8ee36b'][id % 4]; }
function newPlayer(ws, name, email) {
  const idx = players.size % 4;
  const account = email ? accounts.getOrCreate(email) : null;
  const p = {
    id: nextId++,
    ws,
    name: safeName(name),
    email: email || null,
    account,
    gearBonuses: account ? accounts.equippedBonuses(account) : { attack: 0, speed: 0, gold: 0 },
    color: colorFor(idx),
    hero: 'warrior',
    heroName: HEROES.warrior.name,
    x: 800 + (idx - 1.5) * 42,
    y: 610,
    home: rooms[idx].id,
    room: 'plaza',
    gold: 0,
    totalGold: 0,
    goldLevel: 1,
    goldTier: 1,
    pigs: 0,
    killShop: killshop.createState(),
    books: books.createBooksState(),
    attack: HEROES.warrior.attack,
    speed: HEROES.warrior.speed,
    gain: HEROES.warrior.gain,
    hp: HEROES.warrior.hp,
    maxHp: HEROES.warrior.hp,
    level: 1,
    xp: 0,
    rank: 0,
    rankAttack: 0,
    rankHp: 0,
    levelAttack: 0,
    levelHp: 0,
    examActive: false,
    examBoss: null,
    alive: true,
    state: 'ALIVE',
    respawn: 0,
    ready: false,
    atkCd: 0,
    pigCd: 1,
    input: { x: 0, y: 0 },
    lastSeen: Date.now()
  };
  players.set(p.id, p);
  ws.send(JSON.stringify({ type: 'welcome', id: p.id, name: p.name }));
  return p;
}
function publicPlayer(p) {
  const lv = levels.snapshot(p);
  return {
    id: p.id, name: p.name, color: p.color, hero: p.hero, heroName: p.heroName,
    email: p.email,
    account: accounts.publicAccount(p.account),
    x: Math.round(p.x), y: Math.round(p.y), home: p.home, room: p.room,
    gold: Math.floor(p.gold), goldLevel: p.goldLevel, goldTier: p.goldTier, pigs: p.pigs,
    killShop: killshop.snapshot(p.killShop),
    books: (() => {
      const s = books.snapshot(p.books);
      s.pageData = [1, 2, 3, 4, 5, 6].map(n => books.getBookPage(p.books, n));
      return s;
    })(),
    attack: p.attack, speed: Number(p.speed.toFixed(2)), gain: p.gain,
    level: lv.level,
    xp: lv.xp,
    xpNeed: lv.need,
    levelTitle: lv.rankName,
    levelCap: lv.cap,
    capped: lv.capped,
    nextCap: lv.nextCap,
    capRequirement: lv.capRequirement,
    rank: lv.rank,
    canExam: lv.canExam,
    exam: lv.exam,
    examActive: lv.examActive,
    examHp: p.examBoss ? Math.max(0, Math.round(p.examBoss.hp)) : 0,
    examMaxHp: p.examBoss ? p.examBoss.maxHp : 0,
    examName: p.examBoss ? p.examBoss.name : null,
    rankAttack: lv.rankAttack,
    rankHp: lv.rankHp,
    levelAttack: lv.levelAttack,
    levelHp: lv.levelHp,
    cardResult: p.cardResult || null,
    hp: Math.max(0, Math.round(p.hp)), maxHp: p.maxHp,
    alive: p.alive, state: p.state || (p.alive ? 'ALIVE' : 'DEAD'),
    respawn: Math.max(0, Math.ceil(p.respawn || 0)), ready: p.ready
  };
}
const monsterOut = m => ({ id: m.id, x: Math.round(m.x), y: Math.round(m.y), hp: Math.max(0, Math.round(m.hp)), maxHp: m.maxHp, boss: !!m.boss, level: m.level, name: m.name });
function state() {
  return {
    type: 'state', t: Date.now(), phase: game.phase,
    countdown: Math.ceil(game.countdown), prep: Math.ceil(game.prep),
    waveTimer: Math.ceil(game.waveTimer), wave: game.wave, totalWaves: TOTAL_WAVES,
    waveCleared: game.waveCleared,
    statue: { ...game.statue, hp: Math.max(0, Math.round(game.statue.hp)), invincible: game.statueInvincible },
    bookNpcs,
    killNpcs,
    monsters: game.monsters.map(monsterOut),
    savedBoss: game.savedBoss ? { ...game.savedBoss, hp: Math.max(0, Math.round(game.savedBoss.hp)) } : null,
    savedBossSummoned: game.savedBossSummoned,
    lockFarm: game.lockFarm,
    crowdPool: game.crowdPool,
    crowdUsed: game.crowdUsed,
    crowdPause: Math.ceil(game.crowdPause),
    earlyVotes: [...game.earlyVotes],
    rooms, packs: Object.values(packs).map(pk => ({
      ...pk,
      monsters: pk.monsters.map(m => ({ i: m.i, hp: Math.round(m.hp), maxHp: m.maxHp }))
    })),
    players: [...players.values()].map(publicPlayer),
    victory: game.victory, defeat: game.defeat,
    lastEvent: game.lastEvent
  };
}
function send(p, obj) { if (p.ws.readyState === 1) p.ws.send(JSON.stringify(obj)); }
function broadcast(obj = state()) { for (const p of players.values()) send(p, obj); }
function alivePlayers() { return [...players.values()].filter(p => p.alive); }
function roomAt(x, y) { return rooms.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null; }
function nearBookNpc(p) {
  const npc = bookNpcs.find(n => n.room === p.room);
  return npc ? Math.hypot(p.x - npc.x, p.y - npc.y) < 130 : false;
}
function nearKillNpc(p) {
  const npc = killNpcs.find(n => n.room === p.room);
  return npc ? Math.hypot(p.x - npc.x, p.y - npc.y) < 130 : false;
}
function goldPackAt(p) {
  const r = roomAt(p.x, p.y);
  if (!r) return null;
  const pk = packs[r.id];
  if (!pk || !pk.monsters.some(m => m.alive)) return null;
  const d = Math.hypot(p.x - pk.x, p.y - pk.y);
  return d < 150 ? pk : null;
}
function nearestMonster(p, range = 105) {
  let best = null, bestD = range;
  for (const m of game.monsters) {
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    if (d < bestD) { bestD = d; best = m; }
  }
  return best;
}
function attackTarget(p) {
  if (p.examActive && p.examBoss && p.room === p.home) return { kind: 'exam', obj: p.examBoss };
  const sb = game.savedBoss;
  if (sb && sb.hp > 0 && Math.hypot(p.x - sb.x, p.y - sb.y) < 160) return { kind: 'savedboss', obj: sb };
  const m = nearestMonster(p);
  if (m) return { kind: 'monster', obj: m };
  const pk = goldPackAt(p);
  if (pk) return { kind: 'pack', obj: pk };
  return null;
}
function applyGold(p, amount) {
  p.gold += amount; p.totalGold += amount;
}
function broadcastNotice(text, color = '#e6b84a') {
  broadcast({ type: 'notice', text, color });
}
function grantXp(p, amount, source = '') {
  if (!p) return;
  const r = levels.addXp(p, amount);
  if (r.levels > 0) {
    p.levelAttack = levels.attackBonus(p);
    p.levelHp = levels.hpBonus(p);
    p.maxHp = HEROES.warrior.hp + p.levelHp;
    p.hp = p.maxHp;
    syncBooksStats(p);
    const up = levels.snapshot(p);
    send(p, { type: 'levelup', level: p.level, title: up.rankName, attack: p.attack, maxHp: p.maxHp });
    broadcastNotice(`${p.name} 升至 ${p.level} 级 · ${up.rankName}`, '#f2c96b');
  }
  if (r.capped && amount > 0) {
    const now = Date.now();
    if (!p.lastExpFullAt || now - p.lastExpFullAt > 2000) {
      p.lastExpFullAt = now;
      send(p, { type: 'exp_full', level: p.level, cap: levels.levelCap(p), reason: '等级已满，需突破' });
    }
  }
}
function grantWaveXp(killer, amount, source) {
  grantXp(killer, amount, source);
  for (const other of players.values()) {
    if (other.id === killer.id) continue;
    if (other.room === 'plaza') grantXp(other, Math.round(amount * 0.5), source);
  }
}

function startExam(p) {
  if (game.phase !== 'playing') return false;
  if (p.examActive) return false;
  if (p.room !== p.home) return false;
  if (!levels.canExam(p)) return false;
  const rank = levels.RANKS[p.rank];
  if (!rank.exam) return false;
  p.examActive = true;
  p.examBoss = {
    name: rank.exam.bossName,
    hp: rank.exam.hp,
    maxHp: rank.exam.hp,
    damage: rank.exam.damage,
    cd: 1.4
  };
  game.lastEvent = `${p.name} 在练功房挑战 ${rank.exam.bossName}`;
  send(p, { type: 'toast', text: `考官已出现：${rank.exam.bossName}` });
  return true;
}
function failExam(p, reason = '挑战失败') {
  if (!p || !p.examActive) return;
  p.examActive = false;
  p.examBoss = null;
  send(p, { type: 'toast', text: `${reason}，考官已离开，可重新挑战` });
}
function winExam(p) {
  if (!p || !p.examActive) return;
  p.examActive = false;
  p.examBoss = null;
  const res = levels.promote(p);
  if (!res) return;
  p.levelAttack = levels.attackBonus(p);
  p.levelHp = levels.hpBonus(p);
  p.maxHp = HEROES.warrior.hp + p.levelHp;
  p.hp = p.maxHp;
  syncBooksStats(p);
  send(p, {
    type: 'rankup', rank: res.rank, name: res.name, cap: res.cap,
    attack: res.attack, hp: res.hp, maxHp: p.maxHp, attackNow: p.attack
  });
  if (res.rank >= 2) broadcastNotice(`${p.name} 晋升【${res.name}】，解锁 ${res.cap} 级上限`, '#ff9a3d');
  else send(p, { type: 'toast', text: `晋升【${res.name}】，解锁 ${res.cap} 级上限` });
}
function damageExamBoss(p, boss) {
  const hit = playerHit(p);
  boss.hp -= hit.damage;
  if (boss.hp <= 0) {
    boss.hp = 0;
    winExam(p);
  }
}
function tickExamBoss(p, dt) {
  if (!p.examActive || !p.examBoss) return;
  if (!p.alive) { failExam(p, '你已阵亡'); return; }
  const b = p.examBoss;
  b.cd -= dt;
  if (b.cd > 0) return;
  b.cd = 1.4;
  p.hp -= b.damage;
  if (p.hp <= 0) {
    killPlayer(p, '被考官击倒');
    failExam(p, '挑战失败');
  }
}
function syncBooksStats(p) {
  p.attack = HEROES.warrior.attack + p.books.attack + (p.killShop.extras.attack || 0) + (p.gearBonuses.attack || 0) + (p.levelAttack || 0);
  p.speed = Math.min(5, Math.round((HEROES.warrior.speed + p.books.speed + (p.killShop.extras.speed || 0) + (p.gearBonuses.speed || 0)) * 100) / 100);
}
function playerHit(p) {
  const crit = Math.random() < (p.killShop.bonuses.crit || 0);
  return { damage: p.attack * (crit ? 2 : 1), crit };
}
function damageMonster(p, m) {
  const hit = playerHit(p);
  m.hp -= hit.damage;
  applyGold(p, p.gain);
  if (m.hp <= 0) {
    const i = game.monsters.indexOf(m);
    if (i >= 0) game.monsters.splice(i, 1);
    const baseKills = m.boss ? 10 : 1;
    killshop.addKills(p.killShop, baseKills * (1 + (p.killShop.bonuses.kill || 0)));
    applyGold(p, m.boss ? 300 : 10 + m.level * 2);
    if (m.boss) {
      grantWaveXp(p, m.level >= TOTAL_WAVES ? levels.XP_RULES.boss10 : levels.XP_RULES.boss5, '进攻 BOSS');
    } else {
      grantWaveXp(p, levels.XP_RULES.wave, '主城清兵');
    }
    if (m.boss && game.wave >= TOTAL_WAVES) {
      game.phase = 'victory'; game.victory = true; game.lastEvent = '第 10 波 BOSS 被击败，胜利！';
    }
  }
}
function damageSavedBoss(p, sb) {
  const hit = playerHit(p);
  sb.hp -= hit.damage;
  if (sb.hp <= 0) {
    sb.hp = 0;
    game.savedBossActive = false;
    game.phase = 'cards';
    game.lastEvent = '存档 BOSS 击败，翻牌抽取存档装备';
    for (const pl of players.values()) {
      const q = accounts.rollQuality();
      const gear = accounts.createGear(1, q);
      if (pl.account) accounts.addGear(pl.account, gear);
      pl.cardResult = gear;
      if (gear.quality === 'purple' || gear.quality === 'orange') {
        broadcastNotice(`${pl.name} 翻牌获得【${gear.name}】· ${gear.qualityName}品`, gear.color);
      }
      send(pl, { type: 'card_result', gear, account: accounts.publicAccount(pl.account) });
    }
  }
}
function startSavedBoss() {
  if (game.phase !== 'victory' || game.savedBossSummoned) return false;
  game.savedBossSummoned = true;
  game.savedBossActive = true;
  game.lockFarm = true;
  game.statueInvincible = true;
  game.phase = 'savedboss';
  game.savedBoss = { x: 800, y: 430, hp: 80000, maxHp: 80000, cd: 1.5 };
  game.lastEvent = '存档 BOSS 降临：神坛无敌，练功房封场';
  for (const p of players.values()) p.cardResult = null;
  return true;
}
function failSavedBoss(reason = '放弃挑战') {
  if (game.phase !== 'savedboss') return;
  game.savedBossActive = false;
  game.phase = 'defeat';
  game.defeat = true;
  game.lastEvent = `${reason}：本局结束，不发放存档装备`;
}
function damagePack(p, pk) {
  if (game.lockFarm || p.examActive) return;
  // 一刀打全部存活经济兵；每只独立死亡、独立计时补怪
  const cfg = GOLD_TIERS[pk.tier] || GOLD_TIERS[1];
  const hit = playerHit(p);
  let killed = 0;
  for (const m of pk.monsters) {
    if (!m.alive) continue;
    m.hp -= hit.damage;
    if (m.hp > 0) continue;
    m.hp = 0;
    m.alive = false;
    m.respawnAt = Date.now() + cfg.respawnSec * 1000;
    const gold = Math.round(cfg.gold * (1 + (p.killShop.bonuses.gold || 0) + (p.gearBonuses.gold || 0)));
    applyGold(p, gold);
    killshop.addKills(p.killShop, 1 * (1 + (p.killShop.bonuses.kill || 0)));
    grantXp(p, cfg.exp, cfg.name);
    killed += 1;
  }
  if (killed) {
    pk.clears += killed;
    game.lastEvent = `${p.name} 击杀 ${killed} 只${cfg.name}`;
  }
}
function spawnMonster({ boss = false, wave = game.wave, hp = 100, damage = 10, name = '' } = {}) {
  const online = Math.max(1, players.size);
  const scaledHp = Math.round(hp * MULTI_HP(online));
  const m = {
    id: game.nextMonsterId++, x: 760 + Math.random() * 80, y: 10,
    hp: scaledHp, maxHp: scaledHp, boss, level: wave, name,
    damage,
    // 对雕像只算攻击次数：小怪 1，BOSS 4。
    statueHits: boss ? 4 : 1,
    atkInterval: boss ? 1.5 : 1,
    speed: boss ? 34 : 42 + Math.min(18, wave)
  };
  game.monsters.push(m);
  return m;
}
function beginWave(n) {
  game.wave = n;
  game.earlyVotes.clear();
  const cfg = WAVES[n];
  if (!cfg) return;
  if (cfg.bossHp) {
    for (let i = 0; i < cfg.guards; i++) {
      spawnMonster({ wave: n, hp: cfg.guardHp, damage: cfg.guardDamage, name: '亲卫' });
    }
    spawnMonster({ boss: true, wave: n, hp: cfg.bossHp, damage: cfg.bossDamage, name: cfg.bossName });
  } else {
    for (let i = 0; i < cfg.count; i++) {
      spawnMonster({ wave: n, hp: cfg.hp, damage: cfg.damage, name: cfg.name });
    }
  }
  game.prep = 0;
  game.waveTimer = 0;
  game.waveCleared = false;
  game.lastEvent = `第 ${n} 波：${cfg.bossName || cfg.name}`;
}
function requestEarlyWave(p) {
  if (game.phase !== 'playing' || game.monsters.length > 0 || game.wave >= TOTAL_WAVES) return false;
  if (!(game.prep > 0 || game.waveTimer > 0)) return false;
  const next = game.wave === 0 ? 1 : game.wave + 1;
  if (players.size <= 1) {
    game.prep = 0; game.waveTimer = 0;
    beginWave(next);
    return true;
  }
  game.earlyVotes.add(p.id);
  if (game.earlyVotes.size >= players.size) {
    game.prep = 0; game.waveTimer = 0;
    beginWave(next);
  }
  return true;
}
function startGame() {
  game.phase = 'playing'; game.ready.clear(); game.victory = false; game.defeat = false;
  game.savedBoss = null; game.savedBossSummoned = false; game.savedBossActive = false;
  game.statueInvincible = false; game.lockFarm = false; game.earlyVotes.clear();
  game.crowdPool = 0; game.crowdUsed = false; game.crowdPause = 0;
  game.prep = PREP_TIME; game.wave = 0; game.waveTimer = 0; game.waveCleared = false;
  game.monsters = []; game.nextMonsterId = 1;
  for (const r of rooms) packs[r.id] = makePack(r.id, 1);
  game.statue.hp = STATUE_MAX; game.lastEvent = '开局：先去练功房打金币，4 分钟后第一波';
  for (const p of players.values()) {
    p.ready = false; p.gold = 0; p.totalGold = 0; p.goldLevel = 1; p.goldTier = 1; p.pigs = 0;
    p.killShop = killshop.createState();
    p.books = books.createBooksState();
    p.cardResult = null; p.cardAck = false;
    if (p.account) p.gearBonuses = accounts.equippedBonuses(p.account);
    p.hero = 'warrior'; p.heroName = HEROES.warrior.name;
    p.level = 1; p.xp = 0; p.rank = 0; p.rankAttack = 0; p.rankHp = 0;
    p.levelAttack = 0; p.levelHp = 0; p.examActive = false; p.examBoss = null; p.examDeath = false;
    p.attack = HEROES.warrior.attack; p.speed = HEROES.warrior.speed; p.gain = HEROES.warrior.gain;
    syncBooksStats(p);
    p.maxHp = HEROES.warrior.hp; p.hp = p.maxHp; p.alive = true; p.state = 'ALIVE'; p.respawn = 0;
    p.x = 800 + (p.id % 4 - 1.5) * 42; p.y = 610;
  }
}
function resetToLobby() {
  game.phase = 'lobby'; game.countdown = 0; game.prep = PREP_TIME; game.wave = 0;
  game.waveTimer = 0; game.monsters = []; game.victory = false; game.defeat = false;
  game.savedBoss = null; game.savedBossActive = false; game.savedBossSummoned = false;
  game.statueInvincible = false; game.lockFarm = false; game.earlyVotes.clear();
  game.crowdPool = 0; game.crowdUsed = false; game.crowdPause = 0;
  game.statue.hp = STATUE_MAX; game.lastEvent = '等待玩家准备';
  for (const p of players.values()) {
    p.ready = false; p.alive = true; p.state = 'ALIVE'; p.hp = p.maxHp; p.respawn = 0;
    p.cardResult = null; p.cardAck = false;
    p.x = 800 + (p.id % 4 - 1.5) * 42; p.y = 610;
  }
}

function tickSavedBoss(dt) {
  const sb = game.savedBoss;
  if (!sb || sb.hp <= 0) return;
  sb.cd = (sb.cd || 1.5) - dt;
  if (sb.cd > 0) return;
  sb.cd = 1.5;
  const alive = alivePlayers();
  let target = null, best = 120;
  for (const p of alive) {
    const d = Math.hypot(p.x - sb.x, p.y - sb.y);
    if (d < best) { best = d; target = p; }
  }
  if (!target) return;
  target.hp -= 120;
  if (target.hp <= 0) killPlayer(target, '被存档 BOSS 击倒');
}
function killPlayer(p, reason = '阵亡') {
  if (!p || !p.alive) return;
  p.hp = 0;
  p.alive = false;
  p.state = 'DEAD';
  p.respawn = RESPAWN_TIME;
  p.deathRoom = p.room;
  game.lastEvent = `${p.name} ${reason}，${RESPAWN_TIME} 秒后广场复活`;
}
function tickPacks() {
  const now = Date.now();
  for (const pk of Object.values(packs)) {
    for (const m of pk.monsters) {
      if (!m.alive && now >= m.respawnAt) {
        m.alive = true;
        m.hp = m.maxHp;
      }
    }
  }
}
function tick(dt) {
  tickPacks();
  for (const p of [...players.values()]) {
    if (Date.now() - p.lastSeen > 45000) { p.ws.terminate(); continue; }
    const len = Math.hypot(p.input.x, p.input.y) || 1;
    if (p.alive && (p.input.x || p.input.y)) {
      p.x = clamp(p.x + (p.input.x / len) * 190 * dt, 30, 1570);
      p.y = clamp(p.y + (p.input.y / len) * 190 * dt, 40, 960);
    }
    const r = roomAt(p.x, p.y); p.room = r ? r.id : 'plaza';

    if (game.phase === 'lobby' || game.phase === 'victory' || game.phase === 'defeat' || game.phase === 'cards') continue;

    if (!p.alive) {
      if (p.examActive) failExam(p, '你已阵亡');
      p.respawn -= dt;
      if (p.respawn <= 0) {
        const deathRoom = p.deathRoom;
        p.alive = true;
        p.state = 'ALIVE';
        p.hp = p.maxHp;
        p.x = PLAZA_RESPAWN.x;
        p.y = PLAZA_RESPAWN.y;
        p.room = 'plaza';
        p.examActive = false;
        p.examBoss = null;
        p.examDeath = false;
        p.deathRoom = null;
        if (deathRoom && packs[deathRoom]) packs[deathRoom] = makePack(deathRoom, p.goldTier || 1);
        game.lastEvent = `${p.name} 在广场复活`;
      }
      continue;
    }

    p.atkCd -= dt;
    if (p.atkCd <= 0) {
      const t = attackTarget(p);
      if (t) {
        if (t.kind === 'monster') damageMonster(p, t.obj);
        else if (t.kind === 'savedboss') damageSavedBoss(p, t.obj);
        else if (t.kind === 'exam') damageExamBoss(p, t.obj);
        else damagePack(p, t.obj);
        p.atkCd = 1 / Math.max(0.2, p.speed);
      } else p.atkCd = 0.1;
    }

    p.pigCd -= dt;
    if (p.pigCd <= 0) { if (p.pigs > 0) applyGold(p, p.pigs * 2 * dt); p.pigCd = 1; }
    tickExamBoss(p, dt);
  }

  if (game.phase === 'lobby') {
    if (game.ready.size > 0 && game.ready.size === players.size) {
      game.countdown -= dt;
      if (game.countdown <= 0) startGame();
    } else { game.countdown = 5; }
    return;
  }
  if (game.phase === 'savedboss') { tickSavedBoss(dt); return; }
  if (game.phase !== 'playing') return;

  if (game.crowdPause > 0) {
    game.crowdPause -= dt;
    return;
  }
  if (game.prep > 0) {
    game.prep -= dt;
    if (game.prep <= 0) beginWave(1);
  } else if (game.monsters.length === 0 && game.wave > 0) {
    // 清完一波：雕像回满，休息 3 分钟后下一波。
    if (!game.waveCleared) {
      game.waveCleared = true;
      game.statue.hp = game.statue.maxHp;
      game.waveTimer = WAVE_INTERVAL;
      game.lastEvent = `第 ${game.wave} 波已清空，雕像恢复，${WAVE_INTERVAL}s 后下一波`;
    }
    game.waveTimer -= dt;
    if (game.waveTimer <= 0 && game.wave < TOTAL_WAVES) beginWave(game.wave + 1);
  }

  const alive = alivePlayers();
  for (const m of [...game.monsters]) {
    // 只攻击附近的玩家；玩家躲在练功房不会把怪拉走。
    // 附近没有活人，就继续冲雕像。
    let target = null, bestD = m.boss ? 220 : 170;
    for (const p of alive) {
      const d = Math.hypot(p.x - m.x, p.y - m.y);
      if (d < bestD) { bestD = d; target = p; }
    }
    if (!target) target = game.statue;
    const dx = target.x - m.x, dy = target.y - m.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 30) {
      m.x += (dx / d) * m.speed * dt;
      m.y += (dy / d) * m.speed * dt;
    } else {
      m.cd = (m.cd || 0) - dt;
      if (m.cd <= 0) {
        m.cd = m.atkInterval || 1;
        if (target === game.statue) {
          if (game.statueInvincible) continue;
          // 雕像只受攻击次数影响：小怪 1，BOSS 4。
          game.statue.hp -= m.statueHits || 1;
          if (game.statue.hp <= 0) { game.statue.hp = 0; game.phase = 'defeat'; game.defeat = true; game.lastEvent = '雕像被摧毁，游戏失败'; }
        } else {
          target.hp -= m.damage;
          if (target.hp <= 0) killPlayer(target, '被小怪击倒');
        }
      }
    }
  }
}

const server = http.createServer((req, res) => {
  let url = req.url.split('?')[0];
  if (url === '/') url = '/index.html';
  const file = path.join(PUBLIC, path.normalize(url).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  const ext = path.extname(file);
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' }[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});

const wss = new WebSocketServer({ server });
wss.on('connection', ws => {
  ws.on('message', raw => {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    let p = [...players.values()].find(x => x.ws === ws);
    if (msg.type === 'join' && !p) {
      const email = msg.email ? accounts.normalizeEmail(msg.email) : `guest_${Date.now()}@local`;
      if (!email) { ws.send(JSON.stringify({ type: 'toast', text: '邮箱格式不正确' })); return; }
      p = newPlayer(ws, msg.name, email);
      send(p, state());
      return;
    }
    if (!p) return;
    p.lastSeen = Date.now();
    if (msg.type === 'input') {
      p.input.x = clamp(Number(msg.x) || 0, -1, 1);
      p.input.y = clamp(Number(msg.y) || 0, -1, 1);
    } else if (msg.type === 'hero' && game.phase === 'lobby') {
      const h = HEROES[msg.hero];
      if (h) { p.hero = msg.hero; p.heroName = h.name; p.color = h.color; p.maxHp = h.hp; p.hp = h.hp; }
    } else if (msg.type === 'ready' && game.phase === 'lobby') {
      p.ready = !p.ready;
      if (p.ready) game.ready.add(p.id); else game.ready.delete(p.id);
    } else if (msg.type === 'book_buy' && game.phase === 'playing') {
      const r = books.buyBook(p.books, Number(msg.page), Number(msg.index), Math.floor(p.gold));
      if (!r.ok) send(p, { type: 'toast', text: r.error + (r.need ? `（还差 ${r.need}）` : '') });
      else {
        p.gold = r.remainingGold;
        syncBooksStats(p);
        send(p, { type: 'toast', text: `学会《${r.book.name}》 ${r.book.stat === 'attack' ? '攻击 +' + r.book.value : '攻速 +' + r.book.value}` });
      }
    } else if (msg.type === 'book_batch' && game.phase === 'playing') {
      const r = books.buyBatch(p.books, Number(msg.page), Math.floor(p.gold));
      if (!r.ok) send(p, { type: 'toast', text: r.error + (r.need ? `（还差 ${r.need}）` : '') });
      else {
        p.gold = r.remainingGold;
        syncBooksStats(p);
        send(p, { type: 'toast', text: `一键学习 ${r.bought.length} 本，花费 ${r.spent} 军饷` });
      }
    } else if (msg.type === 'pig' && game.phase === 'playing') {
      if (p.gold >= 1000) { p.gold -= 1000; p.pigs += 1; }
      else send(p, { type: 'toast', text: '需要 1000 金币' });
    } else if (msg.type === 'tier' && game.phase === 'playing') {
      const tier = Number(msg.tier);
      if (GOLD_TIERS[tier]) {
        p.goldTier = tier;
        const r = roomAt(p.x, p.y);
        if (r) packs[r.id] = makePack(r.id, tier);
      }
    } else if ((msg.type === 'killshop_roll' || msg.type === 'killshop_lucky' || msg.type === 'killshop_high') && game.phase === 'playing') {
      if (msg.type === 'killshop_roll') {
        const r = killshop.roll(p.killShop);
        if (!r.ok) send(p, { type: 'toast', text: r.error });
        else {
          syncBooksStats(p);
          send(p, { type: 'toast', text: `${r.isNew ? '新条目' : '重复'}：${r.name}（${r.collectedCount}/8）` });
        }
      } else if (msg.type === 'killshop_lucky') {
        const r = killshop.lucky(p.killShop);
        if (!r.ok) send(p, { type: 'toast', text: r.error });
        else if (!r.triggered) send(p, { type: 'toast', text: r.text || '一发入魂未触发' });
        else {
          syncBooksStats(p);
          send(p, { type: 'toast', text: `一发入魂：${r.name}（${r.collectedCount}/8）` });
        }
      } else {
        const r = killshop.rollHigh(p.killShop);
        if (!r.ok) send(p, { type: 'toast', text: r.error });
        else {
          syncBooksStats(p);
          send(p, { type: 'toast', text: `${r.jackpot ? '大奖！' : ''}${r.name}：${r.desc}` });
          if (r.jackpot) broadcastNotice(`${p.name} 在高阶杀敌抽奖中抽中【${r.name}】：${r.desc}`, '#ff9a3d');
        }
      }
    } else if (msg.type === 'exam_start' && game.phase === 'playing') {
      if (p.room !== p.home) send(p, { type: 'toast', text: '回自己的练功房才能挑战考官' });
      else if (p.examActive) send(p, { type: 'toast', text: '考官已经在场' });
      else if (!levels.canExam(p)) send(p, { type: 'toast', text: '等级或官职条件不足' });
      else if (!startExam(p)) send(p, { type: 'toast', text: '现在不能挑战考官' });
    } else if (msg.type === 'exam_giveup') {
      if (p.examActive) failExam(p, '已放弃挑战');
    } else if (msg.type === 'teleport' && game.phase === 'playing') {
      if (!p.alive) send(p, { type: 'toast', text: '复活后才能传送' });
      else {
        const home = rooms.find(r => r.id === p.home);
        if (msg.target === 'home') {
          p.x = 800; p.y = 610;
          send(p, { type: 'toast', text: '已回镇国神坛' });
        } else if (msg.target === 'room' && home) {
          p.x = home.x + 195; p.y = home.y + 175;
          send(p, { type: 'toast', text: `已回${home.name}` });
        }
      }
    } else if (msg.type === 'summon_savedboss' && game.phase === 'victory') {
      if (startSavedBoss()) broadcast({ type: 'toast', text: '存档 BOSS 降临！神坛无敌，练功房封场' });
      else send(p, { type: 'toast', text: '本局已经召唤过存档 BOSS' });
    } else if (msg.type === 'giveup_savedboss' && game.phase === 'savedboss') {
      failSavedBoss('放弃挑战');
    } else if (msg.type === 'crowd_fund' && game.phase === 'playing') {
      if (game.crowdUsed) send(p, { type: 'toast', text: '本局众筹已成功触发过' });
      else if (game.wave >= TOTAL_WAVES) send(p, { type: 'toast', text: '第 10 波已开始，不能众筹' });
      else {
        const amount = 500;
        if (p.gold < amount) send(p, { type: 'toast', text: `需要 ${amount} 军饷` });
        else {
          p.gold -= amount;
          game.crowdPool += amount;
          if (game.crowdPool >= 2500) {
            game.crowdUsed = true;
            game.crowdPause = 120;
            game.lastEvent = '众筹达成：波次暂停 2 分钟';
          }
        }
      }
    } else if (msg.type === 'early_wave' && game.phase === 'playing') {
      if (!requestEarlyWave(p)) send(p, { type: 'toast', text: '现在不能提前出怪' });
      else if (players.size > 1) send(p, { type: 'toast', text: `已确认提前出怪（${game.earlyVotes.size}/${players.size}）` });
    } else if (msg.type === 'card_ack' && game.phase === 'cards') {
      p.cardAck = true;
      if ([...players.values()].every(x => x.cardAck)) {
        game.phase = 'victory';
        game.lastEvent = '存档装备已入账，可重新开一局';
      }
    } else if ((msg.type === 'gear_equip' || msg.type === 'gear_unequip') && ['lobby', 'victory', 'defeat', 'cards'].includes(game.phase)) {
      if (!p.account) send(p, { type: 'toast', text: '请用邮箱登录后再管理装备' });
      else {
        const ok = msg.type === 'gear_equip' ? accounts.equip(p.account, String(msg.id || '')) : (accounts.unequip(p.account, String(msg.id || '')), true);
        if (!ok) send(p, { type: 'toast', text: '装备失败：槽位已满或物品不存在' });
        else {
          p.gearBonuses = accounts.equippedBonuses(p.account);
          syncBooksStats(p);
          send(p, { type: 'toast', text: '装备已更新，下一局开始生效' });
        }
      }
    } else if (msg.type === 'restart') {
      resetToLobby();
    }
  });
  ws.on('close', () => { for (const [id, p] of players) if (p.ws === ws) players.delete(id); });
});

setInterval(() => tick(TICK), TICK * 1000);
setInterval(() => broadcast(state()), BROADCAST * 1000);
server.listen(PORT, HOST, () => console.log(`GOLD_PIG_READY http://${HOST}:${PORT}`));
