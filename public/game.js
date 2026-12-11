'use strict';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const IMG = {};
for (const [key, src] of Object.entries({
  commander: '/assets/p0/commander.png',
  commander0: '/assets/p0/commander-red.png?v=2',
  commander1: '/assets/p0/commander-teal.png?v=2',
  commander2: '/assets/p0/commander-gold.png?v=2',
  commander3: '/assets/p0/commander-indigo.png?v=2',
  bossGuard: '/assets/p0/boss-guard.png',
  bossPrince: '/assets/p0/boss-prince.png',
  scout: '/assets/p0/scout.png',
  dummy: '/assets/p0/dummy.png',
  altar: '/assets/p0/altar.png',
  gate: '/assets/p0/gate.png?v=2',
  clerk: '/assets/p0/clerk.png',
  gambler: '/assets/p0/gambler.png'
})) {
  const img = new Image();
  img.src = src;
  IMG[key] = img;
}
const joinEl = document.getElementById('join');
const lobbyEl = document.getElementById('lobby');
const gameEl = document.getElementById('game');
const resultEl = document.getElementById('result');
const killshopEl = document.getElementById('killshop');
const booksEl = document.getElementById('books');
const cardsEl = document.getElementById('cards');
const gearEl = document.getElementById('gear');
const nameEl = document.getElementById('name');
const emailEl = document.getElementById('email');
const enterEl = document.getElementById('enter');
const readyBtn = document.getElementById('readyBtn');

let ws = null;
let myId = null;
let state = null;
let keys = {};
let joy = { active: false, id: null, bx: 0, by: 0, x: 0, y: 0 };
let camera = { x: 800, y: 500 };
let lastPhase = '';
let toastTimer = 0;
let bookPage = 1;
let killPage = 1;
let cardShownFor = null;

