// Boots the game: sizes the canvas, paints the art, and runs the fixed-step loop that reads the
// controls, steps the rules, follows with the camera, plays the sound and draws the frame.
// `?shot=<scene>` instead stages one screenshot scene and draws it once.
import { STEP } from './config.js';
import { createGame, MODE, stepGame } from './game.js';
import { createInput, readControls } from './input.js';
import { createAudio } from './audio.js';
import { createArt, drawFrame, titleCamera, updateCamera, viewFor } from './renderer.js';
import { chartFrame } from './render-chart.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? 7) || 7;
const shot = params.get('shot');

let width = 0;
let height = 0;

/** Match the canvas to the window at the screen's pixel density. */
function resize() {
  const dpr = shot ? 1 : Math.min(2, window.devicePixelRatio || 1);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/** Map a click on the screen into world coordinates for the screen the game is on. */
function screenToWorld(game, sx, sy) {
  if (game.mode === MODE.CHART) {
    const [x, y] = chartFrame(width, height).toWorld(sx, sy);
    return { x, y };
  }
  const view = viewFor(game, width, height);
  return { x: (sx - width / 2) / view.zoom + game.camera.x, y: (sy - height / 2) / view.zoom + game.camera.y };
}

function showLoading() {
  ctx.fillStyle = '#04060d';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#8ea3c4';
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Painting the Hollow Reach…', width / 2, height / 2);
}

function start() {
  let game = createGame(seed);
  const art = createArt(game.sector);
  if (shot) {
    stageShot(shot, game);
    drawFrame(ctx, game, art, width, height);

    document.body.dataset.ready = 'yes';
    return;
  }
  const input = createInput(window, canvas);
  const audio = createAudio();
  let last = performance.now();
  let carry = 0;
  let lastMode = '';
  const frame = (now) => {
    carry = Math.min(carry + (now - last) / 1000, 0.25);
    last = now;
    while (carry >= STEP) {
      const controls = readControls(input, (x, y) => screenToWorld(game, x, y));
      if (game.mode === MODE.REPORT && controls.confirm) {
        game = createGame(seed + 1);
        art.planets.clear();
        Object.assign(art, createArt(game.sector));
      }
      stepGame(game, controls, STEP);
      if (game.mode === MODE.TITLE) titleCamera(game);
      else updateCamera(game, controls.wheel, STEP);
      carry -= STEP;
    }
    audio.update(game);
    if (game.mode !== lastMode) {
      status.textContent = `Lanternfish: ${game.mode}`;
      lastMode = game.mode;
    }
    drawFrame(ctx, game, art, width, height);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.body.dataset.ready = 'yes';
}

resize();
window.addEventListener('resize', resize);
showLoading();
setTimeout(start, 30);
