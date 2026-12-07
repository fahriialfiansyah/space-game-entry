// Grows the Hollow Reach from a seed: a home station, six star systems in three rings of distance,
// nebulae, asteroid belts, beacons, derelicts, a wormhole pair and the hidden Vesper signal.
// Farther systems hold rarer, richer worlds, so the map pays for the fuel it costs to go there.
import { createRng } from './rng.js';
import { planetName, starName } from './names.js';
import { PLANET_KINDS } from './planet-kinds.js';

const STAR_TYPES = [
  { tone: 'amber', core: '#fff4d6', mid: '#ffc35a', edge: '#ff7a1a' },
  { tone: 'red', core: '#ffe2d0', mid: '#ff7a4a', edge: '#b8261a' },
  { tone: 'blue', core: '#ffffff', mid: '#a8d4ff', edge: '#3a6cff' },
  { tone: 'white', core: '#ffffff', mid: '#fff3e8', edge: '#c8b8ff' },
];

/**
 * The fixed shape of the Reach: where each system sits, how far out it is, and what it may hold.
 * `home` fixes the first system's planet bearings so its worlds face the home station.
 */
const LAYOUT = [
  { x: 3700, y: 2900, tier: 1, star: 0, radius: 120, kinds: ['rocky', 'ocean', 'gas'], home: [2.6, -2.85, Math.PI] },
  { x: 3500, y: 6500, tier: 1, star: 1, radius: 90, kinds: ['lava', 'rocky', 'ice'] },
  { x: 7200, y: 2100, tier: 2, star: 2, radius: 140, kinds: ['ice', 'crystal', 'violet', 'rocky'] },
  { x: 7600, y: 6300, tier: 2, star: 0, radius: 125, kinds: ['toxic', 'gas', 'ocean', 'lava'] },
  { x: 10900, y: 3700, tier: 3, star: 3, radius: 135, kinds: ['crystal', 'ice', 'violet', 'rocky'] },
  { x: 11300, y: 7200, tier: 3, star: 1, radius: 210, kinds: ['lava', 'toxic', 'gas', 'crystal'] },
];

const PLANET_RADIUS = { gas: [95, 130], violet: [90, 120], ocean: [55, 72], rocky: [40, 58], ice: [42, 60], lava: [38, 54], crystal: [40, 56], toxic: [44, 60] };

