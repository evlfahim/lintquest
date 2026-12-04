import { describe, it, expect } from 'vitest';
import {
  tileIndex, inBounds, getTile, getError,
  type Grid, type RunState, type CodeError,
} from '../src/core';

const err: CodeError = {
  id: 'e1', kind: 'type-error', severity: 'hazard',
  message: 'Type "string" is not assignable to type "number"',
  fixed: false, pos: { x: 1, y: 1 },
};

const grid: Grid = {
  width: 3, height: 3,
  tiles: Array.from({ length: 9 }, () => ({ type: 'floor' as const, errorId: null })),
  errors: [err],
};
grid.tiles[tileIndex(grid, { x: 1, y: 1 })].errorId = 'e1';

describe('core types', () => {
  it('tileIndex is row-major', () => {
    expect(tileIndex(grid, { x: 0, y: 0 })).toBe(0);
    expect(tileIndex(grid, { x: 2, y: 1 })).toBe(5);
  });

  it('inBounds guards edges', () => {
    expect(inBounds(grid, { x: 0, y: 0 })).toBe(true);
    expect(inBounds(grid, { x: 3, y: 0 })).toBe(false);
    expect(inBounds(grid, { x: -1, y: 0 })).toBe(false);
  });

  it('getTile returns null out of bounds', () => {
    expect(getTile(grid, { x: 1, y: 1 })?.errorId).toBe('e1');
    expect(getTile(grid, { x: 9, y: 9 })).toBeNull();
  });

  it('getError finds by id', () => {
    expect(getError(grid, 'e1')?.kind).toBe('type-error');
    expect(getError(grid, 'nope')).toBeNull();
  });

  it('RunState is JSON-serializable', () => {
    const state: RunState = {
      grid,
      player: { pos: { x: 0, y: 0 }, hp: 10, maxHp: 10, energy: 5, maxEnergy: 5, combo: 0, bestCombo: 0 },
      difficulty: 'normal', status: 'active', turns: 0, score: 0, fixes: 0,
      clearedFiles: [], seed: 42,
    };
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});
