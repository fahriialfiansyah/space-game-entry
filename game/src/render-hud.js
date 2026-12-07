// The flight interface: the ship's gauges, the survey log, the minimap, the scan readout, the
// discovery card, the waypoint marker with its fuel and day cost, warnings and key hints.
import { COLORS, SCAN, TIME } from './config.js';
import { latestEntries } from './logbook.js';
import { estimateTrip } from './physics.js';
import { shipSpeed } from './ship.js';
import { interactionHint, missionDay } from './game.js';
import { hexA } from './render-space.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = '"Consolas", "DejaVu Sans Mono", monospace';

/** A rounded translucent panel with a thin lit edge. */
export function panel(ctx, x, y, w, h, edge = COLORS.panelEdge) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function gauge(ctx, x, y, w, label, value, max, color, text) {
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.font = `700 19px ${MONO}`;
  ctx.fillStyle = value / max < 0.25 ? COLORS.warn : COLORS.ink;
  ctx.fillText(text, x + w, y + 1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(x, y + 8, w, 8);
  ctx.fillStyle = value / max < 0.25 ? COLORS.warn : color;
  ctx.fillRect(x, y + 8, w * Math.max(0, Math.min(1, value / max)), 8);
}

/** Top-left: fuel, hull, data, the mission day and the signal fragments. */
export function drawGauges(ctx, game) {
  const { ship } = game;
  const x = 18;
  const y = 18;
  panel(ctx, x, y, 290, 196);
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SURVEY SHIP LANTERNFISH', x + 16, y + 24);
  gauge(ctx, x + 16, y + 52, 258, 'FUEL', ship.fuel, ship.tank, COLORS.fuel, `${Math.ceil(ship.fuel)} / ${ship.tank}`);
  gauge(ctx, x + 16, y + 92, 258, 'HULL', ship.hull, ship.hullMax, COLORS.hull, `${Math.ceil(ship.hull)}%`);
  const day = missionDay(game);
  gauge(ctx, x + 16, y + 132, 258, 'MISSION DAY', TIME.missionDays - day, TIME.missionDays, COLORS.day, `${Math.floor(day)} / ${TIME.missionDays}`);
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.data;
  ctx.fillText('DATA', x + 16, y + 178);
  ctx.font = `700 22px ${MONO}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(ship.data.toLocaleString('en-US'), x + 60, y + 180);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('SIGNAL', x + 160, y + 178);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.translate(x + 226 + i * 20, y + 173);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i < ship.fragments ? COLORS.gold : 'rgba(255, 215, 106, 0.18)';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
  }
}

const ICON_COLORS = { ship: '#8ea3c4', star: '#c9a6ff', beacon: '#ffd76a', derelict: '#ff8a7a', comet: '#bfefff', cache: '#ffb347', wormhole: '#7fe0ff', outpost: '#ffb347', vesper: '#ffd9a0', fossil: '#e8c9a0', ore: '#ffb347', ruin: '#ff9de0', life: '#7dffa0', wreck: '#a8b4c8' };

/** The glyph beside a log line: a small globe tinted by world kind, or a symbol for other finds. */
function logIcon(ctx, icon, x, y) {
  const planetTint = { rocky: '#c9a27a', ice: '#bfe6ff', lava: '#ff7a3a', ocean: '#3fa0e0', gas: '#f0c890', violet: '#a88cf0', crystal: '#7ff5df', toxic: '#c8d84a' }[icon];
  ctx.fillStyle = planetTint ?? ICON_COLORS[icon] ?? COLORS.dim;
  ctx.beginPath();
  if (planetTint || icon === 'star') ctx.arc(x, y, 6, 0, Math.PI * 2);
  else {
    ctx.moveTo(x, y - 7);
    ctx.lineTo(x + 7, y);
    ctx.lineTo(x, y + 7);
    ctx.lineTo(x - 7, y);
  }
  ctx.fill();
}

/** Top-right: the survey log, newest first, the newest line glowing as it lands. */
export function drawLog(ctx, game, width) {
  const rows = latestEntries(game.log, 7);
  const w = 360;
  const x = width - w - 18;
  const y = 18;
  const h = 58 + rows.length * 40;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SURVEY LOG', x + 16, y + 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.data;
  ctx.fillText(`${game.log.entries.filter((e) => e.value > 25).length} discoveries`, x + w - 16, y + 26);
  rows.forEach((entry, i) => {
    const ry = y + 52 + i * 40;
    if (entry.age < 2) {
      ctx.fillStyle = `rgba(95, 243, 255, ${0.25 * (1 - entry.age / 2)})`;
      ctx.fillRect(x + 6, ry - 16, w - 12, 38);
    }
    logIcon(ctx, entry.icon, x + 22, ry + 2);
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = i === 0 ? COLORS.ink : 'rgba(232, 241, 255, 0.82)';
    ctx.fillText(clip(ctx, entry.title, w - 120), x + 38, ry);
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`Day ${entry.day} · ${entry.place}`, x + 38, ry + 16);
    if (entry.value > 0) {
      ctx.textAlign = 'right';
      ctx.font = `700 15px ${MONO}`;
      ctx.fillStyle = COLORS.data;
      ctx.fillText(`+${entry.value}`, x + w - 14, ry + 6);
    }
  });
}

function clip(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

/** Bottom-left: the whole Reach in miniature, charted things only, the ship and its waypoint. */
export function drawMinimap(ctx, game, height) {
  const { sector, ship } = game;
  const w = 250;
  const h = 162;
  const x = 18;
  const y = height - h - 18;
  panel(ctx, x, y, w, h);
  const k = Math.min((w - 20) / 14000, (h - 20) / 9000);
  const mx = (wx) => x + 10 + wx * k;
  const my = (wy) => y + 10 + wy * k;
  for (const n of sector.nebulae) {
    ctx.fillStyle = `rgba(${n.color.join(',')}, 0.16)`;
    ctx.beginPath();
    ctx.arc(mx(n.x), my(n.y), n.r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of sector.systems) {
    if (!star.charted) continue;
    ctx.fillStyle = star.type.mid;
    ctx.beginPath();
    ctx.arc(mx(star.x), my(star.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
    for (const p of star.planets) {
      ctx.fillStyle = p.scanned ? '#7dffa0' : 'rgba(200, 220, 255, 0.6)';
      ctx.fillRect(mx(p.x) - 1, my(p.y) - 1, 2, 2);
    }
  }
  for (const poi of sector.pois) {
    if (!poi.charted || poi.hidden) continue;
    ctx.fillStyle = poi.kind === 'vesper' || poi.kind === 'beacon' ? COLORS.gold : 'rgba(255, 180, 120, 0.8)';
    ctx.fillRect(mx(poi.x) - 1.5, my(poi.y) - 1.5, 3, 3);
  }
  ctx.fillStyle = COLORS.data;
  ctx.fillRect(mx(sector.station.x) - 2, my(sector.station.y) - 2, 4, 4);
  ctx.strokeStyle = 'rgba(255, 179, 71, 0.5)';
  ctx.beginPath();
  ctx.arc(mx(ship.x), my(ship.y), fuelRange(ship) * k, 0, Math.PI * 2);
  ctx.stroke();
  if (game.waypoint) {
    ctx.strokeStyle = COLORS.scan;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(mx(ship.x), my(ship.y));
    ctx.lineTo(mx(game.waypoint.x), my(game.waypoint.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx(ship.x), my(ship.y), 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `700 11px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.textAlign = 'right';
  ctx.fillText('M  STAR CHART', x + w - 10, y + h - 8);
}

/** How far the fuel aboard carries the ship on an efficient burn-coast-burn, in px. */
export function fuelRange(ship) {
  let lo = 0;
  let hi = 20000;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (estimateTrip({ x: 0, y: 0 }, mid, 0, TIME.secondsPerDay).fuel <= ship.fuel) lo = mid;
    else hi = mid;
  }
  return ship.fuel <= 0 ? 0 : Math.max(lo, 600);
}

