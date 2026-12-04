# LintQuest

A browser roguelike where lint and type errors are the terrain: noisy code blocks your path, clean code opens doors, and your journey is measured by code health.

## Quick start

```bash
npm install
npm run dev        # dev server (Vite)
npm test           # vitest suite
npm run build      # typecheck + production build
npm run typecheck  # tsc --noEmit
```

Open the printed local URL (default http://localhost:5173).

## How to play

- Move with arrow keys / WASD, or the on-screen D-pad.
- **F** or the Fix button: fix the nearest adjacent error (costs energy).
- **Space**: wait a turn.
- Errors are terrain:
  - **Lint warnings** block movement — fix them to open the path.
  - **Type errors** are hazards — stepping on them costs HP.
  - **Unused vars** are traps — stepping on them costs energy.
- Fixing a file's errors clears corridors and unlocks doors. Reach the exit to win.
- Clean files heal; messy tiles drain. Score and combo grow with consecutive clean fixes.
- Difficulty tiers: **strict** (harder, more HP loss, higher score multiplier), **normal**, **loose**.
- Save/Load persists the run in localStorage; finished runs are recorded on a local best-runs leaderboard.

## Project layout

```
src/core/      Pure TypeScript engine — no DOM imports
  types.ts       Grid, Error, Player, RunState, Difficulty
  generate.ts    Procedural code-dungeon generation
  move.ts        Movement rules (blocked/hazard/trap)
  fix.ts         Error-fixing mechanic
  health.ts      HP/energy system
  scoring (in step.ts / fix.ts)  Score + combo
  difficulty.ts  strict/normal/loose configs
  save.ts        Run serialization + validation
  leaderboard.ts Best-run entries, sorting, JSON round-trip
  engine.ts      Plugin-style API: createEngine(seed?, difficulty?)
src/app/       Thin browser shell (canvas renderer, DOM HUD, controls)
test/          Vitest unit tests for the core
```

## Plugin-wrapping guide

The engine is a pure module with no DOM dependencies. Wrap it as a plugin by importing it and driving it through the engine API:

```ts
import { createEngine } from 'lintquest/core'; // or './src/core'

const engine = createEngine(/* seed */ 42, 'normal');
engine.init();

// Step the game
const result = engine.step({ type: 'move', dir: 'down' });

// Fix an error
engine.fix('err-3');
// or the nearest adjacent one
engine.fixNearest();

// Read state (defensive copies)
const state = engine.state();

// Persist
const json = engine.save();
engine.load(json);

// Leaderboard
engine.recordRun();
const best = engine.leaderboard();
engine.saveLeaderboard();
```

API surface (`LintQuestEngine`): `init(seed?, difficulty?)`, `step(action)`, `fix(errorId)`, `fixNearest()`, `state()`, `save()`, `load(json)`, `version()`, `recordRun()`, `leaderboard()`, `saveLeaderboard()`, `loadLeaderboard(json)`.

To ship as a plugin:

- **npm package**: publish `src/core` (or a built `dist/`) with `engine.ts` as the entry point; consumers import `createEngine`. Keep the core dependency-free.
- **VS Code / editor extension**: import the same core in the extension host and render errors as inline diagnostics or a sidebar quest log — e.g. map `state().grid.errors` to diagnostics, and use `fix()` when the user accepts a quick-fix. The engine never touches the DOM, so it runs in Node/Electron unchanged.

## Testing

`npm test` runs the vitest suite (core logic only; no DOM). Tests create temporary files in the OS temp folder and clean up after themselves.

## License

MIT
