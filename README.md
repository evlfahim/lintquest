# LintQuest

A browser roguelike where lint and type errors are the terrain: noisy code blocks your path, clean code opens doors, and your journey is measured by code health.

## Why LintQuest?

| Alternative | What it does | What LintQuest adds |
| --- | --- | --- |
| Generic roguelikes | Treat code as decoration | Every error is a mechanic — blockers, hazards, traps — not a badge |
| Lint tools | Report problems | Errors physically shape the dungeon; fixing them clears corridors and unlocks doors |
| Type-checkers | Stop at a red squiggle | Fixing types unlocks new rooms and heals you |

## Features

- Grid-based roguelike with procedurally generated code-dungeons
- Errors as terrain: **lint warnings** block movement, **type errors** are hazards, **unused vars** are traps
- Clean code opens paths: fixing a file's errors clears corridors and unlocks doors
- Health/energy system tied to code health: fixing an error heals (+1 HP); clean moves grant energy and score
- Turn-based movement with keyboard (arrows/WASD) and on-screen controls
- Score and combo system for consecutive clean fixes
- Difficulty tiers: **strict**, **normal**, **loose**
- Save/load of run state and a local best-runs leaderboard
- Core engine decoupled from rendering — pure TypeScript, no DOM imports

## Install and run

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
- Reach the exit to win.

## Project layout

```
src/core/      Pure TypeScript engine — no DOM imports
  types.ts       Grid, Error, Player, RunState, Difficulty
  generate.ts    Procedural code-dungeon generation
  move.ts        Movement rules (blocked/hazard/trap)
  fix.ts         Error-fixing mechanic
  health.ts      HP/energy system
  difficulty.ts  strict/normal/loose configs
  save.ts        Run serialization + validation
  leaderboard.ts Best-run entries, sorting, JSON round-trip
  engine.ts      Plugin-style API: createEngine(seed?, difficulty?)
src/app/       Thin browser shell (canvas renderer, DOM HUD, controls)
test/          Vitest unit tests for the core
```

## Plugin-wrapping guide

The engine is a pure module with no DOM dependencies. Wrap it by importing it and driving it through the engine API:

```ts
import { createEngine } from 'lintquest/core'; // or './src/core'

const engine = createEngine(/* seed */ 42, 'normal');
engine.init();

const result = engine.step({ type: 'move', dir: 'down' });
engine.fix('err-3');        // or engine.fixNearest()
const state = engine.state();
const json = engine.save();
engine.load(json);
engine.recordRun();
const best = engine.leaderboard();
```

API surface (`LintQuestEngine`): `init(seed?, difficulty?)`, `step(action)`, `fix(errorId)`, `fixNearest()`, `state()`, `save()`, `load(json)`, `version()`, `recordRun()`, `leaderboard()`, `saveLeaderboard()`, `loadLeaderboard(json)`.

To ship as a plugin:

- **npm package**: publish `src/core` (or a built `dist/`) with `engine.ts` as the entry point; consumers import `createEngine`. Keep the core dependency-free.
- **VS Code / editor extension**: import the same core in the extension host and render errors as inline diagnostics or a sidebar quest log — e.g. map `state().grid.errors` to diagnostics, and call `fix()` when the user accepts a quick-fix. The engine never touches the DOM, so it runs in Node/Electron unchanged.

## Testing

`npm test` runs the vitest suite (core logic only; no DOM).

## License

MIT
