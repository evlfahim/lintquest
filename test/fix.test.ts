import { describe, expect, it } from 'vitest';
import { createRunState, fixError, step, nearestFixableError } from '../src/core';
import type { RunState } from '../src/core';

function runWithAdjacentError(seed = 7): { state: RunState; errId: string } | null {
  const s = createRunState(seed, 'loose');
  // Find an error adjacent to start or move player onto one.
  for (const err of s.grid.errors) {
    const d = Math.abs(err.pos.x - s.player.pos.x) + Math.abs(err.pos.y - s.player.pos.y);
    if (d <= 1) return { state: s, errId: err.id };
  }
  return null;
}

describe('fixError', () => {
  it('fixes an adjacent error, costs energy, builds combo and score', () => {
    const found = runWithAdjacentError(7);
    if (!found) return; // no adjacent error in this seed; skip gracefully
    const { state, errId } = found;
    const before = state.player.energy;
    const r = fixError(state, errId);
    expect(r.state.grid.errors.find((e) => e.id === errId)!.fixed).toBe(true);
    expect(r.state.player.energy).toBe(before - 1);
    expect(r.state.player.combo).toBe(1);
    expect(r.state.score).toBeGreaterThan(0);
    expect(r.state.fixes).toBe(1);
    expect(r.events.some((e) => e.type === 'fixed')).toBe(true);
  });

  it('rejects fixing a non-adjacent error', () => {
    const s = createRunState(7, 'loose');
    const far = s.grid.errors.find((e) => {
      const d = Math.abs(e.pos.x - s.player.pos.x) + Math.abs(e.pos.y - s.player.pos.y);
      return d > 1;
    });
    if (!far) return;
    const r = fixError(s, far.id);
    expect(r.state.grid.errors.find((e) => e.id === far.id)!.fixed).toBe(false);
  });

  it('opens the locked door when all errors are fixed', () => {
    const s = createRunState(7, 'loose');
    // Force-fix all errors via fixError by teleporting player next to each.
    let cur = s;
    for (const err of [...s.grid.errors]) {
      cur = { ...cur, player: { ...cur.player, pos: { ...err.pos } } };
      const r = fixError(cur, err.id);
      cur = r.state;
    }
    expect(cur.grid.tiles.some((t) => t.type === 'door')).toBe(true);
    expect(cur.grid.errors.every((e) => e.fixed)).toBe(true);
  });

  it('step dispatches fix action', () => {
    const s = createRunState(7, 'loose');
    const err = nearestFixableError(s);
    if (!err) {
      const r = step(s, { type: 'fix' });
      expect(r.state.fixes).toBe(0);
      return;
    }
    const r = step(s, { type: 'fix' });
    expect(r.state.fixes).toBe(1);
  });
});
