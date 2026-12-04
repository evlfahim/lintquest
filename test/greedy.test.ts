import { describe, it, expect } from 'vitest';
import { createEngine } from '../src/core/engine';
import { reachableUnfixedErrors } from '../src/core/reach';
import type { RunState, Position } from '../src/core/types';

function bfsPath(state: RunState, target: Position): Position[] | null {
  const grid = state.grid;
  const start = state.player.pos;
  const key = (p: Position) => p.y * grid.width + p.x;
  const prev = new Map<number, number>();
  const seen = new Set<number>([key(start)]);
  const queue: Position[] = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.x === target.x && cur.y === target.y) {
      const path: Position[] = [];
      let k = key(cur);
      while (k !== key(start)) {
        path.unshift({ x: k % grid.width, y: Math.floor(k / grid.width) });
        k = prev.get(k)!;
      }
      return path;
    }
    for (const d of [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]) {
      const next = { x: cur.x + d.x, y: cur.y + d.y };
      if (next.x < 0 || next.y < 0 || next.x >= grid.width || next.y >= grid.height) continue;
      const k = key(next);
      if (seen.has(k)) continue;
      const tile = grid.tiles[k];
      if (tile.type === 'wall' || tile.type === 'door-locked') continue;
      if (tile.errorId) {
        const err = grid.errors.find((e) => e.id === tile.errorId);
        if (err && !err.fixed && err.severity === 'block') continue;
      }
      seen.add(k); prev.set(k, key(cur)); queue.push(next);
    }
  }
  return null;
}

function greedyWin(seed: number, difficulty: 'strict' | 'normal' | 'loose'): { won: boolean; turns: number } {
  const engine = createEngine(seed, difficulty);
  let preferredTarget: Position | null = null;
  for (let i = 0; i < 2000; i++) {
    const s = engine.state();
    if (s.status !== 'active') return { won: s.status === 'won', turns: s.turns };
    const reach = reachableUnfixedErrors(s);
    const adj = reach.find((e) => Math.abs(e.pos.x - s.player.pos.x) + Math.abs(e.pos.y - s.player.pos.y) <= 1);
    if (adj) { engine.fix(adj.id); continue; }
    // Move toward nearest reachable unfixed error, else toward exit
    let target: Position | null = null;
    const preferred = preferredTarget && reach.find((e) => e.pos.x === preferredTarget!.x && e.pos.y === preferredTarget!.y);
    if (preferred) {
      target = preferred.pos;
    } else if (reach.length) {
      let best = Infinity;
      for (const e of reach) {
        const d = Math.abs(e.pos.x - s.player.pos.x) + Math.abs(e.pos.y - s.player.pos.y);
        if (d < best) { best = d; target = e.pos; }
      }
      preferredTarget = target;
    } else {
      preferredTarget = null;
      const exitIdx = s.grid.tiles.findIndex((t) => t.type === 'exit');
      target = { x: exitIdx % s.grid.width, y: Math.floor(exitIdx / s.grid.width) };
    }
    let path = target ? bfsPath(s, target) : null;
    if ((!path || path.length === 0) && target) {
      // Target tile may be a blocking error — path to an adjacent walkable tile
      for (const d of [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]) {
        const adj = { x: target.x + d.x, y: target.y + d.y };
        if (adj.x < 0 || adj.y < 0 || adj.x >= s.grid.width || adj.y >= s.grid.height) continue;
        const t = s.grid.tiles[adj.y * s.grid.width + adj.x];
        if (t.type === 'wall' || t.type === 'door-locked') continue;
        if (t.errorId) {
          const err = s.grid.errors.find((e) => e.id === t.errorId);
          if (err && !err.fixed && err.severity === 'block') continue;
        }
        const p = bfsPath(s, adj);
        if (p && p.length > 0) { path = p; break; }
      }
    }
    if (!path || path.length === 0) {
      const r = engine.fixNearest();
      if (r.events.length === 0) engine.step({ type: 'wait' });
      continue;
    }
    const next = path[0];
    const dir = next.x > s.player.pos.x ? 'right' : next.x < s.player.pos.x ? 'left' : next.y > s.player.pos.y ? 'down' : 'up';
    engine.step({ type: 'move', dir });
  }
  const s = engine.state();
  return { won: s.status === 'won', turns: s.turns };
}

describe('greedy player wins across seeds', () => {
  for (const difficulty of ['strict', 'normal', 'loose'] as const) {
    for (let seed = 1; seed <= 10; seed++) {
      it(`seed ${seed} ${difficulty}`, () => {
        const { won } = greedyWin(seed, difficulty);
        expect(won).toBe(true);
      });
    }
  }
});
