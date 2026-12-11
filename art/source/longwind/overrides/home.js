// 主城安全区（第一版壳）：复用练功房的庭院视觉，先提供回城落点与返回入口。
// 后续主城内容（守家、NPC、府衙、城门）在这个关卡上继续扩。
import training from './training.js';

export default {
  ...training,
  id: 'home',
  no: '主城',
  title: '主城',
  en: 'Home City',
  tagline: '守家 · 落脚',
  enTagline: 'the place you defend',
  layout: {
    ...training.layout,
    playerSpawn: { x: 0, z: 2.2, yaw: Math.PI }
  },
  waves: [{ title: '主城', sub: 'Safe Zone', enemies: [], wind: 0, maxAttackers: 0 }],
  next: null
};
