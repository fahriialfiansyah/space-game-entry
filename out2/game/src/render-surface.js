// The rover expedition screen: the painted ground, tyre tracks, boulders, the lander, glowing dig
// sites with their beacons, the rover with headlights, and the expedition gauges.
import { COLORS, ROVER } from './config.js';
import { panel } from './render-hud.js';
import { canBoard, siteInReach } from './surface.js';
import { PLANET_KINDS } from './planet-kinds.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = '"Consolas", "DejaVu Sans Mono", monospace';
const SITE_TINT = { fossil: '#e8c9a0', ore: '#ffb347', ruin: '#ff9de0', life: '#7dffa0', wreck: '#a8b4c8' };

/** Draw the whole surface view, camera on the rover. */
export function drawSurface(ctx, game, terrain, width, height) {
  const ex = game.expedition;
  const { rover } = ex;
  const camX = Math.max(width / 2, Math.min(ex.width - width / 2, rover.x));
  const camY = Math.max(height / 2, Math.min(ex.height - height / 2, rover.y));
  const ox = width / 2 - camX;
  const oy = height / 2 - camY;
  ctx.drawImage(terrain, ox, oy, ex.width, ex.height);
  const sky = PLANET_KINDS[ex.planet.kind].glow;

  ctx.fillStyle = 'rgba(20, 14, 10, 0.28)';
  for (let i = 0; i < ex.tracks.length; i += 6) {
    const x = ex.tracks[i] + ox;
    const y = ex.tracks[i + 1] + oy;
    const a = ex.tracks[i + 2];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillRect(-2, -11, 4, 4);
    ctx.fillRect(-2, 7, 4, 4);
    ctx.restore();
  }

  for (const b of ex.boulders) {
    const x = b.x + ox;
    const y = b.y + oy;
    if (x < -60 || y < -60 || x > width + 60 || y > height + 60) continue;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(x + b.r * 0.35, y + b.r * 0.35, b.r, b.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(x - b.r * 0.4, y - b.r * 0.4, 1, x, y, b.r);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
    ctx.fillStyle = PLANET_KINDS[ex.planet.kind].ground?.[1] ?? '#776';
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = g;
    ctx.fill();
  }

  drawLander(ctx, ex.lander.x + ox, ex.lander.y + oy, game.clock);
  for (const site of ex.sites) drawSite(ctx, site, site.x + ox, site.y + oy, game.clock, site === ex.digTarget ? ex.digProgress : 0);

  for (const d of ex.dust) {
    ctx.fillStyle = `rgba(230, 210, 180, ${d.life * 0.35})`;
    ctx.beginPath();
    ctx.arc(d.x + ox, d.y + oy, d.size * (2 - d.life), 0, Math.PI * 2);
    ctx.fill();
  }
  drawRover(ctx, rover, rover.x + ox, rover.y + oy);

  const shade = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, height);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = `${sky}22`;
  ctx.fillRect(0, 0, width, height);

  drawSiteArrows(ctx, ex, ox, oy, width, height);
  drawExpeditionPanel(ctx, game, width, height);
}

