/** Canvas renderer for LintQuest — DOM/canvas only, no engine logic. */
import type { CodeError, Grid, RunState } from '../core';
import { tileIndex } from '../core';

export const TILE_COLORS = {
  wall: '#1a1f2e',
  floor: '#2b3247',
  start: '#2f4a3a',
  exit: '#3a5a2f',
  door: '#8a6d3b',
  'door-locked': '#6b4a2f',
} as const;

export const ERROR_COLORS: Record<CodeError['kind'], string> = {
  'lint-warning': '#e0a030',
  'type-error': '#e05050',
  'unused-var': '#b070e0',
  todo: '#50a0e0',
};

export const ERROR_GLYPHS: Record<CodeError['kind'], string> = {
  'lint-warning': '!',
  'type-error': '✗',
  'unused-var': '?',
  todo: '…',
};

export function draw(canvas: HTMLCanvasElement, state: RunState, hover: { x: number; y: number } | null): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const grid = state.grid;
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth || 640;
  const cssH = canvas.clientHeight || 480;
  if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const tile = Math.floor(Math.min(cssW / grid.width, cssH / grid.height));
  const offX = Math.floor((cssW - tile * grid.width) / 2);
  const offY = Math.floor((cssH - tile * grid.height) / 2);

  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const t = grid.tiles[tileIndex(grid, { x, y })];
      const px = offX + x * tile;
      const py = offY + y * tile;
      ctx.fillStyle = TILE_COLORS[t.type] ?? TILE_COLORS.floor;
      ctx.fillRect(px, py, tile, tile);
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);

      if (t.type === 'exit') {
        ctx.fillStyle = '#a8e063';
        ctx.font = `${Math.floor(tile * 0.6)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', px + tile / 2, py + tile / 2);
      }
      if (t.type === 'door-locked') {
        ctx.fillStyle = '#e0c060';
        ctx.font = `${Math.floor(tile * 0.5)}px monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🔒', px + tile / 2, py + tile / 2);
      }

      if (t.errorId) {
        const err = grid.errors.find((e) => e.id === t.errorId);
        if (err && !err.fixed) {
          ctx.fillStyle = ERROR_COLORS[err.kind];
          ctx.globalAlpha = 0.28;
          ctx.fillRect(px + 1, py + 1, tile - 2, tile - 2);
          ctx.globalAlpha = 1;
          ctx.fillStyle = ERROR_COLORS[err.kind];
          ctx.font = `bold ${Math.floor(tile * 0.55)}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ERROR_GLYPHS[err.kind], px + tile / 2, py + tile / 2);
        } else if (err && err.fixed) {
          ctx.fillStyle = 'rgba(120,230,140,0.5)';
          ctx.font = `${Math.floor(tile * 0.45)}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✓', px + tile / 2, py + tile / 2);
        }
      }
    }
  }

  // Hover highlight
  if (hover && hover.x >= 0 && hover.y >= 0 && hover.x < grid.width && hover.y < grid.height) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(offX + hover.x * tile + 1, offY + hover.y * tile + 1, tile - 2, tile - 2);
  }

  // Player
  const p = state.player.pos;
  const px = offX + p.x * tile;
  const py = offY + p.y * tile;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px + tile / 2, py + tile / 2, Math.max(3, tile * 0.3), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1a1f2e';
  ctx.font = `bold ${Math.floor(tile * 0.4)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('@', px + tile / 2, py + tile / 2 + 1);

  return;
}

export function tileAt(canvas: HTMLCanvasElement, grid: Grid, clientX: number, clientY: number): { x: number; y: number } | null {
  const rect = canvas.getBoundingClientRect();
  const cssW = rect.width;
  const cssH = rect.height;
  const tile = Math.floor(Math.min(cssW / grid.width, cssH / grid.height));
  const offX = Math.floor((cssW - tile * grid.width) / 2);
  const offY = Math.floor((cssH - tile * grid.height) / 2);
  const x = Math.floor((clientX - rect.left - offX) / tile);
  const y = Math.floor((clientY - rect.top - offY) / tile);
  if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) return null;
  return { x, y };
}
