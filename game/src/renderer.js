// Puts a frame together: paints the art once, moves the camera after the ship, and draws the
// screen for the current mode from the space, HUD, chart, surface and screen modules.
import { MODE } from './game.js';
import { predictPath } from './physics.js';
import { shipSpeed } from './ship.js';
import { paintNebulae, paintPlanet, paintStarTile, paintTerrain } from './textures.js';
import { drawBelts, drawNebulae, drawOrbits, drawParticles, drawPlanet, drawPoi, drawPrediction, drawScanBeam, drawShip, drawStar, drawStarfield, drawTrail, makeView } from './render-space.js';
import { drawBanner, drawGauges, drawKeyHints, drawLog, drawMinimap, drawTargetReadout, drawToasts, drawWarnings, drawWaypoint } from './render-hud.js';
import { drawChart } from './render-chart.js';
import { drawSurface } from './render-surface.js';
import { drawDocked, drawReport, drawTitle } from './render-screens.js';
import { SURFACE } from './config.js';

const NEBULA_SCALE = 25;

/** Paint every planet, the nebula layer and the star tiles for `sector`. */
export function createArt(sector) {
  const planets = new Map();
  for (const planet of sector.planets) planets.set(planet.id, paintPlanet(planet));
  return {
    planets,
    nebula: paintNebulae(sector, NEBULA_SCALE),
    nebulaScale: NEBULA_SCALE,
    starTiles: [paintStarTile(512, 260, 1, 11), paintStarTile(640, 120, 1.6, 12), paintStarTile(768, 40, 2.3, 13)],
    terrain: new Map(),
  };
}

/** The ground painting for a planet's landing site, painted the first time it is needed. */
export function terrainFor(art, planet) {
  if (!art.terrain.has(planet.id)) art.terrain.set(planet.id, paintTerrain(planet, SURFACE.width, SURFACE.height));
  return art.terrain.get(planet.id);
}

/** Ease the camera toward a point ahead of the ship, pulling out a little at speed; the wheel zooms. */
export function updateCamera(game, wheel, dt) {
  const { camera, ship } = game;
  if (wheel) camera.zoom = Math.max(0.3, Math.min(1.4, camera.zoom * (wheel > 0 ? 0.88 : 1.14)));
  const lead = 0.55;
  const tx = ship.x + ship.vx * lead;
  const ty = ship.y + ship.vy * lead;
  const k = Math.min(1, dt * 3);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.speedZoom = (camera.speedZoom ?? 1) + ((1 - shipSpeed(ship) / 2400) - (camera.speedZoom ?? 1)) * k;
}

/** The title screen's slow drift past the first system's outer world. */
export function titleCamera(game) {
  const star = game.sector.systems[0];
  const planet = star.planets[star.planets.length - 1];
  game.camera.x = planet.x - 380 + Math.sin(game.clock * 0.05) * 60;
  game.camera.y = planet.y + Math.cos(game.clock * 0.04) * 40;
  game.camera.zoom = 1.25;
}

/** The camera with its speed pull-out applied. */
export function viewFor(game, width, height) {
  const camera = { ...game.camera, zoom: game.camera.zoom * (game.camera.speedZoom ?? 1) };
  return makeView(camera, width, height);
}

/** Draw one frame of whatever screen `game` is on. */
export function drawFrame(ctx, game, art, width, height) {
  if (game.mode === MODE.SURFACE) {
    drawSurface(ctx, game, terrainFor(art, game.expedition.planet), width, height);
    drawLog(ctx, game, width);
    drawToasts(ctx, game, width);
    drawBanner(ctx, game, width, height);
    return;
  }
  const view = viewFor(game, width, height);
  drawSpace(ctx, game, art, view);
  if (game.mode === MODE.TITLE) {
    drawTitle(ctx, game, width, height);
    return;
  }
  if (game.mode === MODE.CHART) {
    drawChart(ctx, game, art, width, height);
    return;
  }
  drawWaypoint(ctx, game, view);
  drawGauges(ctx, game);
  drawLog(ctx, game, width);
  drawMinimap(ctx, game, height);
  drawTargetReadout(ctx, game, width, height);
  drawKeyHints(ctx, width, height);
  drawWarnings(ctx, game, width, height);
  drawToasts(ctx, game, width);
  drawBanner(ctx, game, width, height);
  if (game.mode === MODE.DOCKED) drawDocked(ctx, game, width, height);
  if (game.mode === MODE.REPORT) drawReport(ctx, game, width, height);
}

/** The world layer: everything that lives in space, back to front. */
function drawSpace(ctx, game, art, view) {
  const { sector, ship, scanner } = game;
  drawStarfield(ctx, art, game.camera, view.width, view.height, game.clock);
  drawNebulae(ctx, art, view);
  for (const star of sector.systems) drawOrbits(ctx, star, view);
  for (const star of sector.systems) drawStar(ctx, star, view, game.clock);
  drawBelts(ctx, sector, view);
  for (const planet of sector.planets) drawPlanet(ctx, planet, art, view, planet === scanner.target && game.mode !== MODE.TITLE);
  drawPoi(ctx, sector.station, view, game.clock, false);
  for (const poi of sector.pois) drawPoi(ctx, poi, view, game.clock, poi === scanner.target && game.mode !== MODE.TITLE);
  if (game.mode === MODE.TITLE) return;
  drawTrail(ctx, ship, view);
  drawPrediction(ctx, predictPath(ship, sector), view);
  drawScanBeam(ctx, game, view);
  drawParticles(ctx, game.particles, view);
  drawShip(ctx, ship, view.sx(ship.x), view.sy(ship.y), Math.max(1.35, view.zoom * 1.8), game.clock);
}
