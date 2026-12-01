// The screenshot scenes behind ?shot=cover|planting|watering|harvest. Each one
// plays the real rules forward from a fresh world for a fixed number of days,
// steered by a scripted gardener (plant, water, harvest, buy, sell, end the
// day), so the frame is what a real game looks like and the same seed always
// gives the same frame. The gardener is then staged mid-action for the shot.
// Plant jobs name their crop outright: buying a seed also selects it, so the
// script never relies on the selected seed surviving a buy.
import { CROPS, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Step the world until the gardener's queue is empty and the action is done. */
function settle(world, seconds) {
  const steps = Math.ceil(seconds / STEP);
  for (let index = 0; index < steps; index += 1) world.step(STEP);
}

function waitForJobs(world) {
  let guard = 0;
  while ((world.state.queue.length > 0 || world.state.gardener.acting > 0) && guard < 20000) {
    world.step(STEP);
    guard += 1;
  }
}

/** Buy seeds of a kind until `count` are held (when affordable). */
function ensureSeed(world, kind, count) {
  let guard = 0;
  while (world.state.seeds[kind] < count && world.state.coins >= CROPS[kind].cost && guard < 12) {
    world.buySeed(kind);
    guard += 1;
  }
}

/** Run one scripted job: plant/water/harvest at a plot, or buy/sell/end day. */
function runJob(world, job) {
  if (job.kind === 'buy') {
    ensureSeed(world, job.crop, job.count ?? 1);
    return;
  }
  if (job.kind === 'sell') {
    world.sellBasket();
    return;
  }
  if (job.kind === 'end') {
    world.endDay();
    world.state.summary = null;
    return;
  }
  if (job.kind === 'plant') {
    world.state.selectedSeed = job.crop;
    ensureSeed(world, job.crop, 1);
  }
  world.queueJob(job.kind, job.bed, job.slot);
  waitForJobs(world);
}

function runPlan(world, days) {
  for (const day of days) {
    for (const job of day) runJob(world, job);
  }
  settle(world, 1.2);
  world.state.summary = null;
  world.state.floats.length = 0;
}

function stageGardener(world, bed, slot, tool, actKind, acting) {
  const spot = world.plotFront(bed, slot);
  const gardener = world.state.gardener;
  // Stand at the plot's right edge, so the plant itself stays readable.
  gardener.x = spot.x + 62;
  gardener.y = spot.y;
  gardener.tx = spot.x + 62;
  gardener.ty = spot.y;
  gardener.facing = -1;
  gardener.actKind = actKind;
  gardener.acting = acting;
  world.state.tool = tool;
}

const plant = (bed, slot, crop) => ({ kind: 'plant', bed, slot, crop });
const water = (bed, slot) => ({ kind: 'water', bed, slot });
const harvest = (bed, slot) => ({ kind: 'harvest', bed, slot });
const buy = (crop, count) => ({ kind: 'buy', crop, count: count ?? 1 });
const sell = { kind: 'sell' };
const end = { kind: 'end' };

/**
 * The cover: day 9, Summer — beds at every stage, a basket with a harvest,
 * coins in hand, the can tilted over a tomato. Coin budget traced in SPEC.md.
 */
function stageCover(world) {
  world.reset();
  // Day 1 (Spring): radish x2, carrot x2, tomato x2, pumpkin x1; water all 7.
  runPlan(world, [[
    buy('carrot'), buy('tomato'), buy('pumpkin'),
    plant(0, 0, 'radish'), plant(0, 1, 'radish'),
    plant(0, 2, 'carrot'), plant(0, 3, 'carrot'),
    plant(1, 0, 'tomato'), plant(1, 1, 'tomato'),
    plant(1, 2, 'pumpkin'),
    water(0, 0), water(0, 1), water(0, 2), water(0, 3),
    water(1, 0), water(1, 1), water(1, 2),
    end,
  ]]);
  // Day 2: water everything.
  runPlan(world, [[
    water(0, 0), water(0, 1), water(0, 2), water(0, 3),
    water(1, 0), water(1, 1), water(1, 2),
    end,
  ]]);
  // Day 3: harvest the fast crops, sell, replant tomatoes and a pumpkin.
  runPlan(world, [[
    harvest(0, 0), harvest(0, 1), harvest(0, 2), harvest(0, 3),
    sell,
    buy('tomato', 2), buy('pumpkin'),
    plant(0, 0, 'tomato'), plant(0, 1, 'tomato'), plant(0, 2, 'pumpkin'),
    water(0, 0), water(0, 1), water(0, 2),
    water(1, 0), water(1, 1), water(1, 2),
    end,
  ]]);
  // Days 4-5: water everything.
  for (let day = 4; day <= 5; day += 1) {
    runPlan(world, [[
      water(0, 0), water(0, 1), water(0, 2),
      water(1, 0), water(1, 1), water(1, 2),
      end,
    ]]);
  }
  // Day 6: harvest ripe tomatoes, plant carrots and radishes in bed 3.
  runPlan(world, [[
    harvest(1, 0), harvest(1, 1),
    buy('carrot', 2), buy('radish', 2),
    plant(1, 0, 'carrot'), plant(1, 1, 'carrot'),
    plant(2, 0, 'radish'), plant(2, 1, 'radish'),
    water(0, 0), water(0, 1), water(0, 2),
    water(1, 0), water(1, 1), water(1, 2), water(2, 0), water(2, 1),
    end,
  ]]);
  // Day 7: fill the last bed-1 plots (carrot, tomato); water the thirsty.
  runPlan(world, [[
    buy('tomato'),
    plant(0, 3, 'carrot'), plant(1, 3, 'tomato'),
    water(0, 0), water(0, 1), water(0, 2),
    water(1, 0), water(1, 1), water(1, 2), water(2, 0), water(2, 1),
    end,
  ]]);
  // Day 8 (Summer starts): sell the tomatoes to fund the last seeds, sow a radish.
  runPlan(world, [[
    sell,
    buy('radish'),
    plant(2, 3, 'radish'),
    water(0, 1), water(0, 2), water(1, 0), water(1, 1),
    water(1, 2), water(1, 3), water(2, 0), water(2, 3),
    end,
  ]]);
  // Day 9 (Summer): sow the last pumpkin, pick the ripe radishes, water a tomato.
  runPlan(world, [[
    buy('pumpkin'),
    plant(2, 2, 'pumpkin'),
    harvest(2, 0), harvest(2, 1),
    water(0, 0),
  ]]);
  // Leave one of each seed in the pouch for the panel.
  runPlan(world, [[buy('radish'), buy('carrot'), buy('tomato'), buy('pumpkin')]]);
  stageGardener(world, 0, 0, 'water', 'water', 0.4);
  world.state.selectedSeed = 'tomato';
  world.state.message = 'Summer loves Tomatoes — they grow twice as fast and sell for +50%.';
  return { screen: SCREEN_PLAY, best: world.state.earned };
}

/** Planting: day 2, Spring — fresh seeds, sprouts, the seed panel in hand. */
function stagePlanting(world) {
  world.reset();
  runPlan(world, [[
    buy('carrot'), buy('tomato'),
    plant(0, 0, 'radish'), plant(0, 1, 'radish'),
    plant(0, 2, 'carrot'), plant(1, 0, 'tomato'),
    water(0, 0), water(0, 1), water(0, 2), water(1, 0),
    end,
  ]]);
  // Day 2: two fresh seeds go in beside yesterday's sprouts.
  runPlan(world, [[
    plant(1, 1, 'pumpkin'), plant(1, 2, 'radish'),
    buy('radish'),
  ]]);
  stageGardener(world, 1, 2, 'seed', 'plant', 0.3);
  world.state.selectedSeed = 'radish';
  world.state.message = 'Plant seeds, water them, harvest when ripe.';
  return { screen: SCREEN_PLAY, best: world.state.earned };
}

/** Watering: day 3 — the can tilted, droplets falling, soil gone dark. */
function stageWatering(world) {
  world.reset();
  runPlan(world, [[
    buy('carrot'), buy('tomato'),
    plant(0, 0, 'radish'), plant(0, 1, 'radish'),
    plant(0, 2, 'carrot'), plant(0, 3, 'carrot'),
    plant(1, 0, 'tomato'), plant(1, 1, 'tomato'),
    water(0, 0), water(0, 1), water(0, 2), water(0, 3),
    water(1, 0), water(1, 1),
    end,
  ]]);
  runPlan(world, [[
    water(0, 0), water(0, 1), water(0, 2), water(0, 3),
    water(1, 0), water(1, 1),
    end,
  ]]);
  // Day 3: water the row again; the gardener is caught mid-pour.
  runPlan(world, [[
    water(0, 0), water(0, 1), water(1, 0), water(1, 1),
    buy('carrot'), buy('tomato'),
  ]]);
  stageGardener(world, 1, 1, 'water', 'water', 0.4);
  world.state.message = 'Watered soil stays dark — dry soil grows nothing.';
  return { screen: SCREEN_PLAY, best: world.state.earned };
}

/** Harvest: day 10, Summer — ripe pumpkins and tomatoes, a full basket. */
function stageHarvest(world) {
  world.reset();
  // Day 1: two pumpkins, a tomato, two carrots, three radishes; water all 8.
  runPlan(world, [[
    buy('pumpkin', 2),
    plant(0, 0, 'pumpkin'), plant(0, 1, 'pumpkin'),
    plant(0, 2, 'carrot'), plant(0, 3, 'carrot'),
    plant(1, 0, 'tomato'), plant(1, 1, 'radish'),
    plant(2, 0, 'radish'), plant(2, 1, 'radish'),
    water(0, 0), water(0, 1), water(0, 2), water(0, 3),
    water(1, 0), water(1, 1), water(2, 0), water(2, 1),
    end,
  ]]);
  // Water daily through day 9; pumpkins ripen on day 7, tomatoes on day 5.
  for (let day = 2; day <= 9; day += 1) {
    runPlan(world, [[
      water(0, 0), water(0, 1), water(0, 2), water(0, 3),
      water(1, 0), water(1, 1), water(2, 0), water(2, 1),
      end,
    ]]);
  }
  // Day 10: pick both pumpkins, sow a radish where one stood.
  runPlan(world, [[
    harvest(0, 0), harvest(0, 1),
    plant(0, 0, 'radish'),
    buy('radish'),
  ]]);
  stageGardener(world, 0, 1, 'harvest', 'harvest', 0.3);
  world.state.selectedSeed = 'radish';
  world.state.message = 'Ripe crops glow gold — pick them before the season turns.';
  return { screen: SCREEN_PLAY, best: world.state.earned };
}

/**
 * Set `world` to the named scene (cover, planting, watering or harvest; any
 * other name is cover) and return the screen to draw and the best score.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'planting') return stagePlanting(world);
  if (name === 'watering') return stageWatering(world);
  if (name === 'harvest') return stageHarvest(world);
  return stageCover(world);
}
