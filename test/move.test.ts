import { describe, expect, it } from 'vitest';
import { createRunState, generateDungeon, movePlayer, waitTurn } from '../src/core';
import type { RunState } from '../src/core';

function freshRun(seed = 1, difficulty: 'normal' | 'loose' | 'strict' = 'loose'): RunState {
  return createRunState(seed, difficulty);
}

describe('movePlayer', () => {
  it('moves onto a clean floor tile and increments turns', () => {
    const s = freshRun(7);
    // Find a walkable neighbor.
    const dirs = ['up', 'down', 'left', 'right'] as const;
    let moved = false;
    for (const d of dirs) {
      const r = movePlayer(s, d);
      if (r.events.some((e) => e.type === 'move')) {
        expect(r.state.turns).toBe(1);
        expect(r.state.player.pos).not.toEqual(s.player.pos);
        moved = true;
        break;
      }
    }
    expect(moved).toBe(true);
  });

  it('blocks on walls', () => {
    const s = freshRun(7);
    // Move into a wall repeatedly; eventually blocked event appears.
    let blocked = false;
    for (let i = 0; i < 30; i++) {
      const r = movePlayer(s, 'up');
      if (r.events.some((e) => e.type === 'blocked' && e.reason === 'wall')) { blocked = true; break; }
      s.player.pos = r.state.player.pos;
      s.turns = r.state.turns;
    }
    expect(blocked).toBe(true);
  });

  it('blocks on lint-warning (block severity)', () => {
    const grid = generateDungeon(3, 'strict');
    const err = grid.errors.find((e) => e.severity === 'block');
    if (!err) return; // no block error in this seed; skip
    const s = createRunState(3, 'strict');
    // Place player adjacent to the error.
    s.player.pos = { x: err.pos.x - 1, y: err.pos.y };
    const r = movePlayer(s, 'right');
    expect(r.events.some((e) => e.type === 'blocked' && e.reason === 'error')).toBe(true);
    expect(r.state.player.pos).toEqual(s.player.pos);
  });

  it('applies hazard damage on type-error tiles', () => {
    const grid = generateDungeon(3, 'strict');
    const err = grid.errors.find((e) => e.severity === 'hazard');
    if (!err) return;
    const s = createRunState(3, 'strict');
    s.player.pos = { x: err.pos.x - 1, y: err.pos.y };
    const hpBefore = s.player.hp;
    const r = movePlayer(s, 'right');
    expect(r.events.some((e) => e.type === 'hazard' && e.errorId === err.id)).toBe(true);
    expect(r.state.player.hp).toBe(hpBefore - 3); // strict hazard damage
  });

  it('applies trap damage on unused-var tiles', () => {
    const grid = generateDungeon(3, 'strict');
    const err = grid.errors.find((e) => e.severity === 'trap');
    if (!err) return;
    const s = createRunState(3, 'strict');
    s.player.pos = { x: err.pos.x - 1, y: err.pos.y };
    const hpBefore = s.player.hp;
    const r = movePlayer(s, 'right');
    expect(r.events.some((e) => e.type === 'trap' && e.errorId === err.id)).toBe(true);
    expect(r.state.player.hp).toBe(hpBefore - 2); // strict trap damage
  });

  it('does not mutate the input state', () => {
    const s = freshRun(11);
    const snapshot = JSON.stringify(s);
    movePlayer(s, 'down');
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('waitTurn increments turns without moving', () => {
    const s = freshRun(5);
    const r = waitTurn(s);
    expect(r.state.turns).toBe(1);
    expect(r.state.player.pos).toEqual(s.player.pos);
  });
});
