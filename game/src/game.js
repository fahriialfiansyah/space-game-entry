// The rules of a survey run: the screens (title, flight, chart, docked, surface, report), the clock,
// fuel and hull, hazards, scans and their effects, docking, landing, the wormhole and the ending.
import { HAZARD, SHIP, SKIM, TIME, UPGRADES } from './config.js';
import { createRng } from './rng.js';
import { generateSector, placeBelts } from './sector.js';
import { createShip, applyUpgrade, recordTrail, shipSpeed } from './ship.js';
import { hitsBody, stepShip } from './physics.js';
import { createScanner, updateScanner } from './scanner.js';
import { rollDiscovery } from './discoveries.js';
import { addEntry, ageLog, createLog } from './logbook.js';
import { canBoard, createExpedition, stepRover } from './surface.js';
import { canSkim, PLANET_KINDS } from './planet-kinds.js';

export const MODE = { TITLE: 'title', FLIGHT: 'flight', CHART: 'chart', DOCKED: 'docked', SURFACE: 'surface', REPORT: 'report' };

const CHART_SENSOR = 2700;
const POI_SENSOR = 1500;
const DOCK_RANGE = 130;
const LAND_RANGE = 230;

/** A new run on `seed`, sitting at the title screen. */
export function createGame(seed) {
  const sector = generateSector(seed);
  placeBelts(sector, 0);
  const ship = createShip(sector.station);
  return {
    seed,
    mode: MODE.TITLE,
    sector,
    ship,
    scanner: createScanner(),
    log: createLog(),
    time: 0,
    clock: 0,
    expedition: null,
    toasts: [],
    banner: null,
    waypoint: null,
    dockedAt: null,
    events: [],
    particles: [],
    rng: createRng(seed ^ 0x5eed),
    camera: { x: ship.x, y: ship.y, zoom: 0.85 },
    outcome: null,
    endTimer: 0,
    stalled: 0,
    skimming: false,
    hazard: '',
    stats: { surveys: 0, digs: 0, charted: 0 },
  };
}

/** The current mission day, starting at day 1. */
export function missionDay(game) {
  return 1 + game.time / TIME.secondsPerDay;
}

/** Start flying from the title screen. */
export function launch(game) {
  game.mode = MODE.FLIGHT;
  addEntry(game.log, { day: missionDay(game), place: 'Hearthlight Station', title: 'Lanternfish departs', value: 0, icon: 'ship', tone: 'dim' });
  chartNearby(game);
}

/** One fixed step of the whole game under `controls`. */
export function stepGame(game, controls, dt) {
  game.clock += dt;
  ageLog(game.log, dt);
  ageToasts(game, dt);
  stepParticles(game, dt);
  if (game.mode === MODE.TITLE) {
    placeBelts(game.sector, game.clock);
    if (controls.confirm) launch(game);
    return;
  }
  if (game.mode === MODE.REPORT) return;
  if (game.mode === MODE.CHART) {
    if (controls.chart || controls.cancel) game.mode = MODE.FLIGHT;
    if (controls.click) setWaypointNear(game, controls.click.x, controls.click.y);
    return;
  }
  if (game.mode === MODE.DOCKED) {
    stepDocked(game, controls);
    return;
  }
  game.time += dt;
  if (missionDay(game) >= TIME.missionDays + 1) return endRun(game, 'timeout');
  if (game.mode === MODE.SURFACE) {
    stepSurface(game, controls, dt);
    return;
  }
  stepFlight(game, controls, dt);
}

function stepFlight(game, controls, dt) {
  const { ship, sector } = game;
  if (controls.chart) {
    game.mode = MODE.CHART;
    return;
  }
  if (controls.click) setWaypointNear(game, controls.click.x, controls.click.y);
  placeBelts(sector, game.time);
  stepShip(ship, sector, controls, dt);
  recordTrail(ship);
  if (ship.thrusting) emitExhaust(game);
  ship.hitFlash = Math.max(0, ship.hitFlash - dt * 2);

  applyHazards(game, dt);
  applySkimming(game, controls, dt);
  chartNearby(game);

  const surveyed = updateScanner(game.scanner, ship, sector, controls.scan, dt);
  if (surveyed) completeSurvey(game, surveyed);

  passWormholes(game);
  if (controls.interact) tryInteract(game);
  if (game.waypoint && Math.hypot(game.waypoint.x - ship.x, game.waypoint.y - ship.y) < 160) game.waypoint = null;

  if (ship.hull <= 0) return endRun(game, 'destroyed');
  if (ship.fuel <= 0 && shipSpeed(ship) < 20 && !nearDock(game)) {
    game.stalled += dt;
    if (game.stalled > 5) return endRun(game, 'stranded');
  } else game.stalled = 0;
  if (game.outcome === 'victory') {
    game.endTimer += dt;
    if (game.endTimer > 3.5) game.mode = MODE.REPORT;
  }
}

