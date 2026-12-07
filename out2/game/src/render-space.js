// Draws open space around the camera: parallax stars, nebulae, stars and their coronae, orbits,
// lit planets with rings and air, asteroid belts, beacons and wrecks, the ship and its wake, the
// coasting path, the scanner beam and the waypoint.
import { SCAN } from './config.js';
import { PLANET_KINDS } from './planet-kinds.js';

/** World to screen for the current camera. */
export function makeView(camera, width, height) {
  const { x, y, zoom } = camera;
  return {
    zoom,
    width,
    height,
    sx: (wx) => (wx - x) * zoom + width / 2,
    sy: (wy) => (wy - y) * zoom + height / 2,
    visible: (wx, wy, r) => Math.abs(wx - x) * zoom < width / 2 + r * zoom + 40 && Math.abs(wy - y) * zoom < height / 2 + r * zoom + 40,
  };
}

/** The three star tiles, drawn repeating at different depths so flight has parallax. */
export function drawStarfield(ctx, art, camera, width, height, clock) {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.3, height * 0.2, 0, width * 0.3, height * 0.2, width);
  glow.addColorStop(0, 'rgba(40, 46, 96, 0.35)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  art.starTiles.forEach((tile, i) => {
    const depth = [0.05, 0.12, 0.25][i];
    const size = tile.width;
    const ox = -(((camera.x * depth) % size) + size) % size;
    const oy = -(((camera.y * depth) % size) + size) % size;
    ctx.globalAlpha = i === 2 ? 0.85 + Math.sin(clock * 1.7) * 0.1 : 1;
    for (let x = ox; x < width; x += size) for (let y = oy; y < height; y += size) ctx.drawImage(tile, x, y);
  });
  ctx.globalAlpha = 1;
}

/** The nebula layer, stretched from its low-resolution painting over the world. */
export function drawNebulae(ctx, art, view) {
  const k = art.nebulaScale * view.zoom;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(art.nebula, view.sx(0), view.sy(0), art.nebula.width * k, art.nebula.height * k);
}

