# Changelog

## 0.1.0

Initial release.

- Grid-based roguelike with procedurally generated code-dungeons
- Errors as terrain: lint warnings block movement, type errors are hazards, unused vars are traps
- Error-fixing mechanic: fixing errors clears corridors and unlocks doors; fixing heals (+1 HP)
- Health/energy system tied to code health
- Turn-based movement with keyboard and on-screen controls
- Score and combo system for consecutive clean fixes
- Difficulty tiers: strict, normal, loose
- Save/load of run state and a local best-runs leaderboard
- Pure TypeScript core engine (no DOM) with a plugin-style API: init, step, fix, state, save/load, leaderboard
- Vitest unit test suite for the core
