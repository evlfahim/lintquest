/** LintQuest browser shell — thin DOM/canvas layer over the pure core engine. */
import { createRunState, step, serializeRun, deserializeRun, createEntry, addEntry, leaderboardToJSON, leaderboardFromJSON, ENGINE_VERSION } from '../core';
import type { LeaderboardEntry } from '../core';
import type { Difficulty, RunState, StepEvent, CodeError } from '../core';
import { draw, tileAt } from './renderer';

const app = document.getElementById('app');
if (!app) throw new Error('#app not found');

let state: RunState = createRunState((Math.random() * 1e9) | 0, 'normal');
let hover: { x: number; y: number } | null = null;

// ---------- DOM scaffold ----------
app.innerHTML = `
  <div class="lq-shell">
    <header class="lq-header">
      <h1>LintQuest</h1>
      <div class="lq-difficulty">
        <label>Difficulty
          <select id="lq-diff">
            <option value="strict">strict</option>
            <option value="normal" selected>normal</option>
            <option value="loose">loose</option>
          </select>
        </label>
        <button id="lq-save">Save</button>
        <button id="lq-load">Load</button>
        <button id="lq-new">New run</button>
      </div>
    </header>
    <div class="lq-body">
      <div class="lq-stage">
        <canvas id="lq-canvas"></canvas>
        <div id="lq-tooltip" class="lq-tooltip" hidden></div>
        <div id="lq-flash" class="lq-flash" hidden></div>
        <div id="lq-particles" class="lq-particles"></div>
      </div>
      <aside class="lq-side">
        <div class="lq-hud">
          <div class="lq-bar-row"><span>HP</span><div class="lq-bar"><div id="lq-hp-bar" class="lq-bar-fill lq-bar-hp"></div></div><b id="lq-hp"></b></div>
          <div class="lq-bar-row"><span>Energy</span><div class="lq-bar"><div id="lq-energy-bar" class="lq-bar-fill lq-bar-energy"></div></div><b id="lq-energy"></b></div>
          <div class="lq-bar-row"><span>Errors</span><div class="lq-bar"><div id="lq-fix-bar" class="lq-bar-fill lq-bar-fix"></div></div><b id="lq-fixes"></b></div>
        </div>
        <div class="lq-stats">
          <div class="lq-stat"><span>Score</span><b id="lq-score"></b></div>
          <div class="lq-stat"><span>Combo</span><b id="lq-combo"></b></div>
          <div class="lq-stat"><span>Turns</span><b id="lq-turns"></b></div>
        </div>
        <div id="lq-status" class="lq-status"></div>
        <div id="lq-log" class="lq-log"></div>
        <div class="lq-leaderboard">
          <h2>Best runs</h2>
          <ol id="lq-lb"></ol>
        </div>
        <div class="lq-legend">
          <div><i style="background:#e0a030"></i> lint-warning — blocks</div>
          <div><i style="background:#e05050"></i> type-error — hazard</div>
          <div><i style="background:#b070e0"></i> unused-var — trap</div>
          <div><i style="background:#50a0e0"></i> todo — info</div>
        </div>
      </aside>
    </div>
    <div class="lq-controls">
      <div class="lq-dpad">
        <button data-dir="up" class="lq-up">▲</button>
        <button data-dir="left">◀</button>
        <button data-dir="down">▼</button>
        <button data-dir="right">▶</button>
      </div>
      <div class="lq-actions">
        <button id="lq-fix">Fix (F)</button>
        <button id="lq-wait">Wait (Space)</button>
      </div>
    </div>
    <footer class="lq-footer">LintQuest engine v${ENGINE_VERSION} — arrows/WASD to move, F to fix, Space to wait</footer>
  </div>
`;

