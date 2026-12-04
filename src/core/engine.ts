/**
 * Plugin-style engine API — pure TypeScript, no DOM dependencies.
 * Wraps the core modules behind a single object: init, step, fix, state.
 * The browser app (and any plugin wrapper) consumes this surface only.
 */
import type { Difficulty, PlayerAction, RunState, StepResult } from './types';
import { createRunState } from './run';
import { step as stepRun } from './step';
import { fixError, fixNearest, nearestFixableError } from './fix';
import { serializeRun, deserializeRun } from './save';
import { createEntry, addEntry, leaderboardToJSON, leaderboardFromJSON, type LeaderboardEntry } from './leaderboard';

export const ENGINE_VERSION = '0.1.0';

export interface LintQuestEngine {
  /** Start a new run. Returns the fresh RunState. */
  init(seed?: number, difficulty?: Difficulty): RunState;
  /** Apply a player action to the current state. */
  step(action: PlayerAction): StepResult;
  /** Fix a specific error by id. */
  fix(errorId: string): StepResult;
  /** Fix the nearest adjacent unfixed error. */
  fixNearest(): StepResult;
  /** Current run state (read-only snapshot). */
  state(): RunState;
  /** Serialize current state to JSON. */
  save(): string;
  /** Restore a run from JSON. */
  load(json: string): RunState;
  /** Engine version string. */
  version(): string;
  /** Record the finished run on the leaderboard (no-op if still active). Returns entry or null. */
  recordRun(): LeaderboardEntry | null;
  /** Current leaderboard (sorted, top entries). */
  leaderboard(): LeaderboardEntry[];
  /** Serialize leaderboard to JSON. */
  saveLeaderboard(): string;
  /** Restore leaderboard from JSON. */
  loadLeaderboard(json: string): LeaderboardEntry[];
}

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

/** Create a plugin-style engine instance. */
export function createEngine(seed?: number, difficulty: Difficulty = 'normal'): LintQuestEngine {
  let current: RunState = createRunState(seed ?? Math.floor(Math.random() * 1e9), difficulty);
  let leaderboard: LeaderboardEntry[] = [];

  return {
    init(newSeed?: number, newDifficulty?: Difficulty): RunState {
      const seed = newSeed ?? current.seed;
      const difficulty = newDifficulty ?? current.difficulty;
      current = createRunState(seed, difficulty);
      return cloneState(current);
    },
    step(action: PlayerAction): StepResult {
      const result = stepRun(current, action);
      current = result.state;
      return { state: cloneState(result.state), events: [...result.events] };
    },
    fix(errorId: string): StepResult {
      const result = fixError(current, errorId);
      current = result.state;
      return { state: cloneState(result.state), events: [...result.events] };
    },
    fixNearest(): StepResult {
      const result = fixNearest(current);
      current = result.state;
      return { state: cloneState(result.state), events: [...result.events] };
    },
    state(): RunState {
      return cloneState(current);
    },
    save(): string {
      return serializeRun(current);
    },
    load(json: string): RunState {
      current = deserializeRun(json);
      return cloneState(current);
    },
    version(): string {
      return ENGINE_VERSION;
    },
    recordRun(): LeaderboardEntry | null {
      if (current.status !== 'won' && current.status !== 'lost') return null;
      const entry = createEntry(current);
      const existing = leaderboard.find(
        (e) => e.seed === entry.seed && e.score === entry.score && e.status === entry.status
      );
      if (existing) return { ...existing };
      leaderboard = addEntry(leaderboard, entry);
      return entry;
    },
    leaderboard(): LeaderboardEntry[] {
      return leaderboard.map((e) => ({ ...e }));
    },
    saveLeaderboard(): string {
      return leaderboardToJSON(leaderboard);
    },
    loadLeaderboard(json: string): LeaderboardEntry[] {
      leaderboard = leaderboardFromJSON(json);
      return leaderboard.map((e) => ({ ...e }));
    },
  };
}

export { nearestFixableError };