function drawLander(ctx, x, y, clock) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(x + 10, y + 12, 46, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9aa8c4';
  ctx.lineWidth = 4;
  for (const [dx, dy] of [[-34, -26], [34, -26], [-34, 26], [34, 26]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  ctx.fillStyle = '#dfe8f8';
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3fd0ff';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 220, 120, ${0.5 + Math.sin(clock * 4) * 0.4})`;
  ctx.beginPath();
  ctx.arc(x + 20, y - 18, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSite(ctx, site, x, y, clock, progress) {
  const tint = SITE_TINT[site.icon] ?? COLORS.gold;
  if (site.dug) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7dffa0';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`✓ ${site.title}`, x, y + 40);
    return;
  }
  const pulse = (clock * 0.7) % 1;
  ctx.strokeStyle = tint;
  ctx.globalAlpha = 1 - pulse;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 20 + pulse * 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  const beam = ctx.createLinearGradient(x, y, x, y - 120);
  beam.addColorStop(0, tint);
  beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(x - 3, y - 120, 6, 120);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x + 12, y);
  ctx.lineTo(x, y + 12);
  ctx.lineTo(x - 12, y);
  ctx.fill();
  if (progress > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Unknown signal', x, y + 40);
}

function drawRover(ctx, rover, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rover.angle);
  ctx.scale(1.5, 1.5);
  const beam = ctx.createRadialGradient(24, 0, 4, 90, 0, 120);
  beam.addColorStop(0, 'rgba(255, 250, 220, 0.5)');
  beam.addColorStop(1, 'rgba(255, 250, 220, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(170, -60);
  ctx.lineTo(170, 60);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fillRect(-18, -12, 40, 30);
  ctx.fillStyle = '#20242c';
  for (const wx of [-14, 0, 14]) {
    ctx.fillRect(wx - 5, -17, 10, 7);
    ctx.fillRect(wx - 5, 10, 10, 7);
  }
  ctx.fillStyle = '#f2f5fb';
  ctx.beginPath();
  ctx.roundRect(-20, -11, 40, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.fillRect(-20, -11, 8, 22);
  ctx.fillStyle = '#3fd0ff';
  ctx.fillRect(8, -6, 9, 12);
  ctx.strokeStyle = '#c8d4ea';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-12, -20);
  ctx.stroke();
  ctx.fillStyle = '#ff6b5e';
  ctx.beginPath();
  ctx.arc(-12, -20, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Arrows at the screen edge toward undug sites off screen. */
function drawSiteArrows(ctx, ex, ox, oy, width, height) {
  for (const site of ex.sites) {
    if (site.dug) continue;
    const x = site.x + ox;
    const y = site.y + oy;
    if (x > 30 && y > 30 && x < width - 30 && y < height - 30) continue;
    const a = Math.atan2(y - height / 2, x - width / 2);
    const s = Math.min(Math.abs((width / 2 - 50) / Math.cos(a)), Math.abs((height / 2 - 50) / Math.sin(a)));
    ctx.save();
    ctx.translate(width / 2 + Math.cos(a) * s, height / 2 + Math.sin(a) * s);
    ctx.rotate(a);
    ctx.fillStyle = SITE_TINT[site.icon] ?? COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.fill();
    ctx.restore();
  }
}

function drawExpeditionPanel(ctx, game, width, height) {
  const ex = game.expedition;
  const x = 18;
  const y = height - 140;
  panel(ctx, x, y, 330, 122);
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`ROVER EXPEDITION · ${ex.planet.name.toUpperCase()}`, x + 16, y + 24);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.hull;
  ctx.fillText('BATTERY', x + 16, y + 52);
  ctx.textAlign = 'right';
  ctx.font = `700 19px ${MONO}`;
  ctx.fillStyle = ex.battery < 25 ? COLORS.warn : COLORS.ink;
  ctx.fillText(`${Math.ceil(ex.battery)}%`, x + 314, y + 53);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(x + 16, y + 60, 298, 8);
  ctx.fillStyle = ex.battery < 25 ? COLORS.warn : COLORS.hull;
  ctx.fillRect(x + 16, y + 60, 298 * (ex.battery / ROVER.battery), 8);
  const dug = ex.sites.filter((s) => s.dug).length;
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`Sites dug ${dug} / ${ex.sites.length}`, x + 16, y + 92);
  ctx.font = `13px ${FONT}`;
  const near = siteInReach(ex);
  ctx.fillStyle = near ? COLORS.scan : canBoard(ex) ? COLORS.gold : COLORS.dim;
  ctx.fillText(near ? 'Hold SPACE to dig' : canBoard(ex) ? 'E  Board lander and launch' : 'W/S drive · A/D steer · return to lander', x + 16, y + 112);
}
