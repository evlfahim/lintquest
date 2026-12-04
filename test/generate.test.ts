import { describe, it, expect } from 'vitest';
import { generateDungeon, floorTiles, mulberry32 } from '../src/core/generate';
import { getTile, inBounds } from '../src/core/types';

describe('generateDungeon', () => {
  it('is deterministic for a seed', () => {
    const a = generateDungeon(42, 'normal');
    const b = generateDungeon(42, 'normal');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('produces different dungeons for different seeds', () => {
    const a = generateDungeon(1, 'normal');
    const b = generateDungeon(2, 'normal');
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('has start, exit, and a locked door', () => {
    const g = generateDungeon(7, 'normal');
    const types = g.tiles.map((t) => t.type);
    expect(types.filter((t) => t === 'start')).toHaveLength(1);
    expect(types.filter((t) => t === 'exit')).toHaveLength(1);
    expect(types.filter((t) => t === 'door-locked')).toHaveLength(1);
  });

  it('places errors on floor tiles with valid positions', () => {
    const g = generateDungeon(7, 'strict');
    expect(g.errors.length).toBeGreaterThan(0);
    for (const e of g.errors) {
      expect(inBounds(g, e.pos)).toBe(true);
      const t = getTile(g, e.pos);
      expect(t?.errorId).toBe(e.id);
      expect(t?.type).toBe('floor');
      expect(e.fixed).toBe(false);
    }
  });

  it('is fully connected (BFS from start reaches exit)', () => {
    const g = generateDungeon(99, 'normal');
    const start = g.tiles.findIndex((t) => t.type === 'start');
    const exit = g.tiles.findIndex((t) => t.type === 'exit');
    const sx = start % g.width, sy = Math.floor(start / g.width);
    const seen = new Set([start]);
    const q = [{ x: sx, y: sy }];
    while (q.length) {
      const p = q.shift()!;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]] as const) {
        const nx = p.x + dx, ny = p.y + dy;
        if (!inBounds(g, { x: nx, y: ny })) continue;
        const idx = ny * g.width + nx;
        if (seen.has(idx)) continue;
        const t = g.tiles[idx];
        if (t.type === 'wall') continue;
        seen.add(idx);
        q.push({ x: nx, y: ny });
      }
    }
    expect(seen.has(exit)).toBe(true);
  });

  it('scales error count with difficulty', () => {
    const strict = generateDungeon(5, 'strict');
    const loose = generateDungeon(5, 'loose');
    expect(strict.errors.length).toBeGreaterThan(loose.errors.length);
  });

  it('mulberry32 is deterministic', () => {
    const r1 = mulberry32(123);
    const r2 = mulberry32(123);
    for (let i = 0; i < 10; i++) expect(r1()).toBe(r2());
  });

  it('floorTiles only returns walkable tiles', () => {
    const g = generateDungeon(3, 'normal');
    for (const p of floorTiles(g)) {
      const t = getTile(g, p)!;
      expect(t.type).not.toBe('wall');
    }
  });
});
