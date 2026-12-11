// 练功房 UI：书童（6 页 48 本原版读书）、赌狗（原版杀敌抽奖）、考官、饷银等级。
import { TRAINING_DATA } from './training-data.js';
import { GAMBLE_PAGE1 } from './gamble-config.js';
import { bus } from '../core/bus.js';

const BOOK_PAGES = TRAINING_DATA.BOOK_PAGES;
const KS = TRAINING_DATA.KILLSHOP;
const RANKS = [
  { name: '新兵', cap: 15, exam: '百户考官', hp: 2200, reward: '攻击 +25 / 生命 +200' },
  { name: '百户', cap: 30, exam: '千总考官', hp: 9500, reward: '攻击 +65 / 生命 +550' },
  { name: '千总', cap: 45, exam: '游击将军考官', hp: 36000, reward: '攻击 +150 / 生命 +1300' },
  { name: '游击将军', cap: 60, exam: '参将考官', hp: 120000, reward: '攻击 +320 / 生命 +2800' },
  { name: '参将', cap: 75, exam: '副总兵考官', hp: 360000, reward: '攻击 +650 / 生命 +5500' },
  { name: '副总兵', cap: 90, exam: '镇国大将军考官', hp: 950000, reward: '攻击 +1300 / 生命 +11000' }
];

