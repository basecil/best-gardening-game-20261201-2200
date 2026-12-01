// The game's rules and state, with no drawing and no browser in it: the beds
// and plots, soil moisture that carries between days, the four crops on their
// own schedules, the season that rewards one crop, the water tank, the seed
// and harvest inventories, and the gardener who walks to each job. step()
// advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound.
import { BED, CROP_ORDER, CROPS, GARDENER, SEASON_DAYS, SEASONS, START, WEATHER, plotRect } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_SELL = 8;
export const EVENT_DAY = 16;
export const EVENT_BUY = 32;
export const EVENT_ERROR = 64;

export const TOOL_SEED = 'seed';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

/** Season index (0-3) for a day number starting at 1. */
export function seasonIndex(day) {
  return Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length;
}

/** Day within the current season, 1..SEASON_DAYS. */
export function dayInSeason(day) {
  return ((day - 1) % SEASON_DAYS) + 1;
}

/** The crop the given day's season favours. */
export function favouriteCrop(day) {
  return SEASONS[seasonIndex(day)].favourite;
}

/** Visual stage of a plot's crop: -1 empty, 0 seed, 1 sprout, 2 growing, 3 bush, 4 ready. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const days = CROPS[plot.crop].days;
  if (plot.growth <= 0) return 0;
  if (plot.growth >= days) return 4;
  return 1 + Math.floor((plot.growth / days) * 3);
}

/** Sell value of one crop, with the season bonus when it is the favourite. */
export function sellValue(crop, day) {
  const base = CROPS[crop].value;
  return favouriteCrop(day) === crop ? Math.round(base * 1.5) : base;
}

