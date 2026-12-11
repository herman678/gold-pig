'use strict';

const assert = require('assert');
const config = require('../config/game-config.json');
const levels = require('../systems/levels');

assert.strictEqual(config.playerConfig.respawnSeconds, 5);
assert.strictEqual(config.playerConfig.maxLevel, 100);
assert.deepStrictEqual(config.expMobs.map(m => m.exp), [10, 40, 150]);
assert.deepStrictEqual(config.expMobs.map(m => m.gold), [15, 60, 250]);
assert.deepStrictEqual(config.expMobs.map(m => m.respawnSec), [0.8, 1.0, 1.2]);
assert.deepStrictEqual(config.expMobs.map(m => m.maxCount), [5, 5, 4]);
assert.deepStrictEqual(config.levelCaps.map(c => c.capLevel), [10, 30, 50, 80]);
assert.strictEqual(levels.levelCap({ level: 1, rank: 0 }), 10);
assert.strictEqual(levels.MAX_LEVEL, 100);

console.log('CONFIG_TESTS_OK');