export function setupTrainingExam(app, game) {
  if (!game || document.getElementById('trainui')) return;
  let tier = 1;
  let exam = null;
  let selectedRank = 0;
  let rank = RANKS[0];
  let bookPage = 1;
  let currentPanel = null;
  const learned = new Set();
  const gambleButtons = GAMBLE_PAGE1.buttons.map((b) => ({
    ...b, attemptCount: 0, completed: false
  }));
  const killState = {
    kills: 0,
    bonuses: { gold: 0, kill: 0, crit: 0 },
    extras: { attack: 0, speed: 0 }
  };
  let gamblePage = 1;

  const style = document.createElement('style');
  style.textContent = `
  .wx .marks{display:none!important}
  .wx .focus{display:none!important}
  .wx .hint{display:none!important}
  .wx .health{display:none!important}
  #trainui{position:fixed;left:18px;top:84px;z-index:9999;width:250px;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif;pointer-events:auto}
  #trainui .card{background:linear-gradient(180deg,#19120bf2,#0c0905f2);border:1px solid #7b5b2c;border-radius:8px;padding:10px 12px;box-shadow:0 8px 24px #0008}
  #trainui h3{margin:0 0 4px;font-size:15px;color:#e4c074;letter-spacing:2px}
  #trainui .sub{font-size:10px;color:#a9977c;margin-bottom:8px}
  #trainui .rank{display:flex;justify-content:space-between;font-size:11px;color:#d8c9a9;margin-bottom:6px}
  #trainui .rank b{color:#ffd77a}
  #trainui .bonus{display:flex;justify-content:space-between;font-size:10px;color:#a9977c;margin-top:5px}
  #trainui .bonus b{color:#ffd77a}
  #trainui .msg{font-size:10px;color:#ffd77a;margin-top:8px;min-height:12px}
  #trainui .bossbar{display:none;margin-top:7px}
  #trainui .bossbar .n{font-size:10px;color:#ffb37a;display:flex;justify-content:space-between;margin-bottom:3px}
  #trainui .bossbar .b{height:8px;background:#1b0705;border:1px solid #6e2a1c;border-radius:4px;overflow:hidden}
  #trainui .bossbar .b i{display:block;height:100%;background:#c74b2f;width:100%}
  #trainui .giveup{width:100%;margin-top:5px;padding:5px;background:#17110b;border:1px solid #5d4528;color:#b9a27b;font-size:10px;border-radius:4px;cursor:pointer;pointer-events:auto;display:none}
  #trainModal{position:fixed;inset:0;z-index:99999;background:#05040399;display:flex;align-items:center;justify-content:center;pointer-events:auto}
  #trainModal.hidden{display:none}
  #trainModal .box{width:360px;max-width:92vw;max-height:80vh;overflow:auto;background:linear-gradient(180deg,#1d150d,#0c0805);border:1px solid #8b6a35;border-radius:10px;padding:16px 18px;box-shadow:0 18px 60px #000c;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif}
  #trainModal h2{margin:0 0 4px;color:#ffd77a;font-size:18px;letter-spacing:2px}
  #trainModal .msub{color:#a9977c;font-size:10px;margin-bottom:10px}
  #trainModal .close{float:right;background:none;border:0;color:#b9a27b;font-size:20px;cursor:pointer;line-height:1}
  #trainModal .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid #2f2315}
  #trainModal .row .rt{font-size:12px;color:#e4c074}
  #trainModal .row .rs{font-size:10px;color:#a9977c;margin-top:2px}
  #trainModal .row button{padding:5px 9px;background:#2a1b0e;border:1px solid #7b5b2c;color:#ffd77a;border-radius:4px;font-size:10px;cursor:pointer;white-space:nowrap}
  #trainModal .row button:disabled{opacity:.4;cursor:default}
  #trainModal .bigbtn{width:100%;margin-top:8px;padding:8px;background:#5b1a12;border:1px solid #a8482f;color:#ffd9ad;border-radius:5px;font-size:11px;cursor:pointer}
  #trainModal .bigbtn.alt{background:#211609;border-color:#7b5b2c;color:#d8c39a}
  #trainModal .tabs{display:flex;gap:5px;margin-bottom:8px;flex-wrap:wrap}
  #trainModal .tabs button{padding:4px 7px;background:#1b130b;border:1px solid #5d4528;color:#b9a27b;font-size:10px;border-radius:4px;cursor:pointer}
  #trainModal .tabs button.on{background:#6d4b16;border-color:#d0a24a;color:#fff0bd}
  #trainModal .tabs button:disabled{opacity:.35;cursor:default}
  #trainModal .mmsg{margin-top:9px;color:#ffd77a;font-size:11px;min-height:14px}
  #trainModal .note{font-size:12px;color:#ffd77a;margin:6px 0 10px;line-height:1.7}
  #trainModal .booknav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 0 10px}
  #trainModal .booknav b{font-size:12px;color:#ffd77a;font-weight:600;text-align:center;flex:1}
  #trainModal .booknav button{width:28px;height:28px;border:1px solid #5d4528;background:#1b130b;color:#d8c39a;border-radius:4px;font-size:17px;cursor:pointer}
  #trainModal .booknav button:disabled{opacity:.3;cursor:default}
  #trainModal .bookgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
  #trainModal .bookcard{min-height:88px;padding:7px 6px;border:1px solid #4c3a22;background:#181008;border-radius:6px;color:#c8b38d;text-align:left;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:4px}
  #trainModal .bookcard .bn{font-size:10px;line-height:1.25;color:#e4c074}
  #trainModal .bookcard .bs{font-size:9px;line-height:1.3;color:#9d8b6b}
  #trainModal .bookcard.next{border-color:#d0a24a;background:#3a280f;box-shadow:0 0 10px #b9852c55}
  #trainModal .bookcard.done{opacity:.48;cursor:default}
  #trainModal .bookcard.locked{opacity:.35;cursor:default}
  #trainModal .bookcard.study{border-color:#8b6a35;background:#24170d;justify-content:center;text-align:center}
  #trainModal .bookcard.study .bn{color:#ffd77a;font-size:11px}
  #trainRespawn{position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:99999;pointer-events:none;
    color:#ffd77a;font:700 22px "Noto Serif SC",system-ui,serif;text-shadow:0 3px 10px #000,0 0 20px #b9852c;
    background:#100b07e8;border:1px solid #8b6a35;border-radius:8px;padding:12px 22px;display:none;text-align:center}
  #trainRespawn small{display:block;font-size:11px;color:#a9977c;font-weight:400;margin-top:4px}
  #oneShotBanner{position:fixed;left:50%;top:34%;transform:translate(-50%,-50%) scale(.8);z-index:100000;pointer-events:none;
    color:#ffe08a;font:800 22px "Noto Serif SC",system-ui,serif;text-align:center;white-space:nowrap;
    background:linear-gradient(90deg,#3a2408ee,#7a4a12ee,#3a2408ee);border:2px solid #ffd15a;border-radius:10px;
    padding:14px 26px;box-shadow:0 0 40px #ffb52a99;opacity:0;transition:opacity .18s,transform .18s}
  #oneShotBanner.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
  #oneShotBanner small{display:block;font-size:12px;color:#ffe9b0;margin-top:5px;font-weight:500}
  `;
  document.head.appendChild(style);

  const ui = document.createElement('div');
  ui.id = 'trainui';
  ui.innerHTML = `
    <div class="card">
      <h3>练功房</h3>
      <div class="sub">校内演武 · 独立实例</div>
      <div class="rank"><span>等级</span><b>Lv.15 / 15</b></div>
      <div class="rank"><span>官职</span><b id="trainRank">新兵</b></div>
      <div class="rank"><span>金币</span><b id="trainGold">0</b></div>
      <div class="rank"><span>杀敌</span><b id="trainKills">0</b></div>
      <div class="bonus"><span>攻击加成 <b id="trainAtkBonus">+0</b></span><span>经济加成 <b id="trainGoldBonus">+0%</b></span></div>
      <div class="bossbar" id="trainBossBar">
        <div class="n"><span id="trainBossName">百户考官</span><span id="trainBossHp">2200 / 2200</span></div>
        <div class="b"><i id="trainBossFill"></i></div>
      </div>
      <button class="giveup" id="trainGiveupBtn">放弃挑战 L</button>
      <div class="msg" id="trainMsg">找 NPC 交互</div>
    </div>`;
  document.body.appendChild(ui);

  const modal = document.createElement('div');
  modal.id = 'trainModal';
  modal.className = 'hidden';
  modal.innerHTML = '<div class="box"><button class="close">×</button><h2 id="mTitle"></h2><div class="msub" id="mSub"></div><div id="mBody"></div><div class="mmsg" id="mMsg"></div></div>';
  document.body.appendChild(modal);

  const oneShotBanner = document.createElement('div');
  oneShotBanner.id = 'oneShotBanner';
  document.body.appendChild(oneShotBanner);
  let oneShotTimer = 0;

  const respawnEl = document.createElement('div');
  respawnEl.id = 'trainRespawn';
  document.body.appendChild(respawnEl);
  let respawnT = 0;
  let respawnAt = null;

  // 训练房死亡：不走 Long Wind 的失败运镜/迷雾/重开，原地倒计时复活
  if (game.director) game.director.onPlayerDeath = () => {};
  bus.on('player:death', () => {
    if (respawnT > 0) return;
    respawnAt = { x: game.player.pos.x, z: game.player.pos.z, yaw: game.player.yaw };
    respawnT = 5;
    respawnEl.style.display = 'block';
    respawnEl.innerHTML = `复活倒计时 <b>5</b><small>原地复活 · 不进入过场</small>`;
  });

  const uiMsg = ui.querySelector('#trainMsg');
  const bossBar = ui.querySelector('#trainBossBar');
  const bossFill = ui.querySelector('#trainBossFill');
  const bossHp = ui.querySelector('#trainBossHp');
  const bossName = ui.querySelector('#trainBossName');
  const giveup = ui.querySelector('#trainGiveupBtn');
  const mTitle = modal.querySelector('#mTitle');
  const mSub = modal.querySelector('#mSub');
  const mBody = modal.querySelector('#mBody');
  const mMsg = modal.querySelector('#mMsg');

  window.__trainingGold = Number(window.__trainingGold) || 0;
  window.__trainingKills = Number(window.__trainingKills) || 0;
  window.__trainingGoldBonus = Number(window.__trainingGoldBonus) || 0;
  window.__trainingKillGoldBonus = Number(window.__trainingKillGoldBonus) || 0;
  window.__trainingExpRateBonus = Number(window.__trainingExpRateBonus) || 0;
  window.__trainingAttackBonus = Number(window.__trainingAttackBonus) || 0;
  window.__trainingSpeedBonus = Number(window.__trainingSpeedBonus) || 0;

  function setGold(v) {
    window.__trainingGold = Math.max(0, Math.round(v));
    ui.querySelector('#trainGold').textContent = window.__trainingGold.toLocaleString();
  }
  function bookStats() {
    let attack = 0, speed = 0;
    for (const p of BOOK_PAGES) for (const b of p.books) if (learned.has(b.key)) {
      if (b.stat === 'attack') attack += b.value; else speed += b.value;
    }
    return { attack, speed };
  }
  function syncStats() {
    const bs = bookStats();
    window.__trainingAttackBonus = bs.attack + killState.extras.attack;
    window.__trainingSpeedBonus = bs.speed + killState.extras.speed;
    window.__trainingGoldBonus = killState.bonuses.gold;
    ui.querySelector('#trainAtkBonus').textContent = `+${window.__trainingAttackBonus}`;
    ui.querySelector('#trainGoldBonus').textContent = `+${Math.round(window.__trainingGoldBonus * 100)}%`;
    ui.querySelector('#trainRank').textContent = rank.name;
    ui.querySelector('#trainKills').textContent = window.__trainingKills;
  }
  function openModal(title, sub) {
    mTitle.textContent = title; mSub.textContent = sub || ''; mMsg.textContent = '';
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); currentPanel = null; }
  modal.querySelector('.close').onclick = closeModal;

  const pageUnlocked = (n) => n === 1 || BOOK_PAGES[n - 2].books.every((b) => learned.has(b.key));
  function openBook(page = bookPage) {
    currentPanel = 'book';
    // 已读完的页自动往后翻，不显示页码和翻页按钮
    while (page < BOOK_PAGES.length && BOOK_PAGES[page - 1].books.every((b) => learned.has(b.key))) page++;
    if (page > BOOK_PAGES.length) {
      openModal('书童', '读书 · 学习');
      mBody.innerHTML = '<div class="note">48 本兵书已全部读尽。</div>';
      return;
    }
    bookPage = page;
    const def = BOOK_PAGES[page - 1];
    const remaining = def.books.filter((b) => !learned.has(b.key));
    openModal('书童', '读书 · 学习');
    let html = `<div class="note" style="text-align:center">${def.name}</div><div class="bookgrid">`;
    for (const b of remaining) {
      const isNext = b.key === remaining[0].key;
      const stat = b.stat === 'attack' ? `攻击 +${b.value}` : `攻速 +${b.value.toFixed(2)}`;
      html += `<button class="bookcard ${isNext ? 'next' : 'locked'}" data-book="${b.key}" ${isNext ? '' : 'disabled'}><span class="bn">${b.name}</span><span class="bs">${stat}<br>${isNext ? `${b.cost} 金` : '未解锁'}</span></button>`;
    }
    html += `<button class="bookcard study" id="studyAll"><span class="bn">一键学习</span><span class="bs">本页剩余 ${remaining.length} 本</span></button>`;
    html += '</div>';
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-book]').forEach((el) => {
      el.onclick = () => { if (!el.disabled) buyBook(el.dataset.book, page); };
    });
    mBody.querySelector('#studyAll').onclick = () => studyAll(page);
  }
  function buyBook(key, page) {
    const def = BOOK_PAGES[page - 1];
    const next = def.books.find((b) => !learned.has(b.key));
    if (!next || next.key !== key) return;
    if (window.__trainingGold < next.cost) { mMsg.textContent = `金币不足，需要 ${next.cost}`; return; }
    setGold(window.__trainingGold - next.cost);
    learned.add(key);
    syncStats();
    uiMsg.textContent = `读书：${next.name}`;
    openBook(page);
    mMsg.textContent = '已读';
  }
  function studyAll(page) {
    const def = BOOK_PAGES[page - 1];
    let count = 0, spent = 0;
    while (true) {
      const next = def.books.find((b) => !learned.has(b.key));
      if (!next || window.__trainingGold < next.cost) break;
      setGold(window.__trainingGold - next.cost);
      learned.add(next.key);
      spent += next.cost; count++;
    }
    syncStats();
    openBook(page);
    if (count) {
      uiMsg.textContent = `一键学习 ${count} 本`;
      mMsg.textContent = `学习 ${count} 本，消耗 ${spent} 金`;
    } else mMsg.textContent = '金币不足，无法继续学习';
  }

  function applyKillEffect(effect) {
    if (effect.gold) killState.bonuses.gold = Math.min(KS.CAPS.gold, Math.round((killState.bonuses.gold + effect.gold) * 100) / 100);
    if (effect.kill) killState.bonuses.kill = Math.min(KS.CAPS.kill, Math.round((killState.bonuses.kill + effect.kill) * 100) / 100);
    if (effect.crit) killState.bonuses.crit = Math.min(KS.CAPS.crit, Math.round((killState.bonuses.crit + effect.crit) * 100) / 100);
    if (effect.attack) killState.extras.attack += effect.attack;
    if (effect.speed) killState.extras.speed = Math.round((killState.extras.speed + effect.speed) * 100) / 100;
    syncStats();
  }
  function allCompleted() { return gambleButtons.every((b) => b.completed); }
  function openGamble(page = gamblePage) {
    currentPanel = 'gamble';
    if (page === 1 && allCompleted()) page = 2;
    if (page === 2 && !allCompleted()) page = 1;
    gamblePage = page;
    openModal('赌狗', page === 1 ? '杀敌兑换' : '高级抽奖');
    const cost = page === 1 ? GAMBLE_PAGE1.costKills : KS.HIGH_COST;
    let html = `<div class="note" style="text-align:center">杀敌 ${window.__trainingKills} · 每次 ${cost} 杀敌</div><div class="bookgrid">`;
    if (page === 1) {
      gambleButtons.forEach((b, i) => {
        if (b.completed) return;
        html += `<button class="bookcard" data-btn="${i}"><span class="bn">${b.name}</span><span class="bs">${b.grandPrize.desc}<br>已抽 ${b.attemptCount} 次 · 14%</span></button>`;
      });
      const done = gambleButtons.filter((b) => b.completed).length;
      html += `<div class="bookcard study"><span class="bn">已收集</span><span class="bs">${done} / 8${done === 8 ? ' · 已解锁第二页' : ''}</span></div>`;
    } else {
      KS.PAGE2.forEach((e) => {
        html += `<button class="bookcard" data-high="1"><span class="bn">${e.name}</span><span class="bs">${e.desc}</span></button>`;
      });
      html += `<button class="bookcard study" id="drawAllHigh"><span class="bn">一键抽奖</span><span class="bs">60 杀敌/次</span></button>`;
    }
    html += '</div>';
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-btn]').forEach((el) => el.onclick = () => drawButton(Number(el.dataset.btn)));
    mBody.querySelectorAll('[data-high]').forEach((el) => el.onclick = () => drawHigh());
    const allHigh = mBody.querySelector('#drawAllHigh');
    if (allHigh) allHigh.onclick = () => drawAllHigh();
  }
  function weighted(items) {
    const total = items.reduce((s, x) => s + x.weight, 0);
    let r = Math.random() * total;
    for (const it of items) { r -= it.weight; if (r < 0) return it; }
    return items[items.length - 1];
  }
  function showOneShot() {
    oneShotBanner.innerHTML = `【一发入魂！】<small>免除消耗并重奖 +${GAMBLE_PAGE1.oneShotBonusKills} 杀敌数！</small>`;
    oneShotBanner.classList.add('show');
    clearTimeout(oneShotTimer);
    oneShotTimer = setTimeout(() => oneShotBanner.classList.remove('show'), 1800);
  }
  function applyPrize(prize) {
    if (!prize) return;
    if (prize.type === 'STAT') {
      const k = prize.key, v = prize.value;
      if (k === 'attack') killState.extras.attack += v;
      else if (k === 'killGoldBonus') window.__trainingKillGoldBonus = (window.__trainingKillGoldBonus || 0) + v;
      else if (k === 'expRateBonus') window.__trainingExpRateBonus = (window.__trainingExpRateBonus || 0) + v;
      else if (k === 'attackSpeed') killState.extras.speed += v;
      else if (k === 'maxHp') { window.__trainingMaxHpBonus = (window.__trainingMaxHpBonus || 0) + v; game.player.maxHp += v; game.player.hp += v; }
      else if (k === 'allStats') {
        killState.extras.attack += v;
        window.__trainingMaxHpBonus = (window.__trainingMaxHpBonus || 0) + v;
        game.player.maxHp += v; game.player.hp += v;
      } else window['__training_' + k] = (window['__training_' + k] || 0) + v;
    } else if (prize.type === 'MULTI_STAT') {
      for (const [k, v] of Object.entries(prize.stats || {})) {
        if (k === 'attackSpeed') killState.extras.speed += v;
        else if (k === 'maxHp') { window.__trainingMaxHpBonus = (window.__trainingMaxHpBonus || 0) + v; game.player.maxHp += v; game.player.hp += v; }
        else window['__training_' + k] = (window['__training_' + k] || 0) + v;
      }
    } else if (prize.type === 'RESOURCE') {
      if (prize.key === 'gold') setGold(window.__trainingGold + prize.value);
      else if (prize.key === 'exp') window.__trainingExp = (window.__trainingExp || 0) + prize.value;
    } else {
      window['__training_' + (prize.type || 'item')] = (window['__training_' + (prize.type || 'item')] || 0) + (prize.value || 1);
    }
    syncStats();
  }
  function drawButton(index) {
    const b = gambleButtons[index];
    if (!b || b.completed) return;
    if (window.__trainingKills < GAMBLE_PAGE1.costKills) { mMsg.textContent = `杀敌不足，需要 ${GAMBLE_PAGE1.costKills}`; return; }
    const isWin = Math.random() < b.winRate;
    const first = b.attemptCount === 0;
    let lastMessage = '';
    if (isWin && first) {
      window.__trainingKills += GAMBLE_PAGE1.oneShotBonusKills;
      b.completed = true;
      applyPrize(b.grandPrize);
      showOneShot();
      lastMessage = `【一发入魂】${b.name}：${b.grandPrize.desc}，额外 +${GAMBLE_PAGE1.oneShotBonusKills} 杀敌`;
    } else if (isWin) {
      window.__trainingKills -= GAMBLE_PAGE1.costKills;
      b.completed = true;
      applyPrize(b.grandPrize);
      lastMessage = `命中大奖：${b.name} · ${b.grandPrize.desc}`;
    } else {
      window.__trainingKills -= GAMBLE_PAGE1.costKills;
      b.attemptCount += 1;
      applyPrize(b.consolationPrize);
      lastMessage = `未中奖：${b.consolationPrize.desc}`;
    }
    syncStats();
    if (allCompleted()) {
      lastMessage += ' · 已集齐 8 个按钮，解锁第二页';
      setTimeout(() => { openGamble(2); mMsg.textContent = lastMessage; }, 650);
    } else {
      openGamble(1);
      mMsg.textContent = lastMessage;
    }
  }
  function drawHigh() {
    if (!allCompleted()) { mMsg.textContent = '第一页未集齐'; return; }
    if (window.__trainingKills < KS.HIGH_COST) { mMsg.textContent = '杀敌不足，需要 60'; return; }
    window.__trainingKills -= KS.HIGH_COST;
    const pick = weighted(KS.PAGE2);
    if (pick.effect) applyKillEffect(pick.effect);
    openGamble(2);
    mMsg.textContent = `${pick.jackpot ? '大奖！' : ''}${pick.name}：${pick.desc}`;
  }
  function drawAllHigh() {
    let count = 0;
    while (window.__trainingKills >= KS.HIGH_COST) {
      window.__trainingKills -= KS.HIGH_COST;
      const pick = weighted(KS.PAGE2);
      if (pick.effect) applyKillEffect(pick.effect);
      count++;
      if (count >= 20) break;
    }
    syncStats();
    openGamble(2);
    mMsg.textContent = count ? `一键抽奖 ${count} 次` : '杀敌不足';
  }
  function openSilver() {
    currentPanel = 'silver';
    openModal('饷银', '选择饷银等级');
    let html = '';
    for (let n = 1; n <= 3; n++) {
      html += `<div class="row"><div><div class="rt">${n} 级饷银</div><div class="rs">HP ${[80, 650, 4200][n - 1]} · 每只 ${[20, 50, 120][n - 1]} 金</div></div><button data-silver="${n}" ${n === tier ? 'disabled' : ''}>${n === tier ? '当前' : '选择'}</button></div>`;
    }
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-silver]').forEach((b) => b.onclick = () => {
      tier = Number(b.dataset.silver);
      dispatchEvent(new CustomEvent('training:tier', { detail: { tier } }));
      uiMsg.textContent = `已选择 ${tier} 级饷银`;
      openSilver();
    });
  }

  function openExam() {
    currentPanel = 'exam';
    openModal('考官', '选择官职考核');
    let html = '';
    RANKS.forEach((r, i) => {
      html += `<div class="row"><div><div class="rt">${r.exam}</div><div class="rs">Lv.${r.cap} · HP ${r.hp.toLocaleString()} · ${r.reward}</div></div><button data-exam="${i}" ${exam?.active ? 'disabled' : ''}>挑战</button></div>`;
    });
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-exam]').forEach((b) => b.onclick = () => { startExam(Number(b.dataset.exam)); closeModal(); });
  }

  const panels = { book: openBook, gamble: openGamble, silver: openSilver, exam: openExam };
  window.__trainingOpen = (kind) => { if (panels[kind]) panels[kind](); };

  function tintBoss(e) {
    e.group.scale.setScalar(1.22);
    e.group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        const c = m.clone();
        if (c.color) c.color.setHex(0x8b2f22);
        if ('emissive' in c) { c.emissive.setHex(0x250503); c.emissiveIntensity = 0.35; }
        return c;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
  }
  function startExam(index = selectedRank) {
    if (exam?.active) return;
    selectedRank = Math.max(0, Math.min(RANKS.length - 1, index));
    rank = RANKS[selectedRank];
    for (const e of game.enemies) if (e.active && e.__economy) e.despawn();
    const boss = game.spawnEnemy('swordmaster', 0, -3.8, Math.PI, { name: rank.exam, sub: `Lv.${rank.cap} 突破` });
    if (!boss) { uiMsg.textContent = '考官刷新失败'; return; }
    boss.maxHp = boss.hp = rank.hp;
    boss.__exam = true;
    tintBoss(boss);
    game.player.invulnerable = true;
    exam = { active: true, boss };
    bossBar.style.display = 'block';
    giveup.style.display = 'block';
    uiMsg.textContent = `击败【${rank.exam}】晋升`;
    app.__exam = exam;
  }
  function endExam(success) {
    if (!exam?.active) return;
    if (success) {
      rank = RANKS[Math.min(RANKS.length - 1, selectedRank + 1)];
      selectedRank = Math.min(selectedRank + 1, RANKS.length - 1);
      uiMsg.textContent = `晋升【${rank.name}】 · 解锁 ${rank.cap} 级上限`;
    } else uiMsg.textContent = '已放弃，考官离场';
    try { exam.boss?.despawn(); } catch { /* ignore */ }
    exam.active = false;
    game.player.invulnerable = false;
    bossBar.style.display = 'none';
    giveup.style.display = 'none';
    app.__exam = null;
    syncStats();
  }

  giveup.onclick = () => endExam(false);
  addEventListener('keydown', (e) => { if (e.code === 'KeyL' && exam?.active) endExam(false); });
  addEventListener('pointerup', (e) => {
    const c = document.getElementById('c');
    try { if (c?.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }, true);

  app.add({
    update(dt) {
      if (respawnT > 0) {
        respawnT = Math.max(0, respawnT - dt);
        respawnEl.innerHTML = `复活倒计时 <b>${Math.ceil(respawnT)}</b><small>原地复活 · 不进入过场</small>`;
        if (respawnT <= 0) {
          respawnEl.style.display = 'none';
          const p = game.player;
          if (respawnAt) p.place(respawnAt.x, respawnAt.z, respawnAt.yaw);
          p.revive();
          respawnAt = null;
        }
      }
      if (!exam?.active) return;
      const b = exam.boss;
      const alive = b && b.alive && b.active;
      const pct = alive ? Math.max(0, b.hp) / b.maxHp : 0;
      bossFill.style.width = `${(pct * 100).toFixed(1)}%`;
      bossHp.textContent = `${Math.max(0, Math.ceil(alive ? b.hp : 0))} / ${b.maxHp}`;
      bossName.textContent = rank.exam;
      if (!alive) endExam(true);
    }
  });

  addEventListener('training:gold', (ev) => {
    setGold(ev.detail?.total || 0);
    uiMsg.textContent = `获得 ${ev.detail?.amount || 0} 金币`;
  });
  addEventListener('training:kill', (ev) => {
    window.__trainingKills = ev.detail?.kills || window.__trainingKills;
    syncStats();
    if (currentPanel === 'gamble') {
      const note = mBody.querySelector('.note');
      const cost = gamblePage === 1 ? GAMBLE_PAGE1.costKills : KS.HIGH_COST;
      if (note) note.textContent = `杀敌 ${window.__trainingKills} · 每次 ${cost} 杀敌`;
    }
  });

  setGold(window.__trainingGold);
  syncStats();
  uiMsg.textContent = '书童、赌狗、考官、饷银在墙边';
}
