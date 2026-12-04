/**
 * Health/energy and scoring systems — pure TypeScript, no DOM dependencies.
 * Clean code heals and restores energy; messy tiles drain.
 */
import type { RunState, StepEvent } from './types';

export const HEAL_ON_FIX = 1;
export const ENERGY_REGEN_ON_CLEAN_MOVE = 1;
export const SCORE_PER_CLEAN_MOVE = 2;
export const MAX_ENERGY_BONUS = 0; // reserved for future difficulty scaling

/** Heal the player by `amount`, capped at maxHp. Returns events. */
export function healPlayer(state: RunState, amount: number): StepEvent[] {
  const events: StepEvent[] = [];
  if (amount <= 0) return events;
  const before = state.player.hp;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + amount);
  const healed = state.player.hp - before;
  if (healed > 0) events.push({ type: 'healed', amount: healed });
  return events;
}

/** Restore energy by `amount`, capped at maxEnergy. */
export function regenEnergy(state: RunState, amount: number): void {
  if (amount <= 0) return;
  state.player.energy = Math.min(state.player.maxEnergy, state.player.energy + amount);
}

/**
 * Apply the clean-tile bonus after a successful move onto a tile with no
 * unfixed error: +energy, +score. Returns events.
 */
export function applyCleanTileBonus(state: RunState): StepEvent[] {
  const events: StepEvent[] = [];
  regenEnergy(state, ENERGY_REGEN_ON_CLEAN_MOVE);
  state.score += SCORE_PER_CLEAN_MOVE;
  return events;
}

/** Score for a clean fix (combo-scaled). Pure helper. */
export function fixScore(combo: number, base = 10): number {
  return base * Math.max(1, combo);
}
