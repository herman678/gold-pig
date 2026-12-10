'use strict';

/**
 * PixelLab Bitforge 测试：把概念图转成游戏用像素图。
 * 用法：
 *   node tools/pixellab/generate-bitforge.js
 *   node tools/pixellab/generate-bitforge.js <输入图> <输出图> [尺寸]
 *
 * 需要项目根目录 .env 里的 PIXELLAB_API_KEY。
 * 不打印 API Key。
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
if (!KEY) { console.error('missing PIXELLAB_API_KEY in .env'); process.exit(1); }

const input = process.argv[2] || path.join(ROOT, 'docs/art/p0/ming-commander.png');
const output = process.argv[3] || path.join(ROOT, 'art/generated/p0/ming-commander-64.png');
const size = Number(process.argv[4] || 64);

function dataUri(file) {
  return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64');
}

async function main() {
  const body = {
    description: '16-bit pixel art late Ming dynasty general, lamellar armor, ochre red cape and helmet tassel, long dao saber, top-down 3/4 view, clean readable silhouette, muted ink-wash palette, transparent background, game sprite, no text',
    negative_description: 'blurry, photorealistic, anime, chibi, neon, western fantasy, text, watermark',
    image_size: { width: size, height: size },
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
  if (!res.ok) { console.error('API_ERROR', res.status, text.slice(0, 800)); process.exit(1); }
  const json = JSON.parse(text);
  const b64 = String(json.image.base64).replace(/^data:image\/\w+;base64,/, '');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, Buffer.from(b64, 'base64'));
  console.log('SAVED', output, 'usage=', JSON.stringify(json.usage || {}));
}

main().catch(e => { console.error(e); process.exit(1); });
