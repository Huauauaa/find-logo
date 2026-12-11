import './style.css';
import { LOGOS } from './data/logos.ts';
import { DrawPad } from './draw-pad.ts';
import { SketchSearch } from './sketch/client.ts';
import type { Match, Point, SearchTiming } from './types.ts';

const $ = <T extends Element = Element>(selector: string) => document.querySelector<T>(selector)!;

document.documentElement.classList.add('js');
const revealObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-visible');
    revealObserver.unobserve(entry.target);
  }
});
for (const block of document.querySelectorAll('.reveal')) revealObserver.observe(block);

const DATA_VERSION = document.querySelector<HTMLMetaElement>('meta[name="find-logo-data"]')?.content ?? '1';
const DATA_URL = new URL(`${import.meta.env.BASE_URL}data/`, location.href).href;
const LOGO_URL = new URL(`${import.meta.env.BASE_URL}logos/`, location.href).href;

const gridEl = $<HTMLElement>('#grid');
const emptyEl = $<HTMLElement>('#empty');
const statusEl = $<HTMLElement>('#status');
const statusTextEl = $<HTMLElement>('#status-text');
const timingEl = $<HTMLElement>('#timing');
const hintEl = $<HTMLElement>('#pad-hint');
const undoBtn = $<HTMLButtonElement>('#undo');
const clearBtn = $<HTMLButtonElement>('#clear');
const toastEl = $('#toast');
const sampleGroupsEl = $('#sample-groups');

$('#brand-count').textContent = String(LOGOS.length);

const artSrc = (id: string, ext?: 'png') => `${LOGO_URL}${id}-logo.${ext ?? 'svg'}`;

let sketchReady = false;
let toastTimer = 0;

const sketch = new SketchSearch(DATA_URL, DATA_VERSION, {
  onReady(count, ms) {
    sketchReady = true;
    statusEl.dataset.state = 'ready';
    statusTextEl.textContent = `已就绪 · ${count} 个车标 · ${ms.toFixed(0)} ms`;
  },
  onResult: showMatches,
  onError(message) {
    statusEl.dataset.state = 'error';
    statusTextEl.textContent = `索引载入失败：${message}`;
  },
});

const pad = new DrawPad($<HTMLCanvasElement>('#pad'), () => {
  hintEl.hidden = pad.strokes.length > 0;
  undoBtn.disabled = clearBtn.disabled = pad.strokes.length === 0;
  update();
});

function update() {
  if (!pad.strokes.length) {
    sketch.cancel();
    gridEl.textContent = '';
    emptyEl.hidden = false;
    timingEl.textContent = '';
    return;
  }
  sketch.search(pad.strokes);
  if (!sketchReady) {
    statusEl.dataset.state = 'loading';
    statusTextEl.textContent = '正在载入索引…';
  }
}

// ponytail: 品牌名均为静态常量，不经过信任边界，无需 HTML 转义。
function showMatches(matches: Match[], timing: SearchTiming) {
  emptyEl.hidden = true;
  timingEl.textContent = `${timing.ms.toFixed(1)} ms · ${timing.candidates} 个候选`;
  if (!matches.length) {
    gridEl.textContent = '';
    return;
  }
  const best = matches[0].score;
  gridEl.innerHTML = matches
    .map((match, order) => {
      const logo = LOGOS[match.index];
      const closeness = Math.max(14, Math.round(100 - (match.score - best) * 16));
      return `
        <button type="button" class="cell" style="--closeness:${closeness}%" data-copy="${logo.name} · ${logo.en}" aria-label="复制 ${logo.name}">
          <span class="rank">${String(order + 1).padStart(2, '0')}</span>
          <span class="mark"><img class="mark-img" src="${artSrc(logo.id, logo.artExt)}" alt="${logo.name} 品牌标志" /></span>
          <span class="brand-en">${logo.en}</span>
          <span class="brand-name">${logo.name}</span>
          <span class="meter" aria-hidden="true"><i></i></span>
          <span class="score"><samp>距离 ${match.score.toFixed(2)}</samp></span>
        </button>`;
    })
    .join('');
}

function showToast(message: string) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 1600);
}

undoBtn.addEventListener('click', () => pad.undo());
clearBtn.addEventListener('click', () => pad.clear());

const jitter = (strokes: Point[][]): Point[][] =>
  strokes.map((stroke) =>
    stroke.map(([x, y]) => [x + (Math.random() - 0.5) * 4, y + (Math.random() - 0.5) * 4]),
  );

// ponytail: 分组直接从 LOGOS 推导，不再维护第二份分类清单。
for (const category of new Set(LOGOS.map((logo) => logo.category))) {
  const row = document.createElement('div');
  row.className = 'example-row';
  const label = document.createElement('span');
  label.className = 'group-label';
  label.textContent = category;
  row.append(label);

  for (const logo of LOGOS.filter((item) => item.category === category)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sample';
    button.dataset.logo = logo.id;
    button.textContent = logo.name;
    button.title = `${logo.name} · ${logo.en}`;
    button.addEventListener('click', () => pad.loadStrokes(jitter(logo.strokes)));
    row.append(button);
  }
  sampleGroupsEl.append(row);
}

gridEl.addEventListener('click', async (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('.cell');
  if (!button?.dataset.copy) return;
  try {
    await navigator.clipboard.writeText(button.dataset.copy);
    showToast(`已复制 ${button.dataset.copy}`);
  } catch {
    showToast(button.dataset.copy);
  }
});

window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    pad.undo();
  }
});
