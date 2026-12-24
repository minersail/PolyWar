import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, decode, encode, SIZE } from '../web/engine.js';
import { PRESETS } from '../web/presets.js';

function play(a, b) {
  const battle = new Battle(a, b);
  while (battle.winner === null) {
    battle.step();
    const alive = battle.units.filter(u => u.health > 0);
    assert.equal(new Set(alive.map(u => `${u.x},${u.y}`)).size, alive.length, 'two units share a spot');
    assert.ok(alive.every(u => u.x >= 0 && u.y >= 0 && u.x < SIZE && u.y < SIZE), 'a unit left the board');
  }
  return battle;
}

test('squads survive a round trip and bad links are refused', () => {
  assert.equal(encode(decode('012301230123')), '012301230123');
  for (const bad of ['', undefined, '0123', '012301230124', '0123012301231']) assert.equal(decode(bad), null);
});

test('an empty side loses, and two empty sides tie', () => {
  const empty = Array(12).fill(0), one = decode('100000000000');
  assert.equal(new Battle(one, empty).winner, 0);
  assert.equal(new Battle(empty, one).winner, 1);
  assert.equal(new Battle(empty, empty).winner, -1);
});

test('presets are valid and every pairing finishes with a winner', () => {
  for (const a of PRESETS) {
    const row = PRESETS.map(b => {
      const r = play(decode(a.units), decode(b.units));
      assert.notEqual(r.winner, -1, `${a.name} v ${b.name} tied`);
      return `${r.winner === 0 ? 'W' : 'L'}${r.turns}`;
    });
    console.log(a.name.padEnd(18), row.join(' '));
  }
});

test('random battles keep to the rules and finish', () => {
  let seed = 7, ties = 0, longest = 0;
  const rand = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 5000; i++) {
    const squad = () => Array.from({ length: 12 }, () => rand(4));
    const r = play(squad(), squad());
    if (r.winner === -1) ties++;
    longest = Math.max(longest, r.turns);
  }
  console.log({ ties, longest });
  assert.ok(ties < 100);
});
