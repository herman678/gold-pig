'use strict';

const assert = require('assert');
const config = require('../config/game-config.json');
const examBosses = require('../config/exam-bosses.json').examBosses;
const levels = require('../systems/levels');

assert.deepStrictEqual(examBosses.map(b => b.hp), [1200, 9500, 61000, 408000]);
assert.deepStrictEqual(examBosses.map(b => b.atk), [12, 60, 266, 1050]);
assert.deepStrictEqual(examBosses.map(b => b.attackInterval), [1.5, 1.4, 1.2, 1.0]);
assert.strictEqual(levels.RANKS[0].exam.hp, 1200);
assert.strictEqual(levels.RANKS[0].exam.damage, 12);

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
