// The star chart (M): the whole Reach on one screen with what has been charted, the fuel range
// ring, the planned route and its cost, so the next trip is chosen before a drop of fuel burns.
import { COLORS, SECTOR, TIME } from './config.js';
import { estimateTrip } from './physics.js';
import { fuelRange, panel } from './render-hud.js';
import { PLANET_KINDS } from './planet-kinds.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = '"Consolas", "DejaVu Sans Mono", monospace';

/** Where the chart sits on screen and how world points map into it. */
export function chartFrame(width, height) {
  const pad = 40;
  const k = Math.min((width - pad * 2 - 300) / SECTOR.width, (height - pad * 2 - 40) / SECTOR.height);
  const x0 = pad;
  const y0 = pad + 40;
  return { k, x0, y0, w: SECTOR.width * k, h: SECTOR.height * k, toScreen: (wx, wy) => [x0 + wx * k, y0 + wy * k], toWorld: (sx, sy) => [(sx - x0) / k, (sy - y0) / k] };
}

/** The full chart screen. */
export function drawChart(ctx, game, art, width, height) {
  const { sector, ship } = game;
  const f = chartFrame(width, height);
  ctx.fillStyle = '#03060e';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'left';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('STAR CHART · THE HOLLOW REACH', f.x0, 46);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Click a world to plot a route · M to return', f.x0 + 460, 46);

  ctx.save();
  ctx.beginPath();
  ctx.rect(f.x0, f.y0, f.w, f.h);
  ctx.clip();
  ctx.globalAlpha = 0.9;
  ctx.drawImage(art.nebula, f.x0, f.y0, f.w, f.h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(120, 160, 230, 0.08)';
  for (let gx = 0; gx <= SECTOR.width; gx += 1000) line(ctx, ...f.toScreen(gx, 0), ...f.toScreen(gx, SECTOR.height));
  for (let gy = 0; gy <= SECTOR.height; gy += 1000) line(ctx, ...f.toScreen(0, gy), ...f.toScreen(SECTOR.width, gy));

  for (const n of sector.nebulae) {
    if (!n.storm) continue;
    const [nx, ny] = f.toScreen(n.x, n.y);
    ctx.strokeStyle = 'rgba(255, 90, 120, 0.6)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(nx, ny, n.r * 0.8 * f.k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = 'rgba(255, 120, 140, 0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(ship.shielded ? 'STORM · SHIELDED' : 'RADIATION STORM', nx, ny - n.r * 0.8 * f.k - 6);
  }

  const range = fuelRange(ship);
  const [sx, sy] = f.toScreen(ship.x, ship.y);
  ctx.fillStyle = 'rgba(255, 179, 71, 0.07)';
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.7)';
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, range * f.k, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = COLORS.fuel;
  ctx.textAlign = 'center';
  ctx.fillText('FUEL RANGE', sx, sy - range * f.k - 6);

  for (const star of sector.systems) {
    const [x, y] = f.toScreen(star.x, star.y);
    if (!star.charted) {
      ctx.fillStyle = 'rgba(160, 180, 220, 0.35)';
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('?', x, y + 5);
      continue;
    }
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 26);
    glow.addColorStop(0, star.type.mid);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 170, 255, 0.18)';
    for (const p of star.planets) {
      ctx.beginPath();
      ctx.arc(x, y, p.orbit * f.k, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of star.planets) {
      const [px, py] = f.toScreen(p.x, p.y);
      ctx.fillStyle = PLANET_KINDS[p.kind].palette[3];
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, p.r * f.k * 1.6), 0, Math.PI * 2);
      ctx.fill();
      if (p.scanned) {
        ctx.strokeStyle = '#7dffa0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3, p.r * f.k * 1.6) + 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    const surveyed = star.planets.filter((p) => p.scanned).length;
    ctx.textAlign = 'center';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(star.name, x, y - 34);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = surveyed === star.planets.length ? '#7dffa0' : COLORS.dim;
    ctx.fillText(`${surveyed}/${star.planets.length} surveyed · ring ${star.tier}`, x, y - 20);
  }

  for (const poi of sector.pois) {
    if (!poi.charted || poi.hidden) continue;
    const [x, y] = f.toScreen(poi.x, poi.y);
    const gold = poi.kind === 'beacon' || poi.kind === 'vesper';
    ctx.fillStyle = poi.scanned ? '#6d7890' : gold ? COLORS.gold : poi.kind === 'wormhole' ? '#7fe0ff' : COLORS.fuel;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(poi.name, x, y + 20);
  }
  const wormholes = sector.pois.filter((p) => p.kind === 'wormhole' && p.scanned);
  if (wormholes.length === 2) {
    ctx.strokeStyle = 'rgba(127, 224, 255, 0.45)';
    ctx.setLineDash([2, 6]);
    line(ctx, ...f.toScreen(wormholes[0].x, wormholes[0].y), ...f.toScreen(wormholes[1].x, wormholes[1].y));
    ctx.setLineDash([]);
  }

  const [hx, hy] = f.toScreen(sector.station.x, sector.station.y);
  ctx.strokeStyle = COLORS.data;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(hx, hy, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.fillStyle = COLORS.data;
  ctx.font = `700 12px ${FONT}`;
  ctx.fillText('HEARTHLIGHT', hx, hy + 22);

  if (game.waypoint) {
    const [wx, wy] = f.toScreen(game.waypoint.x, game.waypoint.y);
    const trip = estimateTrip(ship, game.waypoint.x, game.waypoint.y, TIME.secondsPerDay);
    ctx.strokeStyle = trip.fuel > ship.fuel ? COLORS.warn : COLORS.scan;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    line(ctx, sx, sy, wx, wy);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(wx, wy, 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawShipMarker(ctx, sx, sy, ship.angle);
  ctx.restore();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(f.x0, f.y0, f.w, f.h);
  drawRoutePanel(ctx, game, f.x0 + f.w + 20, f.y0, width - (f.x0 + f.w + 20) - 30);
}

function drawShipMarker(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 7);
  ctx.fill();
  ctx.restore();
}

/** The right-hand column: route cost against what is aboard, and the survey tally. */
function drawRoutePanel(ctx, game, x, y, w) {
  const { ship, sector } = game;
  panel(ctx, x, y, w, 330);
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('PLANNED ROUTE', x + 16, y + 26);
  if (game.waypoint) {
    const trip = estimateTrip(ship, game.waypoint.x, game.waypoint.y, TIME.secondsPerDay);
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(game.waypoint.body?.name ?? 'Waypoint', x + 16, y + 54);
    const rows = [
      ['Distance', `${Math.round((trip.dist * 12) / 1000)}k km`, COLORS.ink],
      ['Fuel needed', `${Math.ceil(trip.fuel)} / ${Math.floor(ship.fuel)}`, trip.fuel > ship.fuel ? COLORS.warn : COLORS.fuel],
      ['Travel time', `${trip.days.toFixed(1)} days`, COLORS.day],
    ];
    rows.forEach(([k, v, c], i) => {
      ctx.font = `13px ${FONT}`;
      ctx.fillStyle = COLORS.dim;
      ctx.textAlign = 'left';
      ctx.fillText(k, x + 16, y + 86 + i * 28);
      ctx.font = `700 16px ${MONO}`;
      ctx.fillStyle = c;
      ctx.textAlign = 'right';
      ctx.fillText(v, x + w - 16, y + 86 + i * 28);
    });
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = trip.fuel > ship.fuel ? COLORS.warn : '#7dffa0';
    ctx.fillText(trip.fuel > ship.fuel ? '✗ Not enough fuel to stop there' : '✓ Within fuel range', x + 16, y + 176);
  } else {
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No route plotted.', x + 16, y + 56);
  }
  const charted = sector.systems.filter((s) => s.charted).length;
  const surveyed = sector.planets.filter((p) => p.scanned).length;
  const tally = [
    ['Systems charted', `${charted} / ${sector.systems.length}`],
    ['Worlds surveyed', `${surveyed} / ${sector.planets.length}`],
    ['Signal fragments', `${ship.fragments} / 3`],
  ];
  tally.forEach(([k, v], i) => {
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.textAlign = 'left';
    ctx.fillText(k, x + 16, y + 222 + i * 28);
    ctx.font = `700 16px ${MONO}`;
    ctx.fillStyle = COLORS.ink;
    ctx.textAlign = 'right';
    ctx.fillText(v, x + w - 16, y + 222 + i * 28);
  });
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
