// Rover expeditions: land on a surveyed world, drive its surface to the flagged dig sites on a
// limited battery, dig each one up, and get back to the lander before the battery runs dry.
import { ROVER, SURFACE } from './config.js';
import { rollSites } from './discoveries.js';
import { createRng } from './rng.js';

/** A landing on `planet`: lander at the left, sites across the map, boulders in between. */
export function createExpedition(planet) {
  const rng = createRng(planet.seed + 3);
  const lander = { x: 240, y: SURFACE.height / 2 };
  if (planet.sites.length === 0) planet.sites = rollSites(planet, SURFACE);
  const boulders = [];
  for (let i = 0; i < 60; i += 1) {
    const b = { x: rng.range(80, SURFACE.width - 80), y: rng.range(80, SURFACE.height - 80), r: rng.range(12, 34) };
    const nearSite = planet.sites.some((s) => Math.hypot(s.x - b.x, s.y - b.y) < 110);
    if (!nearSite && Math.hypot(lander.x - b.x, lander.y - b.y) > 160) boulders.push(b);
  }
  return {
    planet,
    width: SURFACE.width,
    height: SURFACE.height,
    lander,
    rover: { x: lander.x + 70, y: lander.y + 10, angle: 0, speed: 0 },
    battery: ROVER.battery,
    sites: planet.sites,
    boulders,
    tracks: [],
    digTarget: null,
    digProgress: 0,
    dust: [],
  };
}

/** The undug site nearest the rover within reach, or null. */
export function siteInReach(expedition) {
  const { rover } = expedition;
  let best = null;
  for (const site of expedition.sites) {
    if (site.dug) continue;
    const d = Math.hypot(site.x - rover.x, site.y - rover.y);
    if (d < ROVER.digRange && (!best || d < best.d)) best = { site, d };
  }
  return best ? best.site : null;
}

/** True when the rover is parked close enough to the lander to board it. */
export function canBoard(expedition) {
  const { rover, lander } = expedition;
  return Math.hypot(rover.x - lander.x, rover.y - lander.y) < ROVER.boardRange;
}

/**
 * Drive and dig for dt. Returns the site whose dig just finished, or null. Boulders stop the rover;
 * the battery drains only while the wheels turn.
 */
export function stepRover(expedition, controls, dt) {
  const { rover } = expedition;
  rover.angle += controls.turn * ROVER.turnRate * dt;
  const wanted = expedition.battery > 0 ? (controls.thrust ? ROVER.speed : controls.retro ? -ROVER.speed * 0.5 : 0) : 0;
  rover.speed += (wanted - rover.speed) * Math.min(1, dt * 4);
  const nx = rover.x + Math.cos(rover.angle) * rover.speed * dt;
  const ny = rover.y + Math.sin(rover.angle) * rover.speed * dt;
  const blocked = expedition.boulders.some((b) => Math.hypot(b.x - nx, b.y - ny) < b.r + 14);
  if (!blocked && nx > 20 && ny > 20 && nx < expedition.width - 20 && ny < expedition.height - 20) {
    rover.x = nx;
    rover.y = ny;
  } else rover.speed *= -0.3;
  if (Math.abs(rover.speed) > 5) {
    expedition.battery = Math.max(0, expedition.battery - ROVER.drainPerSecond * dt * (Math.abs(rover.speed) / ROVER.speed));
    expedition.tracks.push(rover.x, rover.y, rover.angle);
    if (expedition.tracks.length > 3 * 600) expedition.tracks.splice(0, 3);
  }

  const site = siteInReach(expedition);
  if (site !== expedition.digTarget) {
    expedition.digTarget = site;
    expedition.digProgress = 0;
  }
  if (site && controls.scan && Math.abs(rover.speed) < 20) {
    expedition.digProgress += dt / ROVER.digSeconds;
    if (expedition.digProgress >= 1) {
      site.dug = true;
      expedition.digProgress = 0;
      expedition.digTarget = null;
      return site;
    }
  }
  return null;
}