/** Heat near stars, rocks in the belts, storms in red nebulae, and hard contact with any body. */
function applyHazards(game, dt) {
  const { ship, sector } = game;
  game.hazard = '';
  for (const star of sector.systems) {
    const d = Math.hypot(star.x - ship.x, star.y - ship.y);
    if (d < star.corona) {
      const depth = 1 + ((star.corona - d) / star.corona) * 3;
      damage(game, HAZARD.coronaHeat * depth * dt, false);
      game.hazard = 'CORONA HEAT';
    }
  }
  for (const nebula of sector.nebulae) {
    if (!nebula.storm || ship.shielded) continue;
    if (Math.hypot(nebula.x - ship.x, nebula.y - ship.y) < nebula.r * 0.8) {
      damage(game, HAZARD.stormDrain * dt, false);
      game.hazard = 'RADIATION STORM';
    }
  }
  for (const belt of sector.belts) {
    for (const rock of belt.rocks) {
      const dx = ship.x - rock.x;
      const dy = ship.y - rock.y;
      const d = Math.hypot(dx, dy);
      if (d < rock.r + SHIP.radius) {
        const nx = dx / d;
        const ny = dy / d;
        const impact = -(ship.vx * nx + ship.vy * ny);
        if (impact > 0) {
          damage(game, 4 + impact * HAZARD.rockDamagePerSpeed, true);
          ship.vx += nx * impact * 1.6;
          ship.vy += ny * impact * 1.6;
          burst(game, rock.x + nx * rock.r, rock.y + ny * rock.r, '#c9b8a0', 14);
        }
        ship.x = rock.x + nx * (rock.r + SHIP.radius + 1);
        ship.y = rock.y + ny * (rock.r + SHIP.radius + 1);
      }
    }
  }
  const body = hitsBody(sector, ship.x, ship.y);
  if (body) {
    const dx = ship.x - body.x;
    const dy = ship.y - body.y;
    const d = Math.hypot(dx, dy) || 1;
    const impact = Math.max(0, -(ship.vx * dx + ship.vy * dy) / d);
    damage(game, body.kind === 'star' ? 30 : 6 + impact * 0.1, true);
    ship.x = body.x + (dx / d) * (body.r + SHIP.radius + 2);
    ship.y = body.y + (dy / d) * (body.r + SHIP.radius + 2);
    ship.vx = (dx / d) * Math.max(80, impact * 0.5);
    ship.vy = (dy / d) * Math.max(80, impact * 0.5);
  }
}

function damage(game, amount, jolt) {
  game.ship.hull = Math.max(0, game.ship.hull - amount);
  if (jolt) {
    game.ship.hitFlash = 1;
    game.events.push('hit');
  }
}

/** Holding E low over a surveyed gas giant scoops fuel at the cost of a little heat. */
function applySkimming(game, controls, dt) {
  const { ship } = game;
  game.skimming = false;
  if (!controls.interactHeld) return;
  for (const planet of game.sector.planets) {
    if (!canSkim(planet.kind) || !planet.scanned) continue;
    const gap = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.r;
    if (gap < 90 && ship.fuel < ship.tank) {
      ship.fuel = Math.min(ship.tank, ship.fuel + SKIM.fuelPerSecond * dt);
      ship.hull = Math.max(1, ship.hull - SKIM.heatPerSecond * dt);
      game.skimming = planet;
      if (game.rng.chance(0.5)) burst(game, ship.x, ship.y, PLANET_KINDS[planet.kind].glow, 1);
    }
  }
}

