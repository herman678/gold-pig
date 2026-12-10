'use strict';

/**
 * 4 个独立 BOSS 房 + 4 槽位局内装备数据。
 * 只做数据/随机生成，不依赖服务端状态，方便先测数值。
 */

const SLOTS = [
  { key: 'weapon', name: '武器' },
  { key: 'armor', name: '甲' },
  { key: 'arms', name: '手臂' },
  { key: 'feet', name: '脚' }
];

const QUALITIES = [
  { key: 'white', name: '白', color: '#e8dfc8', multiplier: 1.0, affixes: 1, weight: 50 },
  { key: 'green', name: '绿', color: '#79ad76', multiplier: 1.35, affixes: 1, weight: 28 },
  { key: 'blue', name: '蓝', color: '#75a9d2', multiplier: 1.8, affixes: 2, weight: 14 },
  { key: 'purple', name: '紫', color: '#ae80d6', multiplier: 2.4, affixes: 2, weight: 6 },
  { key: 'orange', name: '橙', color: '#e89a47', multiplier: 3.2, affixes: 3, weight: 2 }
];

// 基础白板：attack / maxHp / speed / crit
const ROOMS = [
  {
    id: 1, name: '建州游击将军', hp: 3500, damage: 45, cooldown: 90,
    items: {
      weapon: { name: '百炼雁翎刀', stats: { attack: 35 } },
      armor: { name: '棉甲罩袍', stats: { maxHp: 250 } },
      arms: { name: '熟皮护臂', stats: { speed: 0.15 } },
      feet: { name: '行军快靴', stats: { crit: 0.05 } }
    }
  },
  {
    id: 2, name: '镶黄旗牛录额真', hp: 18000, damage: 110, cooldown: 120,
    items: {
      weapon: { name: '戚家斩马刀', stats: { attack: 110 } },
      armor: { name: '明光锁子甲', stats: { maxHp: 800 } },
      arms: { name: '精钢臂鞲', stats: { speed: 0.30 } },
      feet: { name: '踏雪追风履', stats: { crit: 0.10 } }
    }
  },
  {
    id: 3, name: '八旗巴图鲁猛将', hp: 85000, damage: 220, cooldown: 180,
    items: {
      weapon: { name: '龙泉破阵剑', stats: { attack: 320 } },
      armor: { name: '山文重鳞铠', stats: { maxHp: 2400 } },
      arms: { name: '虎贲麒麟臂', stats: { speed: 0.48 } },
      feet: { name: '神行虎步靴', stats: { crit: 0.16 } }
    }
  },
  {
    id: 4, name: '关外铁骑都统', hp: 380000, damage: 420, cooldown: 240,
    items: {
      weapon: { name: '永乐镇国神锋', stats: { attack: 850 } },
      armor: { name: '大明龙纹玄甲', stats: { maxHp: 6500 } },
      arms: { name: '天罡擒龙手', stats: { speed: 0.70 } },
      feet: { name: '定军万里靴', stats: { crit: 0.24 } }
    }
  }
];

const AFFIXES = [
  { key: 'sharp', name: '锋锐', stat: 'attack', perRoom: 18 },
  { key: 'swift', name: '疾风', stat: 'speed', perRoom: 0.04 },
  { key: 'crit', name: '会心', stat: 'crit', perRoom: 0.018 },
  { key: 'armorPen', name: '破甲', stat: 'critDamage', perRoom: 0.08 },
  { key: 'vitality', name: '强体', stat: 'maxHp', perRoom: 120 },
  { key: 'lifesteal', name: '嗜血', stat: 'lifesteal', perRoom: 0.008 }
];

function roomById(id) { return ROOMS.find(r => r.id === Number(id)) || null; }
function qualityByKey(key) { return QUALITIES.find(q => q.key === key) || null; }
function rollQuality(rng = Math.random) {
  const total = QUALITIES.reduce((s, q) => s + q.weight, 0);
  let r = rng() * total;
  for (const q of QUALITIES) { r -= q.weight; if (r < 0) return q; }
  return QUALITIES[0];
}
function affixValue(affix, roomId) {
  if (affix.stat === 'attack') return Math.round(affix.perRoom * roomId);
  if (affix.stat === 'maxHp') return Math.round(affix.perRoom * roomId);
  return Math.round(affix.perRoom * roomId * 100) / 100;
}
function rollAffixes(count, roomId, rng) {
  const pool = [...AFFIXES];
  const out = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    const a = pool.splice(idx, 1)[0];
    out.push({ key: a.key, name: a.name, stat: a.stat, value: affixValue(a, roomId) });
  }
  return out;
}
function rollItem(roomId, slot, quality = null, rng = Math.random) {
  const room = roomById(roomId);
  if (!room || !room.items[slot]) return null;
  const q = quality ? (typeof quality === 'string' ? qualityByKey(quality) : quality) : rollQuality(rng);
  const base = room.items[slot];
  const stats = {};
  for (const [k, v] of Object.entries(base.stats)) {
    stats[k] = k === 'speed' || k === 'crit'
      ? Math.round(v * q.multiplier * 100) / 100
      : Math.round(v * q.multiplier);
  }
  const affixes = rollAffixes(q.affixes, room.id, rng);
  const item = {
    id: `boss${room.id}_${slot}_${q.key}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`,
    roomId: room.id, roomName: room.name, slot,
    slotName: (SLOTS.find(s => s.key === slot) || {}).name || slot,
    name: base.name, quality: q.key, qualityName: q.name, color: q.color,
    stats, affixes
  };
  return item;
}
function publicRooms() {
  return ROOMS.map(r => ({
    id: r.id, name: r.name, hp: r.hp, damage: r.damage, cooldown: r.cooldown,
    items: Object.entries(r.items).map(([slot, item]) => ({ slot, slotName: (SLOTS.find(s => s.key === slot) || {}).name, name: item.name, base: item.stats }))
  }));
}

module.exports = { SLOTS, QUALITIES, ROOMS, AFFIXES, roomById, rollQuality, rollItem, publicRooms };
