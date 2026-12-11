// 练功房 5 只饷银怪：Long Wind 人形 bandit 染金，集中站桩，不追人。
// 经济怪：死亡直接掉金币；单位碰撞正常，头顶固定血条。
import * as THREE from 'three';
import { bus } from '../core/bus.js';

const SPOTS = [
  [-0.45, -0.4], [0, -0.2], [0.45, -0.4], [-0.25, 0.15], [0.25, 0.15]
];
const TIERS = {
  1: { hp: 80, gold: 15, exp: 10, dmg: 1 },
  2: { hp: 650, gold: 60, exp: 40, dmg: 2 },
  3: { hp: 4200, gold: 250, exp: 150, dmg: 3 }
};
let tier = 1;
let barStyleDone = false;
let floatStyleDone = false;

function makeFloat() {
  if (!floatStyleDone) {
    floatStyleDone = true;
    const s = document.createElement('style');
    s.textContent = `
      @keyframes goldFloatUp{0%{opacity:0;transform:translate(-50%,-50%) scale(.75)}18%{opacity:1}100%{opacity:0;transform:translate(-50%,-190%) scale(1.08)}}
      .goldfloat{position:fixed;left:0;top:0;z-index:17;pointer-events:none;color:#ffd76a;
        font:800 16px/1 "Noto Serif SC",system-ui,serif;text-shadow:0 2px 4px #000,0 0 12px #d99a32;
        animation:goldFloatUp .95s ease-out forwards;white-space:nowrap}
      .goldfloat b{color:#fff0b8;margin-left:2px}
      .npctag{position:fixed;left:0;top:0;z-index:9999;transform:translate(-50%,-50%);pointer-events:auto;
        background:#140e08ee;border:1px solid #8e6a34;border-radius:5px;padding:4px 8px;cursor:pointer;
        text-align:center;box-shadow:0 4px 12px #0009;white-space:nowrap}
      .npctag b{display:block;color:#ffd77a;font:700 11px "Noto Serif SC",serif}
      .npctag span{display:block;color:#c8b38d;font:10px system-ui,serif;margin-top:1px}
      .npctag:hover{border-color:#ffd77a;background:#24170df2}
      .wx .health{display:none!important}
      .playerhp{position:fixed;left:0;top:0;width:72px;height:7px;z-index:17;pointer-events:none;transform:translate(-50%,-50%);
        background:#0c0806e8;border:1px solid #6b3b2a;border-radius:4px;box-shadow:0 2px 5px #000a;display:none}
      .playerhp i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#5b9c45,#a8d86b);border-radius:3px}
      .npcPrompt{position:fixed;left:50%;bottom:104px;z-index:9999;transform:translateX(-50%);
        background:#120d08ee;border:1px solid #8e6a34;border-radius:6px;padding:6px 14px;color:#ffd77a;
        font:12px "Noto Serif SC",system-ui,serif;pointer-events:none;box-shadow:0 4px 16px #000a;display:none}
      .portaltag{position:fixed;z-index:9999;width:64px;height:64px;transform:translate(-50%,-50%);border-radius:50%;
        border:2px solid #ffd77a;background:#2a1b08d9;color:#ffe9b0;font:700 13px "Noto Serif SC",serif;
        display:none;align-items:center;justify-content:center;cursor:pointer;pointer-events:auto;
        box-shadow:0 0 22px #ffc84a99,0 0 6px #fff3c0 inset;text-shadow:0 1px 4px #000;animation:portalPulse 1.4s ease-in-out infinite}
      .portaltag:hover{background:#5a3a10e8;box-shadow:0 0 34px #ffd15aee}
      @keyframes portalPulse{0%,100%{box-shadow:0 0 16px #ffc84a88}50%{box-shadow:0 0 32px #ffe08add,0 0 8px #fff3c0 inset}}
    `;
    document.head.appendChild(s);
  }
  const el = document.createElement('div');
  el.className = 'goldfloat';
  return el;
}

