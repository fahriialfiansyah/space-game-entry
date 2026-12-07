// Tuning for the whole game: one place to read how big, fast, thirsty and long everything is.

export const STEP = 1 / 60;

export const SECTOR = { width: 14000, height: 9000 };

export const SHIP = {
  thrust: 150, // px/s² with the main engine
  boostFactor: 2.1, // Shift multiplies thrust and burn
  retroFactor: 0.55,
  turnRate: 3.6, // rad/s
  maxSpeed: 560,
  burnPerSecond: 3.2, // fuel units per second of main engine
  fuelPerDistance: 0.005, // the drive field's upkeep while moving, so far trips cost fuel as well as days
  tank: 100,
  hull: 100,
  radius: 14,
};

export const TIME = {
  secondsPerDay: 3,
  missionDays: 200,
};

export const SCAN = {
  range: 320, // from the target's surface
  seconds: 1.8,
  maxSpeed: 230, // a scan only locks while the ship is this slow
};

export const GRAVITY = {
  constant: 120000, // scales body mass into pull
  predictSeconds: 4.5,
  predictStep: 1 / 20,
};

export const HAZARD = {
  coronaHeat: 9, // hull per second at the corona's edge, more inside
  rockDamagePerSpeed: 0.07,
  stormDrain: 1.6, // hull per second inside a radiation storm without shielding
};

export const SKIM = { fuelPerSecond: 6, heatPerSecond: 1.2 };

export const ROVER = {
  speed: 120,
  turnRate: 2.8,
  battery: 100,
  drainPerSecond: 2.2,
  digSeconds: 2.2,
  digRange: 46,
  boardRange: 60,
};

export const SURFACE = { width: 2400, height: 1600 };

export const UPGRADES = [
  { id: 'tank', name: 'Extended tank', cost: 450, text: 'Fuel tank 100 → 150' },
  { id: 'scanner', name: 'Deep-field scanner', cost: 380, text: 'Scan range +60%, faster locks' },
  { id: 'shield', name: 'Storm shielding', cost: 520, text: 'Crosses radiation storms unharmed' },
  { id: 'hull', name: 'Hull plating', cost: 300, text: 'Hull 100 → 140, full repair' },
];

export const COLORS = {
  ink: '#e8f1ff',
  dim: '#8ea3c4',
  faint: '#4b5d7a',
  panel: 'rgba(9, 14, 28, 0.78)',
  panelEdge: 'rgba(120, 170, 255, 0.28)',
  fuel: '#ffb347',
  hull: '#5ef0a0',
  data: '#7fd4ff',
  day: '#c9a6ff',
  scan: '#5ff3ff',
  warn: '#ff6b5e',
  gold: '#ffd76a',
};
