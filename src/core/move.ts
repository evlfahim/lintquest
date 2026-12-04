/**
 * Movement rules — pure TypeScript, no DOM dependencies.
 * Errors shape movement: lint-warnings block, type-errors are hazards,
 * unused-vars are traps, todos are informational. Clean tiles are walkable.
 */
import type { CodeError, Grid, Position, RunState, StepEvent, StepResult, Tile } from './types';
import { getError, getTile, inBounds } from './types';
import { applyCleanTileBonus, SCORE_PER_CLEAN_MOVE } from './health';
import { difficultyConfig } from './difficulty';

export const HAZARD_DAMAGE = 2;
export const TRAP_DAMAGE = 1;

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;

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

function errorAt(grid: Grid, pos: Position): CodeError | null {
  const tile = getTile(grid, pos);
  if (!tile || !tile.errorId) return null;
  const err = getError(grid, tile.errorId);
  if (!err || err.fixed) return null;
  return err;
}

/**
 * Attempt to move the player one tile in `dir`.
 * Returns a new RunState plus events describing what happened.
 */
export function movePlayer(state: RunState, dir: keyof typeof DIRS): StepResult {
  const next = cloneState(state);
  const events: StepEvent[] = [];
  const cfg = difficultyConfig(next.difficulty);
  const hazardDamage = cfg.hazardDamage;
  const trapDamage = cfg.trapDamage;
  const d = DIRS[dir];
  const from = { ...next.player.pos };
  const to = { x: from.x + d.x, y: from.y + d.y };

  if (state.status !== 'active') {
    return { state: next, events: [] };
  }

  if (!inBounds(next.grid, to)) {
    events.push({ type: 'blocked', reason: 'wall', pos: to });
    return { state: next, events };
  }

  const tile = getTile(next.grid, to) as Tile;

  if (tile.type === 'wall') {
    events.push({ type: 'blocked', reason: 'wall', pos: to });
    return { state: next, events };
  }

  if (tile.type === 'door-locked') {
    events.push({ type: 'blocked', reason: 'locked-door', pos: to });
    return { state: next, events };
  }

  const err = errorAt(next.grid, to);

  // Blocking error (lint-warning): cannot enter the tile.
  if (err && err.severity === 'block') {
    events.push({ type: 'blocked', reason: 'error', pos: to });
    return { state: next, events };
  }

  // Walkable: move the player.
  next.player.pos = to;
  next.turns += 1;
  events.push({ type: 'move', from, to: { ...to } });

  // Hazard / trap damage.
  if (err && err.severity === 'hazard') {
    next.player.hp = Math.max(0, next.player.hp - hazardDamage);
    next.player.combo = 0;
    events.push({ type: 'hazard', errorId: err.id, damage: hazardDamage });
  } else if (err && err.severity === 'trap') {
    next.player.hp = Math.max(0, next.player.hp - trapDamage);
    next.player.combo = 0;
    events.push({ type: 'trap', errorId: err.id, damage: trapDamage });
  }

  // Clean-tile bonus: no unfixed error on the tile we landed on.
  if (!err) {
    events.push(...applyCleanTileBonus(next));
    // Scale the bonus by difficulty (clean-move score is the only score
    // added here, so adjust the delta rather than the total).
    const bonus = Math.round(SCORE_PER_CLEAN_MOVE * cfg.scoreMultiplier);
    next.score = next.score - SCORE_PER_CLEAN_MOVE + bonus;
  }

  // Reaching the exit wins the run.
  if (tile.type === 'exit') {
    next.status = 'won';
    events.push({ type: 'won' });
  }

  // Death check.
  if (next.player.hp <= 0 && next.status === 'active') {
    next.status = 'lost';
    events.push({ type: 'lost' });
  }

  return { state: next, events };
}

/** Wait a turn (no movement). */
export function waitTurn(state: RunState): StepResult {
  const next = cloneState(state);
  if (state.status !== 'active') return { state: next, events: [] };
  next.turns += 1;
  return { state: next, events: [] };
}
