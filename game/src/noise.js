// Smooth value noise and fractal sums of it: the grain of planet surfaces, nebulae and terrain.
import { hash2 } from './rng.js';

const smooth = (t) => t * t * (3 - 2 * t);

/** Value noise in [0, 1] at (x, y), bilinear between hashed lattice points. */
export function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal noise in [0, 1]: `octaves` layers of value noise, each twice as fine and half as strong. */
export function fbm(x, y, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x * f, y * f, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

/** Ridged noise in [0, 1]: sharp crests, for mountain chains and crystal veins. */
export function ridged(x, y, seed, octaves = 4) {
  return 1 - Math.abs(fbm(x, y, seed, octaves) * 2 - 1);
}
