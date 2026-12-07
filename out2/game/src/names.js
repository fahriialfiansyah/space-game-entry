// Procedural names for stars and worlds, built from syllables so every sector reads as its own place.

const OPEN = ['Cin', 'Ash', 'Vel', 'Ory', 'Thal', 'Ise', 'Mor', 'Quel', 'Saph', 'Bryn', 'Ilo', 'Kest', 'Nhar', 'Ozu', 'Pell', 'Rhea', 'Tov', 'Umb', 'Wyr', 'Zen'];
const MID = ['an', 'er', 'ith', 'ou', 'a', 'el', 'or', 'ys', 'ae', 'iu', 'on', 'ra'];
const CLOSE = ['dral', 'mere', 'vos', 'thea', 'lune', 'gard', 'syn', 'ka', 'rin', 'dun', 'phae', 'tor', 'wen', 'cis'];
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

/** A star's name: two or three syllables, capitalised once. */
export function starName(rng) {
  const parts = [rng.pick(OPEN)];
  if (rng.chance(0.45)) parts.push(rng.pick(MID));
  parts.push(rng.pick(CLOSE));
  return parts.join('');
}

/** A planet's catalogue name: its star's name and its place outward, as surveyors number them. */
export function planetName(star, index) {
  return `${star} ${NUMERALS[index] ?? index + 1}`;
}
