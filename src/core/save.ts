/**
 * Run-state save/load — pure TypeScript, no DOM dependencies.
 * Serializes RunState to/from JSON with validation.
 */
import type { Difficulty, RunState } from './types';
import { DIFFICULTIES } from './difficulty';

export const SAVE_VERSION = 1;

export interface SaveEnvelope {
  version: number;
  savedAt: string;
  state: RunState;
}

export function serializeRun(state: RunState, savedAt: string = new Date().toISOString()): string {
  const envelope: SaveEnvelope = { version: SAVE_VERSION, savedAt, state };
  return JSON.stringify(envelope);
}

export function deserializeRun(json: string): RunState {
  let parsed: SaveEnvelope | RunState;
  try {
    parsed = JSON.parse(json) as SaveEnvelope | RunState;
  } catch (err) {
    throw new Error(`Invalid save: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid save: not an object');
  const state = ('state' in parsed && parsed.state) ? parsed.state : parsed;
  validateRunState(state);
  return state;
}

export function validateRunState(state: unknown): asserts state is RunState {
  if (!state || typeof state !== 'object') throw new Error('Invalid save: not an object');
  const s = state as RunState;
  if (!s.grid || typeof s.grid !== 'object') throw new Error('Invalid save: missing grid');
  if (typeof s.grid.width !== 'number' || typeof s.grid.height !== 'number') throw new Error('Invalid save: bad grid size');
  if (!Array.isArray(s.grid.tiles) || s.grid.tiles.length !== s.grid.width * s.grid.height) throw new Error('Invalid save: bad tiles');
  if (!Array.isArray(s.grid.errors)) throw new Error('Invalid save: bad errors');
  if (!s.player || typeof s.player !== 'object') throw new Error('Invalid save: missing player');
  if (!s.player.pos || typeof s.player.pos.x !== 'number' || typeof s.player.pos.y !== 'number') throw new Error('Invalid save: bad player pos');
  if (typeof s.player.hp !== 'number' || typeof s.player.energy !== 'number') throw new Error('Invalid save: bad player stats');
  if (!DIFFICULTIES.includes(s.difficulty)) throw new Error('Invalid save: bad difficulty');
  if (s.status !== 'active' && s.status !== 'won' && s.status !== 'lost') throw new Error('Invalid save: bad status');
  if (typeof s.turns !== 'number' || typeof s.score !== 'number' || typeof s.fixes !== 'number') throw new Error('Invalid save: bad counters');
  if (!Array.isArray(s.clearedFiles)) throw new Error('Invalid save: bad clearedFiles');
  if (typeof s.seed !== 'number') throw new Error('Invalid save: bad seed');
}

/** Serialize a run to a plain object (for storage backends). */
export function runToJSON(state: RunState): SaveEnvelope {
  return { version: SAVE_VERSION, savedAt: new Date().toISOString(), state };
}

/** Parse a plain object back into a RunState. */
export function runFromJSON(obj: unknown): RunState {
  if (typeof obj === 'string') {
    try {
      obj = JSON.parse(obj);
    } catch (err) {
      throw new Error(`Invalid save: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  const envelope = obj as SaveEnvelope;
  const state = envelope && envelope.state ? envelope.state : (obj as RunState);
  validateRunState(state);
  return state;
}

export type { Difficulty };