/** Stars and points of interest within sensor range go on the chart, and the log notes each new system. */
function chartNearby(game) {
  const { ship, sector } = game;
  for (const star of sector.systems) {
    if (star.charted) continue;
    if (Math.hypot(star.x - ship.x, star.y - ship.y) < CHART_SENSOR) chartSystem(game, star, 'Long-range sensors');
  }
  for (const poi of sector.pois) {
    if (!poi.charted && !poi.hidden && Math.hypot(poi.x - ship.x, poi.y - ship.y) < POI_SENSOR) poi.charted = true;
  }
}

function chartSystem(game, star, how) {
  star.charted = true;
  game.stats.charted += 1;
  if (game.mode === MODE.TITLE) return;
  addEntry(game.log, { day: missionDay(game), place: `${star.name} system`, title: `${how}: system charted`, value: 25, icon: 'star', tone: 'day' });
  game.ship.data += 25;
}

/** Record a finished scan of `body` and apply what it found. */
export function completeSurvey(game, body) {
  const { ship, sector } = game;
  const find = rollDiscovery(body);
  body.scanned = true;
  body.charted = true;
  body.discovery = find;
  ship.data += find.value;
  game.stats.surveys += 1;
  const place = body.name;
  let note = '';
  if (find.effect === 'reveal') {
    const next = sector.systems.filter((s) => !s.charted).sort((a, b) => b.tier - a.tier)[0];
    if (next) {
      chartSystem(game, next, 'Old star chart');
      note = `New system on the chart: ${next.name}`;
    }
  } else if (find.effect === 'fuel') {
    ship.fuel = ship.tank;
    note = 'Fuel tank refilled';
  } else if (find.effect === 'repair') {
    ship.hull = Math.min(ship.hullMax, ship.hull + 45);
    note = 'Hull +45';
  } else if (find.effect === 'fragment') {
    ship.fragments += 1;
    note = `Signal fragments ${ship.fragments} / 3`;
    const nextBeacon = sector.pois.find((p) => p.kind === 'beacon' && p.fragment === ship.fragments + 1);
    if (nextBeacon && !nextBeacon.scanned) {
      nextBeacon.charted = true;
      note = `Fragment ${ship.fragments} / 3 · it points to the ${nextBeacon.name}`;
    }
    if (ship.fragments >= 3) {
      const vesper = sector.pois.find((p) => p.kind === 'vesper');
      vesper.hidden = false;
      vesper.charted = true;
      note = 'Signal triangulated: the Vesper is on the chart';
      game.waypoint = { x: vesper.x, y: vesper.y, body: vesper };
      game.events.push('fragment');
    }
  } else if (find.effect === 'gate') {
    for (const poi of sector.pois) if (poi.kind === 'wormhole') {
      poi.charted = true;
      poi.scanned = true;
    }
    note = 'Exit lens charted across the Reach';
  } else if (find.effect === 'sites') note = 'Land with E to send the rover';
  else if (find.effect === 'skim') note = 'Hold E in the upper air to skim fuel';
  else if (find.effect === 'dock') note = 'Dock with E';
  else if (find.effect === 'victory') {
    game.outcome = 'victory';
    game.events.push('victory');
  }
  addEntry(game.log, { day: missionDay(game), place, title: find.title, value: find.value, icon: body.kind, tone: find.effect });
  game.toasts.push({ title: find.title, text: find.text, note, value: find.value, place, kind: body.kind, age: 0, life: 5.5 });
  game.events.push('discovery');
  burst(game, body.x, body.y, '#5ff3ff', 30);
}

/** Fly into a charted lens to come out of its twin across the Reach. */
function passWormholes(game) {
  const { ship, sector } = game;
  for (const gate of sector.pois) {
    if (gate.kind !== 'wormhole' || !gate.scanned) continue;
    if (Math.hypot(gate.x - ship.x, gate.y - ship.y) < gate.r * 0.45) {
      const exit = sector.pois.find((p) => p.id === gate.exit);
      const speed = Math.max(140, shipSpeed(ship));
      const a = Math.atan2(ship.vy, ship.vx);
      ship.x = exit.x + Math.cos(a) * exit.r * 1.3;
      ship.y = exit.y + Math.sin(a) * exit.r * 1.3;
      ship.vx = Math.cos(a) * speed;
      ship.vy = Math.sin(a) * speed;
      ship.trail.length = 0;
      game.camera.x = ship.x;
      game.camera.y = ship.y;
      game.banner = { text: `Through the lens: ${exit.name}`, age: 0 };
      game.events.push('warp');
      chartNearby(game);
      return;
    }
  }
}

