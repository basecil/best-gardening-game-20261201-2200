// Every tuning number, colour and layout rect in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A season lasts this many days; the calendar shows all four seasons. */
export const SEASON_DAYS = 7;

export const SEASONS = [
  { name: 'Spring', short: 'SPR', favourite: 'carrot', chip: '#7fb069', dot: '#4c7a3f' },
  { name: 'Summer', short: 'SUM', favourite: 'tomato', chip: '#f2c94c', dot: '#b8860b' },
  { name: 'Autumn', short: 'AUT', favourite: 'pumpkin', chip: '#e07a3f', dot: '#9c4a1a' },
  { name: 'Winter', short: 'WIN', favourite: 'radish', chip: '#7fb3d5', dot: '#3d6e8e' },
];

/**
 * The four crops. days = watered days to ripen; cost = coins per seed;
 * value = coins when sold; bonus = the season that loves this crop.
 */
export const CROPS = {
  radish: { name: 'Radish', plural: 'Radishes', days: 2, cost: 2, value: 5, bonus: 'Winter', leaf: '#3e9e4f', fruit: '#e5534b' },
  carrot: { name: 'Carrot', plural: 'Carrots', days: 3, cost: 3, value: 8, bonus: 'Spring', leaf: '#2f8f3a', fruit: '#ef7d2e' },
  tomato: { name: 'Tomato', plural: 'Tomatoes', days: 5, cost: 5, value: 14, bonus: 'Summer', leaf: '#2e7d32', fruit: '#d7263d' },
  pumpkin: { name: 'Pumpkin', plural: 'Pumpkins', days: 7, cost: 8, value: 25, bonus: 'Autumn', leaf: '#2f7d3a', fruit: '#f4841f' },
};

export const CROP_ORDER = ['radish', 'carrot', 'tomato', 'pumpkin'];

export const START = {
  coins: 20,
  seeds: { radish: 3, carrot: 2, tomato: 1, pumpkin: 0 },
  tank: 8,
  tankMax: 8,
};

export const GARDENER = { speed: 420, width: 46, height: 74 };

/** Weather odds for the next day, rolled with the seeded random. */
export const WEATHER = [
  { kind: 'sunny', chance: 0.6 },
  { kind: 'rain', chance: 0.25 },
  { kind: 'cloudy', chance: 0.15 },
];

/** Layout of the garden beds: 3 beds, 4 plots each, under a sunset horizon band. */
export const GARDEN = { x: 252, y: 150, width: 1012, height: 490 };
export const BED = { count: 3, plots: 4, height: 140, gapY: 28, gapX: 16 };
export const PANEL = { x: 16, y: 76, width: 224, height: 560 };
export const TOPBAR = { x: 16, y: 8, width: 1248, height: 60 };
export const BOTTOMBAR = { x: 252, y: 648, width: 1012, height: 56 };

/** Plot rectangle for bed b (0-2) and slot s (0-3). */
export function plotRect(bed, slot) {
  const plotW = (GARDEN.width - (BED.plots - 1) * BED.gapX) / BED.plots;
  return {
    x: GARDEN.x + slot * (plotW + BED.gapX),
    y: GARDEN.y + bed * (BED.height + BED.gapY),
    width: plotW,
    height: BED.height,
  };
}

export const PALETTE = {
  skyTop: '#ffb26b',
  skyMid: '#ff8f5e',
  skyLow: '#ffc98a',
  sun: '#fff3b0',
  hillFar: '#8a6d8f',
  hillNear: '#5e7d5a',
  grass: '#7fb069',
  grassDark: '#5e9151',
  soilDry: '#8a5a33',
  soilMoist: '#5f3a1e',
  soilWet: '#4a2c17',
  furrow: '#3d2412',
  panel: '#fff6e5',
  panelEdge: '#8a5a33',
  ink: '#4a2c17',
  muted: '#8a6f52',
  gold: '#f2c94c',
  green: '#4c9a4c',
  red: '#d7263d',
  water: '#4fa8e0',
  button: '#4c9a4c',
  buttonText: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'senja-garden.best';
