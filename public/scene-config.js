// 三套固定场景模板的共享配置（仅展示层；后续服务端可直接复用同一份数据）
export const TRAINING_ROOMS = [
  { id: 1, name: '练功房 1', owner: '玩家 1' },
  { id: 2, name: '练功房 2', owner: '玩家 2' },
  { id: 3, name: '练功房 3', owner: '玩家 3' },
  { id: 4, name: '练功房 4', owner: '玩家 4' }
];

export const BOSS_ROOMS = [
  {
    id: 1, name: '建州游击将军', title: '1 号房', hp: 3500, damage: 45,
    loot: ['百炼雁翎刀', '棉甲罩袍', '熟皮护臂', '行军快靴'], color: '#9fb4c9'
  },
  {
    id: 2, name: '镶黄旗牛录额真', title: '2 号房', hp: 18000, damage: 110,
    loot: ['戚家斩马刀', '明光锁子甲', '精钢臂鞲', '踏雪追风履'], color: '#d4b46a'
  },
  {
    id: 3, name: '八旗巴图鲁猛将', title: '3 号房', hp: 85000, damage: 220,
    loot: ['龙泉破阵剑', '山文重鳞铠', '虎贲麒麟臂', '神行虎步靴'], color: '#b982e0'
  },
  {
    id: 4, name: '关外铁骑都统', title: '4 号房', hp: 380000, damage: 420,
    loot: ['永乐镇国神锋', '大明龙纹玄甲', '天罡擒龙手', '定军万里靴'], color: '#f08a48'
  }
];

export const SCENE_TEMPLATES = [
  { key: 'city', name: '主城广场', desc: '全队公共防守区' },
  { key: 'training', name: '练功房', desc: '校场底图 · 4 个实例' },
  { key: 'boss', name: '野外军帐', desc: '1–4 号 BOSS 房共用底图' }
];