/** Bottom-centre: the scan target, its distance, lock progress and the E action available. */
export function drawTargetReadout(ctx, game, width, height) {
  const { scanner, ship } = game;
  const w = 430;
  const x = (width - w) / 2;
  const y = height - 104;
  const hint = interactionHint(game);
  const target = scanner.target;
  if (!target && !hint) {
    ctx.textAlign = 'center';
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`Speed ${Math.round(shipSpeed(ship))} · fly within ${SCAN.range} of a world to survey it`, width / 2, height - 28);
    return;
  }
  panel(ctx, x, y, w, 86, target && !target.scanned ? 'rgba(95, 243, 255, 0.45)' : COLORS.panelEdge);
  ctx.textAlign = 'left';
  if (target) {
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(target.name, x + 16, y + 26);
    const gap = Math.max(0, Math.hypot(target.x - ship.x, target.y - ship.y) - target.r);
    ctx.textAlign = 'right';
    ctx.font = `13px ${MONO}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`${Math.round(gap * 12).toLocaleString('en-US')} km · v ${Math.round(shipSpeed(ship))}`, x + w - 16, y + 26);
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT}`;
    if (target.scanned) {
      ctx.fillStyle = '#7dffa0';
      ctx.fillText(`✓ SURVEYED · ${target.discovery?.title ?? ''}`, x + 16, y + 50);
    } else {
      ctx.fillStyle = scanner.blocked ? COLORS.warn : COLORS.scan;
      const label = scanner.blocked || (scanner.holding ? `SCANNING ${Math.round(scanner.progress * 100)}%` : 'HOLD SPACE TO SCAN');
      ctx.fillText(label, x + 16, y + 50);
      ctx.fillStyle = 'rgba(95, 243, 255, 0.15)';
      ctx.fillRect(x + 190, y + 41, w - 206, 10);
      ctx.fillStyle = COLORS.scan;
      ctx.fillRect(x + 190, y + 41, (w - 206) * scanner.progress, 10);
    }
  }
  if (hint) {
    ctx.textAlign = 'left';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = hint.kind === 'slow' || hint.kind === 'scan' ? COLORS.warn : COLORS.gold;
    ctx.fillText(hint.label, x + 16, y + 74);
  }
}

