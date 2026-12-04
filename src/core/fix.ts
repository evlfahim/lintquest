/**
 * Error-fixing mechanic — pure TypeScript, no DOM dependencies.
 * The player fixes errors by acting on an adjacent (or current-tile) error.
 * Fixing costs energy, builds combo, awards score, and opens the locked
 * door once every error on the player's side of the door is fixed.
 */
import type { CodeError, Grid, Position, RunState, StepEvent, StepResult } from './types';
import { getError, getTile } from './types';
import { healPlayer, HEAL_ON_FIX } from './health';
import { reachableUnfixedErrors } from './reach';
import { difficultyConfig } from './difficulty';

export const FIX_ENERGY_COST = 1;
export const FIX_BASE_SCORE = 10;

function cloneState(state: RunState): RunState {
  return {
    ...state,
    grid: {
      ...state.grid,
      tiles: state.grid.tiles.map((t) => ({ ...t })),
      errors: state.grid.errors.map((e) => ({ ...e, pos: { ...e.pos } })),
    },
    player: { ...state.player, pos: { ...state.player.pos } },
    clearedFiles: [...state.clearedFiles],
  };
}

function manhattan(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function isAdjacent(playerPos: Position, err: CodeError): boolean {
  return manhattan(playerPos, err.pos) <= 1;
}

/** Find the nearest unfixed error adjacent to the player. */
export function nearestFixableError(state: RunState): CodeError | null {
  let best: CodeError | null = null;
  let bestDist = Infinity;
  for (const err of state.grid.errors) {
    if (err.fixed) continue;
    const d = manhattan(state.player.pos, err.pos);
    if (d <= 1 && d < bestDist) {
      best = err;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Fix an error. The error must exist, be unfixed, and be adjacent to (or on)
 * the player's tile. Costs FIX_ENERGY_COST energy.
 */
export function fixError(state: RunState, errorId: string): StepResult {
  const next = cloneState(state);
  const events: StepEvent[] = [];
  const cfg = difficultyConfig(next.difficulty);
  const fixCost = cfg.fixEnergyCost;

  if (state.status !== 'active') return { state: next, events };

  const err = getError(next.grid, errorId);
  if (!err || err.fixed) return { state: next, events };

  if (!isAdjacent(next.player.pos, err)) {
    events.push({ type: 'blocked', reason: 'error', pos: { ...err.pos } });
    return { state: next, events };
  }

  if (next.player.energy < fixCost) {
    events.push({ type: 'blocked', reason: 'error', pos: { ...err.pos } });
    return { state: next, events };
  }

  next.player.energy -= fixCost;
  err.fixed = true;
  next.player.combo += 1;
  next.player.bestCombo = Math.max(next.player.bestCombo, next.player.combo);
  const gained = Math.round(FIX_BASE_SCORE * next.player.combo * cfg.scoreMultiplier);
  next.score += gained;
  next.fixes += 1;
  next.turns += 1;
  events.push({ type: 'fixed', errorId: err.id, combo: next.player.combo, score: gained });
  events.push(...healPlayer(next, HEAL_ON_FIX));

  // Locked door opens when every error on the player's side of the door is fixed.
  const allFixed = reachableUnfixedErrors(next).length === 0;
  if (allFixed) {
    for (let i = 0; i < next.grid.tiles.length; i++) {
      const t = next.grid.tiles[i];
      if (t.type === 'door-locked') {
        t.type = 'door';
        events.push({ type: 'door-opened', pos: { x: i % next.grid.width, y: Math.floor(i / next.grid.width) } });
      }
    }
  }

  return { state: next, events };
}

/** Fix the nearest adjacent unfixed error. */
export function fixNearest(state: RunState): StepResult {
  const err = nearestFixableError(state);
  if (!err) return { state: cloneState(state), events: [] };
  return fixError(state, err.id);
}

/** Whether the player can fix an error on the given tile (helper for UI). */
export function canFixAt(grid: Grid, pos: Position): boolean {
  const tile = getTile(grid, pos);
  if (!tile || !tile.errorId) return false;
  const err = getError(grid, tile.errorId);
  return !!err && !err.fixed;
}