const canvas = document.getElementById('lq-canvas') as HTMLCanvasElement;
const tooltip = document.getElementById('lq-tooltip') as HTMLDivElement;
const flashEl = document.getElementById('lq-flash') as HTMLDivElement;
const particlesEl = document.getElementById('lq-particles') as HTMLDivElement;
const logEl = document.getElementById('lq-log') as HTMLDivElement;
const lbEl = document.getElementById('lq-lb') as HTMLOListElement;
const LB_KEY = 'lintquest-leaderboard';
let leaderboard: LeaderboardEntry[] = loadLeaderboard();

function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LB_KEY);
    return raw ? leaderboardFromJSON(raw) : [];
  } catch { return []; }
}
function saveLeaderboard(): void {
  try { localStorage.setItem(LB_KEY, leaderboardToJSON(leaderboard)); } catch { /* ignore */ }
}
function recordFinishedRun(): void {
  if (state.status !== 'won' && state.status !== 'lost') return;
  if (leaderboard.some((e) => e.seed === state.seed && e.score === state.score && e.status === state.status)) return;
  try {
    const entry = createEntry(state);
    leaderboard = addEntry(leaderboard, entry);
    saveLeaderboard();
    pushLog(`★ Recorded on leaderboard (score ${entry.score})`);
  } catch { /* ignore */ }
}
function renderLeaderboard(): void {
  lbEl.innerHTML = '';
  if (leaderboard.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No finished runs yet';
    lbEl.appendChild(li);
    return;
  }
  leaderboard.forEach((e, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<b>#${i + 1}</b> ${e.score} pts · ${e.difficulty} · ${e.status} · ${e.turns}t · combo ×${e.bestCombo}`;
    lbEl.appendChild(li);
  });
}
const statusEl = document.getElementById('lq-status') as HTMLDivElement;
const diffSel = document.getElementById('lq-diff') as HTMLSelectElement;

function setFlash(text: string, kind: 'good' | 'bad' | 'info'): void {
  flashEl.textContent = text;
  flashEl.className = `lq-flash lq-flash-${kind}`;
  flashEl.hidden = false;
  window.setTimeout(() => { flashEl.hidden = true; }, 1100);
}

function burstParticles(kind: 'good' | 'bad' | 'win'): void {
  const colors = kind === 'good' ? ['#a8e063', '#ffd166', '#7ee0a0'] : kind === 'bad' ? ['#ff9a9a', '#e05050'] : ['#a8e063', '#ffd166', '#50a0e0', '#b070e0', '#ffffff'];
  const count = kind === 'win' ? 42 : 16;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'lq-particle';
    p.style.left = `${20 + Math.random() * 60}%`;
    p.style.top = `${30 + Math.random() * 40}%`;
    p.style.background = colors[(Math.random() * colors.length) | 0];
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
    p.style.setProperty('--dy', `${-40 - Math.random() * 160}px`);
    p.style.setProperty('--rot', `${Math.random() * 360}deg`);
    particlesEl.appendChild(p);
    window.setTimeout(() => p.remove(), 1200);
  }
}

function pulseCombo(): void {
  const el = document.getElementById('lq-combo');
  if (!el) return;
  el.classList.remove('lq-pulse');
  void el.offsetWidth;
  el.classList.add('lq-pulse');
}

function pushLog(msg: string): void {
  const line = document.createElement('div');
  line.textContent = msg;
  logEl.prepend(line);
  while (logEl.children.length > 8) logEl.lastElementChild?.remove();
}