function rollWeather(random) {
  const roll = random();
  let edge = 0;
  for (const entry of WEATHER) {
    edge += entry.chance;
    if (roll < edge) return entry.kind;
  }
  return 'sunny';
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < BED.count * BED.plots; index += 1) {
    plots.push({ crop: null, growth: 0, moisture: 0 });
  }
  const state = {
    day: 1,
    coins: START.coins,
    earned: 0,
    harvests: 0,
    tank: START.tank,
    weather: 'sunny',
    seeds: { ...START.seeds },
    basket: { radish: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    plots,
    gardener: { x: 300, y: 640, tx: 300, ty: 640, facing: 1, acting: 0, actKind: null },
    queue: [],
    tool: TOOL_SEED,
    selectedSeed: 'radish',
    message: 'Plant seeds, water them, harvest when ripe.',
    messageT: 0,
    floats: [],
    summary: null,
    best: 0,
  };

  function reset() {
    state.day = 1;
    state.coins = START.coins;
    state.earned = 0;
    state.harvests = 0;
    state.tank = START.tank;
    state.weather = 'sunny';
    state.seeds = { ...START.seeds };
    state.basket = { radish: 0, carrot: 0, tomato: 0, pumpkin: 0 };
    for (const plot of plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.moisture = 0;
    }
    state.gardener.x = 300;
    state.gardener.y = 640;
    state.gardener.tx = 300;
    state.gardener.ty = 640;
    state.gardener.acting = 0;
    state.gardener.actKind = null;
    state.queue.length = 0;
    state.tool = TOOL_SEED;
    state.selectedSeed = 'radish';
    state.message = 'Plant seeds, water them, harvest when ripe.';
    state.messageT = 0;
    state.floats.length = 0;
    state.summary = null;
  }

  function setMessage(text) {
    state.message = text;
    state.messageT = 4;
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color, t: 0 });
    if (state.floats.length > 12) state.floats.shift();
  }

  function plotAt(bed, slot) {
    return plots[bed * BED.plots + slot];
  }

  function plotFront(bed, slot) {
    const rect = plotRect(bed, slot);
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height + 4 };
  }

  /** Queue a job for the gardener at a plot; the click answers at once with a flash. */
  function queueJob(kind, bed, slot) {
    state.queue.push({ kind, bed, slot });
    const spot = plotFront(bed, slot);
    state.gardener.tx = spot.x;
    state.gardener.ty = spot.y;
  }

  function doPlant(bed, slot) {
    const plot = plotAt(bed, slot);
    const kind = state.selectedSeed;
    if (plot.crop) {
      setMessage('That plot is already planted.');
      return EVENT_ERROR;
    }
    if (state.seeds[kind] <= 0) {
      setMessage(`No ${CROPS[kind].name} seeds left — click the seed row to buy more.`);
      return EVENT_ERROR;
    }
    state.seeds[kind] -= 1;
    plot.crop = kind;
    plot.growth = 0;
    const rect = plotRect(bed, slot);
    addFloat(rect.x + rect.width / 2, rect.y + 30, CROPS[kind].name, '#2e7d32');
    state.gardener.actKind = 'plant';
    state.gardener.acting = 0.35;
    return EVENT_PLANT;
  }

  function doWater(bed, slot) {
    const plot = plotAt(bed, slot);
    if (state.tank <= 0) {
      setMessage('The tank is empty — end the day to refill it.');
      return EVENT_ERROR;
    }
    if (plot.moisture >= 2) {
      setMessage('That soil is already soaked.');
      return EVENT_ERROR;
    }
    state.tank -= 1;
    plot.moisture = Math.min(2, plot.moisture + 1);
    const rect = plotRect(bed, slot);
    addFloat(rect.x + rect.width / 2, rect.y + 30, 'Watered', '#2f7fc4');
    state.gardener.actKind = 'water';
    state.gardener.acting = 0.5;
    return EVENT_WATER;
  }

  function doHarvest(bed, slot) {
    const plot = plotAt(bed, slot);
    if (!plot.crop) {
      setMessage('Nothing to harvest there yet.');
      return EVENT_ERROR;
    }
    if (plot.growth < CROPS[plot.crop].days) {
      setMessage(`${CROPS[plot.crop].name} is not ripe yet — keep watering it.`);
      return EVENT_ERROR;
    }
    const kind = plot.crop;
    state.basket[kind] += 1;
    state.harvests += 1;
    plot.crop = null;
    plot.growth = 0;
    const rect = plotRect(bed, slot);
    addFloat(rect.x + rect.width / 2, rect.y + 30, `+1 ${CROPS[kind].name}`, '#b8860b');
    state.gardener.actKind = 'harvest';
    state.gardener.acting = 0.4;
    return EVENT_HARVEST;
  }

  function buySeed(kind) {
    const cost = CROPS[kind].cost;
    if (state.coins < cost) {
      setMessage(`Need ${cost} coins for a ${CROPS[kind].name} seed.`);
      return EVENT_ERROR;
    }
    state.coins -= cost;
    state.seeds[kind] += 1;
    state.selectedSeed = kind;
    state.tool = TOOL_SEED;
    setMessage(`Bought a ${CROPS[kind].name} seed. Click an empty plot to plant it.`);
    return EVENT_BUY;
  }

  function sellBasket() {
    let total = 0;
    let count = 0;
    for (const kind of CROP_ORDER) {
      total += state.basket[kind] * sellValue(kind, state.day);
      count += state.basket[kind];
      state.basket[kind] = 0;
    }
    if (count === 0) {
      setMessage('The basket is empty — harvest something ripe first.');
      return EVENT_ERROR;
    }
    state.coins += total;
    state.earned += total;
    setMessage(`Sold ${count} crop${count === 1 ? '' : 's'} for ${total} coins.`);
    return EVENT_SELL;
  }

  /**
   * End the day: watered crops grow (the season's favourite grows an extra
   * stage), soil dries by one, the weather rolls for tomorrow, rain soaks
   * every plot, and the tank refills. Returns a summary for the panel.
   */
  function endDay() {
    const favourite = favouriteCrop(state.day);
    let grew = 0;
    let ready = 0;
    let thirsty = 0;
    for (const plot of plots) {
      if (!plot.crop) continue;
      if (plot.moisture > 0) {
        plot.growth += plot.crop === favourite ? 2 : 1;
        plot.moisture -= 1;
        grew += 1;
      } else {
        thirsty += 1;
      }
      if (plot.growth >= CROPS[plot.crop].days) ready += 1;
    }
    state.day += 1;
    state.weather = rollWeather(random);
    if (state.weather === 'rain') {
      for (const plot of plots) plot.moisture = 2;
    }
    state.tank = START.tankMax;
    const season = SEASONS[seasonIndex(state.day)];
    const lines = [
      `Day ${state.day} — ${season.name}, day ${dayInSeason(state.day)} of ${SEASON_DAYS}.`,
      `${grew} crop${grew === 1 ? '' : 's'} grew${thirsty > 0 ? `, ${thirsty} thirsty (no water)` : ''}.`,
      ready > 0 ? `${ready} crop${ready === 1 ? ' is' : 's are'} ripe — harvest them!` : 'Nothing ripe yet.',
      state.weather === 'rain'
        ? 'Rain today — every bed is soaked for free.'
        : state.weather === 'cloudy'
          ? 'Cloudy today — gentle sun, soil dries slowly.'
          : 'Sunny today — water early, soil dries fast.',
      `${season.name} loves ${CROPS[season.favourite].name} — it grows twice as fast and sells for +50%.`,
    ];
    state.summary = { lines, day: state.day };
    return EVENT_DAY;
  }

  /** Move the gardener, run the queued jobs, fade floats and messages. */
  function step(dt) {
    let events = 0;
    const gardener = state.gardener;
    if (gardener.acting > 0) {
      gardener.acting = Math.max(0, gardener.acting - dt);
    } else if (state.queue.length > 0) {
      const job = state.queue[0];
      const spot = plotFront(job.bed, job.slot);
      const dx = spot.x - gardener.x;
      const dy = spot.y - gardener.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        state.queue.shift();
        if (job.kind === 'plant') events |= doPlant(job.bed, job.slot);
        else if (job.kind === 'water') events |= doWater(job.bed, job.slot);
        else events |= doHarvest(job.bed, job.slot);
      } else {
        const move = Math.min(dist, GARDENER.speed * dt);
        gardener.x += (dx / dist) * move;
        gardener.y += (dy / dist) * move;
        gardener.facing = dx >= 0 ? 1 : -1;
      }
    }
    for (let index = state.floats.length - 1; index >= 0; index -= 1) {
      const float = state.floats[index];
      float.t += dt;
      float.y -= 28 * dt;
      if (float.t > 1) state.floats.splice(index, 1);
    }
    if (state.messageT > 0) state.messageT = Math.max(0, state.messageT - dt);
    return events;
  }

  reset();
  return {
    state,
    reset,
    queueJob,
    buySeed,
    sellBasket,
    endDay,
    step,
    plotAt,
    plotFront,
  };
}
