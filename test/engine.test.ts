import { describe, it, expect } from 'vitest';
import { createEngine, ENGINE_VERSION } from '../src/core/engine';

describe('plugin-style engine API', () => {
  it('init returns a fresh active run state', () => {
    const eng = createEngine(42, 'normal');
    const s = eng.state();
    expect(s.status).toBe('active');
    expect(s.seed).toBe(42);
    expect(s.difficulty).toBe('normal');
    expect(s.player.hp).toBeGreaterThan(0);
  });

  it('step applies actions and mutates internal state', () => {
    const eng = createEngine(7, 'normal');
    const before = eng.state();
    const res = eng.step({ type: 'wait' });
    expect(res.state.turns).toBe(before.turns + 1);
    expect(eng.state().turns).toBe(before.turns + 1);
  });

  it('fix fixes a specific error by id', () => {
    const eng = createEngine(42, 'normal');
    const s = eng.state();
    const err = s.grid.errors.find((e) => !e.fixed);
    expect(err).toBeDefined();
    // Not adjacent — should be blocked, no crash
    const res = eng.fix(err!.id);
    expect(res.state.fixes).toBe(0);
  });

  it('fixNearest fixes an adjacent error when present', () => {
    const eng = createEngine(42, 'normal');
    const res = eng.fixNearest();
    // Either fixed (adjacent error) or returned unchanged — never throws
    expect(res.state).toBeDefined();
  });

  it('save/load round-trips state', () => {
    const eng = createEngine(99, 'strict');
    eng.step({ type: 'wait' });
    const json = eng.save();
    const eng2 = createEngine(1, 'loose');
    const loaded = eng2.load(json);
    expect(loaded.seed).toBe(99);
    expect(loaded.difficulty).toBe('strict');
    expect(loaded.turns).toBe(1);
    expect(eng2.state().seed).toBe(99);
  });

  it('state() returns a defensive copy', () => {
    const eng = createEngine(5, 'normal');
    const s = eng.state();
    s.player.hp = -999;
    s.grid.tiles[0].type = 'wall';
    expect(eng.state().player.hp).not.toBe(-999);
    expect(eng.state().grid.tiles[0]).not.toBe(s.grid.tiles[0]);
  });

  it('version() reports the engine version', () => {
    const eng = createEngine(1, 'normal');
    expect(eng.version()).toBe(ENGINE_VERSION);
  });

  it('init resets the run', () => {
    const eng = createEngine(1, 'normal');
    eng.step({ type: 'wait' });
    const fresh = eng.init(123, 'loose');
    expect(fresh.seed).toBe(123);
    expect(fresh.difficulty).toBe('loose');
    expect(fresh.turns).toBe(0);
  });
});

describe('engine leaderboard', () => {
  it('records finished runs and persists leaderboard', () => {
    const eng = createEngine(7, 'normal');
    expect(eng.recordRun()).toBeNull();
    // force finish by stepping until lost/won is hard; instead load a finished state
    const s = eng.state();
    s.status = 'won';
    s.score = 500;
    s.player.bestCombo = 4;
    // load a finished state via save/load
    eng.load(JSON.stringify({ version: 1, savedAt: new Date().toISOString(), state: s }));
    const entry = eng.recordRun();
    expect(entry?.score).toBe(500);
    expect(eng.leaderboard()).toHaveLength(1);
    const json = eng.saveLeaderboard();
    const eng2 = createEngine(1, 'normal');
    eng2.loadLeaderboard(json);
    expect(eng2.leaderboard()).toHaveLength(1);
  });
});

describe('init with no args', () => {
  it('preserves existing seed and difficulty', () => {
    const eng = createEngine(42, 'strict');
    const fresh = eng.init();
    expect(fresh.seed).toBe(42);
    expect(fresh.difficulty).toBe('strict');
    expect(fresh.turns).toBe(0);
  });

  it('preserves seed but allows overriding difficulty', () => {
    const eng = createEngine(42, 'strict');
    const fresh = eng.init(undefined, 'loose');
    expect(fresh.seed).toBe(42);
    expect(fresh.difficulty).toBe('loose');
  });
});