function nearDock(game) {
  const { ship, sector } = game;
  const docks = [sector.station, ...sector.pois.filter((p) => p.kind === 'outpost')];
  return docks.find((d) => Math.hypot(d.x - ship.x, d.y - ship.y) - d.r < DOCK_RANGE) ?? null;
}

/** What pressing E would do right now, for the HUD prompt: dock, land, or nothing. */
export function interactionHint(game) {
  const { ship, sector } = game;
  const dock = nearDock(game);
  if (dock) return shipSpeed(ship) < 140 ? { kind: 'dock', label: `E  Dock at ${dock.name}` } : { kind: 'slow', label: 'Slow down to dock' };
  for (const planet of sector.planets) {
    const gap = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.r;
    if (gap > LAND_RANGE) continue;
    if (canSkim(planet.kind) && planet.scanned) return { kind: 'skim', label: game.skimming ? 'Skimming fuel…' : 'Hold E low to skim fuel' };
    if (!planet.landable) continue;
    if (!planet.scanned) return { kind: 'scan', label: 'Survey before landing' };
    if (planet.sites.length && planet.sites.every((s) => s.dug)) return { kind: 'done', label: 'All sites dug' };
    return shipSpeed(ship) < 160 ? { kind: 'land', label: `E  Land rover on ${planet.name}` } : { kind: 'slow', label: 'Slow down to land' };
  }
  return null;
}

function tryInteract(game) {
  const hint = interactionHint(game);
  if (!hint) return;
  if (hint.kind === 'dock') {
    game.dockedAt = nearDock(game);
    game.mode = MODE.DOCKED;
    game.ship.vx = 0;
    game.ship.vy = 0;
    game.events.push('dock');
    if (!game.dockedAt.scanned && game.dockedAt.kind === 'outpost') completeSurvey(game, game.dockedAt);
  } else if (hint.kind === 'land') {
    const planet = game.sector.planets.find((p) => Math.hypot(p.x - game.ship.x, p.y - game.ship.y) - p.r < LAND_RANGE && p.landable);
    game.expedition = createExpedition(planet);
    game.mode = MODE.SURFACE;
    game.ship.vx *= 0.1;
    game.ship.vy *= 0.1;
    game.events.push('land');
  }
}

/** Prices at a dock: free at home, paid in data at the outpost. */
export function dockPrices(game) {
  const home = game.dockedAt?.home;
  return { fuel: home ? 0 : 3, hull: home ? 0 : 4, upgrades: home };
}

function stepDocked(game, controls) {
  const { ship } = game;
  const prices = dockPrices(game);
  if (controls.digit === 1) {
    const need = Math.ceil(ship.tank - ship.fuel);
    const units = prices.fuel ? Math.min(need, Math.floor(ship.data / prices.fuel)) : need;
    ship.fuel += units;
    ship.data -= units * prices.fuel;
    game.events.push('dock');
  } else if (controls.digit === 2) {
    const need = Math.ceil(ship.hullMax - ship.hull);
    const units = prices.hull ? Math.min(need, Math.floor(ship.data / prices.hull)) : need;
    ship.hull = Math.min(ship.hullMax, ship.hull + units);
    ship.data -= units * prices.hull;
    game.events.push('dock');
  } else if (prices.upgrades && controls.digit >= 3 && controls.digit <= 6) {
    const upgrade = UPGRADES[controls.digit - 3];
    if (!ship.upgrades.has(upgrade.id) && ship.data >= upgrade.cost) {
      ship.data -= upgrade.cost;
      applyUpgrade(ship, upgrade.id);
      addEntry(game.log, { day: missionDay(game), place: game.dockedAt.name, title: `Fitted: ${upgrade.name}`, value: 0, icon: 'ship', tone: 'dim' });
      game.events.push('fragment');
    }
  }
  if (controls.interact || controls.cancel || controls.confirm) {
    game.mode = MODE.FLIGHT;
    const d = game.dockedAt;
    game.ship.x = d.x + d.r + 60;
    game.dockedAt = null;
  }
}

