import { describe, expect, it } from 'vitest';
import { createRunState, serializeRun, deserializeRun, validateRunState, runToJSON, runFromJSON } from '../src/core';

describe('save/load', () => {
  it('round-trips a run state through JSON', () => {
    const s = createRunState(42, 'normal');
    const json = serializeRun(s);
    const loaded = deserializeRun(json);
    expect(loaded).toEqual(s);
  });

  it('validates and rejects garbage', () => {
    expect(() => deserializeRun('not json')).toThrow();
    expect(() => deserializeRun('{"foo":1}')).toThrow();
    expect(() => validateRunState(null)).toThrow();
  });

  it('runToJSON/runFromJSON round-trip', () => {
    const s = createRunState(7, 'strict');
    const obj = runToJSON(s);
    expect(obj.version).toBe(1);
    expect(runFromJSON(obj)).toEqual(s);
  });

  it('accepts a bare RunState (no envelope)', () => {
    const s = createRunState(9, 'loose');
    const loaded = deserializeRun(JSON.stringify(s));
    expect(loaded.seed).toBe(9);
    expect(loaded.difficulty).toBe('loose');
  });
});
