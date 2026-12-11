// 练功房 UI：书童（6 页 48 本原版读书）、赌狗（原版杀敌抽奖）、考官、饷银等级。
import { TRAINING_DATA } from './training-data.js';
import { GAMBLE_PAGE1 } from './gamble-config.js';
import { EXAM_BOSSES } from './exam-boss-config.js';
import { bus } from '../core/bus.js';

const BOOK_PAGES = TRAINING_DATA.BOOK_PAGES;
const KS = TRAINING_DATA.KILLSHOP;
const RANKS = [
  { name: '新兵', cap: 10, rewardAtk: 10, rewardHp: 80 },
  { name: '百户', cap: 30, rewardAtk: 30, rewardHp: 300 },
  { name: '千总', cap: 50, rewardAtk: 80, rewardHp: 800 },
  { name: '游击将军', cap: 80, rewardAtk: 200, rewardHp: 2500 },
  { name: '镇国大将军', cap: 100, rewardAtk: 0, rewardHp: 0 }
].map((r, i) => {
  const b = EXAM_BOSSES[i];
  if (!b) return { ...r, exam: null };
  return { ...r, exam: b.name, hp: b.hp, atk: b.atk, interval: b.attackInterval, def: b.def, timeLimit: b.timeLimitSec };
});
function xpNeed(level) {
  const lv = Math.max(1, Math.floor(level));
  if (lv >= 100) return 0;
  if (lv <= 20) return lv * 50;
  if (lv <= 50) return lv * 120 + (lv - 20) ** 2 * 15;
  return lv * 300 + (lv - 50) ** 2 * 40;
}

