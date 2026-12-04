/**
 * Dungeon generation — pure TypeScript, no DOM dependencies.
 * Places rooms ("files"), corridors, errors, doors and the exit.
 */
import type { CodeError, Difficulty, Grid, Position, Tile, TileType } from './types';

/** Deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Room {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

const ERROR_MESSAGES: Record<CodeError['kind'], string[]> = {
  'lint-warning': ['Unused import', 'Missing semicolon', 'Trailing whitespace', 'Prefer const'],
  'type-error': ['Type mismatch', 'Implicit any', 'Null not handled', 'Wrong return type'],
  'unused-var': ['Unused variable', 'Dead code', 'Unused parameter'],
  todo: ['TODO: finish this', 'FIXME: needs review', 'HACK: temporary fix'],
};

const SEVERITY_BY_KIND: Record<CodeError['kind'], CodeError['severity']> = {
  'lint-warning': 'block',
  'type-error': 'hazard',
  'unused-var': 'trap',
  todo: 'info',
};

const KIND_POOL: CodeError['kind'][] = [
  'lint-warning',
  'lint-warning',
  'type-error',
  'type-error',
  'unused-var',
  'todo',
];

const GRID_SIZES: Record<Difficulty, { w: number; h: number; rooms: number; errors: number }> = {
  strict: { w: 30, h: 20, rooms: 7, errors: 16 },
  normal: { w: 26, h: 17, rooms: 6, errors: 11 },
  loose: { w: 22, h: 14, rooms: 5, errors: 7 },
};

function rectsOverlap(a: Room, b: Room, pad: number): boolean {
  return (
    a.x - pad < b.x + b.w &&
    a.x + a.w + pad > b.x &&
    a.y - pad < b.y + b.h &&
    a.y + a.h + pad > b.y
  );
}

function carveCorridor(tiles: Tile[], width: number, from: Position, to: Position): void {
  let { x, y } = from;
  // Horizontal first, then vertical (L-shaped).
  while (x !== to.x) {
    const t = tiles[y * width + x];
    if (t.type === 'wall') t.type = 'floor';
    x += Math.sign(to.x - x);
  }
  while (y !== to.y) {
    const t = tiles[y * width + x];
    if (t.type === 'wall') t.type = 'floor';
    y += Math.sign(to.y - y);
  }
}

/** Generate a dungeon for the given seed and difficulty. Deterministic. */
export function generateDungeon(seed: number, difficulty: Difficulty = 'normal'): Grid {
  const rng = mulberry32(seed);
  const cfg = GRID_SIZES[difficulty];
  const width = cfg.w;
  const height = cfg.h;

  const tiles: Tile[] = [];
  for (let i = 0; i < width * height; i++) tiles.push({ type: 'wall', errorId: null });

  // Place rooms.
  const rooms: Room[] = [];
  let attempts = 0;
  while (rooms.length < cfg.rooms && attempts < 200) {
    attempts++;
    const w = 3 + Math.floor(rng() * 4); // 3-6
    const h = 3 + Math.floor(rng() * 3); // 3-5
    const x = 1 + Math.floor(rng() * (width - w - 2));
    const y = 1 + Math.floor(rng() * (height - h - 2));
    const room: Room = { x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) };
    if (rooms.some((r) => rectsOverlap(room, r, 1))) continue;
    rooms.push(room);
  }

  // Carve rooms.
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        tiles[y * width + x].type = 'floor';
      }
    }
  }

  // Connect rooms sequentially with corridors.
  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(tiles, width, { x: rooms[i - 1].cx, y: rooms[i - 1].cy }, { x: rooms[i].cx, y: rooms[i].cy });
  }

  // Start in first room, exit in last room.
  const start = { x: rooms[0].cx, y: rooms[0].cy };
  const exit = { x: rooms[rooms.length - 1].cx, y: rooms[rooms.length - 1].cy };
  tiles[start.y * width + start.x].type = 'start';
  tiles[exit.y * width + exit.x].type = 'exit';

  // Locked door: corridor tile nearest to the exit room center.
  const exitRoom = rooms[rooms.length - 1];
  let doorPos: Position | null = null;
  let bestDist = Infinity;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const t = tiles[y * width + x];
      if (t.type !== 'floor') continue;
      const inExitRoom = x >= exitRoom.x && x < exitRoom.x + exitRoom.w && y >= exitRoom.y && y < exitRoom.y + exitRoom.h;
      if (inExitRoom) continue;
      const d = Math.abs(x - exitRoom.cx) + Math.abs(y - exitRoom.cy);
      if (d < bestDist) {
        bestDist = d;
        doorPos = { x, y };
      }
    }
  }
  if (doorPos) tiles[doorPos.y * width + doorPos.x].type = 'door-locked';

  // Place errors on floor tiles (not start/exit/door, not adjacent to start).
  const errors: CodeError[] = [];
  const occupied = new Set<number>([start.y * width + start.x, exit.y * width + exit.x]);
  if (doorPos) occupied.add(doorPos.y * width + doorPos.x);
  const candidates: number[] = [];
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (t.type !== 'floor') continue;
    if (occupied.has(i)) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    if (Math.abs(x - start.x) + Math.abs(y - start.y) < 2) continue;
    candidates.push(i);
  }
  // Shuffle candidates with rng.
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const count = Math.min(cfg.errors, candidates.length);
  for (let i = 0; i < count; i++) {
    const idx = candidates[i];
    const x = idx % width;
    const y = Math.floor(idx / width);
    const kind = KIND_POOL[Math.floor(rng() * KIND_POOL.length)];
    const msgs = ERROR_MESSAGES[kind];
    const err: CodeError = {
      id: `err-${i}`,
      kind,
      severity: SEVERITY_BY_KIND[kind],
      message: msgs[Math.floor(rng() * msgs.length)],
      fixed: false,
      pos: { x, y },
    };
    errors.push(err);
    tiles[idx].errorId = err.id;
  }

  return { width, height, tiles, errors };
}

/** Convenience: list of floor tiles (for tests/UI). */
export function floorTiles(grid: Grid): Position[] {
  const out: Position[] = [];
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const t = grid.tiles[y * grid.width + x];
      if (t.type === 'floor' || t.type === 'start' || t.type === 'exit' || t.type === 'door-locked' || t.type === 'door') {
        out.push({ x, y });
      }
    }
  }
  return out;
}

export type { TileType };