/** The discovery card: slides in at the top centre, holds, and fades. */
export function drawToasts(ctx, game, width) {
  const toast = game.toasts[game.toasts.length - 1];
  if (!toast) return;
  const t = toast.age;
  const ease = Math.min(1, t / 0.35);
  const fade = Math.min(1, (toast.life - t) / 0.6);
  const w = 470;
  const h = toast.note ? 128 : 108;
  const x = (width - w) / 2;
  const y = 22 + (1 - ease) * -40;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  panel(ctx, x, y, w, h, 'rgba(255, 215, 106, 0.7)');
  const shine = ctx.createLinearGradient(x, y, x + w, y);
  shine.addColorStop(0, 'rgba(255, 215, 106, 0.18)');
  shine.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(x + 1, y + 1, w - 2, 30);
  ctx.textAlign = 'left';
  ctx.font = `800 12px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(`DISCOVERY · ${toast.place.toUpperCase()}`, x + 18, y + 21);
  ctx.textAlign = 'right';
  ctx.font = `800 20px ${MONO}`;
  ctx.fillText(`+${toast.value}`, x + w - 18, y + 24);
  ctx.textAlign = 'left';
  ctx.font = `800 23px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(toast.title, x + 18, y + 56);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = 'rgba(220, 232, 255, 0.86)';
  ctx.fillText(clip(ctx, toast.text, w - 36), x + 18, y + 80);
  if (toast.note) {
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = COLORS.scan;
    ctx.fillText(`→ ${toast.note}`, x + 18, y + 108);
  }
  ctx.restore();
}

