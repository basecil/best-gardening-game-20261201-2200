// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred. A sunset sky
// with hills, three soil beds, crops drawn recognisable at every stage, a
// gardener with a watering can in hand, and a tidy HUD: coins and day up top,
// the season calendar, the seed and harvest inventories on the left, and the
// message plus End Day button along the bottom. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.
import {
  BED, BOTTOMBAR, CROP_ORDER, CROPS, FIELD, FONT, GARDEN, PANEL,
  PALETTE, SEASON_DAYS, SEASONS, TOPBAR, plotRect,
} from './config.js';
import { dayInSeason, favouriteCrop, seasonIndex, sellValue, stageOf } from './world.js';
import { endDayRect, sellRect, toolRects } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SUMMARY = 'summary';

/** Seed rows in the left panel: input.js resolves clicks against these. */
export const SEED_ROWS_TOP = 132;
export const SEED_ROW_HEIGHT = 46;

const BASKET_LINES_TOP = 362;
const BASKET_LINE_HEIGHT = 18;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const coinsLabel = cachedLabel('Coins ');
  const dayLabel = cachedLabel('Day ');
  const earnedLabel = cachedLabel('Earned ');
  const harvestLabel = cachedLabel('Harvest ');
  const tankLabel = cachedLabel('Water ');
  const bestLabel = cachedLabel('Best ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Canvas CSS pixels (relative to the canvas) into logical field pixels. */
  function toLogical(cssX, cssY) {
    return {
      x: (cssX * view.ratio - view.x) / view.scale,
      y: (cssY * view.ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight, baseline) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function leaf(x, y, length, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(0, -length / 2, length * 0.32, length / 2, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function stem(x, yTop, yBottom, color) {
    context.strokeStyle = color;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, yBottom);
    context.quadraticCurveTo(x + 3, (yTop + yBottom) / 2, x, yTop);
    context.stroke();
  }

  /** One crop plant at (cx, groundY), stage -1..4, drawn to be read at a glance. */
  function drawCrop(crop, stage, cx, groundY) {
    const info = CROPS[crop];
    if (stage === 0) {
      context.fillStyle = '#3d2412';
      for (const dx of [-14, 0, 14]) {
        context.beginPath();
        context.arc(cx + dx, groundY - 5, 5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = info.leaf;
      context.beginPath();
      context.arc(cx, groundY - 12, 4, 0, Math.PI * 2);
      context.fill();
      return;
    }
    const top = groundY - 14 - stage * 17;
    stem(cx, top + 8, groundY, '#2e7d32');
    if (stage === 1) {
      leaf(cx, groundY - 18, 20, -0.6, info.leaf);
      leaf(cx, groundY - 18, 20, 0.6, info.leaf);
      return;
    }
    if (stage === 2) {
      leaf(cx, groundY - 30, 28, -0.7, info.leaf);
      leaf(cx, groundY - 30, 28, 0.7, info.leaf);
      leaf(cx, groundY - 42, 24, -0.25, info.leaf);
      leaf(cx, groundY - 42, 24, 0.25, info.leaf);
      return;
    }
    // Stages 3 and 4 share the full plant; stage 4 adds the fruit.
    leaf(cx - 7, groundY - 34, 38, -0.9, info.leaf);
    leaf(cx + 7, groundY - 34, 38, 0.9, info.leaf);
    leaf(cx, groundY - 50, 38, -0.3, info.leaf);
    leaf(cx, groundY - 50, 38, 0.3, info.leaf);
    leaf(cx - 2, groundY - 60, 30, -0.1, info.leaf);
    leaf(cx + 2, groundY - 60, 30, 0.1, info.leaf);
    if (stage !== 4) return;
    if (crop === 'radish') {
      context.fillStyle = info.fruit;
      context.beginPath();
      context.arc(cx, groundY - 11, 17, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.beginPath();
      context.arc(cx - 6, groundY - 17, 5, 0, Math.PI * 2);
      context.fill();
      leaf(cx, groundY - 28, 26, -0.5, info.leaf);
      leaf(cx, groundY - 28, 26, 0.5, info.leaf);
    } else if (crop === 'carrot') {
      context.strokeStyle = info.leaf;
      context.lineWidth = 3;
      for (const dx of [-9, 0, 9]) {
        context.beginPath();
        context.moveTo(cx + dx, groundY - 4);
        context.quadraticCurveTo(cx + dx * 1.6, groundY - 30, cx + dx * 2.2, groundY - 48);
        context.stroke();
      }
      context.fillStyle = info.fruit;
      roundRect(cx - 12, groundY - 13, 24, 13, 5);
      context.fill();
    } else if (crop === 'tomato') {
      for (const [dx, dy, r] of [[-16, -34, 11], [14, -44, 12], [0, -60, 11]]) {
        context.fillStyle = info.fruit;
        context.beginPath();
        context.arc(cx + dx, groundY + dy, r, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(255,255,255,0.4)';
        context.beginPath();
        context.arc(cx + dx - 4, groundY + dy - 4, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Pumpkin: one big fruit resting on the soil, vine curling off it.
      context.strokeStyle = '#2e7d32';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(cx + 12, groundY - 20);
      context.quadraticCurveTo(cx + 30, groundY - 34, cx + 20, groundY - 50);
      context.stroke();
      context.fillStyle = info.fruit;
      context.beginPath();
      context.arc(cx, groundY - 18, 25, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(120,50,0,0.5)';
      context.lineWidth = 2;
      for (const dx of [-12, 0, 12]) {
        context.beginPath();
        context.arc(cx + dx, groundY - 18, 25, -Math.PI / 2.4, Math.PI / 2.4);
        context.stroke();
      }
      context.fillStyle = 'rgba(255,255,255,0.3)';
      context.beginPath();
      context.arc(cx - 8, groundY - 27, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSky(state) {
    const gradient = context.createLinearGradient(0, 0, 0, 180);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, 190);
    // Low sun with a soft glow.
    const glow = context.createRadialGradient(1150, 128, 8, 1150, 128, 90);
    glow.addColorStop(0, 'rgba(255,243,176,0.95)');
    glow.addColorStop(1, 'rgba(255,243,176,0)');
    context.fillStyle = glow;
    context.fillRect(1050, 28, 200, 200);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1150, 128, 34, 0, Math.PI * 2);
    context.fill();
    // Clouds and birds.
    context.fillStyle = 'rgba(255,246,229,0.85)';
    for (const [x, y, w] of [[180, 96, 120], [560, 70, 150], [880, 100, 100]]) {
      context.beginPath();
      context.ellipse(x, y, w / 2, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = 'rgba(74,44,23,0.7)';
    context.lineWidth = 2;
    for (const [x, y] of [[420, 110], [700, 92], [960, 78]]) {
      context.beginPath();
      context.moveTo(x - 8, y);
      context.quadraticCurveTo(x, y - 6, x + 8, y);
      context.stroke();
    }
    // Hills behind the beds.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 150);
    context.quadraticCurveTo(320, 92, 640, 138);
    context.quadraticCurveTo(980, 178, 1280, 120);
    context.lineTo(1280, 190);
    context.lineTo(0, 190);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, 168);
    context.quadraticCurveTo(420, 128, 820, 162);
    context.quadraticCurveTo(1080, 182, 1280, 152);
    context.lineTo(1280, 190);
    context.lineTo(0, 190);
    context.closePath();
    context.fill();
    // A couple of trees on the horizon.
    for (const x of [120, 1240]) {
      context.fillStyle = '#4a5d3a';
      context.beginPath();
      context.arc(x, 138, 20, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d3a1e';
      context.fillRect(x - 3, 138, 6, 22);
    }
  }

  function drawGrass() {
    const gradient = context.createLinearGradient(0, 150, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.grass);
    gradient.addColorStop(1, PALETTE.grassDark);
    context.fillStyle = gradient;
    context.fillRect(0, 150, FIELD.width, FIELD.height - 150);
    // Grass tufts between the beds.
    context.strokeStyle = 'rgba(46,125,50,0.5)';
    context.lineWidth = 2;
    for (let index = 0; index < 40; index += 1) {
      const x = 260 + ((index * 173) % 980);
      const y = 640 + ((index * 47) % 60);
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 3, y - 7);
      context.moveTo(x + 3, y);
      context.lineTo(x + 6, y - 7);
      context.stroke();
    }
  }

  function soilColor(moisture) {
    return moisture === 2 ? PALETTE.soilWet : moisture === 1 ? PALETTE.soilMoist : PALETTE.soilDry;
  }

  function drawBeds(state) {
    for (let bed = 0; bed < BED.count; bed += 1) {
      for (let slot = 0; slot < BED.plots; slot += 1) {
        const rect = plotRect(bed, slot);
        const plot = state.plots[bed * BED.plots + slot];
        context.fillStyle = soilColor(plot.moisture);
        roundRect(rect.x, rect.y, rect.width, rect.height, 14);
        context.fill();
        // Furrows.
        context.strokeStyle = PALETTE.furrow;
        context.lineWidth = 3;
        for (const fy of [rect.y + 42, rect.y + 84, rect.y + 122]) {
          context.beginPath();
          context.moveTo(rect.x + 14, fy);
          context.lineTo(rect.x + rect.width - 14, fy);
          context.stroke();
        }
        // Moisture drops in the corner.
        if (plot.moisture > 0) {
          context.fillStyle = PALETTE.water;
          for (let drop = 0; drop < plot.moisture; drop += 1) {
            context.beginPath();
            context.arc(rect.x + rect.width - 18 - drop * 16, rect.y + 18, 5, 0, Math.PI * 2);
            context.fill();
          }
        }
        // Thirsty marker on a dry planted plot.
        if (plot.crop && plot.moisture === 0) {
          text('!', rect.x + 16, rect.y + 26, 20, '#ffd29d', 'center', 'bold');
        }
        const stage = stageOf(plot);
        if (stage >= 0) {
          drawCrop(plot.crop, stage, rect.x + rect.width / 2, rect.y + rect.height - 12);
          if (stage === 4) {
            // Ripe glow: a soft ring so ready crops read at a glance.
            context.strokeStyle = 'rgba(242,201,76,0.9)';
            context.lineWidth = 3;
            roundRect(rect.x + 4, rect.y + 4, rect.width - 8, rect.height - 8, 10);
            context.stroke();
            text('READY', rect.x + rect.width / 2, rect.y + 24, 15, '#ffe9a8', 'center', 'bold');
          }
        }
      }
    }
  }

  function drawGardener(state) {
    const gardener = state.gardener;
    const x = gardener.x;
    const y = gardener.y;
    const facing = gardener.facing;
    const watering = gardener.actKind === 'water' && gardener.acting > 0;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(x, y + 2, 24, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.fillStyle = '#5d3a1e';
    context.fillRect(x - 10, y - 20, 8, 20);
    context.fillRect(x + 2, y - 20, 8, 20);
    // Body and apron.
    context.fillStyle = '#3e7d4e';
    roundRect(x - 13, y - 48, 26, 30, 8);
    context.fill();
    context.fillStyle = '#f2e3c2';
    roundRect(x - 9, y - 44, 18, 22, 5);
    context.fill();
    // Head and straw hat.
    context.fillStyle = '#f2c09a';
    context.beginPath();
    context.arc(x, y - 56, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#d9a441';
    context.beginPath();
    context.ellipse(x, y - 62, 17, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x, y - 63, 9, Math.PI, 0);
    context.fill();
    // Arm and the tool in hand.
    const handX = x + facing * 16;
    const handY = y - 38;
    context.strokeStyle = '#f2c09a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + facing * 8, y - 44);
    context.lineTo(handX, handY);
    context.stroke();
    if (state.tool === 'water' || watering) {
      // The watering can, tilted while watering, with droplets.
      context.save();
      context.translate(handX + facing * 8, handY + 4);
      context.rotate(watering ? facing * -0.5 : 0);
      context.fillStyle = '#8fa3b0';
      roundRect(-10, -7, 22, 15, 4);
      context.fill();
      context.strokeStyle = '#6d8290';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(12, -2);
      context.lineTo(26, 6);
      context.stroke();
      context.beginPath();
      context.arc(-12, -2, 6, Math.PI / 2, Math.PI * 1.5);
      context.stroke();
      context.restore();
      if (watering) {
        const progress = 1 - gardener.acting / 0.5;
        context.fillStyle = PALETTE.water;
        for (let drop = 0; drop < 4; drop += 1) {
          const fall = ((progress * 46 + drop * 14) % 46);
          context.beginPath();
          context.arc(handX + facing * (26 + drop * 3), handY + 12 + fall, 3.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (state.tool === 'harvest') {
      context.fillStyle = '#a8763e';
      roundRect(handX - 2, handY - 2, 20, 13, 4);
      context.fill();
    } else {
      // Seed pouch.
      context.fillStyle = '#e8d8a8';
      roundRect(handX - 2, handY - 4, 16, 14, 4);
      context.fill();
      context.fillStyle = CROPS[state.selectedSeed].fruit;
      context.beginPath();
      context.arc(handX + 6, handY + 3, 3, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTopBar(state) {
    roundRect(TOPBAR.x, TOPBAR.y, TOPBAR.width, TOPBAR.height, 12);
    context.fillStyle = 'rgba(255,246,229,0.94)';
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    // Title with a little sun.
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(44, 38, 13, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#d9a441';
    context.lineWidth = 2;
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = (ray / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(44 + Math.cos(angle) * 16, 38 + Math.sin(angle) * 16);
      context.lineTo(44 + Math.cos(angle) * 21, 38 + Math.sin(angle) * 21);
      context.stroke();
    }
    text('SENJA GARDEN', 68, 47, 28, PALETTE.ink, 'left', 'bold');
    // Coins.
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(322, 38, 12, 0, Math.PI * 2);
    context.fill();
    text('C', 322, 42, 14, '#8a6d1a', 'center', 'bold');
    text(coinsLabel(state.coins), 340, 46, 24, PALETTE.ink, 'left', 'bold');
    // Day and harvests.
    text(dayLabel(state.day), 470, 46, 24, PALETTE.ink, 'left', 'bold');
    text(harvestLabel(state.harvests), 580, 46, 18, PALETTE.muted, 'left');
    // Weather.
    const weatherText = state.weather === 'rain' ? 'Rain' : state.weather === 'cloudy' ? 'Cloudy' : 'Sunny';
    context.fillStyle = state.weather === 'rain' ? PALETTE.water : PALETTE.gold;
    context.beginPath();
    context.arc(700, 38, 10, 0, Math.PI * 2);
    context.fill();
    text(weatherText, 716, 46, 18, PALETTE.ink, 'left');
    // Season calendar: four chips with day dots.
    const chipW = 110;
    const chipGap = 10;
    const chipsX = TOPBAR.x + TOPBAR.width - 16 - (chipW * 4 + chipGap * 3);
    const current = seasonIndex(state.day);
    for (let season = 0; season < SEASONS.length; season += 1) {
      const chipX = chipsX + season * (chipW + chipGap);
      const info = SEASONS[season];
      context.fillStyle = info.chip;
      roundRect(chipX, 16, chipW, 44, 8);
      context.fill();
      if (season === current) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 3;
        context.stroke();
      }
      text(info.name, chipX + chipW / 2, 34, 14, '#ffffff', 'center', 'bold');
      const dotsY = 50;
      for (let dot = 0; dot < SEASON_DAYS; dot += 1) {
        const dotX = chipX + 22 + dot * 11;
        const isPast = season < current || (season === current && dot < dayInSeason(state.day) - 1);
        const isToday = season === current && dot === dayInSeason(state.day) - 1;
        context.fillStyle = isToday ? '#ffffff' : isPast ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)';
        context.beginPath();
        context.arc(dotX, dotsY, isToday ? 4.5 : 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPanel(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    // Seeds: click a row to buy one, keys 1-4 select.
    text('SEEDS', PANEL.x + 12, PANEL.y + 26, 18, PALETTE.ink, 'left', 'bold');
    text('click a row to buy · keys 1-4', PANEL.x + 12, PANEL.y + 44, 12, PALETTE.muted, 'left');
    for (let index = 0; index < CROP_ORDER.length; index += 1) {
      const kind = CROP_ORDER[index];
      const info = CROPS[kind];
      const rowY = SEED_ROWS_TOP + index * SEED_ROW_HEIGHT;
      const selected = state.selectedSeed === kind && state.tool === 'seed';
      if (selected) {
        context.fillStyle = '#ffe9a8';
        roundRect(PANEL.x + 8, rowY, PANEL.width - 16, SEED_ROW_HEIGHT - 6, 8);
        context.fill();
      }
      // Crop dot.
      context.fillStyle = info.fruit;
      context.beginPath();
      context.arc(PANEL.x + 22, rowY + 18, 8, 0, Math.PI * 2);
      context.fill();
      text(`${index + 1} ${info.name}`, PANEL.x + 36, rowY + 22, 16, PALETTE.ink, 'left', 'bold');
      text(`${info.days}d · ${info.cost}c`, PANEL.x + 36, rowY + 38, 12, PALETTE.muted, 'left');
      const favourite = favouriteCrop(state.day) === kind;
      text(favourite ? '★ season' : '', PANEL.x + 130, rowY + 22, 12, '#b8860b', 'left', 'bold');
      text(`×${state.seeds[kind]}`, PANEL.x + PANEL.width - 16, rowY + 22, 16, PALETTE.ink, 'right', 'bold');
    }
    // Harvest basket.
    text('BASKET', PANEL.x + 12, PANEL.y + 264, 18, PALETTE.ink, 'left', 'bold');
    let worth = 0;
    for (let index = 0; index < CROP_ORDER.length; index += 1) {
      const kind = CROP_ORDER[index];
      const info = CROPS[kind];
      worth += state.basket[kind] * sellValue(kind, state.day);
      const lineY = BASKET_LINES_TOP + index * BASKET_LINE_HEIGHT;
      context.fillStyle = info.fruit;
      context.beginPath();
      context.arc(PANEL.x + 20, lineY - 4, 6, 0, Math.PI * 2);
      context.fill();
      text(`${info.plural}: ${state.basket[kind]}`, PANEL.x + 32, lineY, 14, PALETTE.ink, 'left');
      text(`${state.basket[kind] * sellValue(kind, state.day)}c`, PANEL.x + PANEL.width - 16, lineY, 14, PALETTE.muted, 'right');
    }
    text(`Worth ${worth} coins — press S to sell`, PANEL.x + 12, PANEL.y + 368, 13, PALETTE.muted, 'left');
    const sell = sellRect();
    context.fillStyle = worth > 0 ? PALETTE.gold : '#d8cbb2';
    roundRect(sell.x, sell.y, sell.width, sell.height, 8);
    context.fill();
    text('Sell basket (S)', sell.x + sell.width / 2, sell.y + 23, 16, PALETTE.ink, 'center', 'bold');
    // Tools.
    text('TOOLS', PANEL.x + 12, PANEL.y + 444, 13, PALETTE.muted, 'left', 'bold');
    const tools = toolRects();
    const toolNames = ['Seeds', 'Water', 'Pick'];
    const toolKeys = ['T', 'W', 'H'];
    for (let index = 0; index < tools.length; index += 1) {
      const rect = tools[index];
      const active = state.tool === rect.tool;
      context.fillStyle = active ? PALETTE.green : '#e8dcc2';
      roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      text(toolNames[index], rect.x + rect.width / 2, rect.y + 17, 14, active ? '#ffffff' : PALETTE.ink, 'center', 'bold');
      text(toolKeys[index], rect.x + rect.width / 2, rect.y + 34, 11, active ? '#ffffff' : PALETTE.muted, 'center');
    }
    // Water tank.
    text(tankLabel(`${state.tank}/${8}`), PANEL.x + 12, PANEL.y + 512, 14, PALETTE.ink, 'left', 'bold');
    context.fillStyle = '#d8cbb2';
    roundRect(PANEL.x + 12, PANEL.y + 520, PANEL.width - 24, 16, 8);
    context.fill();
    context.fillStyle = PALETTE.water;
    const tankW = (PANEL.width - 24) * (state.tank / 8);
    if (tankW > 0) {
      roundRect(PANEL.x + 12, PANEL.y + 520, tankW, 16, 8);
      context.fill();
    }
    text(state.tank === 0 ? 'empty — end the day to refill' : 'refills every morning', PANEL.x + 12, PANEL.y + 552, 11, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    context.fillStyle = 'rgba(255,246,229,0.94)';
    roundRect(BOTTOMBAR.x, BOTTOMBAR.y, BOTTOMBAR.width, BOTTOMBAR.height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(state.message, BOTTOMBAR.x + 16, BOTTOMBAR.y + 35, 17, PALETTE.ink, 'left');
    const button = endDayRect();
    context.fillStyle = PALETTE.button;
    roundRect(button.x, button.y, button.width, button.height, 10);
    context.fill();
    text('End Day (Space)', button.x + button.width / 2, button.y + 29, 18, PALETTE.buttonText, 'center', 'bold');
  }

  function drawFloats(state) {
    for (const float of state.floats) {
      context.globalAlpha = Math.max(0, 1 - float.t);
      text(float.text, float.x, float.y, 18, float.color, 'center', 'bold');
      context.globalAlpha = 1;
    }
  }

  function drawPanelCard(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 30 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(40,24,10,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.ink, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 116 + index * 30, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, PALETTE.green, 'center', 'bold');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.skyLow;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGrass();
    drawBeds(state);
    drawGardener(state);
    drawTopBar(state);
    drawPanel(state);
    drawBottomBar(state);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      drawPanelCard('SENJA GARDEN', [
        'Grow a garden through four seasons.',
        'Plant seeds, water them, harvest when ripe, sell the basket.',
        `${SEASONS[seasonIndex(state.day)].name} loves ${CROPS[favouriteCrop(state.day)].name} — it grows fast and sells for +50%.`,
        best > 0 ? bestLabel(best) : 'Your first garden awaits.',
      ], 'Click or press Space to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanelCard('Paused', ['The garden will wait for you.'], 'Press P to keep growing');
    } else if (screen === SCREEN_SUMMARY && state.summary) {
      drawPanelCard(`Morning of Day ${state.summary.day}`, state.summary.lines, 'Click or press Space to continue');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