/** A star: soft corona, hot core and a flare across it, dashed heat limit around. */
export function drawStar(ctx, star, view, clock) {
  if (!view.visible(star.x, star.y, star.corona * 3)) return;
  const x = view.sx(star.x);
  const y = view.sy(star.y);
  const r = star.r * view.zoom;
  const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 5.5);
  halo.addColorStop(0, hexA(star.type.mid, 0.55));
  halo.addColorStop(0.25, hexA(star.type.edge, 0.2));
  halo.addColorStop(1, hexA(star.type.edge, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 5.5, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
  body.addColorStop(0, star.type.core);
  body.addColorStop(0.6, star.type.mid);
  body.addColorStop(1, star.type.edge);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, r * (1 + Math.sin(clock * 2 + star.x) * 0.012), 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 2.2);
  bloom.addColorStop(0, hexA(star.type.core, 0.5));
  bloom.addColorStop(1, hexA(star.type.mid, 0));
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + clock * 0.05;
    const cell = ctx.createRadialGradient(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 0, x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45);
    cell.addColorStop(0, hexA(star.type.core, 0.18));
    cell.addColorStop(1, hexA(star.type.core, 0));
    ctx.fillStyle = cell;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = hexA(star.type.core, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - r * 3, y);
  ctx.lineTo(x + r * 3, y);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([6, 10]);
  ctx.strokeStyle = 'rgba(255, 120, 80, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, star.corona * view.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Faint orbit circles for a charted system. */
export function drawOrbits(ctx, star, view) {
  if (!star.charted || !view.visible(star.x, star.y, 2200)) return;
  ctx.strokeStyle = 'rgba(140, 170, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const planet of star.planets) {
    ctx.beginPath();
    ctx.arc(view.sx(star.x), view.sy(star.y), planet.orbit * view.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** A planet: its painted globe, atmosphere glow, rings split behind and in front, and survey tag. */
export function drawPlanet(ctx, planet, art, view, highlight) {
  if (!view.visible(planet.x, planet.y, planet.r * 2.4)) return;
  const x = view.sx(planet.x);
  const y = view.sy(planet.y);
  const r = planet.r * view.zoom;
  const kind = PLANET_KINDS[planet.kind];
  const air = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 1.35);
  air.addColorStop(0, hexA(kind.glow, 0.4));
  air.addColorStop(1, hexA(kind.glow, 0));
  ctx.fillStyle = air;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  if (planet.rings) drawRings(ctx, planet, x, y, r, true);
  ctx.drawImage(art.planets.get(planet.id), x - r, y - r, r * 2, r * 2);
  if (planet.rings) drawRings(ctx, planet, x, y, r, false);
  if (highlight) {
    ctx.strokeStyle = 'rgba(95, 243, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (view.zoom > 0.35) drawBodyTag(ctx, planet.name, planet.scanned ? planet.discovery.title : kind.label, x, y + r + 16, planet.scanned);
}

function drawRings(ctx, planet, x, y, r, back) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(planet.ringTilt);
  ctx.beginPath();
  if (back) ctx.rect(-r * 3, -r * 3, r * 6, r * 3);
  else ctx.rect(-r * 3, 0, r * 6, r * 3);
  ctx.clip();
  const tint = PLANET_KINDS[planet.kind].glow;
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = hexA(tint, back ? 0.22 - i * 0.03 : 0.5 - i * 0.08);
    ctx.lineWidth = r * (0.12 - i * 0.015);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * (1.55 + i * 0.2), r * (0.36 + i * 0.05), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Name and a second line under a body; surveyed bodies get a check-mark colour. */
export function drawBodyTag(ctx, name, detail, x, y, done) {
  ctx.textAlign = 'center';
  ctx.font = '600 14px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.fillStyle = done ? '#9ff5c8' : '#e8f1ff';
  ctx.fillText(done ? `✓ ${name}` : name, x, y);
  ctx.font = '12px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(190, 210, 240, 0.75)';
  ctx.fillText(detail, x, y + 15);
}

/** Every rock of every belt in view, each a lumpy lit polygon. */
export function drawBelts(ctx, sector, view) {
  for (const belt of sector.belts) {
    if (!view.visible(belt.cx, belt.cy, belt.radius + 300)) continue;
    for (const rock of belt.rocks) {
      if (!view.visible(rock.x, rock.y, rock.r)) continue;
      const x = view.sx(rock.x);
      const y = view.sy(rock.y);
      const r = rock.r * view.zoom;
      ctx.beginPath();
      rock.shape.forEach((k, i) => {
        const a = (i / rock.shape.length) * Math.PI * 2 + rock.spin * rock.a;
        const px = x + Math.cos(a) * r * k;
        const py = y + Math.sin(a) * r * k;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      g.addColorStop(0, '#a89480');
      g.addColorStop(1, '#3a3028');
      ctx.fillStyle = g;
      ctx.fill();
    }
  }
}

/** Beacons, wrecks, comets, caches, lenses, outposts, the home station and the Vesper. */
export function drawPoi(ctx, poi, view, clock, highlight) {
  if (poi.hidden || !view.visible(poi.x, poi.y, poi.r * 4)) return;
  const x = view.sx(poi.x);
  const y = view.sy(poi.y);
  const z = view.zoom;
  ctx.save();
  ctx.translate(x, y);
  if (poi.kind === 'beacon') {
    const pulse = (clock * 0.8) % 1;
    ctx.strokeStyle = `rgba(255, 215, 106, ${1 - pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, (20 + pulse * 70) * z, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(clock * 0.6);
    ctx.fillStyle = poi.scanned ? '#6b6250' : '#ffd76a';
    diamond(ctx, 14 * z);
    ctx.fillStyle = '#fff6d8';
    diamond(ctx, 5 * z);
  } else if (poi.kind === 'derelict') {
    ctx.rotate(0.7 + clock * 0.03);
    ctx.fillStyle = '#58606e';
    ctx.fillRect(-30 * z, -8 * z, 46 * z, 16 * z);
    ctx.fillStyle = '#3b414c';
    ctx.fillRect(10 * z, -18 * z, 10 * z, 36 * z);
    ctx.fillRect(-36 * z, -3 * z, 8 * z, 6 * z);
    ctx.fillStyle = `rgba(255, 90, 70, ${0.5 + Math.sin(clock * 3) * 0.5})`;
    ctx.fillRect(-26 * z, -2 * z, 4 * z, 4 * z);
  } else if (poi.kind === 'comet') {
    const tail = ctx.createLinearGradient(0, 0, 160 * z, -60 * z);
    tail.addColorStop(0, 'rgba(190, 240, 255, 0.7)');
    tail.addColorStop(1, 'rgba(190, 240, 255, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(0, -10 * z);
    ctx.lineTo(170 * z, -70 * z);
    ctx.lineTo(150 * z, -30 * z);
    ctx.lineTo(0, 10 * z);
    ctx.fill();
    ctx.fillStyle = '#e8fbff';
    ctx.beginPath();
    ctx.arc(0, 0, 10 * z, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.kind === 'cache') {
    ctx.rotate(clock);
    ctx.fillStyle = poi.scanned ? '#4a5260' : '#ffb347';
    ctx.fillRect(-9 * z, -9 * z, 18 * z, 18 * z);
    ctx.strokeStyle = '#fff1d0';
    ctx.strokeRect(-9 * z, -9 * z, 18 * z, 18 * z);
  } else if (poi.kind === 'wormhole') {
    for (let i = 0; i < 6; i += 1) {
      ctx.strokeStyle = `hsla(${190 + i * 22}, 90%, 70%, ${0.55 - i * 0.07})`;
      ctx.lineWidth = 3 * z;
      ctx.beginPath();
      ctx.ellipse(0, 0, (poi.r - i * 8) * z, (poi.r - i * 8) * z * 0.85, clock * (0.6 + i * 0.25), 0, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(0, 0, poi.r * 0.32 * z, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.kind === 'outpost' || poi.kind === 'station') {
    drawStation(ctx, poi, z, clock);
  } else if (poi.kind === 'vesper') {
    drawVesper(ctx, poi, z, clock);
  }
  ctx.restore();
  if (highlight) {
    ctx.strokeStyle = 'rgba(95, 243, 255, 0.7)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(x, y, (poi.r + 18) * z, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (z > 0.35) drawBodyTag(ctx, poi.name, poi.scanned ? (poi.discovery?.title ?? 'Surveyed') : poiLabel(poi.kind), x, y + (poi.r + 22) * z, poi.scanned);
}

function poiLabel(kind) {
  return { beacon: 'Unknown signal', derelict: 'Derelict', comet: 'Comet', cache: 'Supply cache', wormhole: 'Spatial anomaly', outpost: 'Trading post', station: 'Home dock · free refuel', vesper: 'Signal source' }[kind];
}

function diamond(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s, 0);
  ctx.closePath();
  ctx.fill();
}

function drawStation(ctx, poi, z, clock) {
  ctx.rotate(clock * 0.15);
  ctx.strokeStyle = poi.home ? '#7fd4ff' : '#ffb347';
  ctx.lineWidth = 6 * z;
  ctx.beginPath();
  ctx.arc(0, 0, poi.r * z, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3 * z;
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(poi.r * z, 0);
    ctx.stroke();
    ctx.fillStyle = '#d8e8ff';
    ctx.fillRect(poi.r * z - 6 * z, -6 * z, 12 * z, 12 * z);
  }
  ctx.fillStyle = '#1c2a44';
  ctx.beginPath();
  ctx.arc(0, 0, 14 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = poi.home ? '#7fd4ff' : '#ffb347';
  ctx.beginPath();
  ctx.arc(0, 0, 6 * z, 0, Math.PI * 2);
  ctx.fill();
}

function drawVesper(ctx, poi, z, clock) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, poi.r * 3 * z);
  g.addColorStop(0, 'rgba(255, 220, 150, 0.6)');
  g.addColorStop(1, 'rgba(255, 120, 200, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, poi.r * 3 * z, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(clock * 0.1);
  ctx.fillStyle = '#2a2238';
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2 * z;
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const rr = (i % 2 ? 0.55 : 1) * poi.r * z;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = `rgba(255, 230, 170, ${0.7 + Math.sin(clock * 4) * 0.3})`;
  ctx.beginPath();
  ctx.arc(0, 0, 12 * z, 0, Math.PI * 2);
  ctx.fill();
}

/** The engine wake: fading dots where the ship has been, brighter where it burned. */
export function drawTrail(ctx, ship, view) {
  const t = ship.trail;
  for (let i = 0; i < t.length; i += 3) {
    const k = i / t.length;
    ctx.fillStyle = t[i + 2] ? `rgba(255, 176, 96, ${k * 0.55})` : `rgba(120, 180, 255, ${k * 0.3})`;
    ctx.fillRect(view.sx(t[i]) - 1.5, view.sy(t[i + 1]) - 1.5, 3, 3);
  }
}

/** The coasting path ahead: dots that thin out with time, ending in a ring where it ends. */
export function drawPrediction(ctx, points, view) {
  if (points.length < 4) return;
  for (let i = 0; i < points.length; i += 4) {
    const k = 1 - i / points.length;
    ctx.fillStyle = `rgba(150, 230, 255, ${0.15 + k * 0.6})`;
    ctx.beginPath();
    ctx.arc(view.sx(points[i]), view.sy(points[i + 1]), 1.2 + k * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const n = points.length;
  ctx.strokeStyle = 'rgba(150, 230, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(view.sx(points[n - 2]), view.sy(points[n - 1]), 6, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * The survey ship: a teardrop hull with swept fins and a lantern on a curved boom ahead of the nose,
 * the silhouette it is named for, with an engine plume sized by the burn.
 */
export function drawShip(ctx, ship, x, y, scale, clock) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(scale, scale);
  if (ship.thrusting) {
    const len = (ship.thrusting > 1 ? 46 : ship.thrusting > 0 ? 30 : 14) * (0.85 + Math.sin(clock * 60) * 0.15);
    const flame = ctx.createLinearGradient(-14, 0, -14 - len, 0);
    flame.addColorStop(0, ship.thrusting > 1 ? '#e6f6ff' : '#fff2c8');
    flame.addColorStop(0.35, ship.thrusting > 1 ? '#6fc4ff' : '#ff9a3a');
    flame.addColorStop(1, 'rgba(255, 60, 20, 0)');
    ctx.fillStyle = flame;
    const dir = ship.thrusting > 0 ? 1 : -1;
    ctx.beginPath();
    if (dir > 0) {
      ctx.moveTo(-12, -6);
      ctx.quadraticCurveTo(-14 - len, 0, -12, 6);
    } else {
      ctx.moveTo(10, -9);
      ctx.lineTo(24, -13);
      ctx.lineTo(10, -5);
      ctx.moveTo(10, 9);
      ctx.lineTo(24, 13);
      ctx.lineTo(10, 5);
    }
    ctx.fill();
  }
  ctx.fillStyle = '#2a3a5a';
  ctx.beginPath();
  ctx.moveTo(-6, -8);
  ctx.lineTo(-20, -20);
  ctx.lineTo(-14, -6);
  ctx.closePath();
  ctx.moveTo(-6, 8);
  ctx.lineTo(-20, 20);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  const hull = ctx.createLinearGradient(0, -10, 0, 10);
  hull.addColorStop(0, ship.hitFlash > 0 ? '#ffb0a0' : '#eef4ff');
  hull.addColorStop(1, ship.hitFlash > 0 ? '#c04030' : '#7d8eb0');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.bezierCurveTo(10, -12, -10, -11, -14, -6);
  ctx.lineTo(-14, 6);
  ctx.bezierCurveTo(-10, 11, 10, 12, 18, 0);
  ctx.fill();
  ctx.fillStyle = '#3fd0ff';
  ctx.beginPath();
  ctx.ellipse(6, 0, 5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8c8e8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.quadraticCurveTo(18, -26, 34, -10);
  ctx.stroke();
  const lamp = ctx.createRadialGradient(34, -10, 0, 34, -10, 14);
  lamp.addColorStop(0, 'rgba(255, 250, 210, 1)');
  lamp.addColorStop(0.3, `rgba(255, 220, 120, ${0.7 + Math.sin(clock * 5) * 0.2})`);
  lamp.addColorStop(1, 'rgba(255, 200, 80, 0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(34, -10, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Short-lived sparks: exhaust, rock chips, scan bursts. */
export function drawParticles(ctx, particles, view) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(view.sx(p.x) - p.size / 2, view.sy(p.y) - p.size / 2, p.size, p.size);
  }
  ctx.restore();
}

/** The scanner's reach ring and, while locking, a sweeping beam from the lantern to the target. */
export function drawScanBeam(ctx, game, view) {
  const { ship, scanner } = game;
  const x = view.sx(ship.x);
  const y = view.sy(ship.y);
  ctx.strokeStyle = 'rgba(95, 243, 255, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, SCAN.range * ship.scanBonus * view.zoom, 0, Math.PI * 2);
  ctx.stroke();
  const target = scanner.target;
  if (!target || !scanner.holding || target.scanned) return;
  const tx = view.sx(target.x);
  const ty = view.sy(target.y);
  const tr = target.r * view.zoom;
  const a = Math.atan2(ty - y, tx - x);
  const spread = Math.atan2(tr, Math.hypot(tx - x, ty - y));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beam = ctx.createLinearGradient(x, y, tx, ty);
  beam.addColorStop(0, 'rgba(95, 243, 255, 0.55)');
  beam.addColorStop(1, 'rgba(95, 243, 255, 0.08)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, Math.hypot(tx - x, ty - y) + tr, a - spread, a + spread);
  ctx.closePath();
  ctx.fill();
  const sweep = (scanner.pulse * 1.6) % 1;
  ctx.strokeStyle = `rgba(150, 255, 255, ${0.9 - sweep * 0.7})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(tx, ty, tr * (0.3 + sweep * 0.9), 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#5ff3ff';
  ctx.beginPath();
  ctx.arc(tx, ty, tr + 22, -Math.PI / 2, -Math.PI / 2 + scanner.progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** A colour from #rrggbb at alpha a. */
export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