function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1400);
}
let noticeTimer = 0;
function showNotice(text, color) {
  const el = document.getElementById('notice');
  if (!el) return;
  el.textContent = text;
  el.style.color = color || '#ffd77a';
  el.classList.remove('hidden');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => el.classList.add('hidden'), 6000);
}
function connect(name, email) {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}`);
  ws.onopen = () => ws.send(JSON.stringify({ type: 'join', name, email }));
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.type === 'welcome') {
      myId = msg.id;
      joinEl.classList.add('hidden');
      lobbyEl.classList.remove('hidden');
      resize();
    } else if (msg.type === 'state') {
      state = msg;
      updateUI();
    } else if (msg.type === 'toast') toast(msg.text);
    else if (msg.type === 'notice') showNotice(msg.text, msg.color);
    else if (msg.type === 'levelup') showNotice(`升级！Lv.${msg.level} ${msg.title} · 攻击 ${msg.attack} · 生命 ${msg.maxHp}`, '#f2c96b');
    else if (msg.type === 'rankup') showNotice(`晋升【${msg.name}】！解锁 ${msg.cap} 级上限 · 攻击 +${msg.attack} · 生命 +${msg.hp}`, '#ff9a3d');
    else if (msg.type === 'exp_full') showNotice(`经验已满：${msg.level}级上限，需突破`, '#ffb84a');
  };
  ws.onclose = () => toast('连接断开，刷新重试');
}
enterEl.onclick = () => {
  const email = emailEl.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('请输入有效邮箱，用于存档'); return; }
  connect(nameEl.value.trim() || '无名猎人', email);
};
nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') enterEl.click(); });

document.querySelectorAll('.heroes button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.heroes button').forEach(b => b.classList.remove('sel'));
    btn.classList.add('sel');
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'hero', hero: btn.dataset.hero }));
  };
});
readyBtn.onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'ready' })); };
document.getElementById('againBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'restart' })); };
document.getElementById('closeKill').onclick = () => killshopEl.classList.add('hidden');
document.getElementById('bookClose').onclick = () => booksEl.classList.add('hidden');
document.getElementById('bookBatch').onclick = () => {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'book_batch', page: bookPage }));
};
document.getElementById('rollBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'killshop_roll' })); };
document.getElementById('luckyBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'killshop_lucky' })); };
document.getElementById('highBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'killshop_high' })); };
document.getElementById('tpRoom').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'teleport', target: 'room' })); };
document.getElementById('tpHome').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'teleport', target: 'home' })); };
document.getElementById('earlyBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'early_wave' })); };
document.getElementById('examBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'exam_start' })); };
document.getElementById('examGiveupBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'exam_giveup' })); };
document.getElementById('crowdBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'crowd_fund' })); };
document.getElementById('summonBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'summon_savedboss' })); };
document.getElementById('giveupBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'giveup_savedboss' })); };
document.getElementById('cardTake').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'card_ack' })); cardsEl.classList.add('hidden'); };
document.getElementById('gearBtn').onclick = () => { gearEl.classList.remove('hidden'); renderGear(); };
document.getElementById('gearClose').onclick = () => gearEl.classList.add('hidden');
document.querySelectorAll('.killtabs button').forEach(btn => {
  btn.onclick = () => {
    if (btn.disabled) return;
    killPage = Number(btn.dataset.kpage);
    updateKillshop();
  };
});

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (state && state.phase === 'playing' && ws && ws.readyState === 1 && !e.repeat) {
    if (e.key.toLowerCase() === 't') ws.send(JSON.stringify({ type: 'teleport', target: 'room' }));
    if (e.key.toLowerCase() === 'h') ws.send(JSON.stringify({ type: 'teleport', target: 'home' }));
  }
  if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);

function inputVector() {
  let x = 0, y = 0;
  if (keys['a'] || keys['arrowleft']) x -= 1;
  if (keys['d'] || keys['arrowright']) x += 1;
  if (keys['w'] || keys['arrowup']) y -= 1;
  if (keys['s'] || keys['arrowdown']) y += 1;
  if (joy.active) { x = joy.x; y = joy.y; }
  return { x, y };
}
setInterval(() => {
  if (!ws || ws.readyState !== 1) return;
  const v = inputVector();
  ws.send(JSON.stringify({ type: 'input', x: v.x, y: v.y }));
}, 50);

document.querySelectorAll('#actions button[data-up]').forEach(btn => {
  btn.onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'upgrade', stat: btn.dataset.up })); };
});
document.getElementById('pigBtn').onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'pig' })); };
document.querySelectorAll('#tiers button').forEach(btn => {
  btn.onclick = () => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'tier', tier: Number(btn.dataset.tier) })); };
});

cv.addEventListener('pointerdown', e => {
  if (state && state.phase === 'victory' && !state.savedBossSummoned) {
    const st = worldToScreen(state.statue.x, state.statue.y);
    if (Math.hypot(e.clientX - st.x, e.clientY - st.y) < 52) {
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'summon_savedboss' }));
      return;
    }
  }
  if (state && state.bookNpcs) {
    for (const npc of state.bookNpcs) {
      const p = worldToScreen(npc.x, npc.y);
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 32) { openBooks(npc); return; }
    }
  }
  if (state && state.killNpcs) {
    for (const npc of state.killNpcs) {
      const p = worldToScreen(npc.x, npc.y);
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 34) { openKillshop(npc); return; }
    }
  }
  if (e.clientX > innerWidth * 0.55) return;
  joy.active = true; joy.id = e.pointerId; joy.bx = e.clientX; joy.by = e.clientY; joy.x = 0; joy.y = 0;
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', e => {
  if (!joy.active || e.pointerId !== joy.id) return;
  const dx = e.clientX - joy.bx, dy = e.clientY - joy.by;
  joy.x = Math.max(-1, Math.min(1, dx / 60));
  joy.y = Math.max(-1, Math.min(1, dy / 60));
  if (Math.hypot(dx, dy) < 8) { joy.x = 0; joy.y = 0; }
});
function endJoy(e) { if (e.pointerId === joy.id) { joy.active = false; joy.x = 0; joy.y = 0; } }
cv.addEventListener('pointerup', endJoy);
cv.addEventListener('pointercancel', endJoy);

function updateKillshop() {
  if (!state) return;
  const me = state.players.find(p => p.id === myId);
  if (!me || !me.killShop) return;
  const k = me.killShop;
  if (killPage === 2 && !k.page2Unlocked) killPage = 1;

  document.querySelectorAll('.killtabs button').forEach(b => {
    const n = Number(b.dataset.kpage);
    b.classList.toggle('sel', n === killPage);
    b.disabled = n === 2 && !k.page2Unlocked;
    b.textContent = n === 1 ? `杀敌抽奖 ${k.collectedCount}/8` : '高阶抽奖';
  });
  document.getElementById('killPage1').classList.toggle('hidden', killPage !== 1);
  document.getElementById('killPage2').classList.toggle('hidden', killPage !== 2);

  document.getElementById('killStats').innerHTML =
    `<span>斩首数：<b>${k.kills}</b></span><span>收获：<b>${k.collectedCount}/8</b></span>` +
    `<span>金币效率：<b>+${Math.round(k.bonuses.gold * 100)}%</b></span>` +
    `<span>杀敌加成：<b>+${Math.round(k.bonuses.kill * 100)}%</b></span>` +
    `<span>暴击率：<b>${Math.round(k.bonuses.crit * 100)}%</b></span>` +
    `<span>攻击：<b>+${k.extras.attack}</b></span><span>攻速：<b>+${k.extras.speed.toFixed(2)}</b></span>`;

  const roll = document.getElementById('rollBtn');
  roll.disabled = !k.canRoll;
  roll.textContent = `抽一次（${k.rollCost}）`;
  const lucky = document.getElementById('luckyBtn');
  lucky.disabled = !k.canLucky;
  lucky.textContent = k.luckyUsed ? '一发入魂已用' : '一发入魂（免费）';

  document.getElementById('killList').innerHTML = k.page1.map(e => `
    <div class="killitem ${e.collected ? 'on' : ''}">
      <div><b>${e.name}</b><br><span>${e.desc}</span></div>
      <span>${e.collected ? '已获得' : e.weight + '%'}</span>
    </div>`).join('');

  const high = document.getElementById('highBtn');
  high.disabled = !k.canHigh;
  high.textContent = `高阶抽奖（${k.highCost}）`;
  document.getElementById('killHighList').innerHTML = k.page2.map(e => `
    <div class="killitem ${e.jackpot ? 'on' : ''}">
      <div><b>${e.name}${e.jackpot ? ' · 大奖' : ''}</b><br><span>${e.desc}</span></div>
      <span>${e.weight}%</span>
    </div>`).join('');
}

function openKillshop(npc) {
  if (!state) return;
  const me = state.players.find(p => p.id === myId);
  if (!me || !npc) return;
  killPage = 1;
  killshopEl.classList.remove('hidden');
  updateKillshop();
}

function openBooks(npc) {
  if (!state) return;
  const me = state.players.find(p => p.id === myId);
  if (!me || !npc) return;
  bookPage = me.books ? me.books.page : 1;
  booksEl.classList.remove('hidden');
  renderBooks();
}

function renderBooks() {
  if (!state || booksEl.classList.contains('hidden')) return;
  const me = state.players.find(p => p.id === myId);
  if (!me || !me.books) return;
  const b = me.books;
  bookPage = Math.max(1, Math.min(6, bookPage));

  const tabs = document.getElementById('bookTabs');
  tabs.innerHTML = '';
  for (const p of b.pages) {
    const btn = document.createElement('button');
    btn.textContent = `${p.page} ${p.name}${p.cleared ? ' ✓' : ''}`;
    btn.disabled = !p.unlocked;
    if (p.page === bookPage) btn.classList.add('sel');
    btn.onclick = () => { bookPage = p.page; renderBooks(); };
    tabs.appendChild(btn);
  }

  const page = b.pageData.find(p => p.page === bookPage);
  if (!page) return;
  document.getElementById('bookInfo').textContent =
    `${page.name} · 已学 ${page.learnedCount}/8 · 本页总价 ${page.totalCost} 金 · 你当前有 ${me.gold.toLocaleString()} 金`;

  const grid = document.getElementById('bookGrid');
  grid.innerHTML = '';
  page.books.forEach((book, i) => {
    const card = document.createElement('div');
    card.className = 'book' + (book.learned ? ' learned' : '') + (i === page.nextIndex ? ' next' : '');
    card.innerHTML = `<b>${book.name}</b><span>${book.stat === 'attack' ? '攻击 +' : '攻速 +'}${book.value}</span><span class="cost">${book.learned ? '已学会' : book.cost + ' 金'}</span>`;
    card.onclick = () => {
      if (book.learned || !page.unlocked || page.page !== b.page) return;
      if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: 'book_buy', page: bookPage, index: i }));
    };
    grid.appendChild(card);
  });

  const batch = document.getElementById('bookBatch');
  const canBatch = page.unlocked && page.page === b.page && page.nextIndex >= 0;
  batch.disabled = !canBatch;
  batch.textContent = canBatch ? '一键学习本页' : '本页已学完';
}

function renderGear() {
  if (!state || gearEl.classList.contains('hidden')) return;
  const me = state.players.find(p => p.id === myId);
  if (!me || !me.account) {
    document.getElementById('gearSlots').innerHTML = '<div class="gearslot"><b>未登录</b><span>用邮箱进入后可保存装备</span></div>';
    document.getElementById('gearList').innerHTML = '';
    return;
  }
  const acc = me.account;
  const slots = acc.slots || {};
  document.getElementById('gearSlots').innerHTML = Object.entries(slots).map(([key, s]) => {
    const g = s.gear;
    return `<div class="gearslot"><b>${s.label || key}</b>${g ? `<span style="color:${g.color}">${g.name}<br>${g.qualityName} · 攻+${g.attack} 速+${g.speed} 金+${Math.round(g.gold*100)}%</span>` : '<span>空</span>'}</div>`;
  }).join('');
  const equipped = new Set(acc.equipped || []);
  document.getElementById('gearList').innerHTML = (acc.warehouse || []).map(g => `
    <div class="gearitem"><span style="color:${g.color}">${g.name} · ${g.qualityName} · ${g.slotName || g.slot}</span>
    <button data-gear="${g.id}" data-eq="${equipped.has(g.id) ? '1' : '0'}">${equipped.has(g.id) ? '卸下' : '装备'}</button></div>`).join('');
  document.querySelectorAll('#gearList button[data-gear]').forEach(btn => {
    btn.onclick = () => {
      if (!ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({ type: btn.dataset.eq === '1' ? 'gear_unequip' : 'gear_equip', id: btn.dataset.gear }));
    };
  });
}

function renderCards(me) {
  if (state.phase !== 'cards' || !me || !me.cardResult) {
    cardsEl.classList.add('hidden');
    return;
  }
  const gear = me.cardResult;
  if (cardShownFor !== gear.id) {
    cardShownFor = gear.id;
    document.getElementById('cardItem').textContent = `${gear.name} · 难度 1 专属存档装备`;
    document.getElementById('cardTake').classList.add('hidden');
    const row = document.getElementById('cardRow');
    row.innerHTML = '';
    const colors = ['#e8dfc8', '#79ad76', '#75a9d2', '#ae80d6', '#e89a47'];
    for (let i = 0; i < 5; i++) {
      const card = document.createElement('div');
      card.className = 'card';
      card.textContent = '?';
      card.onclick = () => {
        if (card.dataset.done) return;
        for (const c of row.children) {
          c.dataset.done = '1';
          const q = c === card ? gear : { qualityName: '?', color: colors[Math.floor(Math.random() * 5)] };
          c.classList.add('open');
          if (c === card) c.classList.add('picked');
          c.textContent = c === card ? `${gear.qualityName}\n${gear.name}` : '??';
          c.style.color = q.color || '#f2b84b';
          c.style.whiteSpace = 'pre-line';
        }
        document.getElementById('cardTake').classList.remove('hidden');
      };
      row.appendChild(card);
    }
  }
  cardsEl.classList.remove('hidden');
}

function updateUI() {
  if (!state) return;
  const me = state.players.find(p => p.id === myId);
  const inLobby = state.phase === 'lobby';
  const ended = state.phase === 'victory' || state.phase === 'defeat';
  const inCards = state.phase === 'cards';

  if (inLobby) {
    lobbyEl.classList.remove('hidden'); gameEl.classList.add('hidden'); resultEl.classList.add('hidden');
    const list = document.getElementById('lobbyPlayers');
    list.innerHTML = state.players.map(p => `<span class="pchip ${p.ready ? 'on' : ''}">${p.name} · ${p.heroName}${p.ready ? ' · 已准备' : ''}</span>`).join('');
    document.getElementById('lobbyHint').textContent = state.countdown > 0 && state.players.length > 0 && state.players.every(p => p.ready)
      ? `全部准备，${state.countdown} 秒后开始`
      : '所有人准备后自动开始';
    if (me) {
      readyBtn.textContent = me.ready ? '取消准备' : '准备';
      document.querySelectorAll('.heroes button').forEach(b => b.classList.toggle('sel', b.dataset.hero === me.hero));
    }
  } else {
    lobbyEl.classList.add('hidden'); gameEl.classList.remove('hidden');
    if (ended) {
      resultEl.classList.remove('hidden');
      document.getElementById('resultTitle').textContent = state.phase === 'victory' ? '胜利' : '失败';
      document.getElementById('resultText').textContent = state.phase === 'victory'
        ? (state.savedBossSummoned ? '存档 BOSS 已处理，可重新开一局。' : '第 10 波 BOSS 已击败。点击中央雕像或下方按钮召唤存档 BOSS，每局仅一次。')
        : '本局结束。局内所有东西清空，无法再获得存档装备。';
    } else {
      resultEl.classList.add('hidden');
    }
  }

  if (me) {
    document.getElementById('gold').textContent = me.gold.toLocaleString();
    document.getElementById('goldLv').textContent = me.goldTier;
    document.getElementById('pigs').textContent = me.pigs;
    document.getElementById('atk').textContent = me.attack;
    document.getElementById('spd').textContent = me.speed.toFixed(1);
    document.getElementById('gain').textContent = me.gain;
    document.getElementById('kills').textContent = me.killShop ? me.killShop.kills : 0;
    document.getElementById('level').textContent = me.level || 1;
    document.getElementById('levelTitle').textContent = me.levelTitle || '新兵';
    const cap = me.levelCap || 10;
    document.getElementById('xp').textContent = me.capped
      ? `MAX (需突破 ${cap}级)`
      : `${me.xp || 0}/${me.xpNeed || 0}`;
    const mask = document.getElementById('respawnMask');
    if (!me.alive) {
      mask.classList.remove('hidden');
      document.getElementById('respawnCount').textContent = Math.max(0, Math.ceil(me.respawn || 0));
    } else mask.classList.add('hidden');
    const examBar = document.getElementById('examBar');
    const examOn = state.phase === 'playing' && me.room === me.home && (me.canExam || me.examActive);
    examBar.classList.toggle('hidden', !examOn);
    if (examOn) {
      document.getElementById('examText').textContent = me.examActive
        ? `考官：${me.examName} ${me.examHp}/${me.examMaxHp}`
        : `官职瓶颈：Lv.${cap} · ${me.exam ? me.exam.bossName : '已满级'}`;
      document.getElementById('examBtn').classList.toggle('hidden', !!me.examActive);
      document.getElementById('examGiveupBtn').classList.toggle('hidden', !me.examActive);
    }
    document.querySelectorAll('#tiers button').forEach(b => b.classList.toggle('sel', Number(b.dataset.tier) === me.goldTier));
    const homeNames = { r1: '1 号（左上）', r2: '2 号（右上）', r3: '3 号（左下）', r4: '4 号（右下）' };
    document.getElementById('hint').textContent = `你的练功房：${homeNames[me.home] || me.home} · WASD/左侧摇杆走进去 · 靠近金币自动打`;
    updateKillshop();
    renderBooks();
    renderGear();
  }
  const early = document.getElementById('earlyBtn');
  const waiting = state.phase === 'playing' && state.monsters.length === 0 && (state.prep > 0 || state.waveTimer > 0) && state.wave < state.totalWaves;
  early.classList.toggle('hidden', !waiting);
  if (waiting) {
    const next = state.wave === 0 ? 1 : state.wave + 1;
    early.textContent = next % 5 === 0 ? '提前出 BOSS' : '提前出怪';
  }
  const crowd = document.getElementById('crowdBtn');
  const canCrowd = state.phase === 'playing' && !state.crowdUsed && state.wave < state.totalWaves;
  crowd.classList.toggle('hidden', !canCrowd);
  crowd.textContent = state.crowdPause > 0 ? `停波中 ${state.crowdPause}s` : `众筹停波 ${state.crowdPool}/2500`;
  crowd.disabled = state.crowdPause > 0;
  document.getElementById('summonBtn').classList.toggle('hidden', !(state.phase === 'victory' && !state.savedBossSummoned));
  document.getElementById('giveupBtn').classList.toggle('hidden', state.phase !== 'savedboss');
  renderCards(me);
  document.getElementById('waveText').textContent = inLobby ? '准备广场' : (state.phase === 'savedboss' ? '存档 BOSS' : (state.phase === 'cards' ? '翻牌结算' : `第 ${state.wave} / ${state.totalWaves} 波`));
  document.getElementById('statueFill').style.width = Math.max(0, state.statue.hp / state.statue.maxHp * 100) + '%';
  document.getElementById('statueText').textContent = state.statue.invincible ? '神坛无敌' : `雕像 ${state.statue.hp} / ${state.statue.maxHp}`;
  document.getElementById('timerText').textContent = inLobby ? '' : (state.phase === 'savedboss' ? '不限时 · 放弃即结束' : (state.phase === 'cards' ? '翻牌中' : (
    state.crowdPause > 0 ? `众筹停波 ${state.crowdPause}s` :
    state.prep > 0 ? `第一波 ${state.prep}s` :
    (state.monsters.length > 0 ? `本波剩余 ${state.monsters.length} 只` :
      (state.waveTimer > 0 ? `下一波 ${state.waveTimer}s` : '等待下一波'))
  )));
}

function worldToScreen(x, y) { return { x: x - camera.x + innerWidth / 2, y: y - camera.y + innerHeight / 2 }; }

function draw() {
  const w = innerWidth, h = innerHeight;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#19140e'; ctx.fillRect(0, 0, w, h);
  if (state) {
    const me = state.players.find(p => p.id === myId);
    if (me) {
      camera.x += (me.x - camera.x) * 0.12; camera.y += (me.y - camera.y) * 0.12;
    }
    camera.x = Math.max(w / 2, Math.min(1600 - w / 2, camera.x));
    camera.y = Math.max(h / 2, Math.min(1000 - h / 2, camera.y));
  }
  ctx.strokeStyle = '#251d13'; ctx.lineWidth = 1;
  for (let x = 0; x <= 1600; x += 80) { const a = worldToScreen(x,0), b = worldToScreen(x,1000); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
  for (let y = 0; y <= 1000; y += 80) { const a = worldToScreen(0,y), b = worldToScreen(1600,y); ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.stroke(); }
  if (!state) { drawJoystick(); requestAnimationFrame(draw); return; }

  // 城防与街道
  const roadV = worldToScreen(758, 0);
  ctx.fillStyle = '#2d2418'; ctx.fillRect(roadV.x, roadV.y, 84, 560);
  const roadH = worldToScreen(70, 405);
  ctx.fillStyle = '#2d2418'; ctx.fillRect(roadH.x, roadH.y, 1460, 58);
  ctx.strokeStyle = '#4a3a22'; ctx.lineWidth = 2;
  ctx.strokeRect(roadV.x, roadV.y, 84, 560);
  ctx.strokeRect(roadH.x, roadH.y, 1460, 58);

  // 城墙顶部与垛口
  const wall = worldToScreen(0, 0);
  ctx.fillStyle = '#241c14'; ctx.fillRect(wall.x, wall.y, 1600, 28);
  for (let x = 0; x < 1600; x += 42) {
    const c = worldToScreen(x, 0);
    ctx.fillStyle = '#3a2d1d'; ctx.fillRect(c.x, c.y + 4, 26, 14);
  }
  ctx.fillStyle = '#7a5a2e'; ctx.fillRect(worldToScreen(720,0).x, 0, 160, 8);

  for (const r of state.rooms) {
    const p = worldToScreen(r.x, r.y);
    // 院落石地
    ctx.fillStyle = '#241b11'; ctx.fillRect(p.x,p.y,r.w,r.h);
    ctx.strokeStyle = '#332617'; ctx.lineWidth = 1;
    for (let x = 24; x < r.w; x += 48) {
      ctx.beginPath(); ctx.moveTo(p.x + x, p.y + 10); ctx.lineTo(p.x + x, p.y + r.h - 10); ctx.stroke();
    }
    for (let y = 24; y < r.h; y += 36) {
      ctx.beginPath(); ctx.moveTo(p.x + 10, p.y + y); ctx.lineTo(p.x + r.w - 10, p.y + y); ctx.stroke();
    }
    // 木栅栏
    ctx.strokeStyle = '#5a4024'; ctx.lineWidth = 5;
    ctx.strokeRect(p.x + 8, p.y + 8, r.w - 16, r.h - 16);
    ctx.fillStyle = '#8a6435';
    for (let x = 18; x < r.w - 18; x += 34) {
      ctx.fillRect(p.x + x, p.y + 5, 7, 20);
      ctx.fillRect(p.x + x, p.y + r.h - 25, 7, 20);
    }
    // 灯笼
    for (const lx of [p.x + 34, p.x + r.w - 48]) {
      for (const ly of [p.y + 42, p.y + r.h - 50]) {
        ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI*2);
        ctx.fillStyle = '#7a2a1e'; ctx.fill();
        ctx.strokeStyle = '#d99a4e'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    // 房旗
    ctx.strokeStyle = '#4b3320'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x + r.w - 24, p.y + 12); ctx.lineTo(p.x + r.w - 24, p.y + 62); ctx.stroke();
    ctx.fillStyle = '#8c3b2e'; ctx.beginPath();
    ctx.moveTo(p.x + r.w - 24, p.y + 14); ctx.lineTo(p.x + r.w - 64, p.y + 26); ctx.lineTo(p.x + r.w - 24, p.y + 40); ctx.fill();
    ctx.fillStyle = '#c9ac6d'; ctx.font = 'bold 15px system-ui'; ctx.fillText(r.name, p.x+12, p.y+24);
  }
  const plaza = worldToScreen(560,360);
  ctx.fillStyle = '#20190f'; ctx.fillRect(plaza.x,plaza.y,480,280);
  ctx.strokeStyle = '#4b3c23'; ctx.strokeRect(plaza.x,plaza.y,480,280);
  ctx.strokeStyle = '#3a2c1a'; ctx.lineWidth = 1;
  for (let x = 0; x < 480; x += 48) {
    ctx.beginPath(); ctx.moveTo(plaza.x + x, plaza.y); ctx.lineTo(plaza.x + x, plaza.y + 280); ctx.stroke();
  }
  for (let y = 0; y < 280; y += 40) {
    ctx.beginPath(); ctx.moveTo(plaza.x, plaza.y + y); ctx.lineTo(plaza.x + 480, plaza.y + y); ctx.stroke();
  }
  ctx.fillStyle = '#8c7550'; ctx.font = 'bold 14px system-ui'; ctx.fillText('中央广场', plaza.x+12, plaza.y+24);

  // 镇国门（城楼）
  if (IMG.gate.complete && IMG.gate.naturalWidth) {
    const gx = worldToScreen(800, 360);
    ctx.drawImage(IMG.gate, gx.x - 100, gx.y - 150, 200, 200);
    ctx.fillStyle = '#ffd77a'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('镇 国 门', gx.x, gx.y + 60);
    ctx.textAlign = 'left';
  }

  // top gate
  const gate = worldToScreen(760,0);
  ctx.fillStyle = '#4a1f15'; ctx.fillRect(gate.x, gate.y-10, 80, 26);
  ctx.fillStyle = '#ff9a7a'; ctx.font = '12px system-ui'; ctx.fillText('怪物入口', gate.x+8, gate.y+7);

  // statue
  const st = worldToScreen(state.statue.x, state.statue.y);
  if (IMG.altar.complete && IMG.altar.naturalWidth) {
    ctx.drawImage(IMG.altar, st.x - 48, st.y - 64, 96, 96);
  } else {
    ctx.beginPath(); ctx.arc(st.x, st.y, 34, 0, Math.PI*2);
    ctx.fillStyle = '#c9a24a'; ctx.fill(); ctx.strokeStyle = '#ffe5a0'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#3a2506'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center'; ctx.fillText('雕像', st.x, st.y+4); ctx.textAlign = 'left';
  }
  const sw = 120;
  ctx.fillStyle = '#2a1410'; ctx.fillRect(st.x-sw/2, st.y+40, sw, 7);
  ctx.fillStyle = '#f2b84b'; ctx.fillRect(st.x-sw/2, st.y+40, sw * Math.max(0, state.statue.hp/state.statue.maxHp), 7);

  // 赌狗 NPC
  for (const npc of state.killNpcs || []) {
    const kn = worldToScreen(npc.x, npc.y);
    if (IMG.gambler.complete && IMG.gambler.naturalWidth) {
      ctx.drawImage(IMG.gambler, kn.x - 24, kn.y - 40, 48, 48);
    } else {
      ctx.beginPath(); ctx.arc(kn.x, kn.y, 18, 0, Math.PI*2);
      ctx.fillStyle = '#6b3fa0'; ctx.fill(); ctx.strokeStyle = '#e0b3ff'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('赌狗', kn.x, kn.y + 22);
    ctx.font = '10px system-ui'; ctx.fillStyle = '#d8c49a'; ctx.fillText('点击兑换', kn.x, kn.y + 34);
    ctx.textAlign = 'left';
  }

  for (const npc of state.bookNpcs || []) {
    const p = worldToScreen(npc.x, npc.y);
    if (IMG.clerk.complete && IMG.clerk.naturalWidth) {
      ctx.drawImage(IMG.clerk, p.x - 24, p.y - 40, 48, 48);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI*2);
      ctx.fillStyle = '#3d6b8c'; ctx.fill(); ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('书童', p.x, p.y + 22);
    ctx.font = '9px system-ui'; ctx.fillStyle = '#b9d8ef'; ctx.fillText('点击读书', p.x, p.y + 34);
    ctx.textAlign = 'left';
  }

  for (const pk of state.packs) {
    const p = worldToScreen(pk.x, pk.y);
    if (IMG.dummy.complete && IMG.dummy.naturalWidth) {
      ctx.drawImage(IMG.dummy, p.x - 32, p.y - 42, 64, 64);
    } else {
      ctx.fillStyle = '#d8a83f'; ctx.strokeStyle = '#ffe5a0'; ctx.lineWidth = 2;
      for (let i = 0; i < pk.monsters.length; i++) {
        const ox = (i - 2) * 19;
        ctx.beginPath(); ctx.arc(p.x + ox, p.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    ctx.fillStyle = '#ffe3a3'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(`${pk.tier} 级饷银 · ${pk.reward}`, p.x, p.y - 46);
    const bw = 86; const alive = pk.monsters.filter(m => m.hp > 0);
    const ratio = alive.length ? alive.reduce((s, m) => s + m.hp / m.maxHp, 0) / pk.monsters.length : 0;
    ctx.fillStyle = '#0008'; ctx.fillRect(p.x - bw/2, p.y + 20, bw, 5);
    ctx.fillStyle = '#f2b84b'; ctx.fillRect(p.x - bw/2, p.y + 20, bw * Math.max(0, ratio), 5);
    ctx.textAlign = 'left';
  }

  for (const m of state.monsters) {
    const p = worldToScreen(m.x,m.y);
    if (m.boss) {
      const bossImg = (m.name || '').includes('多尔衮') ? IMG.bossPrince : IMG.bossGuard;
      if (bossImg.complete && bossImg.naturalWidth) {
        const size = (m.name || '').includes('多尔衮') ? 128 : 96;
        ctx.drawImage(bossImg, p.x - size / 2, p.y - size + 18, size, size);
      } else {
        ctx.beginPath(); ctx.arc(p.x,p.y,30,0,Math.PI*2);
        ctx.fillStyle = '#8c2b1e'; ctx.fill(); ctx.strokeStyle = '#ff7b5a'; ctx.lineWidth = 3; ctx.stroke();
      }
    } else if (IMG.scout.complete && IMG.scout.naturalWidth) {
      ctx.drawImage(IMG.scout, p.x - 24, p.y - 40, 48, 48);
    } else {
      ctx.beginPath(); ctx.arc(p.x,p.y,14,0,Math.PI*2);
      ctx.fillStyle = '#a34b2c'; ctx.fill(); ctx.strokeStyle = '#ffb08a'; ctx.lineWidth = 2; ctx.stroke();
    }
    const bw = m.boss?100:40; ctx.fillStyle='#3a0c08'; ctx.fillRect(p.x-bw/2,p.y+24,bw,4); ctx.fillStyle='#ff5c3d'; ctx.fillRect(p.x-bw/2,p.y+24,bw*Math.max(0,m.hp/m.maxHp),4);
  }

  const meDraw = state.players.find(pl => pl.id === myId);
  if (meDraw && meDraw.examActive) {
    const pk = state.packs.find(pk => pk.room === meDraw.home);
    if (pk) {
      const p = worldToScreen(pk.x, pk.y - 40);
      ctx.beginPath(); ctx.arc(p.x, p.y, 32, 0, Math.PI*2);
      ctx.fillStyle = '#4a0e12'; ctx.fill(); ctx.strokeStyle = '#ffb04a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ffe0b0'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(meDraw.examName || '官职考官', p.x, p.y + 4); ctx.textAlign = 'left';
      const bw = 140;
      ctx.fillStyle = '#240707'; ctx.fillRect(p.x - bw/2, p.y + 38, bw, 7);
      ctx.fillStyle = '#ff9a3d'; ctx.fillRect(p.x - bw/2, p.y + 38, bw * Math.max(0, meDraw.examHp / Math.max(1, meDraw.examMaxHp)), 7);
    }
  }

  if (state.savedBoss && state.savedBoss.hp > 0) {
    const p = worldToScreen(state.savedBoss.x, state.savedBoss.y);
    ctx.beginPath(); ctx.arc(p.x, p.y, 42, 0, Math.PI*2);
    ctx.fillStyle = '#5e1014'; ctx.fill(); ctx.strokeStyle = '#ff5c3d'; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = '#ffd0c0'; ctx.font = 'bold 13px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('存档 BOSS', p.x, p.y + 4); ctx.textAlign = 'left';
    const bw = 160;
    ctx.fillStyle = '#2a0b08'; ctx.fillRect(p.x - bw/2, p.y + 50, bw, 8);
    ctx.fillStyle = '#ff5c3d'; ctx.fillRect(p.x - bw/2, p.y + 50, bw * Math.max(0, state.savedBoss.hp / state.savedBoss.maxHp), 8);
  }

  for (const pl of state.players) {
    const p = worldToScreen(pl.x,pl.y);
    ctx.globalAlpha = pl.alive ? 1 : 0.35;
    const bob = Math.sin(Date.now() / 320 + pl.id) * 2;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 9, 18, 6, 0, 0, Math.PI*2);
    ctx.fillStyle = '#0008'; ctx.fill();
    const skin = IMG['commander' + ((pl.id - 1) % 4)] || IMG.commander;
    if (skin.complete && skin.naturalWidth) {
      ctx.drawImage(skin, p.x - 32, p.y - 54 + bob, 64, 64);
    } else {
      ctx.beginPath(); ctx.arc(p.x,p.y,16,0,Math.PI*2); ctx.fillStyle=pl.color; ctx.fill();
      ctx.strokeStyle=pl.id===myId?'#fff':'#0008'; ctx.lineWidth=3; ctx.stroke();
    }
    ctx.fillStyle='#fff'; ctx.font='bold 12px system-ui'; ctx.textAlign='center'; ctx.fillText(pl.name,p.x,p.y-32);
    ctx.font='bold 10px system-ui'; ctx.fillStyle='#e8c77d';
    ctx.fillText(`Lv.${pl.level || 1} ${pl.levelTitle || '新兵'}`, p.x, p.y-46);
    ctx.font='11px system-ui'; ctx.fillStyle='#ffe3a3'; ctx.fillText(Math.floor(pl.gold).toLocaleString()+' 金',p.x,p.y-18);
    ctx.fillStyle='#2a1410'; ctx.fillRect(p.x-20,p.y+12,40,4);
    ctx.fillStyle=pl.alive?'#7ee36b':'#ff5c3d'; ctx.fillRect(p.x-20,p.y+12,40*Math.max(0,pl.hp/pl.maxHp),4);
    if (!pl.alive) { ctx.fillStyle='#ffd0c0'; ctx.font='bold 10px system-ui'; ctx.fillText('复活中',p.x,p.y+28); }
    ctx.textAlign='left'; ctx.globalAlpha = 1;
  }
  drawJoystick();
  requestAnimationFrame(draw);
}
function drawJoystick() {
  if (!joy.active) return;
  ctx.beginPath(); ctx.arc(joy.bx,joy.by,38,0,Math.PI*2); ctx.fillStyle='#0006'; ctx.fill(); ctx.strokeStyle='#f2b84b88'; ctx.stroke();
  ctx.beginPath(); ctx.arc(joy.bx+joy.x*38,joy.by+joy.y*38,18,0,Math.PI*2); ctx.fillStyle='#f2b84bcc'; ctx.fill();
}
resize(); requestAnimationFrame(draw);
