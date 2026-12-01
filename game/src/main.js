// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and the morning summary after each day.
//
// ?seed=N fixes the weather pattern. ?shot=cover|planting|watering|harvest
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_HARVEST, EVENT_PLANT, EVENT_SELL, EVENT_WATER,
  TOOL_HARVEST, TOOL_SEED, TOOL_WATER, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_SELL, createInput, endDayRect,
  keyChoice, plotAtPoint, seedRowAtPoint, sellRect, toolRects,
} from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE,
  SEED_ROWS_TOP, SEED_ROW_HEIGHT, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__world = world.state;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when ripe.');
  }

  function endDay() {
    world.endDay();
    audio.bell();
    screen = SCREEN_SUMMARY;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`Day ${world.state.day}. ${world.state.summary.lines[1]}`);
  }

  function sell() {
    const events = world.sellBasket();
    if (events & EVENT_SELL) audio.coin();
  }

  function inside(point, rect) {
    return point.x >= rect.x && point.x < rect.x + rect.width
      && point.y >= rect.y && point.y < rect.y + rect.height;
  }

  function handleClick(point) {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_SUMMARY) {
      world.state.summary = null;
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (inside(point, endDayRect())) {
      endDay();
      return;
    }
    if (inside(point, sellRect())) {
      sell();
      return;
    }
    for (const rect of toolRects()) {
      if (inside(point, rect)) {
        world.state.tool = rect.tool;
        return;
      }
    }
    const seedKind = seedRowAtPoint(point.x, point.y, SEED_ROWS_TOP, SEED_ROW_HEIGHT);
    if (seedKind) {
      world.buySeed(seedKind);
      return;
    }
    const plot = plotAtPoint(point.x, point.y);
    if (plot) {
      const job = world.state.tool === TOOL_SEED ? 'plant'
        : world.state.tool === TOOL_WATER ? 'water' : 'harvest';
      world.queueJob(job, plot.bed, plot.slot);
    }
  }

  function handleChoiceKey(code) {
    const choice = keyChoice(code);
    if (!choice) return;
    if (choice.seed) {
      world.state.selectedSeed = choice.seed;
      world.state.tool = TOOL_SEED;
    } else if (choice.tool) {
      world.state.tool = choice.tool;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    handleChoiceKey(event.code);
  });

  function playSounds(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_SELL) audio.coin();
  }

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const taken = input.take();
    if (taken.click) handleClick(taken.click);
    if (taken.actions & ACTION_SELL && screen === SCREEN_PLAY) sell();
    if (taken.actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (taken.actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_SUMMARY) {
        world.state.summary = null;
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) endDay();
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        playSounds(world.step(STEP));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Senja Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