function describeEvents(events: StepEvent[]): void {
  for (const ev of events) {
    switch (ev.type) {
      case 'fixed':
        pushLog(`✓ fixed error (combo ×${ev.combo}, +${ev.score})`);
        setFlash(`Fixed! combo ×${ev.combo}`, 'good');
        burstParticles('good');
        pulseCombo();
        break;
      case 'hazard':
        pushLog(`type-error hazard: -${ev.damage} HP`);
        setFlash(`Hazard -${ev.damage} HP`, 'bad');
        burstParticles('bad');
        break;
      case 'trap':
        pushLog(`unused-var trap: -${ev.damage} HP`);
        setFlash(`Trap -${ev.damage} HP`, 'bad');
        burstParticles('bad');
        break;
      case 'blocked':
        if (ev.reason === 'error') pushLog('error blocks — fix it first');
        break;
      case 'door-opened':
        pushLog('🔒 door opened — path clear!');
        setFlash('Door opened!', 'good');
        burstParticles('good');
        break;
      case 'healed':
        pushLog(`+${ev.amount} HP`);
        break;
      case 'won':
        pushLog('★ Run complete!');
        setFlash('You win!', 'good');
        burstParticles('win');
        break;
      case 'lost':
        pushLog('Run over — HP depleted');
        setFlash('Game over', 'bad');
        break;
      case 'move':
        break;
    }
  }
}

function setBar(id: string, ratio: number): void {
  const el = document.getElementById(id);
  if (el) el.style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
}

function errorAt(pos: { x: number; y: number }): CodeError | null {
  const tile = state.grid.tiles[pos.y * state.grid.width + pos.x];
  if (!tile || !tile.errorId) return null;
  return state.grid.errors.find((e) => e.id === tile.errorId) ?? null;
}

function render(): void {
  draw(canvas, state, hover);
  const p = state.player;
  document.getElementById('lq-hp')!.textContent = `${p.hp}/${p.maxHp}`;
  document.getElementById('lq-energy')!.textContent = `${p.energy}/${p.maxEnergy}`;
  document.getElementById('lq-score')!.textContent = String(state.score);
  document.getElementById('lq-combo')!.textContent = `×${p.combo}`;
  document.getElementById('lq-turns')!.textContent = String(state.turns);
  const total = state.grid.errors.length;
  const fixed = state.grid.errors.filter((e) => e.fixed).length;
  document.getElementById('lq-fixes')!.textContent = `${fixed}/${total}`;
  setBar('lq-hp-bar', p.hp / p.maxHp);
  setBar('lq-energy-bar', p.energy / p.maxEnergy);
  setBar('lq-fix-bar', total === 0 ? 1 : fixed / total);
  statusEl.textContent =
    state.status === 'won' ? '★ Won — press New run' :
    state.status === 'lost' ? '✖ Lost — press New run' : 'Exploring…';
  statusEl.className = `lq-status lq-status-${state.status}`;
  recordFinishedRun();
  renderLeaderboard();

  // Tooltip for hovered tile
  if (hover) {
    const tile = state.grid.tiles[hover.y * state.grid.width + hover.x];
    const err = errorAt(hover);
    if (tile && err) {
      tooltip.hidden = false;
      const status = err.fixed ? '<span class="lq-tip-ok">✓ fixed</span>' : `<span class="lq-tip-sev">${err.severity}</span>`;
      tooltip.innerHTML = `<b>${err.kind}</b><br>${err.message}<br>${status}`;
      const rect = canvas.getBoundingClientRect();
      const stage = canvas.parentElement!.getBoundingClientRect();
      const tileSize = Math.floor(Math.min(rect.width / state.grid.width, rect.height / state.grid.height));
      const offX = Math.floor((rect.width - tileSize * state.grid.width) / 2);
      const offY = Math.floor((rect.height - tileSize * state.grid.height) / 2);
      let left = rect.left - stage.left + offX + hover.x * tileSize + tileSize + 6;
      let top = rect.top - stage.top + offY + hover.y * tileSize;
      if (left + 220 > stage.width) left = rect.left - stage.left + offX + hover.x * tileSize - 226;
      if (top + 80 > stage.height) top = stage.height - 84;
      tooltip.style.left = `${Math.max(4, left)}px`;
      tooltip.style.top = `${Math.max(4, top)}px`;
      return;
    }
    if (tile) {
      const label = tile.type === 'exit' ? 'Exit — reach to win' : tile.type === 'start' ? 'Start' : tile.type === 'door-locked' ? 'Locked door — fix all errors' : tile.type === 'door' ? 'Door' : tile.type === 'wall' ? 'Wall' : 'Floor';
      tooltip.hidden = false;
      tooltip.innerHTML = `<b>${label}</b>`;
      const rect = canvas.getBoundingClientRect();
      const stage = canvas.parentElement!.getBoundingClientRect();
      const tileSize = Math.floor(Math.min(rect.width / state.grid.width, rect.height / state.grid.height));
      const offX = Math.floor((rect.width - tileSize * state.grid.width) / 2);
      const offY = Math.floor((rect.height - tileSize * state.grid.height) / 2);
      tooltip.style.left = `${rect.left - stage.left + offX + hover.x * tileSize + tileSize + 6}px`;
      tooltip.style.top = `${rect.top - stage.top + offY + hover.y * tileSize}px`;
      return;
    }
  }
  tooltip.hidden = true;
}