function popGold(game, e, amount) {
  const cam = game.app?.camera;
  if (!cam) return;
  const v = new THREE.Vector3(e.pos.x, e.pos.y + 2.15, e.pos.z).project(cam);
  if (v.z < -1 || v.z > 1) return;
  const el = makeFloat();
  el.innerHTML = `金币 <b>+${amount}</b>`;
  el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth + (Math.random() - 0.5) * 18}px`;
  el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}


function makeHpBar() {
  if (!barStyleDone) {
    barStyleDone = true;
    const s = document.createElement('style');
    s.textContent = `
      .mobhp{position:fixed;left:0;top:0;width:56px;height:6px;z-index:16;pointer-events:none;
        transform:translate(-50%,-50%);background:#160a08e8;border:1px solid #5d2a1e;border-radius:3px;
        box-shadow:0 1px 3px #000a;display:none}
      .mobhp i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#a93424,#e05a35);border-radius:2px}
    `;
    document.head.appendChild(s);
  }
  const el = document.createElement('div');
  el.className = 'mobhp';
  el.innerHTML = '<i></i>';
  document.body.appendChild(el);
  return el;
}


export async function spawnTrainingMobs(game) {
  if (!game || game.__trainingMobs) return;
  game.__trainingMobs = true;
  window.__trainingGoldBonus ??= 0;
  makeFloat(); // 提前注入飘字/NPC标签样式
  const rewards = new Map();
  const list = [];
  const gold = 0xc79a36;

  function tune(e, cfg) {
    e.hp = e.maxHp = cfg.hp;
    e.__baseGold = cfg.gold;
    e.__baseExp = cfg.exp;
    e.__economy = true;
    e.__gold = Math.max(1, Math.round(cfg.gold * (1 + (Number(window.__trainingGoldBonus) || 0))));
    e.__dmg = cfg.dmg;
    e.__anchor = { x: e.pos.x, z: e.pos.z };
    e.holdUntil = 1e9;
  }

  for (let i = 0; i < SPOTS.length; i++) {
    const [x, z] = SPOTS[i];
    const e = game.spawnEnemy('bandit', x, z, Math.atan2(-x, -z), { name: '饷银怪', sub: `${i + 1}/5` });
    if (!e) continue;
    tune(e, TIERS[1]);
    e.group.scale.setScalar(0.92);
    e.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const c = m.clone();
        if (c.color) c.color.setHex(gold);
        if ('metalness' in c) c.metalness = 0.25;
        if ('roughness' in c) c.roughness = 0.55;
        if ('emissive' in c) { c.emissive.setHex(0x3a2205); c.emissiveIntensity = 0.3; }
        return c;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    rewards.set(e.id, i);
    list.push(e);
    e.__bar = makeHpBar();
    e.__barFill = e.__bar.firstElementChild;
    e.__barOff = { x: (i % 3 - 1) * 12, y: Math.floor(i / 3) * 8 };
    // 分开一帧刷新，确保每次都占用不同池单位
    await new Promise((r) => setTimeout(r, 80));
  }

  // 书童 / 赌狗：场景 NPC，点头顶标签打开对应操作
  const npcDefs = [
    { x: -6.3, z: -8.2, name: '书童', panel: 'book', color: 0x3f5660 },
    { x: -2.1, z: -8.2, name: '赌狗', panel: 'gamble', color: 0x5a3d72 },
    { x: 2.1, z: -8.2, name: '考官', panel: 'exam', color: 0x6b3426 },
    { x: 6.3, z: -8.2, name: '饷银', panel: 'silver', color: 0x6f5a2e }
  ];
  const npcTags = [];
  const npcSpawned = [];
  for (const d of npcDefs) {
    const e = game.spawnEnemy('bandit', d.x, d.z, 0, { name: d.name });
    if (e) npcSpawned.push({ e, d });
  }
  for (const { e, d } of npcSpawned) {
    e.holdUntil = 1e9;
    e.active = true;
    e.alive = true;
    e.__npc = true;
    e.group.visible = true;
    try { e.ch.sword.setDrawn(false); } catch { /* ignore */ }
    try { e.anim.setArmed?.(false); } catch { /* ignore */ }
    e.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const c = m.clone();
        if (c.color) c.color.setHex(d.color);
        return c;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    const tag = document.createElement('div');
    tag.className = 'npctag';
    tag.innerHTML = `<b>${d.name}</b>`;
    tag.onclick = () => window.__trainingOpen?.(d.panel);
    document.body.appendChild(tag);
    npcTags.push({ e, tag, x: d.x, z: d.z, name: d.name, panel: d.panel });
  }

  // 玩家头顶血条（替换左下角原生血条）
  const playerBar = document.createElement('div');
  playerBar.className = 'playerhp';
  playerBar.innerHTML = '<i></i>';
  document.body.appendChild(playerBar);
  const playerFill = playerBar.firstElementChild;
  const npcPrompt = document.createElement('div');
  npcPrompt.className = 'npcPrompt';
  document.body.appendChild(npcPrompt);
  const portalTag = document.createElement('div');
  portalTag.className = 'portaltag';
  portalTag.textContent = '回城';
  document.body.appendChild(portalTag);
  portalTag.onclick = () => window.__trainingGo?.();

  let nearNpc = null;
  function openNpc(npc) { if (npc?.panel) window.__trainingOpen?.(npc.panel); }
  addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || ev.target?.closest?.('.npctag')) return;
    if (document.getElementById('trainModal') && !document.getElementById('trainModal').classList.contains('hidden')) return;
    const cam = game.app?.camera;
    if (!cam) return;
    const cv = document.getElementById('c');
    const rect = cv?.getBoundingClientRect?.();
    if (!rect) return;
    for (const npc of npcTags) {
      const y = npc.e?.pos?.y ?? 0;
      const pt = new THREE.Vector3(npc.x, y + 1.15, npc.z).project(cam);
      if (pt.z < -1 || pt.z > 1) continue;
      const sx = rect.left + (pt.x * 0.5 + 0.5) * rect.width;
      const sy = rect.top + (-pt.y * 0.5 + 0.5) * rect.height;
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 90) { openNpc(npc); return; }
    }
  }, true);
  addEventListener('keydown', (ev) => {
    if (ev.code === 'KeyF' && nearNpc) { ev.preventDefault(); openNpc(nearNpc); }
  });

  bus.on('enemy:death', ({ id }) => {
    const e = list.find((x) => x.id === id);
    if (!e || !e.__baseGold) return;
    // 单只收益 × 经济加成；飘字显示最终值
    const amount = Math.max(1, Math.round(e.__baseGold * (1 + (Number(window.__trainingGoldBonus) || 0)) + (Number(window.__trainingKillGoldBonus) || 0)));
    e.__gold = amount;
    const total = (window.__trainingGold || 0) + amount;
    window.__trainingGold = total;
    window.__trainingKills = (window.__trainingKills || 0) + 1;
    popGold(game, e, amount);
    dispatchEvent(new CustomEvent('training:gold', { detail: { amount, total } }));
    dispatchEvent(new CustomEvent('training:kill', { detail: { kills: window.__trainingKills, exp: e.__baseExp || 0 } }));
    if (!e.__respawnTimer) {
      e.__respawnTimer = setTimeout(() => {
        e.__respawnTimer = 0;
        if (!e.__anchor) return;
        const { x, z } = e.__anchor;
        try { e.despawn(); } catch { /* ignore */ }
        e.spawn(x, z, Math.atan2(-x, -z));
        tune(e, TIERS[tier] || TIERS[1]);
      }, 500);
    }
  });

  // 档位切换：改 HP/金币/伤害
  addEventListener('training:respawn-economy', () => {
    const cfg = TIERS[tier] || TIERS[1];
    for (const e of list) {
      if (!e.__economy || e.active) continue;
      const a = e.__anchor || { x: 0, z: 0 };
      e.spawn(a.x, a.z, 0);
      e.__economy = true;
      e.__anchor = { x: a.x, z: a.z };
      tune(e, cfg);
    }
  });
  addEventListener('training:zone', (ev) => {
    const home = ev.detail?.zone === 'home';
    window.__trainingZone = home ? 'home' : 'training';
    portalTag.textContent = home ? '练功房' : '回城';
    for (const { e, tag } of npcTags) { tag.style.display = home ? 'none' : 'block'; if (e?.group) e.group.visible = !home; }
    for (const e of game.enemies) {
      if (e.__economy && e.group) e.group.visible = !home;
      if (e.__bar) e.__bar.style.display = home ? 'none' : 'block';
    }
    if (home) playerBar.style.display = 'none';
    if (game.app?.trainingPropsRoot) game.app.trainingPropsRoot.visible = !home;
    if (game.player) game.player.group.visible = true;
  });
  addEventListener('training:tier', (ev) => {
    tier = Number(ev.detail?.tier) || 1;
    const cfg = TIERS[tier] || TIERS[1];
    for (const e of list) if (e.active && e.alive) tune(e, cfg);
  });

  // 站桩输出：玩家靠近金币堆时持续掉血
  let tick = 0;
  let atkTick = 0;
  let autoComboIdx = 0;
  const AUTO_COMBO = ['attack1', 'attack2', 'attack3', 'attack4'];
  const AUTO_INTERVAL = 1.0;
  const v = new THREE.Vector3();
  const hitP = new THREE.Vector3();

  // 经济怪核心规则：一刀命中当前所有存活金币怪（5 只或 8 只都算）
  function aoeAll() {
    const P = game.player;
    if (!P || !P.alive) return;
    for (const e of list) {
      if (!e.active || !e.alive) continue;
      e.chest(hitP);
      game.combat.playerHits(P, e, hitP, 'torso', {
        damage: 20 + (Number(window.__trainingAttackBonus) || 0),
        posture: 0, kind: 'light', reach: 99, arc: 9, riposte: false, economy: true
      });
    }
  }
  function hitExamBoss() {
    const b = window.__trainingExamBoss;
    const P = game.player;
    if (!b || !b.active || !b.alive || !P?.alive) return;
    const dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z;
    if (dx * dx + dz * dz > 3.6 * 3.6) return;
    b.hp = Math.max(0, b.hp - (20 + (Number(window.__trainingAttackBonus) || 0)));
    b.emitState?.();
    if (b.hp <= 0) b.die?.(0, 0, 0);
  }
  game.app.add({
    update(dt) {
      tick += dt;
      atkTick += dt;
      const P = game.player;
      if (!P || !P.alive) { npcPrompt.style.display = 'none'; return; }
      if (window.__trainingZone === 'home') {
        npcPrompt.style.display = 'none';
        for (const { tag } of npcTags) tag.style.display = 'none';
        return;
      }

      nearNpc = null;
      let bestNpc = 2.9 * 2.9;
      for (const n of npcTags) {
        const dx = P.pos.x - n.x, dz = P.pos.z - n.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestNpc) { bestNpc = d2; nearNpc = n; }
      }
      if (nearNpc) {
        npcPrompt.style.display = 'block';
        npcPrompt.textContent = `按 F 或点击 ${nearNpc.name} 交互`;
      } else {
        npcPrompt.style.display = 'none';
      }

      // 经济怪站桩：受击/击退后拉回原位，但单位碰撞仍然存在
      for (const e of list) {
        if (!e.active || !e.alive || !e.__anchor) continue;
        e.pos.x = e.__anchor.x; e.pos.z = e.__anchor.z;
        if (e.vel) { e.vel.x = 0; e.vel.z = 0; }
      }

      // 头顶固定血条
      const cam = game.app.camera;
      if (cam && v) {
        // 玩家头顶血条
        if (P.alive) {
          v.set(P.pos.x, P.pos.y + 1.7, P.pos.z).project(cam);
          if (v.z >= -1 && v.z <= 1) {
            playerBar.style.display = 'block';
            playerBar.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
            playerBar.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
            playerFill.style.width = `${Math.max(0, Math.min(1, P.hp / P.maxHp)) * 100}%`;
            playerFill.style.background = P.hp / P.maxHp < 0.3 ? 'linear-gradient(90deg,#b33b28,#e06a3a)' : 'linear-gradient(90deg,#5b9c45,#a8d86b)';
          } else playerBar.style.display = 'none';
        } else playerBar.style.display = 'none';
        for (const e of list) {
          const bar = e.__bar;
          if (!bar) continue;
          if (!e.active || !e.alive) { bar.style.display = 'none'; continue; }
          v.set(e.pos.x, e.pos.y + 2.05, e.pos.z).project(cam);
          if (v.z < -1 || v.z > 1) { bar.style.display = 'none'; continue; }
          bar.style.display = 'block';
          bar.style.left = `${(v.x * 0.5 + 0.5) * innerWidth + (e.__barOff?.x || 0)}px`;
          bar.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight + (e.__barOff?.y || 0)}px`;
          e.__barFill.style.width = `${Math.max(0, Math.min(1, e.hp / e.maxHp)) * 100}%`;
        }
        for (const { e, tag, x, z } of npcTags) {
          v.set(x, 2.0, z).project(cam);
          if (v.z < -1 || v.z > 1) { tag.style.display = 'none'; continue; }
          tag.style.display = 'block';
          tag.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
          tag.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
        }
        const tp = game.app?.trainingPortal;
        if (tp) {
          v.set(tp.x, 0.75, tp.z).project(cam);
          if (v.z >= -1 && v.z <= 1) {
            portalTag.style.display = 'flex';
            portalTag.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
            portalTag.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
          } else portalTag.style.display = 'none';
        }
      }
      // 近身自动攻击：不用鼠标点，靠近就自动出刀
      if (atkTick >= AUTO_INTERVAL) {
        atkTick = 0;
        const eb = window.__trainingExamBoss;
        if (eb && eb.active && eb.alive) {
          // 考官 BOSS 优先：靠近后自动出刀，不再打经济兵
          const dx = P.pos.x - eb.pos.x, dz = P.pos.z - eb.pos.z;
          if (dx * dx + dz * dz <= 3.6 * 3.6 && !P.invulnerable) {
            P.yaw = Math.atan2(eb.pos.x - P.pos.x, eb.pos.z - P.pos.z);
            try { P.startAttack(AUTO_COMBO[autoComboIdx++ % AUTO_COMBO.length]); } catch { /* ignore */ }
          }
        } else {
          let near = null, best = 3.2 * 3.2;
          for (const e of list) {
            if (!e.active || !e.alive) continue;
            const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < best) { best = d2; near = e; }
          }
          if (near && !P.invulnerable) {
            // 自动面向最近目标，保证自动攻击能打中
            P.yaw = Math.atan2(near.pos.x - P.pos.x, near.pos.z - P.pos.z);
            try {
              P.startAttack(AUTO_COMBO[autoComboIdx++ % AUTO_COMBO.length]);
              setTimeout(aoeAll, 180);
            } catch { /* ignore transient state */ }
          }
        }
      }

      if (tick < 1.2) return;
      tick = 0;
      if (P.invulnerable) return;
      // 考官 BOSS 由自身 AI 追击玩家；经济兵不再在 BOSS 战期间造成伤害
      if (window.__trainingExamBoss?.active) return;
      for (const e of list) {
        if (!e.active || !e.alive) continue;
        const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z;
        if (dx * dx + dz * dz > 2.4 * 2.4) continue;
        const d = Math.hypot(dx, dz) || 1;
        P.onHurt({
          damage: e.__dmg || 6,
          dirX: dx / d, dirZ: dz / d,
          heavy: false, knockdown: false,
          noStagger: true
        });
        break;
      }
    }
  });
}
