/**
 * Leaderboard — pure TypeScript, no DOM dependencies.
 * Best-run persistence: entries are created from finished runs and sorted.
 */
import type { Difficulty, RunState } from './types';

export const LEADERBOARD_VERSION = 1;
export const MAX_LEADERBOARD_ENTRIES = 10;

export interface LeaderboardEntry {
  score: number;
  turns: number;
  fixes: number;
  bestCombo: number;
  difficulty: Difficulty;
  seed: number;
  status: 'won' | 'lost';
  date: string;
}

/** Build a leaderboard entry from a finished run. */
export function createEntry(state: RunState, date: string = new Date().toISOString()): LeaderboardEntry {
  if (state.status !== 'won' && state.status !== 'lost') {
    throw new Error('Cannot record an active run');
  }
  return {
    score: state.score,
    turns: state.turns,
    fixes: state.fixes,
    bestCombo: state.player.bestCombo,
    difficulty: state.difficulty,
    seed: state.seed,
    status: state.status,
    date,
  };
}

/** Sort entries: score desc, then fewer turns, then higher bestCombo. */
export function sortLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) =>
    b.score - a.score || a.turns - b.turns || b.bestCombo - a.bestCombo
  );
}

/** Add an entry and keep the top MAX entries. Returns a new list. */
export function addEntry(entries: LeaderboardEntry[], entry: LeaderboardEntry, max: number = MAX_LEADERBOARD_ENTRIES): LeaderboardEntry[] {
  return sortLeaderboard([...entries, entry]).slice(0, max);
}

export function validateLeaderboard(data: unknown): asserts data is LeaderboardEntry[] {
  if (!Array.isArray(data)) throw new Error('Invalid leaderboard: not an array');
  for (const e of data) {
    if (!e || typeof e !== 'object') throw new Error('Invalid leaderboard entry');
    const x = e as LeaderboardEntry;
    if (typeof x.score !== 'number' || typeof x.turns !== 'number' || typeof x.fixes !== 'number') throw new Error('Invalid leaderboard entry');
    if (typeof x.bestCombo !== 'number' || typeof x.seed !== 'number') throw new Error('Invalid leaderboard entry');
    if (x.difficulty !== 'strict' && x.difficulty !== 'normal' && x.difficulty !== 'loose') throw new Error('Invalid leaderboard entry');
    if (x.status !== 'won' && x.status !== 'lost') throw new Error('Invalid leaderboard entry');
    if (typeof x.date !== 'string') throw new Error('Invalid leaderboard entry');
  }
}

export function leaderboardToJSON(entries: LeaderboardEntry[]): string {
  return JSON.stringify({ version: LEADERBOARD_VERSION, entries: sortLeaderboard(entries) });
}

export function leaderboardFromJSON(json: string): LeaderboardEntry[] {
  const parsed = JSON.parse(json) as { version?: number; entries?: unknown } | LeaderboardEntry[];
  const entries = Array.isArray(parsed) ? parsed : parsed?.entries;
  validateLeaderboard(entries);
  return sortLeaderboard(entries);
}
