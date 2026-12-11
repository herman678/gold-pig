// 主城第一版 UI：安全区标识 + 回练功房光圈。
import * as THREE from 'three';

export function setupHome(app, game) {
  if (!game || document.getElementById('homeui')) return;
  game.__trainingAutoOnly = true;

  const style = document.createElement('style');
  style.textContent = `
  #homeui{position:fixed;left:18px;top:84px;z-index:9999;color:#e8dfc9;font-family:system-ui,"Noto Serif SC",serif;pointer-events:auto}
  #homeui .card{background:linear-gradient(180deg,#19120bf2,#0c0905f2);border:1px solid #7b5b2c;border-radius:8px;padding:10px 12px;box-shadow:0 8px 24px #0008;width:220px}
  #homeui h3{margin:0 0 4px;font-size:15px;color:#e4c074;letter-spacing:2px}
  #homeui .sub{font-size:10px;color:#a9977c}
  #homeui .row{display:flex;justify-content:space-between;font-size:11px;color:#d8c9a9;margin-top:6px}
  #homeui .row b{color:#ffd77a}
  #homePortal{position:fixed;right:28px;bottom:28px;z-index:9999;width:86px;height:86px;border-radius:50%;
    border:2px solid #ffd77a;background:radial-gradient(circle,#5a3a10dd,#1b1208ee);color:#ffe9b0;font:700 14px "Noto Serif SC",serif;
    cursor:pointer;box-shadow:0 0 28px #ffc84a99,0 0 8px #fff3c0 inset;text-shadow:0 1px 4px #000;pointer-events:auto;animation:homePortalPulse 1.4s ease-in-out infinite}
  #homePortal:hover{background:radial-gradient(circle,#7a5018ee,#2a1b08ee);box-shadow:0 0 40px #ffd15aee}
  @keyframes homePortalPulse{0%,100%{box-shadow:0 0 18px #ffc84a88}50%{box-shadow:0 0 34px #ffe08add,0 0 10px #fff3c0 inset}}
  #homeHint{position:fixed;right:32px;bottom:122px;z-index:9999;color:#a9977c;font:11px "Noto Serif SC",serif;pointer-events:none}
  `;
  document.head.appendChild(style);

  const ui = document.createElement('div');
  ui.id = 'homeui';
  ui.innerHTML = '<div class="card"><h3>主城</h3><div class="sub">守家之地 · 安全区</div><div class="row"><span>状态</span><b>安全</b></div><div class="row"><span>入口</span><b>练功房</b></div></div>';
  document.body.appendChild(ui);

  const ring = document.createElement('button');
  ring.id = 'homePortal';
  ring.textContent = '练功房';
  document.body.appendChild(ring);
  const hint = document.createElement('div');
  hint.id = 'homeHint';
  hint.textContent = '点击光圈进入练功房';
  document.body.appendChild(hint);
  ring.onclick = () => {
    const q = new URLSearchParams(location.search);
    q.set('level', 'training');
    q.delete('wave');
    location.href = `${location.pathname}?${q.toString()}`;
  };

  // 场景中心加一层地光，让主城落点有明确的安全区标记
  const geo = new THREE.RingGeometry(2.6, 3.0, 64);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd47a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
  const ring3d = new THREE.Mesh(geo, mat);
  ring3d.rotation.x = -Math.PI / 2;
  ring3d.position.set(0, (app.world?.heightAt?.(0, 2.2) ?? 0) + 0.03, 2.2);
  app.scene.add(ring3d);
  let t = 0;
  app.add({ update(dt) { t += dt; mat.opacity = 0.14 + 0.1 * (0.5 + 0.5 * Math.sin(t * 1.8)); } });
}
