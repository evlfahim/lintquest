import { describe, it, expect } from 'vitest';
import { createRunState } from '../src/core/run';
import { createEntry, addEntry, sortLeaderboard, leaderboardToJSON, leaderboardFromJSON, validateLeaderboard } from '../src/core/leaderboard';
import type { RunState } from '../src/core/types';

function finishedRun(status: 'won' | 'lost' = 'won', score = 100): RunState {
  const s = createRunState(42, 'normal');
  s.status = status;
  s.score = score;
  s.turns = 10;
  s.fixes = 5;
  s.player.bestCombo = 3;
  return s;
}

describe('leaderboard', () => {
  it('creates an entry from a finished run', () => {
    const e = createEntry(finishedRun('won', 250));
    expect(e.score).toBe(250);
    expect(e.status).toBe('won');
    expect(e.bestCombo).toBe(3);
  });
  it('rejects active runs', () => {
    expect(() => createEntry(createRunState(1, 'normal'))).toThrow();
  });
  it('sorts by score desc then turns asc', () => {
    const a = createEntry(finishedRun('won', 100));
    const b = createEntry(finishedRun('won', 200));
    b.turns = 20;
    const sorted = sortLeaderboard([a, b]);
    expect(sorted[0].score).toBe(200);
  });
  it('caps entries at max', () => {
    let lb: ReturnType<typeof createEntry>[] = [];
    for (let i = 0; i < 15; i++) lb = addEntry(lb, createEntry(finishedRun('won', i * 10)));
    expect(lb.length).toBe(10);
    expect(lb[0].score).toBe(140);
  });
  it('round-trips through JSON', () => {
    const lb = [createEntry(finishedRun('won', 100)), createEntry(finishedRun('lost', 50))];
    const parsed = leaderboardFromJSON(leaderboardToJSON(lb));
    expect(parsed).toHaveLength(2);
    expect(parsed[0].score).toBe(100);
  });
  it('validates entries', () => {
    expect(() => validateLeaderboard([{ score: 1 }])).toThrow();
    expect(() => validateLeaderboard([createEntry(finishedRun())])).not.toThrow();
  });
});
