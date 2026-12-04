import { describe, it, expect } from 'vitest';
import { ENGINE_VERSION } from '../src/core';

describe('smoke', () => {
  it('engine module loads', () => {
    expect(ENGINE_VERSION).toBe('0.1.0');
  });
});
