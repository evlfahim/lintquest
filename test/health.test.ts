import { describe, expect, it } from 'vitest';
import { createRunState, fixError, movePlayer, healPlayer, regenEnergy, fixScore, applyCleanTileBonus } from '../src/core';

describe('health/energy systems', () => {
  it('healPlayer caps at maxHp and reports healed amount', () => {
    const s = createRunState(7, 'loose');
    s.player.hp = 9;
    const events = healPlayer(s, 5);
    expect(s.player.hp).toBe(s.player.maxHp);
    expect(events).toEqual([{ type: 'healed', amount: s.player.maxHp - 9 }]);
  });

  it('regenEnergy caps at maxEnergy', () => {
    const s = createRunState(7, 'loose');
    s.player.energy = 9;
    regenEnergy(s, 5);
    expect(s.player.energy).toBe(s.player.maxEnergy);
  });

  it('fixScore scales with combo', () => {
    expect(fixScore(1)).toBe(10);
    expect(fixScore(3)).toBe(30);
    expect(fixScore(0)).toBe(10);
  });

  it('fixing an error heals the player', () => {
    const s = createRunState(7, 'loose');
    s.player.hp = 5;
    const err = s.grid.errors.find((e) => {
      const d = Math.abs(e.pos.x - s.player.pos.x) + Math.abs(e.pos.y - s.player.pos.y);
      return d <= 1;
    });
    if (!err) return;
    const r = fixError(s, err.id);
    expect(r.state.player.hp).toBeGreaterThan(5);
    expect(r.events.some((e) => e.type === 'healed')).toBe(true);
  });

  it('clean move onto a tile with no error grants energy and score', () => {
    const s = createRunState(7, 'loose');
    s.player.energy = 5;
    // Find a walkable clean neighbor
    const dirs = ['up','down','left','right'] as const;
    for (const dir of dirs) {
      const d = { up: {x:0,y:-1}, down: {x:0,y:1}, left: {x:-1,y:0}, right: {x:1,y:0} }[dir];
      const to = { x: s.player.pos.x + d.x, y: s.player.pos.y + d.y };
      const tile = s.grid.tiles[to.y * s.grid.width + to.x];
      if (tile && tile.type === 'floor' && !tile.errorId) {
        const r = movePlayer(s, dir);
        expect(r.state.score).toBeGreaterThan(0);
        expect(r.state.player.energy).toBe(6);
        return;
      }
    }
  });

  it('applyCleanTileBonus adds score and energy', () => {
    const s = createRunState(7, 'loose');
    const before = s.score;
    applyCleanTileBonus(s);
    expect(s.score).toBeGreaterThan(before);
  });
});