export function setupTrainingExam(app, game) {
  if (!game || document.getElementById('trainui')) return;
  game.__trainingAutoOnly = true;
  let tier = 1;
  let exam = null;
  let rankIndex = 0;
  let rank = RANKS[0];
  let level = 1;
  let xp = 0;
  let cap = RANKS[0].cap;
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
  .wx .boss{display:none!important}
  #trainui{position:fixed;left:18px;top:84px;z-index:9999;width:250px;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif;pointer-events:auto}
  #trainui .card{background:linear-gradient(180deg,#19120bf2,#0c0905f2);border:1px solid #7b5b2c;border-radius:8px;padding:10px 12px;box-shadow:0 8px 24px #0008}
  #trainui h3{margin:0 0 4px;font-size:15px;color:#e4c074;letter-spacing:2px}
  #trainui .sub{font-size:10px;color:#a9977c;margin-bottom:8px}
  #trainui .rank{display:flex;justify-content:space-between;font-size:11px;color:#d8c9a9;margin-bottom:6px}
  #trainui .rank b{color:#ffd77a}
  #trainui .bonus{display:flex;justify-content:space-between;font-size:10px;color:#a9977c;margin-top:5px}
  #trainui .bonus b{color:#ffd77a}
  #trainui .msg{font-size:10px;color:#ffd77a;margin-top:8px;min-height:12px}
  #trainui .bossbar{display:none!important;margin-top:7px}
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
  #trainHomeUI{position:fixed;left:18px;top:84px;z-index:9999;display:none;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif;pointer-events:auto}
  #trainHomeUI .hc{width:230px;background:linear-gradient(180deg,#19120bf2,#0c0905f2);border:1px solid #7b5b2c;border-radius:8px;padding:11px 13px;box-shadow:0 8px 24px #0008}
  #trainHomeUI h3{margin:0 0 4px;font-size:16px;color:#e4c074;letter-spacing:3px}
  #trainHomeUI .hs{font-size:10px;color:#a9977c;margin-bottom:8px}
  #trainHomeUI .hr{display:flex;justify-content:space-between;font-size:11px;color:#d8c9a9;margin-top:5px}
  #trainHomeUI .hr b{color:#ffd77a}
  #trainBossHead{position:fixed;left:0;top:0;z-index:9998;transform:translate(-50%,-100%);pointer-events:none;width:170px;display:none;font-family:system-ui,"Noto Serif SC",serif;text-align:center}
  #trainBossHead .bn{font-size:11px;color:#ffd1a0;text-shadow:0 2px 5px #000;margin-bottom:3px;white-space:nowrap}
  #trainBossHead .bt{height:9px;background:#160806e8;border:1px solid #8e3a28;border-radius:5px;overflow:hidden;box-shadow:0 2px 8px #000a}
  #trainBossHead .bf{display:block;height:100%;width:100%;background:linear-gradient(90deg,#9e2f1f,#e0603d,#9e2f1f)}
  #trainBossHead .bh{font-size:9px;color:#ffd7b0;margin-top:2px;text-shadow:0 1px 3px #000}
  #trainXp{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);width:min(54vw,680px);z-index:9999;pointer-events:none;font-family:system-ui,"Noto Serif SC",serif}
  #trainXp .xpTop{display:flex;justify-content:space-between;font-size:11px;color:#f2dfae;text-shadow:0 1px 3px #000;margin-bottom:4px}
  #trainXp .xpTrack{height:16px;background:#19130be8;border:1px solid #8b6a35;border-radius:9px;overflow:hidden;box-shadow:0 2px 10px #0008}
  #trainXp .xpFill{display:block;height:100%;width:0%;background:linear-gradient(90deg,#c9a23a,#ffe79a,#c9a23a);box-shadow:0 0 12px #ffd86b88;transition:width .25s}
  #trainXp.max .xpTrack{border-color:#ffe08a;box-shadow:0 0 18px #ffd15a99,0 0 4px #fff8 inset;animation:xpPulse 1.1s ease-in-out infinite}
  #trainXp.max .xpFill{width:100%!important;background:linear-gradient(90deg,#ffe08a,#fff6c9,#ffd15a)}
  #trainXp.max .xpTop{color:#ffe08a;text-shadow:0 0 12px #ffb52a}
  @keyframes xpPulse{0%,100%{box-shadow:0 0 12px #ffd15a66}50%{box-shadow:0 0 28px #ffe08acc,0 0 8px #fff6c9}}
  .npctag.needbreak{border-color:#ffd15a!important;color:#fff3c4!important;background:#4a2d08f2!important;box-shadow:0 0 18px #ffbd3d,0 0 5px #fff1b0 inset!important;animation:tagPulse .9s ease-in-out infinite}
  .npctag.needbreak::after{content:" 突破";color:#ffe08a;font-weight:700}
  @keyframes tagPulse{0%,100%{box-shadow:0 0 10px #ffbd3d88}50%{box-shadow:0 0 26px #ffd15aee}}
  `;
  document.head.appendChild(style);

  const ui = document.createElement('div');
  ui.id = 'trainui';
  ui.innerHTML = `
    <div class="card">
      <h3>练功房</h3>
      <div class="sub">校内演武 · 独立实例</div>
      <div class="rank"><span>等级</span><b id="trainLevel">Lv.1 / 10</b></div>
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

  const homeUI = document.createElement('div');
  homeUI.id = 'trainHomeUI';
  homeUI.innerHTML = '<div class="hc"><h3>主城</h3><div class="hs">守家之地 · 安全区</div><div class="hr"><span>状态</span><b>安全</b></div><div class="hr"><span>入口</span><b>练功房</b></div></div>';
  document.body.appendChild(homeUI);
  let zone = 'training';

  const bossHead = document.createElement('div');
  bossHead.id = 'trainBossHead';
  bossHead.innerHTML = '<div class="bn" id="bhName">考官</div><div class="bt"><i class="bf" id="bhFill"></i></div><div class="bh" id="bhHp"></div>';
  document.body.appendChild(bossHead);

  const xpBar = document.createElement('div');
  xpBar.id = 'trainXp';
  xpBar.innerHTML = '<div class="xpTop"><span id="xpLv">Lv.1</span><span id="xpVal">0 / 50</span></div><div class="xpTrack"><i class="xpFill" id="xpFill"></i></div>';
  document.body.appendChild(xpBar);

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
  let bossHitCd = 0;

  // 训练房死亡：不走 Long Wind 的失败运镜/迷雾/重开，原地倒计时复活
  if (game.director) game.director.onPlayerDeath = () => {};
  bus.on('player:death', () => {
    if (respawnT > 0) return;
    if (exam?.active) endExam(false);
    respawnAt = { x: game.player.pos.x, z: game.player.pos.z, yaw: game.player.yaw };
    respawnT = 5;
    respawnEl.style.display = 'block';
    respawnEl.innerHTML = `复活倒计时 <b>5</b>`;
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

  function switchZone() {
    if (exam?.active) { uiMsg.textContent = '战斗中不能离开'; return; }
    zone = zone === 'training' ? 'home' : 'training';
    const home = zone === 'home';
    ui.style.display = home ? 'none' : 'block';
    xpBar.style.display = home ? 'none' : 'block';
    homeUI.style.display = home ? 'block' : 'none';
    const P = game.player;
    if (P) P.place(0, 2.2, Math.PI);
    dispatchEvent(new CustomEvent('training:zone', { detail: { zone } }));
    if (home) uiMsg.textContent = '已到主城安全区';
  }
  window.__trainingGo = switchZone;
  window.__trainingZone = 'training';

  function setGold(v) {
    window.__trainingGold = Math.max(0, Math.round(v));
    ui.querySelector('#trainGold').textContent = window.__trainingGold.toLocaleString();
  }
  let capNoticeShown = false;
  function atCap() { return level >= cap; }
  function syncXp() {
    const at = atCap();
    ui.querySelector('#trainLevel').textContent = `Lv.${level} / ${cap}`;
    const need = xpNeed(level);
    const fill = xpBar.querySelector('#xpFill');
    xpBar.classList.toggle('max', at);
    if (at) {
      fill.style.width = '100%';
      xpBar.querySelector('#xpLv').textContent = `Lv.${level} · MAX`;
      xpBar.querySelector('#xpVal').textContent = rank.exam ? '需突破晋级' : '已满级';
    } else {
      fill.style.width = `${need ? Math.min(100, (xp / need) * 100) : 0}%`;
      xpBar.querySelector('#xpLv').textContent = `Lv.${level}`;
      xpBar.querySelector('#xpVal').textContent = `${xp} / ${need}`;
    }
    const tag = [...document.querySelectorAll('.npctag')].find((el) => el.textContent.includes('考官'));
    if (tag) tag.classList.toggle('needbreak', at && !!rank.exam);
    if (at && rank.exam && !capNoticeShown) {
      capNoticeShown = true;
      uiMsg.textContent = '等级已满，点考官突破晋级';
    }
    if (!at) capNoticeShown = false;
  }
  function addPlayerXp(amount) {
    const n = Math.max(0, Math.floor(Number(amount) || 0));
    if (!n) return;
    if (atCap()) { xp = 0; syncXp(); return; }
    xp += n;
    while (!atCap() && level < 100) {
      const need = xpNeed(level);
      if (xp < need) break;
      xp -= need;
      level += 1;
      if (atCap() || level >= 100) { xp = 0; break; }
    }
    syncXp();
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
    openModal('考官', '当前瓶颈考核');
    const can = atCap() && !exam?.active && !!rank.exam;
    let html = '';
    if (!rank.exam) {
      html = '<div class="note">已至最高官职，无需再突破。</div>';
    } else {
      html += `<div class="row"><div><div class="rt">${rank.exam}</div><div class="rs">瓶颈 Lv.${cap} · HP ${rank.hp.toLocaleString()} · ATK ${rank.atk}<br>突破奖励：攻击 +${rank.rewardAtk} / 生命 +${rank.rewardHp}</div></div><button data-exam="1" ${can ? '' : 'disabled'}>${atCap() ? '挑战' : '等级不足'}</button></div>`;
      if (!atCap()) html += `<div class="note" style="font-size:11px;color:#a9977c">达到 Lv.${cap} 后才能挑战本阶考官。</div>`;
    }
    mBody.innerHTML = html;
    const btn = mBody.querySelector('[data-exam]');
    if (btn) btn.onclick = () => { if (can) { startExam(); closeModal(); } };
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
  function startExam() {
    if (exam?.active || !rank.exam) return;
    if (!atCap()) { uiMsg.textContent = `需要达到 Lv.${cap} 才能挑战考官`; return; }
    for (const e of game.enemies) if (e.active && e.__economy) e.despawn();
    // 练功房波次里预生成的剑客会占住池子，先清掉再生成考官
    for (const e of game.enemies) if (e.active && e.kind === 'swordmaster' && !e.__exam) e.despawn();
    const boss = game.spawnEnemy('swordmaster', 0, -2.2, Math.PI, { name: rank.exam, sub: `Lv.${cap} 突破` });
    if (!boss) { uiMsg.textContent = '考官刷新失败'; return; }
    boss.maxHp = boss.hp = rank.hp;
    boss.__exam = true;
    // 不从玩家普通挥砍结算硬直；仅保留扣血，避免被连续打断无法追击
    boss.team = 0;
    boss.onHit = function (hit) {
      this.hp = Math.max(0, this.hp - (hit.damage || 0));
      this.emitState?.();
      return this.hp <= 0 ? 'kill' : null;
    };
    // 追着玩家打，但伤害/冷却压低，保证自动战斗有来有回
    boss.K = { ...boss.K, dmgMul: 0.35, cooldown: [1.2, 2.0], circle: [1.2, 1.7], strafe: 0, blockChance: 0, parryChance: 0 };
    tintBoss(boss);
    game.player.invulnerable = false;
    window.__trainingExamBoss = boss;
    exam = { active: true, boss };
    bossBar.style.display = 'block';
    giveup.style.display = 'block';
    uiMsg.textContent = `击败【${rank.exam}】突破 Lv.${cap} 瓶颈`;
    app.__exam = exam;
  }
  function endExam(success) {
    if (!exam?.active) return;
    const cleared = rank;
    if (success) {
      // 给突破奖励，再解锁下一等级上限
      if (cleared.rewardAtk) {
        killState.extras.attack += cleared.rewardAtk;
        window.__trainingMaxHpBonus = (window.__trainingMaxHpBonus || 0) + cleared.rewardHp;
        game.player.maxHp += cleared.rewardHp;
        game.player.hp = game.player.maxHp;
      }
      if (rankIndex < RANKS.length - 1) {
        rankIndex += 1;
        rank = RANKS[rankIndex];
        cap = rank.cap;
        xp = 0;
        capNoticeShown = false;
        uiMsg.textContent = `突破成功：${cleared.exam} · 解锁 Lv.${cap} 上限`;
      } else {
        uiMsg.textContent = '已至最高官职';
      }
    } else {
      uiMsg.textContent = '挑战失败，考官离场';
    }
    try { exam.boss?.despawn(); } catch { /* ignore */ }
    exam.active = false;
    game.player.invulnerable = false;
    window.__trainingExamBoss = null;
    bossBar.style.display = 'none';
    bossHead.style.display = 'none';
    giveup.style.display = 'none';
    app.__exam = null;
    syncStats();
    syncXp();
    dispatchEvent(new CustomEvent('training:respawn-economy'));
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
        respawnEl.innerHTML = `复活倒计时 <b>${Math.ceil(respawnT)}</b>`;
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
      const P = game.player;
      if (alive && P?.alive) {
        const adx = P.pos.x - b.pos.x, adz = P.pos.z - b.pos.z;
        const ad = Math.hypot(adx, adz) || 1;
        if (ad > 1.45) {
          const step = Math.min(ad - 1.35, 2.6 * dt);
          b.pos.x += (adx / ad) * step;
          b.pos.z += (adz / ad) * step;
          b.faceTowards?.(P.pos.x, P.pos.z, 10, dt);
        }
      }
      if (alive && P?.alive && !P.invulnerable) {
        bossHitCd -= dt;
        const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.0 && bossHitCd <= 0) {
          bossHitCd = rank.interval || 1.5;
          P.onHurt({
            damage: rank.atk || 12,
            dirX: dx / (d || 1), dirZ: dz / (d || 1),
            heavy: false, knockdown: false, noStagger: true
          });
        }
      }
      if (alive && game.app?.camera) {
        const head = b.pos.clone(); head.y += 2.55; head.project(game.app.camera);
        if (head.z >= -1 && head.z <= 1) {
          bossHead.style.display = 'block';
          bossHead.style.left = `${(head.x * 0.5 + 0.5) * innerWidth}px`;
          bossHead.style.top = `${(-head.y * 0.5 + 0.5) * innerHeight}px`;
          bossHead.querySelector('#bhName').textContent = rank.exam;
          bossHead.querySelector('#bhFill').style.width = `${(Math.max(0, b.hp) / b.maxHp) * 100}%`;
          bossHead.querySelector('#bhHp').textContent = `${Math.max(0, Math.ceil(b.hp))} / ${b.maxHp}`;
        } else bossHead.style.display = 'none';
      } else bossHead.style.display = 'none';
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
    addPlayerXp(ev.detail?.exp || 0);
    syncStats();
    if (currentPanel === 'gamble') {
      const note = mBody.querySelector('.note');
      const cost = gamblePage === 1 ? GAMBLE_PAGE1.costKills : KS.HIGH_COST;
      if (note) note.textContent = `杀敌 ${window.__trainingKills} · 每次 ${cost} 杀敌`;
    }
  });

  setGold(window.__trainingGold);
  syncStats();
  syncXp();
  setTimeout(syncXp, 2200);
  window.__trainingDebug = { addXp: addPlayerXp, getLevel: () => level, getCap: () => cap, startExam, endExam };
  uiMsg.textContent = '书童、赌狗、考官、饷银在墙边';
}