/** A one-line announcement across the middle (wormhole jumps, winch-backs). */
export function drawBanner(ctx, game, width, height) {
  if (!game.banner) return;
  const a = Math.min(1, (3.5 - game.banner.age) / 0.5);
  ctx.save();
  ctx.globalAlpha = Math.max(0, a);
  ctx.textAlign = 'center';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.shadowColor = 'rgba(95, 243, 255, 0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(game.banner.text, width / 2, height * 0.32);
  ctx.restore();
}

/**
 * The waypoint: a ring on it when on screen, otherwise an arrow at the screen edge, both labelled
 * with distance and the fuel and days a burn-coast-burn trip there costs.
 */
export function drawWaypoint(ctx, game, view) {
  const wp = game.waypoint;
  if (!wp) return;
  const { ship } = game;
  const trip = estimateTrip(ship, wp.x, wp.y, TIME.secondsPerDay);
  let x = view.sx(wp.x);
  let y = view.sy(wp.y);
  const margin = 60;
  const onScreen = x > margin && y > margin && x < view.width - margin && y < view.height - margin;
  const cx = view.width / 2;
  const cy = view.height / 2;
  if (!onScreen) {
    const a = Math.atan2(y - cy, x - cx);
    const rx = cx - 420;
    const ry = cy - 150;
    const s = Math.min(Math.abs(rx / Math.cos(a)), Math.abs(ry / Math.sin(a)));
    x = cx + Math.cos(a) * s;
    y = cy + Math.sin(a) * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = COLORS.scan;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 10);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.strokeStyle = COLORS.scan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 18 + Math.sin(game.clock * 4) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  const short = trip.fuel > ship.fuel;
  ctx.fillStyle = 'rgba(4, 8, 18, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x - 92, y - 44, 184, 24, 6);
  ctx.roundRect(x - 92, y + 20, 184, 22, 6);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.scan;
  ctx.fillText(wp.body ? wp.body.name : 'Waypoint', x, y - 26);
  ctx.font = `12px ${MONO}`;
  ctx.fillStyle = short ? COLORS.warn : COLORS.ink;
  ctx.fillText(`${Math.round(trip.dist * 12 / 1000)}k km · ⛽${Math.ceil(trip.fuel)} · ${trip.days.toFixed(1)} d`, x, y + 34);
}

/** Flashing warnings for heat, storms, low fuel and a hull under a quarter. */
export function drawWarnings(ctx, game, width, height) {
  const { ship } = game;
  const lines = [];
  if (game.hazard) lines.push(game.hazard);
  if (ship.fuel <= 0) lines.push('FUEL EMPTY · DRIFTING');
  else if (ship.fuel < ship.tank * 0.2) lines.push('FUEL LOW');
  if (ship.hull < ship.hullMax * 0.25) lines.push('HULL CRITICAL');
  if (!lines.length) return;
  const on = Math.sin(game.clock * 8) > -0.3;
  ctx.textAlign = 'center';
  ctx.font = `800 18px ${FONT}`;
  ctx.fillStyle = on ? COLORS.warn : 'rgba(255, 107, 94, 0.4)';
  lines.forEach((line, i) => ctx.fillText(`⚠ ${line}`, width / 2, height * 0.68 + i * 24));
  if (ship.hitFlash > 0) {
    ctx.fillStyle = hexA('#ff3b2e', ship.hitFlash * 0.18);
    ctx.fillRect(0, 0, width, height);
  }
}

/** Bottom-right: the keys. */
export function drawKeyHints(ctx, width, height) {
  const lines = ['W thrust · S retro · A/D turn · Shift boost', 'Space scan · E dock / land / skim', 'Click set waypoint · M chart · Wheel zoom'];
  ctx.textAlign = 'right';
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(160, 180, 210, 0.7)';
  lines.forEach((line, i) => ctx.fillText(line, width - 18, height - 58 + i * 18));
}
