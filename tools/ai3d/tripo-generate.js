'use strict';

/**
 * Tripo API 3D 生成脚本（纯 API，不需要人）。
 *
 * 用法：
 *   node tools/ai3d/tripo-generate.js --dry
 *   node tools/ai3d/tripo-generate.js --prompt "..." --name ming-general
 *
 * 注意：
 * - 读取项目根目录 .env 的 TRIPO_API_KEY
 * - 全球账号 API 基址：https://openapi.tripo3d.ai/v3
 * - 中国大陆账号可能需要 TRIPO_BASE=https://openapi.tripo3d.com/v3
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT_DIR = path.join(ROOT, 'art', 'generated', 'ai3d');
const BASE = (process.env.TRIPO_BASE || 'https://openapi.tripo3d.ai/v3').replace(/\/$/, '');
const MODEL = process.env.TRIPO_MODEL || 'v3.1-20260211';

function loadEnv() {
  const file = path.join(ROOT, '.env');
  if (!fs.existsSync(file)) return;
  const raw = fs.readFileSync(file, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    if (k && v && !process.env[k]) process.env[k] = v;
  }
}
function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
function has(name) { return process.argv.includes(`--${name}`); }
function key() {
  loadEnv();
  const k = (process.env.TRIPO_API_KEY || '').trim();
  if (!k) throw new Error('缺少 TRIPO_API_KEY，请写入 .env');
  return k;
}
async function api(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key()}`,
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!res.ok) {
    const msg = data && (data.message || data.raw) || res.statusText;
    throw new Error(`Tripo API ${res.status}: ${msg}`);
  }
  if (data && data.code && data.code !== 0) throw new Error(`Tripo API code ${data.code}: ${data.message || text}`);
  return data;
}
async function balance() {
  const r = await api('/account/balance', { method: 'GET' });
  return r.data || {};
}
async function createTask(prompt) {
  const r = await api('/generation/text-to-model', {
    method: 'POST',
    body: JSON.stringify({ prompt, model: MODEL })
  });
  const taskId = r.data && r.data.task_id;
  if (!taskId) throw new Error('没有返回 task_id');
  return taskId;
}
async function poll(taskId) {
  const started = Date.now();
  while (Date.now() - started < 5 * 60 * 1000) {
    const r = await api(`/tasks/${taskId}`, { method: 'GET' });
    const d = r.data || {};
    const pct = d.progress == null ? '?' : d.progress;
    console.log(`[tripo] ${d.status || 'unknown'} ${pct}%`);
    if (d.status === 'success') return d;
    if (d.status === 'failed' || d.status === 'cancelled') throw new Error(`任务失败：${d.status}`);
    await new Promise(res => setTimeout(res, 2500));
  }
  throw new Error('任务超时（5 分钟）');
}
async function download(url, name) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下载失败 ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const file = path.join(OUT_DIR, `${name}.glb`);
  fs.writeFileSync(file, buf);
  return file;
}
async function main() {
  const b = await balance();
  console.log(`[tripo] base=${BASE}`);
  console.log(`[tripo] balance=${b.balance} ${b.currency || ''} frozen=${b.frozen || 0}`);
  if (has('dry')) {
    if (Number(b.balance) <= 0) {
      console.error('[tripo] API 余额为 0，无法生成。请先充值 API 余额（不是网页版会员）。');
      process.exit(2);
    }
    console.log('[tripo] dry run OK');
    return;
  }
  if (Number(b.balance) <= 0) {
    console.error('[tripo] API 余额为 0，无法生成。请先充值 API 余额（不是网页版会员）。');
    process.exit(2);
  }
  const prompt = arg('prompt');
  const name = arg('name', 'model');
  if (!prompt) throw new Error('缺少 --prompt');
  console.log('[tripo] prompt=' + prompt.slice(0, 120));
  const id = await createTask(prompt);
  console.log('[tripo] task=' + id);
  const task = await poll(id);
  const url = task.output && (task.output.model_url || task.output.pbr_model || task.output.base_model);
  if (!url) throw new Error('任务成功但没有 model_url');
  const file = await download(url, name);
  console.log('[tripo] saved=' + file);
  fs.writeFileSync(path.join(OUT_DIR, `${name}.task.json`), JSON.stringify({ taskId: id, prompt, model: MODEL, output: task.output }, null, 2));
}
main().catch(err => {
  console.error('[tripo] ERROR ' + err.message);
  process.exit(1);
});
