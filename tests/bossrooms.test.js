'use strict';

const assert = require('assert');
const b = require('../systems/bossrooms');

assert.strictEqual(b.ROOMS.length, 4);
assert.deepStrictEqual(b.SLOTS.map(s => s.key), ['weapon', 'armor', 'arms', 'feet']);

for (const room of b.ROOMS) {
  assert.strictEqual(Object.keys(room.items).length, 4);
  for (const slot of ['weapon', 'armor', 'arms', 'feet']) {
    const item = b.rollItem(room.id, slot, 'white', () => 0);
    assert.ok(item);
    assert.strictEqual(item.slot, slot);
    assert.strictEqual(item.quality, 'white');
    assert.ok(!('gold' in item.stats), '局内装备不能有打金效率');
  }
}

const orange = b.rollItem(1, 'weapon', 'orange', () => 0);
assert.strictEqual(orange.quality, 'orange');
assert.strictEqual(orange.affixes.length, 3);
assert.ok(orange.stats.attack >= 35 * 3.2);

const white = b.rollItem(1, 'weapon', 'white', () => 0);
assert.strictEqual(white.affixes.length, 1);

const q = b.rollQuality(() => 0.999);
assert.strictEqual(q.key, 'orange');
assert.strictEqual(b.publicRooms().length, 4);

console.log('BOSSROOMS_TESTS_OK', {
  rooms: b.ROOMS.length,
  qualities: b.QUALITIES.length,
  sample: orange
});
