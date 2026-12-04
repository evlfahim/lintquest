/**
 * Difficulty tiers — pure TypeScript, no DOM dependencies.
 * strict: harder dungeon, less HP/energy, higher damage, bigger score multiplier.
 * loose: easier, more HP/energy, lower damage, smaller score multiplier.
 */
import type { Difficulty } from './types';

export interface DifficultyConfig {
  hp: number;
  energy: number;
  hazardDamage: number;
  trapDamage: number;
  fixEnergyCost: number;
  /** Multiplier applied to score gains. */
  scoreMultiplier: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  strict: { hp: 8, energy: 8, hazardDamage: 3, trapDamage: 2, fixEnergyCost: 2, scoreMultiplier: 1.5 },
  normal: { hp: 10, energy: 10, hazardDamage: 2, trapDamage: 1, fixEnergyCost: 1, scoreMultiplier: 1 },
  loose: { hp: 14, energy: 14, hazardDamage: 1, trapDamage: 1, fixEnergyCost: 1, scoreMultiplier: 0.75 },
};

export function difficultyConfig(difficulty: Difficulty): DifficultyConfig {
  return DIFFICULTY_CONFIG[difficulty] ?? DIFFICULTY_CONFIG.normal;
}

export const DIFFICULTIES: Difficulty[] = ['strict', 'normal', 'loose'];
