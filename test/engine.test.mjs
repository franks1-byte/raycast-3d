import test from 'node:test';
import assert from 'node:assert';
import { castRay, createDefaultMap, moveWithCollision } from '../src/engine.js';

test('castRay hits east wall at expected distance', () => {
  const map = [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ];
  const hit = castRay(map, 1.5, 1.5, 1, 0);
  assert.equal(hit.hit, 1);
  assert.equal(hit.side, 0);
  assert.ok(Math.abs(hit.perpWallDist - 2.5) < 1e-6);
});

test('moveWithCollision slides along walls instead of entering them', () => {
  const map = createDefaultMap();
  const moved = moveWithCollision(map, 1.5, 1.5, -1.0, 0.5);
  assert.equal(moved.x, 1.5); // blocked on X
  assert.equal(moved.y, 2.0); // slid on Y
});
