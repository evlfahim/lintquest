/** LintQuest browser shell — thin DOM/canvas layer over the pure core engine. */
import { createRunState, step, serializeRun, deserializeRun, createEntry, addEntry, leaderboardToJSON, leaderboardFromJSON, ENGINE_VERSION } from '../core';
import type { LeaderboardEntry } from '../core';
import type { Difficulty, RunState, StepEvent } from '../core';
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
      </div>
      <aside class="lq-side">
        <div class="lq-hud">
          <div class="lq-stat"><span>HP</span><b id="lq-hp"></b></div>
          <div class="lq-stat"><span>Energy</span><b id="lq-energy"></b></div>
          <div class="lq-stat"><span>Score</span><b id="lq-score"></b></div>
          <div class="lq-stat"><span>Combo</span><b id="lq-combo"></b></div>
          <div class="lq-stat"><span>Fixes</span><b id="lq-fixes"></b></div>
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
  window.setTimeout(() => { flashEl.hidden = true; }, 900);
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
        break;
      case 'hazard':
        pushLog(`type-error hazard: -${ev.damage} HP`);
        setFlash(`Hazard -${ev.damage} HP`, 'bad');
        break;
      case 'trap':
        pushLog(`unused-var trap: -${ev.damage} HP`);
        setFlash(`Trap -${ev.damage} HP`, 'bad');
        break;
      case 'blocked':
        if (ev.reason === 'error') pushLog('error blocks — fix it first');
        break;
      case 'door-opened':
        pushLog('🔒 door opened — path clear!');
        setFlash('Door opened!', 'good');
        break;
      case 'healed':
        pushLog(`+${ev.amount} HP`);
        break;
      case 'won':
        pushLog('★ Run complete!');
        setFlash('You win!', 'good');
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

function render(): void {
  draw(canvas, state, hover);
  document.getElementById('lq-hp')!.textContent = `${state.player.hp}/${state.player.maxHp}`;
  document.getElementById('lq-energy')!.textContent = `${state.player.energy}/${state.player.maxEnergy}`;
  document.getElementById('lq-score')!.textContent = String(state.score);
  document.getElementById('lq-combo')!.textContent = `×${state.player.combo}`;
  document.getElementById('lq-fixes')!.textContent = String(state.fixes);
  document.getElementById('lq-turns')!.textContent = String(state.turns);
  statusEl.textContent =
    state.status === 'won' ? '★ Won — press New run' :
    state.status === 'lost' ? '✖ Lost — press New run' : 'Exploring…';
  statusEl.className = `lq-status lq-status-${state.status}`;
  recordFinishedRun();
  renderLeaderboard();

  // Tooltip for hovered tile
  if (hover) {
    const tile = state.grid.tiles[hover.y * state.grid.width + hover.x];
    if (tile?.errorId) {
      const err = state.grid.errors.find((e) => e.id === tile.errorId);
      if (err && !err.fixed) {
        tooltip.hidden = false;
        tooltip.innerHTML = `<b>${err.kind}</b><br>${err.message}<br><span>${err.severity}</span>`;
        const rect = canvas.getBoundingClientRect();
        const stage = canvas.parentElement!.getBoundingClientRect();
        tooltip.style.left = `${rect.left - stage.left + 8}px`;
        tooltip.style.top = `${rect.top - stage.top + 8}px`;
        return;
      }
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
  hover = pos;
  render();
});
canvas.addEventListener('mouseleave', () => { hover = null; render(); });
canvas.addEventListener('click', (e) => {
  const pos = tileAt(canvas, state.grid, e.clientX, e.clientY);
  if (!pos) return;
  const tile = state.grid.tiles[pos.y * state.grid.width + pos.x];
  if (tile?.errorId) {
    const err = state.grid.errors.find((x) => x.id === tile.errorId);
    if (err && !err.fixed) {
      const d = Math.abs(err.pos.x - state.player.pos.x) + Math.abs(err.pos.y - state.player.pos.y);
      if (d <= 1) doAction({ type: 'fix' });
    }
  }
});

window.addEventListener('resize', render);

render();
