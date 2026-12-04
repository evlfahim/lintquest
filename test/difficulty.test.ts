import { describe, expect, it } from 'vitest';
import { createRunState, difficultyConfig, DIFFICULTIES } from '../src/core';

describe('difficulty tiers', () => {
  it('exposes strict/normal/loose configs', () => {
    expect(DIFFICULTIES).toEqual(['strict', 'normal', 'loose']);
    for (const d of DIFFICULTIES) {
      const cfg = difficultyConfig(d);
      expect(cfg.hp).toBeGreaterThan(0);
      expect(cfg.energy).toBeGreaterThan(0);
      expect(cfg.scoreMultiplier).toBeGreaterThan(0);
    }
  });

  it('strict is harder than loose', () => {
    const strict = difficultyConfig('strict');
    const loose = difficultyConfig('loose');
    expect(strict.hp).toBeLessThan(loose.hp);
    expect(strict.hazardDamage).toBeGreaterThan(loose.hazardDamage);
    expect(strict.scoreMultiplier).toBeGreaterThan(loose.scoreMultiplier);
  });

  it('createRunState applies difficulty-scaled HP/energy', () => {
    const strict = createRunState(1, 'strict');
    const loose = createRunState(1, 'loose');
    expect(strict.player.maxHp).toBe(difficultyConfig('strict').hp);
    expect(loose.player.maxHp).toBe(difficultyConfig('loose').hp);
    expect(strict.player.maxHp).toBeLessThan(loose.player.maxHp);
  });

  it('falls back to normal for unknown difficulty', () => {
    // @ts-expect-error intentionally invalid
    expect(difficultyConfig('bogus')).toEqual(difficultyConfig('normal'));
  });
});