/** Build the whole sector for `seed`. Everything the game later changes lives on these objects. */
export function generateSector(seed) {
  const rng = createRng(seed);
  const used = new Set();
  const uniqueStarName = () => {
    let name = starName(rng);
    while (used.has(name)) name = starName(rng);
    used.add(name);
    return name;
  };

  const station = { id: 'hearth', kind: 'station', name: 'Hearthlight Station', x: 1500, y: 4600, r: 46, home: true, charted: true };
  const systems = [];
  const planets = [];
  LAYOUT.forEach((plan, index) => {
    const type = STAR_TYPES[plan.star];
    const star = {
      id: `star-${index}`,
      kind: 'star',
      name: uniqueStarName(),
      x: plan.x + rng.range(-180, 180),
      y: plan.y + rng.range(-160, 160),
      r: plan.radius,
      tier: plan.tier,
      type,
      mass: plan.radius * 9,
      corona: plan.radius * 2.1,
      charted: plan.tier === 1,
      planets: [],
    };
    systems.push(star);
    let orbit = star.corona + 170;
    let angle = rng.range(0, Math.PI * 2);
    plan.kinds.forEach((kind, k) => {
      const [lo, hi] = PLANET_RADIUS[kind];
      const r = rng.range(lo, hi);
      orbit += r + rng.range(90, 170);
      angle += rng.range(1.4, 2.6);
      if (plan.home) angle = plan.home[k];
      const planet = {
        id: `p-${index}-${k}`,
        kind,
        name: planetName(star.name, k),
        star,
        x: star.x + Math.cos(angle) * orbit,
        y: star.y + Math.sin(angle) * orbit,
        r,
        orbit,
        tier: plan.tier,
        mass: r * r * 0.11,
        rings: (kind === 'gas' || kind === 'violet' || kind === 'ice') && rng.chance(0.6),
        ringTilt: rng.range(-0.5, 0.5),
        landable: PLANET_KINDS[kind].landable,
        seed: rng.int(1, 1e6),
        scanned: false,
        landed: false,
        discovery: null,
        sites: [],
      };
      orbit += r;
      star.planets.push(planet);
      planets.push(planet);
    });
  });

  const pois = [
    { id: 'beacon-a', kind: 'beacon', name: 'Mute beacon', x: 6100, y: 4300, r: 22, fragment: 1 },
    { id: 'beacon-b', kind: 'beacon', name: 'Choral beacon', x: systems[4].x + 640, y: systems[4].y - 720, r: 22, fragment: 2 },
    { id: 'beacon-c', kind: 'beacon', name: 'Last beacon', x: systems[5].x - 820, y: systems[5].y + 560, r: 22, fragment: 3 },
    { id: 'derelict-a', kind: 'derelict', name: 'Hulk of the Patient Gull', x: 5200, y: 1500, r: 30 },
    { id: 'derelict-b', kind: 'derelict', name: 'Split ore-barge', x: 9300, y: 8100, r: 34 },
    { id: 'comet-a', kind: 'comet', name: 'Comet Hasp', x: 2600, y: 1300, r: 18 },
    { id: 'cache-a', kind: 'cache', name: 'Supply cache', x: 5600, y: 7900, r: 16 },
    { id: 'cache-b', kind: 'cache', name: 'Supply cache', x: 9200, y: 1200, r: 16 },
    { id: 'gate-near', kind: 'wormhole', name: 'Folded lens', x: 2300, y: 8100, r: 60, exit: 'gate-far' },
    { id: 'gate-far', kind: 'wormhole', name: 'Far lens', x: 12900, y: 5500, r: 60, exit: 'gate-near' },
    { id: 'outpost', kind: 'outpost', name: 'Tollgate Outpost', x: systems[3].x - 900, y: systems[3].y - 520, r: 34 },
    { id: 'vesper', kind: 'vesper', name: 'The Vesper', x: 13200, y: 1300, r: 70, hidden: true },
  ].map((poi) => ({ ...poi, scanned: false, charted: false, seed: rng.int(1, 1e6) }));

  const nebulae = [
    { x: 3300, y: 3300, r: 1500, color: [70, 90, 210], storm: false },
    { x: 6100, y: 4300, r: 1500, color: [90, 60, 190], storm: false },
    { x: 2500, y: 7600, r: 1100, color: [40, 120, 170], storm: false },
    { x: 11600, y: 2600, r: 1700, color: [200, 60, 120], storm: true },
    { x: 12600, y: 6500, r: 1200, color: [220, 90, 60], storm: false },
    { x: 8800, y: 4700, r: 1300, color: [50, 160, 150], storm: false },
  ];

  const belts = [makeBelt(rng, 5900, 4600, 900, 70, 'belt-mid'), makeBelt(rng, 9400, 5000, 1300, 90, 'belt-far')];

  return { seed, station, systems, planets, pois, nebulae, belts, bodies: [...systems, ...planets] };
}

/** A ring of drifting rocks around (cx, cy): each rock keeps its own orbit speed, so the belt shears. */
function makeBelt(rng, cx, cy, radius, count, id) {
  const rocks = [];
  for (let i = 0; i < count; i += 1) {
    rocks.push({
      a: rng.range(0, Math.PI * 2),
      d: radius + rng.range(-160, 160),
      w: rng.range(0.008, 0.02) * (rng.chance(0.5) ? 1 : 1),
      r: rng.range(7, 22),
      spin: rng.range(-1, 1),
      shape: Array.from({ length: 7 }, () => rng.range(0.7, 1.15)),
      x: 0,
      y: 0,
    });
  }
  return { id, cx, cy, radius, rocks };
}

/** Move every belt's rocks to where they are at `time` seconds. */
export function placeBelts(sector, time) {
  for (const belt of sector.belts) {
    for (const rock of belt.rocks) {
      const a = rock.a + rock.w * time;
      rock.x = belt.cx + Math.cos(a) * rock.d;
      rock.y = belt.cy + Math.sin(a) * rock.d * 0.62;
    }
  }
}
