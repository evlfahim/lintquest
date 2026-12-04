/** Unified action dispatcher — pure TypeScript, no DOM dependencies. */
import type { PlayerAction, RunState, StepResult } from './types';
import { movePlayer, waitTurn } from './move';
import { fixNearest } from './fix';

export function step(state: RunState, action: PlayerAction): StepResult {
  switch (action.type) {
    case 'move':
      return movePlayer(state, action.dir);
    case 'wait':
      return waitTurn(state);
    case 'fix':
      return fixNearest(state);
    case 'fix-nearest':
      return fixNearest(state);
    default: {
      const t = (action as { type?: unknown })?.type;
      throw new Error(`Unknown action type: ${String(t)}`);
    }
  }
}
