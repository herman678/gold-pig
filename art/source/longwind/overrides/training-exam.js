// 练功房考官 UI + 百户考官试做。纯前端演示；后续由服务端权威接管。
const RANKS = [
  { name: '新兵', cap: 15, exam: '百户考官', hp: 2200, reward: '攻击 +25 / 生命 +200' },
  { name: '百户', cap: 30, exam: '千总考官', hp: 9500, reward: '攻击 +65 / 生命 +550' },
  { name: '千总', cap: 45, exam: '游击将军考官', hp: 36000, reward: '攻击 +150 / 生命 +1300' }
];

export function setupTrainingExam(app, game) {
  if (!game || document.getElementById('trainui')) return;
  let tier = 1;
  let exam = null;

  const style = document.createElement('style');
  style.textContent = `
  /* 固定镜头下 Long Wind 自带敌人标记会错位，隐藏；血条由 training-mobs 的头顶 DOM 血条负责 */
  .wx .marks{display:none!important}
  #trainui{position:fixed;left:18px;top:84px;z-index:9999;width:250px;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif;pointer-events:auto}
  #trainui .card{background:linear-gradient(180deg,#19120bf2,#0c0905f2);border:1px solid #7b5b2c;border-radius:8px;padding:10px 12px;margin-bottom:7px;box-shadow:0 8px 24px #0008}
  #trainui h3{margin:0 0 4px;font-size:15px;color:#e4c074;letter-spacing:2px}
  #trainui .sub{font-size:10px;color:#a9977c;margin-bottom:8px}
  #trainui .rank{display:flex;justify-content:space-between;font-size:11px;color:#d8c9a9;margin-bottom:6px}
  #trainui .rank b{color:#ffd77a}
  #trainui .tiers{display:flex;gap:5px;margin-bottom:7px}
  #trainui .tiers button{flex:1;padding:5px 4px;font-size:10px;background:#1b130b;border:1px solid #5d4528;color:#c8b38d;border-radius:4px;cursor:pointer;pointer-events:auto;position:relative;z-index:10000}
  #trainui .tiers button.on{background:#6d4b16;border-color:#d0a24a;color:#fff0bd}
  #trainui .examBtn{width:100%;padding:7px;background:#5b1a12;border:1px solid #a8482f;color:#ffd9ad;font-size:11px;border-radius:5px;cursor:pointer;pointer-events:auto}
  #trainui .examBtn:disabled{opacity:.45;cursor:default}
  #trainui .giveup{width:100%;margin-top:5px;padding:5px;background:#17110b;border:1px solid #5d4528;color:#b9a27b;font-size:10px;border-radius:4px;cursor:pointer;pointer-events:auto;display:none}
  #trainui .bossbar{display:none;margin-top:7px}
  #trainui .bossbar .n{font-size:10px;color:#ffb37a;display:flex;justify-content:space-between;margin-bottom:3px}
  #trainui .bossbar .b{height:8px;background:#1b0705;border:1px solid #6e2a1c;border-radius:4px;overflow:hidden}
  #trainui .bossbar .b i{display:block;height:100%;background:#c74b2f;width:100%}
  #trainui .msg{font-size:10px;color:#ffd77a;margin-top:6px;min-height:12px}
  #trainui .econ{display:flex;gap:5px;margin-top:7px}
  #trainui .econ button{flex:1;padding:6px 4px;background:#22160a;border:1px solid #7b5b2c;color:#e4c074;font-size:10px;border-radius:4px;cursor:pointer;pointer-events:auto}
  #trainui .econ button em{font-style:normal;color:#a9977c;font-size:9px;display:block}
  #trainui .econ button:disabled{opacity:.45;cursor:default}
  #trainui .bonus{display:flex;justify-content:space-between;font-size:10px;color:#a9977c;margin-top:5px}
  #trainui .bonus b{color:#ffd77a}
  `;
  document.head.appendChild(style);

  const ui = document.createElement('div');
  ui.id = 'trainui';
  ui.innerHTML = `
    <div class="card">
      <h3>练功房</h3>
      <div class="sub">校内演武 · 独立实例</div>
      <div class="rank"><span>等级</span><b>Lv.15 / 15</b></div>
      <div class="rank"><span>官职</span><b>新兵</b></div>
      <div class="rank"><span>金币</span><b id="trainGold">0</b></div>
      <div class="bonus"><span>攻击加成 <b id="trainAtkBonus">+0</b></span><span>经济加成 <b id="trainGoldBonus">+0%</b></span></div>
      <div class="econ">
        <button id="trainBookBtn">读书 <em>100 金 · 攻击 +5</em></button>
        <button id="trainGambleBtn">赌狗 <em>50 金 · 随机</em></button>
      </div>
      <div class="tiers">
        <button data-tier="1" class="on">1级饷银</button>
        <button data-tier="2">2级饷银</button>
        <button data-tier="3">3级饷银</button>
      </div>
      <button class="examBtn" id="trainExamBtn">挑战百户考官 K</button>
      <button class="giveup" id="trainGiveupBtn">放弃挑战 L</button>
      <div class="bossbar" id="trainBossBar">
        <div class="n"><span id="trainBossName">百户考官</span><span id="trainBossHp">2200 / 2200</span></div>
        <div class="b"><i id="trainBossFill"></i></div>
      </div>
      <div class="msg" id="trainMsg"></div>
    </div>`;
  document.body.appendChild(ui);

  const tiers = [...ui.querySelectorAll('.tiers button')];
  tiers.forEach((b) => b.onclick = () => {
    if (exam?.active) return;
    tier = Number(b.dataset.tier);
    tiers.forEach((x) => x.classList.toggle('on', x === b));
    dispatchEvent(new CustomEvent('training:tier', { detail: { tier } }));
    ui.querySelector('.msg').textContent = `${tier} 级饷银怪：每只 ${[10, 22, 45][tier - 1]} 经验`;
  });
  window.__trainingGold = 0;
  addEventListener('training:gold', (ev) => {
    const el = document.getElementById('trainGold');
    if (el) el.textContent = Number(ev.detail?.total || 0).toLocaleString();
    const m = document.getElementById('trainMsg');
    if (m) m.textContent = `获得 ${ev.detail?.amount || 0} 金币`;
  });

  const btn = ui.querySelector('#trainExamBtn');
  const giveup = ui.querySelector('#trainGiveupBtn');
  const bar = ui.querySelector('#trainBossBar');
  const fill = ui.querySelector('#trainBossFill');
  const hpText = ui.querySelector('#trainBossHp');
  const nameEl = ui.querySelector('#trainBossName');
  const msg = ui.querySelector('#trainMsg');
  const rank = RANKS[0];
  let bookLevel = 0;
  window.__trainingAttackBonus = Number(window.__trainingAttackBonus) || 0;
  window.__trainingGoldBonus = Number(window.__trainingGoldBonus) || 0;

  function setGold(v) {
    window.__trainingGold = Math.max(0, Math.round(v));
    ui.querySelector('#trainGold').textContent = window.__trainingGold.toLocaleString();
  }
  function refreshBonus() {
    ui.querySelector('#trainAtkBonus').textContent = `+${window.__trainingAttackBonus}`;
    ui.querySelector('#trainGoldBonus').textContent = `+${Math.round(window.__trainingGoldBonus * 100)}%`;
  }
  function bookCost() { return 100 * 2 ** bookLevel; }
  function refreshBook() {
    const book = ui.querySelector('#trainBookBtn');
    if (bookLevel >= 5) {
      book.disabled = true;
      book.innerHTML = '读书 <em>已满</em>';
    } else {
      book.disabled = false;
      book.innerHTML = `读书 <em>${bookCost()} 金 · 攻击 +5</em>`;
    }
  }
  refreshBonus(); refreshBook();

  ui.querySelector('#trainBookBtn').onclick = () => {
    if (bookLevel >= 5) return;
    const cost = bookCost();
    if (window.__trainingGold < cost) { msg.textContent = `金币不足，需要 ${cost}`; return; }
    bookLevel++;
    window.__trainingAttackBonus += 5;
    setGold(window.__trainingGold - cost);
    refreshBonus(); refreshBook();
    msg.textContent = `读书 Lv.${bookLevel}：攻击 +5`;
  };
  ui.querySelector('#trainGambleBtn').onclick = () => {
    const cost = 50;
    if (window.__trainingGold < cost) { msg.textContent = '金币不足，需要 50'; return; }
    setGold(window.__trainingGold - cost);
    const r = Math.random();
    if (r < 0.42) {
      setGold(window.__trainingGold + 80);
      msg.textContent = '赌狗赚了：+80 金币';
    } else if (r < 0.67) {
      window.__trainingGoldBonus += 0.15;
      refreshBonus();
      msg.textContent = '押中：经济加成 +15%';
    } else if (r < 0.87) {
      window.__trainingAttackBonus += 5;
      refreshBonus();
      msg.textContent = '押中：攻击 +5';
    } else {
      setGold(window.__trainingGold + 200);
      msg.textContent = '大奖：+200 金币';
    }
  };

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
    if (exam?.active) return;
    for (const e of game.enemies) if (e.active && e.kind === 'bandit') e.despawn();
    const boss = game.spawnEnemy('swordmaster', 0, -4.5, Math.PI, { name: rank.exam, sub: 'Lv.15 突破' });
    if (!boss) { msg.textContent = '考官刷新失败'; return; }
    boss.maxHp = boss.hp = rank.hp;
    boss.__exam = true;
    tintBoss(boss);
    game.player.invulnerable = true;
    exam = { active: true, boss };
    bar.style.display = 'block';
    giveup.style.display = 'block';
    btn.disabled = true;
    btn.textContent = '考官已入场';
    msg.textContent = '击败考官晋升【百户】';
    app.__exam = exam;
  }

  function endExam(success) {
    if (!exam?.active) return;
    if (success) {
      msg.textContent = '晋升【百户】 · 解锁 30 级上限';
      btn.textContent = '已晋升百户';
      ui.querySelector('.rank b').textContent = '百户';
    } else {
      msg.textContent = '已放弃，考官离场';
      btn.disabled = false;
      btn.textContent = '重新挑战百户考官';
    }
    try { exam.boss?.despawn(); } catch { /* ignore */ }
    exam.active = false;
    game.player.invulnerable = false;
    bar.style.display = 'none';
    giveup.style.display = 'none';
    app.__exam = null;
  }

  btn.onclick = startExam;
  btn.onpointerdown = (e) => { e.preventDefault(); startExam(); };
  giveup.onclick = () => endExam(false);
  giveup.onpointerdown = (e) => { e.preventDefault(); endExam(false); };
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyK') startExam();
    if (e.code === 'KeyL' && exam?.active) endExam(false);
  });
  // 游戏画布会抢指针事件：按按钮矩形兜底，保证 UI 可点
  addEventListener('pointerup', (e) => {
    const c = document.getElementById('c');
    try { if (c?.hasPointerCapture?.(e.pointerId)) c.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    try { if (c?.releasePointerCapture && e.pointerId !== undefined) c.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }, true);
  addEventListener('pointercancel', (e) => {
    const c = document.getElementById('c');
    try { if (c?.releasePointerCapture && e.pointerId !== undefined) c.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  }, true);
  addEventListener('pointerdown', (e) => {
    const r = btn.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      e.preventDefault(); startExam();
    }
    const q = giveup.getBoundingClientRect();
    if (exam?.active && e.clientX >= q.left && e.clientX <= q.right && e.clientY >= q.top && e.clientY <= q.bottom) {
      e.preventDefault(); endExam(false);
    }
  }, true);

  app.add({
    update() {
      if (!exam?.active) return;
      const b = exam.boss;
      const alive = b && b.alive && b.active;
      const pct = alive ? Math.max(0, b.hp) / b.maxHp : 0;
      fill.style.width = `${(pct * 100).toFixed(1)}%`;
      hpText.textContent = `${Math.max(0, Math.ceil(alive ? b.hp : 0))} / ${b.maxHp}`;
      nameEl.textContent = rank.exam;
      if (!alive) endExam(true);
    }
  });

  msg.textContent = '5 只饷银怪已刷新';
}