function doAction(action: Parameters<typeof step>[1]): void {
  const result = step(state, action);
  state = result.state;
  describeEvents(result.events);
  render();
}

function newRun(difficulty: Difficulty): void {
  state = createRunState((Math.random() * 1e9) | 0, difficulty);
  logEl.innerHTML = '';
  pushLog('New run started');
  render();
}

// ---------- input ----------
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const dirMap: Record<string, 'up' | 'down' | 'left' | 'right'> = {
    arrowup: 'up', w: 'up',
    arrowdown: 'down', s: 'down',
    arrowleft: 'left', a: 'left',
    arrowright: 'right', d: 'right',
  };
  if (dirMap[k]) { e.preventDefault(); doAction({ type: 'move', dir: dirMap[k] }); return; }
  if (k === 'f') { doAction({ type: 'fix' }); return; }
  if (k === ' ') { e.preventDefault(); doAction({ type: 'wait' }); return; }
});

document.querySelectorAll<HTMLButtonElement>('.lq-dpad button').forEach((btn) => {
  btn.addEventListener('click', () => doAction({ type: 'move', dir: btn.dataset.dir as 'up' | 'down' | 'left' | 'right' }));
});
document.getElementById('lq-fix')!.addEventListener('click', () => doAction({ type: 'fix' }));
document.getElementById('lq-wait')!.addEventListener('click', () => doAction({ type: 'wait' }));
document.getElementById('lq-new')!.addEventListener('click', () => newRun(diffSel.value as Difficulty));
document.getElementById('lq-save')!.addEventListener('click', () => {
  try {
    localStorage.setItem('lintquest-save', serializeRun(state));
    pushLog('Run saved');
  } catch { pushLog('Save failed'); }
});
document.getElementById('lq-load')!.addEventListener('click', () => {
  try {
    const raw = localStorage.getItem('lintquest-save');
    if (!raw) { pushLog('No save found'); return; }
    state = deserializeRun(raw);
    diffSel.value = state.difficulty;
    pushLog('Run loaded');
    render();
  } catch { pushLog('Load failed — invalid save'); }
});
diffSel.addEventListener('change', () => newRun(diffSel.value as Difficulty));

canvas.addEventListener('mousemove', (e) => {
  const pos = tileAt(canvas, state.grid, e.clientX, e.clientY);
  if (pos?.x !== hover?.x || pos?.y !== hover?.y) {
    hover = pos;
    render();
  }
});
canvas.addEventListener('mouseleave', () => { hover = null; render(); });
canvas.addEventListener('click', (e) => {
  const pos = tileAt(canvas, state.grid, e.clientX, e.clientY);
  if (!pos) return;
  const err = errorAt(pos);
  if (err && !err.fixed) {
    const d = Math.abs(err.pos.x - state.player.pos.x) + Math.abs(err.pos.y - state.player.pos.y);
    if (d <= 1) doAction({ type: 'fix' });
  }
});

window.addEventListener('resize', render);

render();
