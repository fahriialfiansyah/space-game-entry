// Newtonian flight: thrust adds velocity, nothing takes it away but gravity, rocks and your own retro
// burn. Stars and big worlds pull; the predicted path shows where the drift will carry you.
import { GRAVITY, SHIP } from './config.js';

/** Gravity acceleration at (x, y) from every star and planet in the sector. */
export function gravityAt(sector, x, y) {
  let ax = 0;
  let ay = 0;
  for (const body of sector.bodies) {
    const dx = body.x - x;
    const dy = body.y - y;
    const d2 = dx * dx + dy * dy;
    const minD = body.r * 1.05;
    if (d2 > 3600 * 3600) continue;
    const d = Math.max(Math.sqrt(d2), minD);
    const pull = (GRAVITY.constant * body.mass) / (d * d * 60);
    ax += (dx / d) * pull;
    ay += (dy / d) * pull;
  }
  return { ax, ay };
}

/** Advance the ship by dt under its controls: turn, thrust, retro, gravity and the speed limit. */
export function stepShip(ship, sector, controls, dt) {
  ship.angle += controls.turn * SHIP.turnRate * dt;
  ship.thrusting = 0;
  if (ship.fuel > 0 && (controls.thrust || controls.retro)) {
    const boost = controls.boost ? SHIP.boostFactor : 1;
    const power = controls.thrust ? boost : -SHIP.retroFactor;
    const accel = SHIP.thrust * power;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    const burn = SHIP.burnPerSecond * Math.abs(power) * dt;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.fuelBurned += burn;
    ship.thrusting = power;
  }
  const g = gravityAt(sector, ship.x, ship.y);
  ship.vx += g.ax * dt;
  ship.vy += g.ay * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx *= SHIP.maxSpeed / speed;
    ship.vy *= SHIP.maxSpeed / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  const travelled = Math.hypot(ship.vx, ship.vy) * dt;
  ship.distance += travelled;
  ship.fuel = Math.max(0, ship.fuel - travelled * SHIP.fuelPerDistance);
}

/** The coasting path from the ship's state with no thrust: the dotted line ahead of the hull. */
export function predictPath(ship, sector) {
  const points = [];
  let x = ship.x;
  let y = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  const dt = GRAVITY.predictStep;
  for (let t = 0; t < GRAVITY.predictSeconds; t += dt) {
    const g = gravityAt(sector, x, y);
    vx += g.ax * dt;
    vy += g.ay * dt;
    x += vx * dt;
    y += vy * dt;
    points.push(x, y);
    if (hitsBody(sector, x, y)) break;
  }
  return points;
}

/** The star or planet whose surface (x, y) is inside, if any. */
export function hitsBody(sector, x, y) {
  for (const body of sector.bodies) {
    if (Math.hypot(body.x - x, body.y - y) < body.r) return body;
  }
  return null;
}

/**
 * The fuel and days a trip to (tx, ty) costs from the ship: burn to a cruise speed and burn to stop,
 * coasting in between, plus the drive field's upkeep over the distance. The star chart shows it so a
 * route is a choice, not a guess.
 */
export function estimateTrip(ship, tx, ty, secondsPerDay) {
  const dist = Math.hypot(tx - ship.x, ty - ship.y);
  const cruise = Math.min(SHIP.maxSpeed * 0.8, Math.sqrt(dist * SHIP.thrust));
  const burnSeconds = (cruise / SHIP.thrust) * 2;
  const fuel = burnSeconds * SHIP.burnPerSecond + dist * SHIP.fuelPerDistance;
  const seconds = burnSeconds + Math.max(0, dist - cruise * burnSeconds * 0.5) / cruise;
  return { dist, fuel, days: seconds / secondsPerDay };
}
