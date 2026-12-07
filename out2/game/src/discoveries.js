// The catalogue of what a scan or a dig can turn up. Each find has a data value and, often, an
// effect that changes the next move: a charted system, fuel, repairs, a signal fragment or a route.
import { createRng } from './rng.js';

const ORBITAL = {
  rocky: [
    { title: 'Terraced canyon network', text: 'Water carved this once. Three dig sites flagged for the rover.', value: 90, effect: 'sites' },
    { title: 'Buried survey pylon', text: 'An older survey left a pylon here. Its memory charts a distant star.', value: 70, effect: 'reveal' },
  ],
  ice: [
    { title: 'Cryovolcanic plumes', text: 'Geysers vent salted water. Sites flagged beneath the ice shelf.', value: 110, effect: 'sites' },
    { title: 'Frozen fuel slush', text: 'Shallow methane ice. The scoop tops the tank up from orbit.', value: 60, effect: 'fuel' },
  ],
  lava: [
    { title: 'Living magma sea', text: 'Convection cells the size of continents. Heat-proof dig sites found.', value: 120, effect: 'sites' },
  ],
  ocean: [
    { title: 'Glasswort tide-forests', text: 'Floating reefs sing at low frequency. Their echo maps a far system.', value: 160, effect: 'reveal' },
    { title: 'Bioluminescent shoals', text: 'Light-speaking swarms, kilometres wide. Logged with joy.', value: 180, effect: 'data' },
  ],
  gas: [
    { title: 'Banded helium-3 layer', text: 'Rich upper air. Hold E low in the atmosphere to skim fuel.', value: 80, effect: 'skim' },
    { title: 'Drifting sky-medusae', text: 'Hydrogen-floating organisms graze the cloud tops.', value: 150, effect: 'data' },
  ],
  violet: [
    { title: 'Perpetual violet storm', text: 'A storm older than the star. Its lightning lights the rings.', value: 140, effect: 'skim' },
  ],
  crystal: [
    { title: 'Resonant crystal plains', text: 'The ground hums at the scanner frequency. Dig sites flagged.', value: 170, effect: 'sites' },
  ],
  toxic: [
    { title: 'Sulphur-eating mats', text: 'Yellow life thrives in poison rain. Sample sites flagged.', value: 130, effect: 'sites' },
  ],
};

const POI_FINDS = {
  beacon: { title: 'Signal fragment', text: 'A shard of the Vesper call. Collect three to find its source.', value: 200, effect: 'fragment' },
  derelict: { title: 'Salvaged hull plates', text: 'The crew left long ago. Their plating patches ours.', value: 120, effect: 'repair' },
  comet: { title: 'Pristine comet ice', text: 'Untouched since the system formed. Volatiles scooped.', value: 90, effect: 'fuel' },
  cache: { title: 'Survey supply cache', text: 'Fuel cells left by an earlier crew. Tank refilled.', value: 40, effect: 'fuel' },
  wormhole: { title: 'Folded lens charted', text: 'Space creases here. Fly through its heart to cross the Reach.', value: 220, effect: 'gate' },
  outpost: { title: 'Tollgate Outpost', text: 'A trading post. Dock with E to refuel and repair for data.', value: 30, effect: 'dock' },
  vesper: { title: 'THE VESPER', text: 'A sleeping vessel the size of a moon, still singing. Survey complete.', value: 1200, effect: 'victory' },
};

const SITE_FINDS = {
  rocky: [['Fossil stromatolites', 'fossil', 140], ['Ancient riverbed ore', 'ore', 90], ['Collapsed watchtower', 'ruin', 180]],
  ice: [['Ice-locked microbes', 'life', 170], ['Frozen probe', 'wreck', 120], ['Deep clathrate core', 'ore', 100]],
  lava: [['Obsidian glyph wall', 'ruin', 210], ['Heat-loving spores', 'life', 150], ['Iridium bloom', 'ore', 130]],
  crystal: [['Singing geode', 'ore', 160], ['Lattice cathedral', 'ruin', 240], ['Glass beetles', 'life', 190]],
  toxic: [['Spore towers', 'life', 170], ['Corroded lander', 'wreck', 110], ['Sulphur pearls', 'ore', 120]],
};

/** What a scan of `body` finds: fixed per body by its seed, richer the farther its tier. */
export function rollDiscovery(body) {
  if (body.kind in POI_FINDS) return { ...POI_FINDS[body.kind] };
  const rng = createRng(body.seed);
  const find = rng.pick(ORBITAL[body.kind]);
  const scale = body.tier === 3 ? 2.2 : body.tier === 2 ? 1.5 : 1;
  return { ...find, value: Math.round(find.value * scale / 10) * 10 };
}

/** Three dig sites on a landable world, placed across its surface map, each with its own find. */
export function rollSites(planet, surface) {
  const rng = createRng(planet.seed + 7);
  const table = SITE_FINDS[planet.kind] ?? SITE_FINDS.rocky;
  const scale = planet.tier === 3 ? 2 : planet.tier === 2 ? 1.4 : 1;
  return table.map(([title, icon, value], i) => ({
    title,
    icon,
    value: Math.round(value * scale / 10) * 10,
    x: surface.width * (0.2 + 0.3 * i) + rng.range(-160, 160),
    y: surface.height * rng.range(0.22, 0.78),
    dug: false,
    progress: 0,
  }));
}
