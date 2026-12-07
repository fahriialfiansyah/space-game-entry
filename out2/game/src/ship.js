// The survey ship Lanternfish: where it is, what it carries and what it has bought.
import { SHIP } from './config.js';

/** A fresh ship parked beside `station`, tanks full. */
export function createShip(station) {
  return {
    x: station.x + 90,
    y: station.y - 20,
    vx: 0,
    vy: 0,
    angle: -0.35,
    fuel: SHIP.tank,
    tank: SHIP.tank,
    hull: SHIP.hull,
    hullMax: SHIP.hull,
    data: 0,
    fragments: 0,
    scanBonus: 1,
    shielded: false,
    upgrades: new Set(),
    thrusting: 0,
    distance: 0,
    fuelBurned: 0,
    trail: [],
    hitFlash: 0,
  };
}

/** Apply a bought upgrade by its id from config UPGRADES. */
export function applyUpgrade(ship, id) {
  ship.upgrades.add(id);
  if (id === 'tank') {
    ship.tank = 150;
    ship.fuel = Math.min(ship.tank, ship.fuel + 50);
  } else if (id === 'scanner') ship.scanBonus = 1.6;
  else if (id === 'shield') ship.shielded = true;
  else if (id === 'hull') {
    ship.hullMax = 140;
    ship.hull = ship.hullMax;
  }
}

/** Remember recent positions for the engine wake drawn behind the ship. */
export function recordTrail(ship) {
  ship.trail.push(ship.x, ship.y, ship.thrusting ? 1 : 0);
  if (ship.trail.length > 3 * 90) ship.trail.splice(0, 3);
}

/** Speed in px/s. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
