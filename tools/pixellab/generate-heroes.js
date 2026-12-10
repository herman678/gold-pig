'use strict';

/** Generate 4-color commanders + two bosses from existing concept refs. */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const env = Object.fromEntries(fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => {
  const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)];
}));
const KEY = env.PIXELLAB_API_KEY;
if (!KEY) { console.error('missing key'); process.exit(1); }

const uri = p => 'data:image/png;base64,' + fs.readFileSync(p).toString('base64');
const jobs = [
  {
    out: 'commander-teal-64.png', size: 64, input: 'art/generated/p0/_ming-commander-64-input.png',
    desc: '16-bit pixel art late Ming dynasty general, same armor and pose, dark teal #367D75 cape and helmet tassel, long dao saber, top-down 3/4 view, readable silhouette, transparent background, game sprite, no text'
  },
  {
    out: 'commander-gold-64.png', size: 64, input: 'art/generated/p0/_ming-commander-64-input.png',
    desc: '16-bit pixel art late Ming dynasty general, same armor and pose, muted ginger gold #BC8C38 cape and helmet tassel, long dao saber, top-down 3/4 view, readable silhouette, transparent background, game sprite, no text'
  },
  {
    out: 'commander-indigo-64.png', size: 64, input: 'art/generated/p0/_ming-commander-64-input.png',
    desc: '16-bit pixel art late Ming dynasty general, same armor and pose, muted indigo #595E9C cape and helmet tassel, long dao saber, top-down 3/4 view, readable silhouette, transparent background, game sprite, no text'
  },
  {
    out: 'boss-guard-96.png', size: 96, input: 'art/generated/p0/_commander-96-input.png',
    desc: '16-bit pixel art Qing frontier general boss, square heavy grey-blue armor, battered horned helmet, cold iron guandao polearm, narrow guards behind, top-down 3/4 view, imposing silhouette, muted ink-wash palette, transparent background, game boss sprite, no text'
  },
  {
    out: 'boss-prince-128.png', size: 128, input: 'art/generated/p0/_commander-128-input.png',
    desc: '16-bit pixel art Qing prince regent final boss, tall crested helmet, ash white long cape, ink-blue lacquered armor, antique gold clasps, command banner, top-down 3/4 view, huge imposing silhouette, muted ink-wash palette, transparent background, game boss sprite, no text'
  }
];

async function one(job) {
  const input = path.join(ROOT, job.input);
  const body = {
    description: job.desc,
    negative_description: 'blurry, photorealistic, anime, chibi, neon, western fantasy, text, watermark',
    image_size: { width: job.size, height: job.size },
    no_background: true, view: 'high top-down', direction: 'south', isometric: false,
    style_strength: 45, init_image_strength: 220,
    init_image: { type: 'base64', base64: uri(input) },
    style_image: { type: 'base64', base64: uri(input) }
  };
  const res = await fetch('https://api.pixellab.ai/v1/generate-image-bitforge', {
    method: 'POST', headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const text = await res.text();
  if (!res.ok) { console.error(job.out, res.status, text.slice(0, 500)); return false; }
  const json = JSON.parse(text);
  const out = path.join(ROOT, 'art/generated/p0', job.out);
  fs.writeFileSync(out, Buffer.from(String(json.image.base64).replace(/^data:image\/\w+;base64,/, ''), 'base64'));
  console.log('SAVED', job.out, JSON.stringify(json.usage || {}));
  return true;
}

(async () => {
  const only = process.argv.slice(2);
  for (const j of jobs.filter(x => !only.length || only.some(n => x.out.includes(n)))) await one(j);
})().catch(e => { console.error(e); process.exit(1); });
