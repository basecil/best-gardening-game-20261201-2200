// Input only: mouse clicks and keys, translated into world jobs and screen
// actions. Knows the layout rectangles so a click lands on a plot, a seed
// row, a tool button or the End Day button — never on a rule.
import { BED, BOTTOMBAR, CROP_ORDER, GARDEN, PANEL, plotRect } from './config.js';
import { TOOL_HARVEST, TOOL_SEED, TOOL_WATER } from './world.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;

/** Which plot (if any) a logical point falls in. */
export function plotAtPoint(x, y) {
  for (let bed = 0; bed < BED.count; bed += 1) {
    for (let slot = 0; slot < BED.plots; slot += 1) {
      const rect = plotRect(bed, slot);
      if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) {
        return { bed, slot };
      }
    }
  }
  return null;
}

/** Which seed row (if any) a logical point falls in; rows are laid out by render.js. */
export function seedRowAtPoint(x, y, rowsTop, rowHeight) {
  if (x < PANEL.x + 10 || x > PANEL.x + PANEL.width - 10) return null;
  const index = Math.floor((y - rowsTop) / rowHeight);
  if (index < 0 || index >= CROP_ORDER.length) return null;
  return CROP_ORDER[index];
}

export function createInput(canvas, toLogical) {
  let actions = 0;
  let click = null;
  const keys = new Set();

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const point = toLogical(event.clientX - rect.left, event.clientY - rect.top);
    click = { x: point.x, y: point.y };
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyS') {
      actions |= ACTION_SELL;
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));

  /** Take and clear the queued actions and the last click, if any. */
  function take() {
    const taken = { actions, click };
    actions = 0;
    click = null;
    return taken;
  }

  function pressed(code) {
    return keys.has(code);
  }

  return { take, pressed };
}

/** The End Day button's rectangle, laid out by render.js. */
export function endDayRect() {
  return { x: BOTTOMBAR.x + BOTTOMBAR.width - 190, y: BOTTOMBAR.y + 6, width: 180, height: 44 };
}

/** The Sell basket button's rectangle in the left panel. */
export function sellRect() {
  return { x: PANEL.x + 10, y: PANEL.y + 396, width: PANEL.width - 20, height: 34 };
}

/** The three tool buttons' rectangles in the left panel. */
export function toolRects() {
  return [
    { tool: TOOL_SEED, x: PANEL.x + 10, y: PANEL.y + 452, width: 64, height: 40 },
    { tool: TOOL_WATER, x: PANEL.x + 80, y: PANEL.y + 452, width: 64, height: 40 },
    { tool: TOOL_HARVEST, x: PANEL.x + 146, y: PANEL.y + 452, width: 64, height: 40 },
  ];
}

/** Resolve a key press into a tool or seed choice; returns null when none. */
export function keyChoice(code) {
  if (code === 'Digit1') return { seed: 'radish' };
  if (code === 'Digit2') return { seed: 'carrot' };
  if (code === 'Digit3') return { seed: 'tomato' };
  if (code === 'Digit4') return { seed: 'pumpkin' };
  if (code === 'KeyW') return { tool: TOOL_WATER };
  if (code === 'KeyH') return { tool: TOOL_HARVEST };
  if (code === 'KeyT') return { tool: TOOL_SEED };
  return null;
}
