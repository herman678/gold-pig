'use strict';

const assert = require('assert');
const acc = require('../systems/accounts');

assert.strictEqual(acc.normalizeEmail(' TEST@Example.COM '), 'test@example.com');
assert.strictEqual(acc.normalizeEmail('bad'), null);
assert.strictEqual(acc.QUALITIES.length, 5);

const email = `test_${Date.now()}@local.test`;
const account = acc.getOrCreate(email);
assert.strictEqual(account.email, email);

const orange = acc.createGear(1, 'orange');
assert.strictEqual(orange.name, '镇关将军印');
assert.strictEqual(orange.quality, 'orange');
assert.ok(orange.attack > 0 && orange.gold > 0);

acc.addGear(account, orange);
assert.strictEqual(account.equipped.includes(orange.id), true);
assert.deepStrictEqual(acc.equippedBonuses(account).attack, orange.attack);
assert.strictEqual(acc.equippedBonuses(account).gold, orange.gold);

// 最多 3 件
for (let i = 0; i < 4; i++) acc.addGear(account, acc.createGear(1, 'white'));
assert.strictEqual(account.equipped.length, 3);
assert.ok(account.warehouse.length >= 5);

console.log('ACCOUNTS_TESTS_OK', {
  email,
  equipped: account.equipped.length,
  warehouse: account.warehouse.length,
  bonuses: acc.equippedBonuses(account)
});
