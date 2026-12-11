// 练功房 UI：左侧状态、NPC 交互页、考官与饷银等级选择。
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
  let bookLevel = 0;
  let rank = RANKS[0];

  const style = document.createElement('style');
  style.textContent = `
  .wx .marks{display:none!important}
  .wx .focus{display:none!important}
  .wx .hint{display:none!important}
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
  #trainModal .box{width:340px;max-width:90vw;max-height:78vh;overflow:auto;background:linear-gradient(180deg,#1d150d,#0c0805);border:1px solid #8b6a35;border-radius:10px;padding:16px 18px;box-shadow:0 18px 60px #000c;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif}
  #trainModal h2{margin:0 0 4px;color:#ffd77a;font-size:18px;letter-spacing:2px}
  #trainModal .msub{color:#a9977c;font-size:10px;margin-bottom:12px}
  #trainModal .close{float:right;background:none;border:0;color:#b9a27b;font-size:20px;cursor:pointer;line-height:1}
  #trainModal .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-bottom:1px solid #2f2315}
  #trainModal .row .rt{font-size:12px;color:#e4c074}
  #trainModal .row .rs{font-size:10px;color:#a9977c;margin-top:2px}
  #trainModal .row button{padding:5px 9px;background:#2a1b0e;border:1px solid #7b5b2c;color:#ffd77a;border-radius:4px;font-size:10px;cursor:pointer;white-space:nowrap}
  #trainModal .row button:disabled{opacity:.4;cursor:default}
  #trainModal .bigbtn{width:100%;margin-top:12px;padding:9px;background:#5b1a12;border:1px solid #a8482f;color:#ffd9ad;border-radius:5px;font-size:12px;cursor:pointer}
  #trainModal .mmsg{margin-top:10px;color:#ffd77a;font-size:11px;min-height:14px}
  #trainModal .rewards{font-size:11px;color:#c8b38d;line-height:1.8;margin:6px 0}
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
  window.__trainingAttackBonus = Number(window.__trainingAttackBonus) || 0;
  window.__trainingGoldBonus = Number(window.__trainingGoldBonus) || 0;

  function setGold(v) {
    window.__trainingGold = Math.max(0, Math.round(v));
    ui.querySelector('#trainGold').textContent = window.__trainingGold.toLocaleString();
  }
  function refreshSide() {
    ui.querySelector('#trainAtkBonus').textContent = `+${window.__trainingAttackBonus}`;
    ui.querySelector('#trainGoldBonus').textContent = `+${Math.round(window.__trainingGoldBonus * 100)}%`;
    ui.querySelector('#trainRank').textContent = rank.name;
  }
  function openModal(title, sub) {
    mTitle.textContent = title;
    mSub.textContent = sub || '';
    mMsg.textContent = '';
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }
  modal.querySelector('.close').onclick = closeModal;

  function bookCost() { return 100 * 2 ** bookLevel; }
  function buyBook() {
    if (bookLevel >= 5) { mMsg.textContent = '书已读完'; return; }
    const cost = bookCost();
    if (window.__trainingGold < cost) { mMsg.textContent = `金币不足，需要 ${cost}`; return; }
    bookLevel++;
    window.__trainingAttackBonus += 5;
    setGold(window.__trainingGold - cost);
    refreshSide();
    mMsg.textContent = `读书 Lv.${bookLevel}：攻击 +5`;
    openBook();
  }
  function openBook() {
    openModal('书童', '读书 · 学习');
    let html = '<div class="rewards">每级攻击 +5，金币越高读得越深。</div>';
    for (let i = 0; i < 5; i++) {
      const cost = 100 * 2 ** i;
      const read = i < bookLevel;
      html += `<div class="row"><div><div class="rt">读书 Lv.${i + 1}</div><div class="rs">${read ? '已读' : `消耗 ${cost} 金`}</div></div><button data-book="${i}" ${read || i !== bookLevel ? 'disabled' : ''}>${read ? '已读' : i === bookLevel ? '读书' : '未解锁'}</button></div>`;
    }
    html += `<div class="mmsg">当前攻击加成 +${window.__trainingAttackBonus}</div>`;
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-book]').forEach((b) => b.onclick = () => buyBook());
  }

  function gamble() {
    const cost = 50;
    if (window.__trainingGold < cost) { mMsg.textContent = '金币不足，需要 50'; return; }
    setGold(window.__trainingGold - cost);
    const r = Math.random();
    if (r < 0.42) { setGold(window.__trainingGold + 80); mMsg.textContent = '赌狗赚了：+80 金币'; }
    else if (r < 0.67) { window.__trainingGoldBonus += 0.15; refreshSide(); mMsg.textContent = '押中：经济加成 +15%'; }
    else if (r < 0.87) { window.__trainingAttackBonus += 5; refreshSide(); mMsg.textContent = '押中：攻击 +5'; }
    else { setGold(window.__trainingGold + 200); mMsg.textContent = '大奖：+200 金币'; }
  }
  function openGamble() {
    openModal('赌狗', '抽奖 · 第一页');
    mBody.innerHTML = `
      <div class="rewards">50 金一次<br>+80 金币 · 经济加成 +15%<br>攻击 +5 · 大奖 +200 金币</div>
      <button class="bigbtn" id="gambleRoll">抽一次 · 50 金</button>`;
    mBody.querySelector('#gambleRoll').onclick = () => gamble();
  }

  function openSilver() {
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
    openModal('考官', '选择官职考核');
    let html = '';
    RANKS.forEach((r, i) => {
      html += `<div class="row"><div><div class="rt">${r.exam}</div><div class="rs">Lv.${r.cap} · HP ${r.hp.toLocaleString()} · ${r.reward}</div></div><button data-exam="${i}" ${exam?.active ? 'disabled' : ''}>挑战</button></div>`;
    });
    mBody.innerHTML = html;
    mBody.querySelectorAll('[data-exam]').forEach((b) => b.onclick = () => {
      startExam(Number(b.dataset.exam));
      closeModal();
    });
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
      refreshSide();
    } else {
      uiMsg.textContent = '已放弃，考官离场';
    }
    try { exam.boss?.despawn(); } catch { /* ignore */ }
    exam.active = false;
    game.player.invulnerable = false;
    bossBar.style.display = 'none';
    giveup.style.display = 'none';
    app.__exam = null;
  }

  giveup.onclick = () => endExam(false);
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyL' && exam?.active) endExam(false);
  });
  addEventListener('pointerup', (e) => {
    const c = document.getElementById('c');
    try { if (c?.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }, true);

  app.add({
    update() {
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

  setGold(window.__trainingGold);
  refreshSide();
  uiMsg.textContent = '书童、赌狗、考官、饷银在墙边';
}
