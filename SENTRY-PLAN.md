# LintQuest

> A browser roguelike where lint and type errors are the terrain: noisy code blocks your path, clean code opens doors, and your journey is measured by code health.

Task: LintQuest: browser roguelike where lint/type errors shape movement and clean code opens paths; better than generic roguelikes by making code health the mechanic #game #web _(idea from Jarvis)_

## Why it is better than what exists
- Generic roguelikes that treat code as decoration: here every error is a mechanic, not a badge
- Lint tools that only report problems: here errors physically shape the dungeon
- Type-checkers that stop at a red squiggle: here fixing types unlocks new rooms

## Features
- Grid-based roguelike with procedurally generated code-dungeons
- Errors as obstacles: lint warnings block movement, type errors are hazards, unused vars are traps
- Clean code opens paths: fixing a file's errors clears a corridor or unlocks a door
- Health/energy system tied to code health (clean files heal, messy files drain)
- Turn-based movement with keyboard and on-screen controls
- Score and combo system for consecutive clean fixes
- Multiple difficulty tiers (strict mode, loose mode)
- Save/load of run state and a leaderboard of best runs
- Core engine decoupled from rendering so it can be wrapped as a plugin

## Stack
TypeScript + Vite + vanilla DOM/canvas rendering, Node test runner (vitest) for core logic, no paid services

## Becoming a plugin
Keep the engine in a pure TypeScript module (grid, errors, movement, scoring) with no DOM imports; the browser app is a thin shell over it. Wrap it as a plugin by exporting the engine as an npm package or a VS Code/editor extension that imports the same core and renders errors as inline diagnostics or a sidebar quest log.

## Steps
- [x] 1. Scaffold project with npm and TypeScript, add vitest, and run a smoke test
- [x] 2. Define core types (Grid, Error, Player, RunState) in a pure module with no DOM dependencies
- [x] 3. Implement dungeon generation that places files, errors, and doors
- [x] 4. Implement movement rules: errors block or hazard-check, clean tiles are walkable
- [x] 5. Implement error-fixing mechanic: player actions clear errors and open paths
- [x] 6. Add health/energy and scoring systems with unit tests
- [x] 7. Build the browser shell: canvas/DOM renderer, keyboard and touch controls
- [x] 8. Add difficulty tiers and run-state save/load
- [x] 9. Wire the core engine behind a plugin-style API (init, step, fix, state)
- [x] 10. Add leaderboard/best-run persistence
- [x] 11. Polish UI: HUD, error tooltips, clean-code celebration feedback
- [x] 12. Write README with run instructions and plugin-wrapping guide
- [x] 13. Fix the door deadlock: only require errors on the player's side of the door (or make the door open when all reachable errors are fixed), and verify with a greedy-player win test across seeds
- [x] 14. Make engine.init() with no args preserve the engine's existing seed/difficulty instead of resetting to normal/random
- [x] 15. Align README with actual behavior: traps cost HP (not energy), healing happens on fix (not on clean tiles), and remove the stale temp-file test claim
- [x] 16. Make recordRun() idempotent (dedupe by seed/score/status) and make step() throw on unknown action types and load() wrap JSON.parse errors in friendly 'Invalid save: ...' messages
