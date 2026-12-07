// The screenshot scenes behind ?shot=title|flight|chart|rover|report. Each plays a run forward with
// the game's own rules (launch, surveys, flight steps with held controls, a landing and digs) so
// the frame is a real moment of play, and the same seed always gives the same picture.
import { STEP, TIME } from './config.js';
import { completeSurvey, launch, MODE, setWaypointNear, stepGame } from './game.js';
import { idleControls } from './input.js';
import { createExpedition } from './surface.js';
import { applyUpgrade } from './ship.js';
import { titleCamera, updateCamera } from './renderer.js';

/** Run the game for `seconds` under fixed controls, the camera following as in play. */
function play(game, seconds, controls = {}) {
  for (let t = 0; t < seconds; t += STEP) {
    stepGame(game, idleControls(controls), STEP);
    if (game.mode === MODE.TITLE) titleCamera(game);
    else updateCamera(game, 0, STEP);
  }
}

/** Let `days` pass on the mission clock between scripted surveys. */
function passDays(game, days) {
  game.time += days * TIME.secondsPerDay;
}

/** Park the ship `gap` beyond `body`'s surface at `bearing`, moving `speed` along `heading`. */
function placeShip(game, body, gap, bearing, heading, speed) {
  const { ship } = game;
  const d = body.r + gap;
  ship.x = body.x + Math.cos(bearing) * d;
  ship.y = body.y + Math.sin(bearing) * d;
  ship.angle = heading;
  ship.vx = Math.cos(heading) * speed;
  ship.vy = Math.sin(heading) * speed;
  ship.trail.length = 0;
  game.camera.x = ship.x;
  game.camera.y = ship.y;
}

/** The first weeks of a survey: the near systems surveyed, a derelict and a comet logged. */
function earlyRun(game) {
  const { sector } = game;
  launch(game);
  const near = sector.systems[0];
  for (const planet of near.planets) {
    passDays(game, 4);
    completeSurvey(game, planet);
  }
  passDays(game, 3);
  completeSurvey(game, sector.pois.find((p) => p.id === 'comet-a'));
  passDays(game, 5);
  completeSurvey(game, sector.pois.find((p) => p.id === 'derelict-a'));
  game.toasts.length = 0;
}

/**
 * Early in the run, in the first system: two worlds surveyed, the ringed giant under a scan lock,
 * the ship burning against its pull, a route plotted to the first beacon.
 */
function stageFlight(game) {
  const { sector } = game;
  launch(game);
  const near = sector.systems[0];
  const [rocky, ocean, giant] = near.planets;
  passDays(game, 5);
  completeSurvey(game, rocky);
  passDays(game, 4);
  completeSurvey(game, sector.pois.find((p) => p.id === 'comet-a'));
  passDays(game, 6);
  completeSurvey(game, sector.pois.find((p) => p.id === 'derelict-a'));
  passDays(game, 8);
  game.ship.fuel = 64;
  game.ship.hull = 81;
  const south = sector.systems[1];
  setWaypointNear(game, south.x, south.y);
  const toStar = Math.atan2(near.y - giant.y, near.x - giant.x);
  placeShip(game, giant, 150, toStar - 0.45, toStar - Math.PI / 2, 30);
  game.ship.angle = toStar - 0.7;
  game.toasts.length = 0;
  completeSurvey(game, ocean);
  play(game, 0.2, { thrust: true });
  play(game, 1.0, { thrust: true, scan: true });
  const zoom = 0.84;
  game.camera.zoom = zoom;
  game.camera.x = game.ship.x + 230 / zoom;
  game.camera.y = near.y - 80 / zoom;
}

/** Mid-run planning: most of the Reach charted, two fragments held, a route plotted to the last beacon. */
function stageChart(game) {
  const { sector } = game;
  stageFlight(game);
  passDays(game, 20);
  for (const star of sector.systems.slice(0, 5)) star.charted = true;
  completeSurvey(game, sector.pois.find((p) => p.id === 'beacon-a'));
  passDays(game, 9);
  completeSurvey(game, sector.pois.find((p) => p.id === 'beacon-b'));
  for (const planet of sector.systems[3].planets.slice(0, 2)) completeSurvey(game, planet);
  completeSurvey(game, sector.pois.find((p) => p.id === 'gate-near'));
  game.ship.fuel = 47;
  const last = sector.pois.find((p) => p.id === 'beacon-c');
  setWaypointNear(game, last.x, last.y);
  game.toasts.length = 0;
  game.mode = MODE.CHART;
  play(game, 0.2);
}

/** A rover on a molten world: one site dug, driving on to the next with the lights on. */
function stageRover(game) {
  const { sector } = game;
  earlyRun(game);
  const world = sector.systems[1].planets.find((p) => p.kind === 'lava');
  passDays(game, 9);
  completeSurvey(game, world);
  game.expedition = createExpedition(world);
  game.mode = MODE.SURFACE;
  const ex = game.expedition;
  const [, first, second] = ex.sites;
  ex.rover.x = first.x - 60;
  ex.rover.y = first.y;
  ex.rover.angle = 0;
  play(game, 0.4, { thrust: true });
  play(game, 2.6, { scan: true });
  const a = Math.atan2(second.y - ex.rover.y, second.x - ex.rover.x);
  ex.rover.angle = a;
  play(game, 2.2, { thrust: true });
  ex.battery = Math.max(ex.battery, 58);
}

/** The ending: the Vesper reached and surveyed, the report up. */
function stageReport(game) {
  const { sector, ship } = game;
  stageFlight(game);
  applyUpgrade(ship, 'shield');
  for (const star of sector.systems) star.charted = true;
  for (const planet of sector.planets.filter((p, i) => i % 4 !== 3)) {
    passDays(game, 3.2);
    if (!planet.scanned) completeSurvey(game, planet);
  }
  for (const id of ['beacon-a', 'beacon-b', 'beacon-c']) completeSurvey(game, sector.pois.find((p) => p.id === id));
  game.stats.digs = 7;
  const vesper = sector.pois.find((p) => p.kind === 'vesper');
  placeShip(game, vesper, 180, 2.4, -0.6, 40);
  passDays(game, 12);
  completeSurvey(game, vesper);
  play(game, 4);
}

/**
 * Set `game` to the named scene. Unknown names give the title screen.
 */
export function stageShot(name, game) {
  if (name === 'flight') stageFlight(game);
  else if (name === 'chart') stageChart(game);
  else if (name === 'rover') stageRover(game);
  else if (name === 'report') stageReport(game);
  else play(game, 2);
}
