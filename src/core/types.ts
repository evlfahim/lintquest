/**
 * LintQuest core types — pure TypeScript, no DOM dependencies.
 * These are the shared vocabulary for the engine: grid, errors, player, run state.
 */

/** A tile coordinate on the grid. */
export interface Position {
  x: number;
  y: number;
}

/** Kinds of lint/type errors that shape the dungeon. */
export type ErrorKind = 'lint-warning' | 'type-error' | 'unused-var' | 'todo';

/** Severity of an error, used for hazard/blocking behavior. */
export type ErrorSeverity = 'block' | 'hazard' | 'trap' | 'info';

/** A single error placed on a tile. */
export interface CodeError {
  id: string;
  kind: ErrorKind;
  severity: ErrorSeverity;
  /** Human-readable message shown in tooltips. */
  message: string;
  /** True once the player has fixed it. */
  fixed: boolean;
  /** Position on the grid. */
  pos: Position;
}

/** Tile types in the dungeon. */
export type TileType =
  | 'floor'
  | 'wall'
  | 'door'
  | 'door-locked'
  | 'exit'
  | 'start';

export interface Tile {
  type: TileType;
  /** Index into Grid.errors, or null if no error on this tile. */
  errorId: string | null;
}

/** The dungeon grid. */
export interface Grid {
  width: number;
  height: number;
  tiles: Tile[]; // row-major, length = width * height
  errors: CodeError[];
}

export type Difficulty = 'strict' | 'normal' | 'loose';

/** Player state. */
export interface Player {
  pos: Position;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  /** Consecutive clean fixes without taking damage — drives combo. */
  combo: number;
  /** Best combo achieved this run. */
  bestCombo: number;
}

export type RunStatus = 'active' | 'won' | 'lost';

/** Full run state — serializable for save/load. */
export interface RunState {
  grid: Grid;
  player: Player;
  difficulty: Difficulty;
  status: RunStatus;
  turns: number;
  score: number;
  fixes: number;
  /** Files (corridors/rooms) cleared this run. */
  clearedFiles: string[];
  seed: number;
}

/** Result of a single player action. */
export interface StepResult {
  state: RunState;
  /** What happened, for UI feedback. */
  events: StepEvent[];
}

export type StepEvent =
  | { type: 'move'; from: Position; to: Position }
  | { type: 'blocked'; reason: 'wall' | 'locked-door' | 'error'; pos: Position }
  | { type: 'hazard'; errorId: string; damage: number }
  | { type: 'trap'; errorId: string; damage: number }
  | { type: 'fixed'; errorId: string; combo: number; score: number }
  | { type: 'door-opened'; pos: Position }
  | { type: 'healed'; amount: number }
  | { type: 'won' }
  | { type: 'lost' };

/** Plugin-style API surface (implemented in later steps). */
export interface LintQuestEngine {
  init(seed?: number, difficulty?: Difficulty): RunState;
  step(state: RunState, action: PlayerAction): StepResult;
  fix(state: RunState, errorId: string): StepResult;
  state(): RunState;
}

export type PlayerAction =
  | { type: 'move'; dir: 'up' | 'down' | 'left' | 'right' }
  | { type: 'wait' }
  | { type: 'fix' }
  | { type: 'fix-nearest' };

/** Helpers */
export function tileIndex(grid: Grid, pos: Position): number {
  return pos.y * grid.width + pos.x;
}

export function inBounds(grid: Grid, pos: Position): boolean {
  return pos.x >= 0 && pos.y >= 0 && pos.x < grid.width && pos.y < grid.height;
}

export function getTile(grid: Grid, pos: Position): Tile | null {
  if (!inBounds(grid, pos)) return null;
  return grid.tiles[tileIndex(grid, pos)];
}

export function getError(grid: Grid, id: string): CodeError | null {
  return grid.errors.find((e) => e.id === id) ?? null;
}
