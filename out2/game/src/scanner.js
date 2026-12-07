// The survey scanner: pick the nearest unsurveyed thing in reach, lock on while the ship holds
// slow enough, and hand back the discovery when the lock completes.
import { SCAN } from './config.js';
import { shipSpeed } from './ship.js';

/** Everything a scan can target: planets and points of interest, never stars or hidden sites. */
export function scannables(sector) {
  return [...sector.planets, ...sector.pois.filter((poi) => !poi.hidden)];
}

/** The nearest scannable within reach of the ship, unsurveyed first; null when nothing is close. */
export function findScanTarget(ship, sector) {
  let best = null;
  let bestScore = Infinity;
  const reach = SCAN.range * ship.scanBonus;
  for (const body of scannables(sector)) {
    const gap = Math.hypot(body.x - ship.x, body.y - ship.y) - body.r;
    if (gap > reach) continue;
    const score = gap + (body.scanned ? reach * 2 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = body;
    }
  }
  return best;
}

/** A fresh scanner with no lock. */
export function createScanner() {
  return { target: null, progress: 0, holding: false, blocked: '', pulse: 0 };
}

/**
 * Advance the lock by dt. Returns the body whose survey just completed, or null. `blocked` says why
 * a held scan is not advancing, for the HUD.
 */
export function updateScanner(scanner, ship, sector, holding, dt) {
  const target = findScanTarget(ship, sector);
  if (target !== scanner.target) {
    scanner.target = target;
    scanner.progress = 0;
  }
  scanner.holding = holding;
  scanner.blocked = '';
  scanner.pulse += dt;
  if (!target || !holding) {
    scanner.progress = Math.max(0, scanner.progress - dt * 0.8);
    return null;
  }
  if (target.scanned) {
    scanner.blocked = 'ALREADY SURVEYED';
    return null;
  }
  if (shipSpeed(ship) > SCAN.maxSpeed) {
    scanner.blocked = 'TOO FAST TO LOCK';
    return null;
  }
  scanner.progress += (dt / SCAN.seconds) * ship.scanBonus;
  if (scanner.progress < 1) return null;
  scanner.progress = 0;
  return target;
}
