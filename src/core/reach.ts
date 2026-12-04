/** Reachability helpers — pure TypeScript, no DOM dependencies. */
import type { Position, RunState } from './types';
import { getTile, inBounds } from './types';

/**
 * BFS from the player's position over walkable tiles (walls and the locked
 * door block; errors are walkable except blocking lint-warnings).
 * Returns the set of reachable tile indices.
 */
export function reachableTiles(state: RunState): Set<number> {
  const grid = state.grid;
  const start = state.player.pos;
  const seen = new Set<number>();
  const queue: Position[] = [start];
  seen.add(start.y * grid.width + start.x);
  while (queue.length) {
    const cur = queue.shift()!;
    for (const d of [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]) {
      const next = { x: cur.x + d.x, y: cur.y + d.y };
      if (!inBounds(grid, next)) continue;
      const idx = next.y * grid.width + next.x;
      if (seen.has(idx)) continue;
      const tile = getTile(grid, next);
      if (!tile) continue;
      if (tile.type === 'wall' || tile.type === 'door-locked') continue;
      // Blocking lint-warning errors block movement.
      if (tile.errorId) {
        const err = grid.errors.find((e) => e.id === tile.errorId);
        if (err && !err.fixed && err.severity === 'block') continue;
      }
      seen.add(idx);
      queue.push(next);
    }
  }
  return seen;
}

/**
 * Errors on the player's side of the door: errors whose tile is reachable
 * with the door locked, or adjacent to a reachable tile (so they can be
 * fixed from the player's side).
 */
export function reachableUnfixedErrors(state: RunState) {
  const grid = state.grid;
  const seen = reachableTiles(state);
  const adjacent = new Set<number>();
  for (const idx of seen) {
    const x = idx % grid.width;
    const y = Math.floor(idx / grid.width);
    for (const d of [{ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }]) {
      const nx = x + d.x;
      const ny = y + d.y;
      if (nx < 0 || ny < 0 || nx >= grid.width || ny >= grid.height) continue;
      adjacent.add(ny * grid.width + nx);
    }
  }
  return grid.errors.filter((e) => {
    if (e.fixed) return false;
    const idx = e.pos.y * grid.width + e.pos.x;
    return seen.has(idx) || adjacent.has(idx);
  });
}
