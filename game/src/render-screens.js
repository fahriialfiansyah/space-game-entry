// The screens around the flight: the title card, the dock's service menu and the survey report.
import { COLORS, TIME, UPGRADES } from './config.js';
import { dockPrices, missionDay, surveyRank } from './game.js';
import { panel } from './render-hud.js';
import { latestEntries } from './logbook.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const MONO = '"Consolas", "DejaVu Sans Mono", monospace';

/** The title card over the live sector: name, premise, the three goals and the keys. */
export function drawTitle(ctx, game, width, height) {
  const fade = ctx.createLinearGradient(0, 0, width * 0.62, 0);
  fade.addColorStop(0, 'rgba(3, 5, 12, 0.92)');
  fade.addColorStop(1, 'rgba(3, 5, 12, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  const x = 70;
  ctx.textAlign = 'left';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = COLORS.scan;
  ctx.fillText('A SPACE SURVEY GAME', x, 150);
  ctx.font = `900 76px ${FONT}`;
  const grad = ctx.createLinearGradient(x, 170, x, 250);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#ffd38a');
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(255, 190, 90, 0.5)';
  ctx.shadowBlur = 30;
  ctx.fillText('LANTERNFISH', x, 236);
  ctx.shadowBlur = 0;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('Chart the Hollow Reach before day 200.', x, 280);
  const goals = [
    ['◆', COLORS.data, 'Survey worlds and anomalies for data'],
    ['◆', COLORS.hull, 'Land the rover and dig up what is buried'],
    ['◆', COLORS.gold, 'Find three signal fragments · reach the Vesper'],
  ];
  goals.forEach(([g, c, t], i) => {
    ctx.font = `700 18px ${FONT}`;
    ctx.fillStyle = c;
    ctx.fillText(g, x, 330 + i * 34);
    ctx.fillStyle = 'rgba(232, 241, 255, 0.9)';
    ctx.font = `18px ${FONT}`;
    ctx.fillText(t, x + 28, 330 + i * 34);
  });
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ['W thrust · S retro · A/D turn · Shift boost', 'Space scan · E dock / land / skim · M star chart', 'Click to plot a waypoint · wheel to zoom'].forEach((t, i) => ctx.fillText(t, x, 470 + i * 24));
  const on = Math.sin(game.clock * 3) > -0.4;
  panel(ctx, x, 560, 300, 54, on ? 'rgba(255, 215, 106, 0.9)' : COLORS.panelEdge);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('PRESS ENTER TO LAUNCH', x + 30, 594);
}

/** The dock's service menu: refuel, repair and, at home, the four refits. */
export function drawDocked(ctx, game, width, height) {
  const { ship } = game;
  const prices = dockPrices(game);
  const w = 560;
  const h = prices.upgrades ? 430 : 250;
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  ctx.fillStyle = 'rgba(2, 4, 10, 0.55)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, x, y, w, h, 'rgba(127, 212, 255, 0.6)');
  ctx.textAlign = 'left';
  ctx.font = `800 24px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(`DOCKED · ${game.dockedAt.name}`, x + 24, y + 42);
  ctx.font = `700 15px ${MONO}`;
  ctx.fillStyle = COLORS.data;
  ctx.textAlign = 'right';
  ctx.fillText(`DATA ${ship.data.toLocaleString('en-US')}`, x + w - 24, y + 42);
  const rows = [
    ['1', 'Refuel', `${Math.floor(ship.fuel)} → ${ship.tank}`, prices.fuel ? `${prices.fuel} data / unit` : 'free'],
    ['2', 'Repair hull', `${Math.floor(ship.hull)} → ${ship.hullMax}`, prices.hull ? `${prices.hull} data / point` : 'free'],
  ];
  if (prices.upgrades) {
    UPGRADES.forEach((u, i) => rows.push([`${i + 3}`, u.name, u.text, ship.upgrades.has(u.id) ? 'fitted' : `${u.cost} data`]));
  }
  rows.forEach(([key, name, detail, cost], i) => {
    const ry = y + 86 + i * 52;
    ctx.fillStyle = 'rgba(127, 212, 255, 0.08)';
    ctx.fillRect(x + 16, ry - 22, w - 32, 44);
    ctx.textAlign = 'left';
    ctx.font = `800 18px ${MONO}`;
    ctx.fillStyle = COLORS.gold;
    ctx.fillText(key, x + 30, ry + 6);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(name, x + 60, ry);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(detail, x + 60, ry + 17);
    ctx.textAlign = 'right';
    ctx.font = `700 14px ${MONO}`;
    ctx.fillStyle = cost === 'fitted' ? '#7dffa0' : COLORS.data;
    ctx.fillText(cost, x + w - 30, ry + 6);
  });
  ctx.textAlign = 'center';
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Press a number to buy · E or Enter to undock', width / 2, y + h - 18);
}

const OUTCOME = {
  victory: ['THE VESPER IS FOUND', 'The signal had a source after all. Survey complete.', COLORS.gold],
  timeout: ['MISSION CLOCK EXPIRED', 'Day 200: the Reach keeps the rest of its secrets.', COLORS.day],
  stranded: ['ADRIFT, OUT OF FUEL', 'The beacon is lit. The data still made it home.', COLORS.fuel],
  destroyed: ['HULL LOST', 'The black box carried the log home.', COLORS.warn],
};

/** The end screen: how the run ended, the tallies, the rank and the best finds. */
export function drawReport(ctx, game, width, height) {
  const [title, line, color] = OUTCOME[game.outcome] ?? OUTCOME.timeout;
  ctx.fillStyle = 'rgba(2, 4, 10, 0.72)';
  ctx.fillRect(0, 0, width, height);
  const w = 820;
  const h = 560;
  const x = (width - w) / 2;
  const y = (height - h) / 2;
  panel(ctx, x, y, w, h, color);
  ctx.textAlign = 'center';
  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SURVEY REPORT · LANTERNFISH', width / 2, y + 40);
  ctx.font = `900 44px ${FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(title, width / 2, y + 92);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(line, width / 2, y + 122);
  const { sector, ship, stats } = game;
  const tiles = [
    ['DATA RETURNED', game.log.total.toLocaleString('en-US'), COLORS.data],
    ['WORLDS SURVEYED', `${sector.planets.filter((p) => p.scanned).length} / ${sector.planets.length}`, COLORS.hull],
    ['SITES DUG', `${stats.digs}`, '#ff9de0'],
    ['DAYS', `${Math.floor(Math.min(missionDay(game), TIME.missionDays))}`, COLORS.day],
    ['SYSTEMS CHARTED', `${sector.systems.filter((s) => s.charted).length} / ${sector.systems.length}`, COLORS.fuel],
    ['FRAGMENTS', `${ship.fragments} / 3`, COLORS.gold],
  ];
  tiles.forEach(([k, v, c], i) => {
    const tx = x + 30 + (i % 3) * 260;
    const ty = y + 150 + Math.floor(i / 3) * 86;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(tx, ty, 240, 72);
    ctx.textAlign = 'left';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(k, tx + 14, ty + 24);
    ctx.font = `800 28px ${MONO}`;
    ctx.fillStyle = c;
    ctx.fillText(v, tx + 14, ty + 58);
  });
  ctx.textAlign = 'left';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('FINEST FINDS', x + 30, y + 350);
  const best = [...game.log.entries].sort((a, b) => b.value - a.value).slice(0, 4);
  best.forEach((e, i) => {
    ctx.font = `700 16px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(`${e.title}`, x + 30, y + 378 + i * 26);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(e.place, x + 330, y + 378 + i * 26);
    ctx.textAlign = 'right';
    ctx.font = `700 16px ${MONO}`;
    ctx.fillStyle = COLORS.data;
    ctx.fillText(`+${e.value}`, x + 520, y + 378 + i * 26);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('RANK', x + 680, y + 360);
  ctx.font = `900 24px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(surveyRank(game), x + 680, y + 394);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`${latestEntries(game.log, 999).length} log entries`, x + 680, y + 420);
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('PRESS ENTER FOR A NEW SURVEY', width / 2, y + h - 28);
}
