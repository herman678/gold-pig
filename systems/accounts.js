'use strict';

/**
 * 邮箱账号 + 局外存档装备（JSON 持久化，原型够用）。
 * 以后换 SQLite/Postgres 时保持接口不变即可。
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'accounts.json');

const QUALITIES = [
  { key: 'white', name: '白', color: '#e8dfc8', weight: 50, attack: 10, speed: 0.02, gold: 0.01 },
  { key: 'green', name: '绿', color: '#79ad76', weight: 28, attack: 20, speed: 0.04, gold: 0.02 },
  { key: 'blue', name: '蓝', color: '#75a9d2', weight: 14, attack: 35, speed: 0.06, gold: 0.04 },
  { key: 'purple', name: '紫', color: '#ae80d6', weight: 6, attack: 55, speed: 0.10, gold: 0.07 },
  { key: 'orange', name: '橙', color: '#e89a47', weight: 2, attack: 80, speed: 0.14, gold: 0.10 }
];
const QUALITY_BY_KEY = Object.fromEntries(QUALITIES.map(q => [q.key, q]));
const DIFFICULTY_GEAR = {
  1: { key: 'd1_seal', name: '镇国总兵虎符', slot: 'weapon' }
};
const MAX_EQUIPPED = 4;
const SLOTS = { weapon: '武器', armor: '甲', arms: '手臂', feet: '脚' };

function ensureFile() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, '{}', 'utf8');
}
function loadAll() {
  ensureFile();
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; }
  catch { return {}; }
}
function saveAll(data) {
  ensureFile();
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2), 'utf8');
}
function normalizeEmail(raw) {
  const s = String(raw || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}
function getOrCreate(email) {
  const data = loadAll();
  if (!data[email]) {
    data[email] = {
      email, createdAt: Date.now(), clears: 0,
      warehouse: [], equipped: []
    };
    saveAll(data);
  }
  return data[email];
}
function saveAccount(account) {
  const data = loadAll();
  data[account.email] = account;
  saveAll(data);
}
function rollQuality(rng = Math.random) {
  const total = QUALITIES.reduce((s, q) => s + q.weight, 0);
  let r = rng() * total;
  for (const q of QUALITIES) { r -= q.weight; if (r < 0) return q; }
  return QUALITIES[0];
}
function createGear(difficulty = 1, quality = rollQuality(), slot = null) {
  const def = DIFFICULTY_GEAR[difficulty] || DIFFICULTY_GEAR[1];
  const q = typeof quality === 'string' ? QUALITY_BY_KEY[quality] : quality;
  const gearSlot = slot || def.slot || 'weapon';
  const id = `${def.key}_${q.key}_${gearSlot}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
  return {
    id, difficulty, key: def.key, name: def.name, slot: gearSlot, slotName: SLOTS[gearSlot] || gearSlot,
    quality: q.key, qualityName: q.name, color: q.color,
    attack: q.attack, speed: q.speed, gold: q.gold
  };
}
function addGear(account, gear) {
  account.warehouse.push(gear);
  // 每个槽位空着就自动装备，最多 4 件
  const hasSlot = (account.equipped || []).some(id => {
    const g = account.warehouse.find(x => x.id === id);
    return g && g.slot === gear.slot;
  });
  if (!hasSlot && (account.equipped || []).length < MAX_EQUIPPED) {
    account.equipped = account.equipped || [];
    account.equipped.push(gear.id);
  }
  account.clears = (account.clears || 0) + 1;
  saveAccount(account);
  return gear;
}
function equip(account, gearId) {
  const gear = account.warehouse.find(g => g.id === gearId);
  if (!gear) return false;
  account.equipped = account.equipped || [];
  const current = account.equipped.find(id => {
    const g = account.warehouse.find(x => x.id === id);
    return g && g.slot === gear.slot;
  });
  if (current === gearId) return true;
  if (current) account.equipped = account.equipped.filter(id => id !== current);
  if (account.equipped.length >= MAX_EQUIPPED) return false;
  account.equipped.push(gearId);
  saveAccount(account);
  return true;
}
function unequip(account, gearId) {
  account.equipped = account.equipped.filter(id => id !== gearId);
  saveAccount(account);
}
function equippedBonuses(account) {
  const out = { attack: 0, speed: 0, gold: 0 };
  if (!account) return out;
  for (const id of account.equipped || []) {
    const g = (account.warehouse || []).find(x => x.id === id);
    if (!g) continue;
    out.attack += g.attack || 0;
    out.speed += g.speed || 0;
    out.gold += g.gold || 0;
  }
  return out;
}
function publicAccount(account) {
  if (!account) return null;
  const warehouse = (account.warehouse || []).map(g => ({ ...g }));
  const slots = {};
  for (const [key, label] of Object.entries(SLOTS)) {
    const id = (account.equipped || []).find(x => warehouse.some(g => g.id === x && g.slot === key));
    slots[key] = { label, gear: id ? warehouse.find(g => g.id === id) : null };
  }
  return {
    email: account.email,
    clears: account.clears || 0,
    equipped: account.equipped || [],
    warehouse,
    slots,
    bonuses: equippedBonuses(account)
  };
}

module.exports = {
  QUALITIES, MAX_EQUIPPED, SLOTS, DIFFICULTY_GEAR,
  normalizeEmail, getOrCreate, saveAccount, rollQuality, createGear,
  addGear, equip, unequip, equippedBonuses, publicAccount
};

