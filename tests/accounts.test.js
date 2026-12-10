'use strict';

const assert = require('assert');
const acc = require('../systems/accounts');

assert.strictEqual(acc.normalizeEmail(' TEST@Example.COM '), 'test@example.com');
assert.strictEqual(acc.normalizeEmail('bad'), null);
assert.strictEqual(acc.QUALITIES.length, 5);
assert.deepStrictEqual(Object.keys(acc.SLOTS), ['weapon', 'armor', 'arms', 'feet']);

const email = `test_${Date.now()}@local.test`;
const account = acc.getOrCreate(email);
assert.strictEqual(account.email, email);

const orange = acc.createGear(1, 'orange');
assert.strictEqual(orange.name, '镇国总兵虎符');
assert.strictEqual(orange.slot, 'weapon');
assert.strictEqual(orange.quality, 'orange');
assert.ok(orange.attack > 0 && orange.gold > 0);

acc.addGear(account, orange);
assert.strictEqual(account.equipped.includes(orange.id), true);
assert.strictEqual(acc.equippedBonuses(account).attack, orange.attack);

// 四槽位：同槽替换，不同槽最多 4 件
const armor = acc.createGear(1, 'blue', 'armor');
const arms = acc.createGear(1, 'green', 'arms');
const feet = acc.createGear(1, 'white', 'feet');
acc.addGear(account, armor);
acc.addGear(account, arms);
acc.addGear(account, feet);
assert.strictEqual(account.equipped.length, 4);

const betterWeapon = acc.createGear(1, 'orange', 'weapon');
acc.addGear(account, betterWeapon);
assert.strictEqual(account.equipped.length, 4, '同槽不能超过 4 件');
assert.strictEqual(acc.equip(account, betterWeapon.id), true);
assert.strictEqual(acc.publicAccount(account).slots.weapon.gear.id, betterWeapon.id);
assert.strictEqual(acc.equippedBonuses(account).attack, betterWeapon.attack + armor.attack + arms.attack + feet.attack);

console.log('ACCOUNTS_TESTS_OK', {
  email,
  slots: Object.keys(acc.publicAccount(account).slots),
  equipped: account.equipped.length,
  warehouse: account.warehouse.length,
  bonuses: acc.equippedBonuses(account)
});