function stepSurface(game, controls, dt) {
  const ex = game.expedition;
  const site = stepRover(ex, controls, dt);
  if (Math.abs(ex.rover.speed) > 30 && game.rng.chance(0.4)) {
    ex.dust.push({ x: ex.rover.x - Math.cos(ex.rover.angle) * 16, y: ex.rover.y - Math.sin(ex.rover.angle) * 16, life: 1, size: game.rng.range(4, 9) });
  }
  for (const d of ex.dust) d.life -= dt * 1.4;
  ex.dust = ex.dust.filter((d) => d.life > 0);
  if (site) {
    game.ship.data += site.value;
    game.stats.digs += 1;
    addEntry(game.log, { day: missionDay(game), place: ex.planet.name, title: site.title, value: site.value, icon: site.icon, tone: 'dig' });
    game.toasts.push({ title: site.title, text: `Dug up on ${ex.planet.name}. ${ex.sites.filter((s) => !s.dug).length} sites left.`, note: '', value: site.value, place: ex.planet.name, kind: site.icon, age: 0, life: 4.5 });
    game.events.push('discovery');
  }
  if (ex.battery <= 0) {
    game.time += TIME.secondsPerDay * 4;
    game.banner = { text: 'Rover battery flat: winched back (4 days lost)', age: 0 };
    leaveSurface(game);
  } else if (controls.interact && canBoard(ex)) leaveSurface(game);
}

function leaveSurface(game) {
  game.expedition.planet.landed = true;
  game.expedition = null;
  game.mode = MODE.FLIGHT;
  game.events.push('launch');
}

/** Click on the chart or in flight: set a waypoint, snapping to the nearest charted body. */
export function setWaypointNear(game, x, y) {
  const { sector } = game;
  let best = null;
  const candidates = [sector.station, ...sector.systems.filter((s) => s.charted), ...sector.planets.filter((p) => p.star.charted), ...sector.pois.filter((p) => p.charted && !p.hidden)];
  for (const body of candidates) {
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < Math.max(260, body.r * 2) && (!best || d < best.d)) best = { body, d };
  }
  game.waypoint = best ? { x: best.body.x, y: best.body.y, body: best.body } : { x, y, body: null };
}

function endRun(game, outcome) {
  game.outcome = outcome;
  game.mode = MODE.REPORT;
  game.events.push(outcome === 'victory' ? 'victory' : 'alarm');
}

/** The rank the report gives for the data a run brought home. */
export function surveyRank(game) {
  const data = game.log.total;
  if (game.outcome === 'victory' && data > 3000) return 'Master Cartographer';
  if (game.outcome === 'victory') return 'Signal Finder';
  if (data > 2000) return 'Senior Surveyor';
  if (data > 800) return 'Surveyor';
  return 'Cadet';
}

function emitExhaust(game) {
  const { ship, rng } = game;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i += 1) {
    const spread = rng.range(-0.25, 0.25);
    const speed = rng.range(160, 260) * Math.abs(ship.thrusting);
    game.particles.push({
      x: ship.x + Math.cos(back) * 16,
      y: ship.y + Math.sin(back) * 16,
      vx: ship.vx * 0.6 + Math.cos(back + spread) * speed,
      vy: ship.vy * 0.6 + Math.sin(back + spread) * speed,
      life: rng.range(0.3, 0.6),
      max: 0.6,
      color: ship.thrusting > 1 ? '#9fd8ff' : '#ffb060',
      size: rng.range(2, 4),
    });
  }
}

function burst(game, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = game.rng.range(0, Math.PI * 2);
    const s = game.rng.range(40, 220);
    game.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: game.rng.range(0.4, 1.1), max: 1.1, color, size: game.rng.range(1.5, 3.5) });
  }
}

function stepParticles(game, dt) {
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.97;
    p.vy *= 0.97;
    p.life -= dt;
  }
  if (game.particles.length > 600) game.particles.splice(0, game.particles.length - 600);
  game.particles = game.particles.filter((p) => p.life > 0);
}

function ageToasts(game, dt) {
  for (const t of game.toasts) t.age += dt;
  game.toasts = game.toasts.filter((t) => t.age < t.life);
  if (game.banner) {
    game.banner.age += dt;
    if (game.banner.age > 3.5) game.banner = null;
  }
}

