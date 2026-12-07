// Paints the art once, at load, into offscreen canvases: lit planet globes, nebula clouds,
// background star tiles and rover terrain. Every pixel comes from the seeded noise, so each world
// is its own and the same seed paints the same picture.
import { fbm, ridged } from './noise.js';
import { createRng } from './rng.js';
import { PLANET_KINDS } from './planet-kinds.js';
import { SECTOR } from './config.js';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Sample a list of colours as a smooth ramp at t in [0, 1]. */
function ramp(colors, t) {
  const x = Math.min(0.9999, Math.max(0, t)) * (colors.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = colors[i];
  const b = colors[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** The surface colour and glow of a world kind at sphere direction (nx, ny, nz). */
function surfaceAt(kind, nx, ny, nz, seed, colors) {
  const u = Math.atan2(nx, nz) * 1.3;
  const v = ny * 2.2;
  if (kind === 'gas' || kind === 'violet') {
    const turbulence = fbm(u * 2.5, v * 5, seed, 4);
    const band = Math.sin(v * 7 + turbulence * 5) * 0.5 + 0.5;
    const storm = fbm(u * 6 + 3, v * 12, seed + 9, 3);
    return { color: ramp(colors, band * 0.75 + storm * 0.25), glow: 0 };
  }
  if (kind === 'ocean') {
    const land = fbm(u * 2.2, v * 2.2, seed, 5);
    const cloud = fbm(u * 3 + 7, v * 6, seed + 31, 4);
    let c = land > 0.56 ? ramp(colors.slice(2), (land - 0.56) * 4) : ramp(colors.slice(0, 3), land * 1.6);
    if (cloud > 0.55) c = mix(c, [255, 255, 255], Math.min(1, (cloud - 0.55) * 4));
    return { color: c, glow: 0 };
  }
  if (kind === 'lava') {
    const crust = fbm(u * 3, v * 3, seed, 4);
    const crack = ridged(u * 4, v * 4, seed + 5, 4);
    const hot = Math.max(0, crack - 0.82) * 5.5;
    return { color: mix(ramp(colors.slice(0, 3), crust), ramp(colors.slice(3), hot), Math.min(1, hot)), glow: Math.min(1, hot) };
  }
  if (kind === 'crystal') {
    const facets = ridged(u * 3.5, v * 3.5, seed, 4);
    return { color: ramp(colors, facets * 0.9 + fbm(u * 8, v * 8, seed + 2, 2) * 0.1), glow: Math.max(0, facets - 0.9) * 3 };
  }
  const height = fbm(u * 2.6, v * 2.6, seed, 5);
  const detail = fbm(u * 9, v * 9, seed + 3, 3);
  let c = ramp(colors, height * 0.85 + detail * 0.15);
  if (kind === 'ice') c = mix(c, [255, 255, 255], Math.max(0, Math.abs(ny) - 0.55) * 2);
  if (kind === 'toxic') c = mix(c, [210, 220, 120], Math.max(0, fbm(u * 3, v * 7, seed + 8, 3) - 0.5));
  return { color: c, glow: 0 };
}

function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * A lit globe of `planet` as a canvas 2r across, lit from its star: day side bright, night side dark
 * but for glowing lava and crystal, a soft terminator and a rim of atmosphere.
 */
export function paintPlanet(planet) {
  const r = Math.ceil(planet.r);
  const size = r * 2;
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const colors = PLANET_KINDS[planet.kind].palette.map(hexToRgb);
  const glowRgb = hexToRgb(PLANET_KINDS[planet.kind].glow);
  const lx0 = planet.star.x - planet.x;
  const ly0 = planet.star.y - planet.y;
  const ll = Math.hypot(lx0, ly0, 0.6 * Math.hypot(lx0, ly0)) || 1;
  const L = [lx0 / ll, ly0 / ll, (0.6 * Math.hypot(lx0, ly0)) / ll];
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const nx = (px + 0.5 - r) / r;
      const ny = (py + 0.5 - r) / r;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      const { color, glow } = surfaceAt(planet.kind, nx, ny, nz, planet.seed, colors);
      const lambert = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      const light = 0.06 + 0.94 * Math.pow(lambert, 0.85);
      const rim = Math.pow(1 - nz, 3) * lambert;
      const i = (py * size + px) * 4;
      image.data[i] = Math.min(255, color[0] * light + glow * 255 * 0.9 + glowRgb[0] * rim * 0.8);
      image.data[i + 1] = Math.min(255, color[1] * light + glow * 140 * 0.9 + glowRgb[1] * rim * 0.8);
      image.data[i + 2] = Math.min(255, color[2] * light + glow * 60 + glowRgb[2] * rim * 0.8);
      const edge = Math.min(1, (1 - Math.sqrt(d2)) * r * 0.9);
      image.data[i + 3] = 255 * edge;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** The sector's gas clouds at 1/`scale` resolution, drawn stretched over the world. */
export function paintNebulae(sector, scale) {
  const w = Math.ceil(SECTOR.width / scale);
  const h = Math.ceil(SECTOR.height / scale);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const wx = px * scale;
      const wy = py * scale;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (const n of sector.nebulae) {
        const d = Math.hypot(n.x - wx, n.y - wy) / n.r;
        if (d > 1.4) continue;
        const cloud = fbm(wx / 900, wy / 900, 77 + n.x, 5);
        const wisps = ridged(wx / 1400, wy / 1400, 13 + n.y, 4);
        const k = Math.max(0, 1 - d) ** 1.4 * (cloud * 1.3 + wisps * 0.5) * (n.storm ? 1.15 : 0.9);
        r += n.color[0] * k;
        g += n.color[1] * k;
        b += n.color[2] * k;
        a += k;
      }
      const i = (py * w + px) * 4;
      image.data[i] = Math.min(255, r / Math.max(a, 0.001));
      image.data[i + 1] = Math.min(255, g / Math.max(a, 0.001));
      image.data[i + 2] = Math.min(255, b / Math.max(a, 0.001));
      image.data[i + 3] = Math.min(150, a * 120);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A square tile of background stars for one parallax layer; brighter layers have fewer, bigger stars. */
export function paintStarTile(size, count, bright, seed) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);
  const tints = ['#ffffff', '#cfe2ff', '#ffe9c8', '#ffd0d0', '#d8ccff'];
  for (let i = 0; i < count; i += 1) {
    const x = rng.range(0, size);
    const y = rng.range(0, size);
    const s = rng.range(0.4, 1.2) * bright;
    ctx.globalAlpha = rng.range(0.35, 1);
    ctx.fillStyle = rng.pick(tints);
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    if (s > 1.5) {
      ctx.globalAlpha *= 0.25;
      ctx.fillRect(x - s * 3, y - 0.5, s * 6, 1);
      ctx.fillRect(x - 0.5, y - s * 3, 1, s * 6);
    }
  }
  return canvas;
}

/**
 * The ground of a landing site at half resolution: height noise through the world's ground colours,
 * shaded by slope so ridges and craters read in relief.
 */
export function paintTerrain(planet, width, height) {
  const w = Math.ceil(width / 2);
  const h = Math.ceil(height / 2);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(w, h);
  const ground = (PLANET_KINDS[planet.kind].ground ?? PLANET_KINDS.rocky.ground).map(hexToRgb);
  const rng = createRng(planet.seed + 11);
  const craters = Array.from({ length: 14 }, () => ({ x: rng.range(0, w), y: rng.range(0, h), r: rng.range(18, 70) }));
  const heightAt = (x, y) => {
    let v = fbm(x / 140, y / 140, planet.seed, 5) * 0.8 + ridged(x / 260, y / 260, planet.seed + 4, 3) * 0.35;
    for (const c of craters) {
      const d = Math.hypot(c.x - x, c.y - y) / c.r;
      if (d < 1.25) v += d < 1 ? -0.35 * (1 - d * d) : 0.25 * (1.25 - d) * 4 * 0.25;
    }
    return v;
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const v = heightAt(x, y);
      const slope = (heightAt(x + 1.5, y - 1.5) - v) * 18;
      const c = ramp(ground, Math.min(1, Math.max(0, v * 0.9)));
      const shade = Math.max(0.45, Math.min(1.4, 1 + slope));
      const i = (y * w + x) * 4;
      let glow = 0;
      if (planet.kind === 'lava') glow = Math.max(0, ridged(x / 120, y / 120, planet.seed + 2, 3) - 0.955) * 16;
      image.data[i] = Math.min(255, c[0] * shade + glow * 255);
      image.data[i + 1] = Math.min(255, c[1] * shade + glow * 110);
      image.data[i + 2] = Math.min(255, c[2] * shade + glow * 30);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
