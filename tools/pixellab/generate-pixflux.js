'use strict';

/**
 * PixelLab Pixflux text-to-pixel generator.
 * Usage:
 *   node tools/pixellab/generate-pixflux.js <out> <size> "<description>"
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

const out = process.argv[2];
const size = Number(process.argv[3] || 128);
const description = process.argv[4];
if (!out || !description) {
  console.error('usage: node tools/pixellab/generate-pixflux.js <out> <size> "<description>"');
  process.exit(1);
}

(async () => {
  const res = await fetch('https://api.pixellab.ai/v1/generate-image-pixflux', {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      description,
      negative_description: 'blurry, photorealistic, anime, chibi, neon, western fantasy, text, watermark',
      image_size: { width: size, height: size },
      no_background: true,
      view: 'high top-down',
      direction: 'south',
      isometric: false
    })
  });
  const text = await res.text();
  if (!res.ok) { console.error('API_ERROR', res.status, text.slice(0, 600)); process.exit(1); }
  const json = JSON.parse(text);
  const b64 = String(json.image.base64).replace(/^data:image\/\w+;base64,/, '');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  console.log('SAVED', out, 'usage=', JSON.stringify(json.usage || {}));
})().catch(e => { console.error(e); process.exit(1); });
