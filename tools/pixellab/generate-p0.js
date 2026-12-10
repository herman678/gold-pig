'use strict';

/**
 * PixelLab P0 batch converter.
 * Inputs are pre-resized to exact canvas sizes in art/generated/p0/_*-input.png.
 * Usage: node tools/pixellab/generate-p0.js [name...]
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const envPath = path.join(ROOT, '.env');
const env = fs.existsSync(envPath)
  ? Object.fromEntries(fs.readFileSync(envPath, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
      const i = line.indexOf('=');
      return [line.slice(0, i), line.slice(i + 1)];
    }))
  : {};
const KEY = process.env.PIXELLAB_API_KEY || env.PIXELLAB_API_KEY;
if (!KEY) { console.error('missing PIXELLAB_API_KEY'); process.exit(1); }

const ASSETS = [
  {
    name: 'ming-commander', size: 64,
    desc: '16-bit pixel art late Ming dynasty general, lamellar armor, ochre red cape and helmet tassel, long dao saber, top-down 3/4 view, clean readable silhouette, muted ink-wash palette, transparent background, game sprite, no text'
  },
  {
    name: 'jianzhou-scout', size: 64,
    desc: '16-bit pixel art Jianzhou scout foot soldier, narrow tall silhouette, cool grey blue light armor, conical helmet, pale shoulder cloth, small shield and short saber, top-down 3/4 view, muted ink-wash palette, transparent background, game sprite, no text'
  },
  {
    name: 'wooden-dummy', size: 64,
    desc: '16-bit pixel art wooden training dummy, narrow upright hewn timber post, crossbar arms, rope wrapped torso, faded straw target, squat square wood base, top-down 3/4 view, muted ochre and straw beige, transparent background, game object, no text'
  },
  {
    name: 'national-altar', size: 96,
    desc: '16-bit pixel art Ming guardian altar, low broad two-step stone plinth, squat stone guardian statue, small bronze incense burner, sparse ember gold and cinnabar accents, top-down 3/4 view, muted ink-wash palette, transparent background, game object, no text'
  }
];

function dataUri(file) {
  return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
}

async function one(asset) {
  const input = path.join(ROOT, 'art/generated/p0', `_${asset.name}-${asset.size}-input.png`);
  const output = path.join(ROOT, 'art/generated/p0', `${asset.name}-${asset.size}.png`);
  if (!fs.existsSync(input)) { console.error('missing input', input); return false; }
  const body = {
    description: asset.desc,
    negative_description: 'blurry, photorealistic, anime, chibi, neon, western fantasy, text, watermark',
    image_size: { width: asset.size, height: asset.size },
    no_background: true,
    view: 'high top-down',
    direction: 'south',
    isometric: false,
    style_strength: 45,
    init_image_strength: 240,
    init_image: { type: 'base64', base64: dataUri(input) },
    style_image: { type: 'base64', base64: dataUri(input) }
  };
  const res = await fetch('https://api.pixellab.ai/v1/generate-image-bitforge', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const text = await res.text();
  if (!res.ok) { console.error(asset.name, 'API_ERROR', res.status, text.slice(0, 500)); return false; }
  const json = JSON.parse(text);
  const b64 = String(json.image.base64).replace(/^data:image\/\w+;base64,/, '');
  fs.writeFileSync(output, Buffer.from(b64, 'base64'));
  console.log('SAVED', path.relative(ROOT, output), 'usage=', JSON.stringify(json.usage || {}));
  return true;
}

(async () => {
  const only = process.argv.slice(2);
  const list = only.length ? ASSETS.filter(a => only.includes(a.name)) : ASSETS;
  for (const a of list) await one(a);
})().catch(e => { console.error(e); process.exit(1); });
