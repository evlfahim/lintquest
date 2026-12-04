/** Run-state construction. */
import { generateDungeon } from './generate';
import type { Difficulty, RunState } from './types';

export const START_HP = 10;
export const START_ENERGY = 10;

/** Create a fresh RunState for the given seed/difficulty. */
export function createRunState(seed: number, difficulty: Difficulty = 'normal'): RunState {
  const grid = generateDungeon(seed, difficulty);
  const start = grid.tiles.find((t) => t.type === 'start');
  const idx = grid.tiles.indexOf(start!);
  const pos = { x: idx % grid.width, y: Math.floor(idx / grid.width) };
  return {
    grid,
    player: {
      pos,
      hp: START_HP,
      maxHp: START_HP,
      energy: START_ENERGY,
      maxEnergy: START_ENERGY,
      combo: 0,
      bestCombo: 0,
    },
    difficulty,
    status: 'active',
    turns: 0,
    score: 0,
    fixes: 0,
    clearedFiles: [],
    seed,
  };
}
