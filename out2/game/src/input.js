// Keyboard and mouse: which keys are held, which were pressed since the last step, where the
// mouse clicked and how far the wheel turned.

/** Listen on `target` (the window) and `canvas` (for clicks and the wheel). */
export function createInput(target, canvas) {
  const held = new Set();
  const pressed = new Set();
  const state = { held, pressed, click: null, wheel: 0 };
  target.addEventListener('keydown', (event) => {
    if (!held.has(event.code)) pressed.add(event.code);
    held.add(event.code);
    if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(event.code)) event.preventDefault();
  });
  target.addEventListener('keyup', (event) => held.delete(event.code));
  target.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) state.click = { x: event.offsetX, y: event.offsetY };
    if (event.button === 2) held.add('Mouse2');
  });
  canvas.addEventListener('mouseup', (event) => {
    if (event.button === 2) held.delete('Mouse2');
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    state.wheel += Math.sign(event.deltaY);
    event.preventDefault();
  }, { passive: false });
  return state;
}

const any = (set, codes) => codes.some((code) => set.has(code));

/**
 * The controls for one step, read from the input: held keys steer, pressed keys act once.
 * `toWorld` maps a click on the screen into the coordinates the current screen uses.
 */
export function readControls(input, toWorld) {
  const { held, pressed } = input;
  const digitKey = [1, 2, 3, 4, 5, 6].find((n) => pressed.has(`Digit${n}`) || pressed.has(`Numpad${n}`));
  const controls = {
    turn: (any(held, ['KeyD', 'ArrowRight']) ? 1 : 0) - (any(held, ['KeyA', 'ArrowLeft']) ? 1 : 0),
    thrust: any(held, ['KeyW', 'ArrowUp']),
    retro: any(held, ['KeyS', 'ArrowDown']),
    boost: any(held, ['ShiftLeft', 'ShiftRight']),
    scan: any(held, ['Space', 'Mouse2']),
    interact: pressed.has('KeyE'),
    interactHeld: held.has('KeyE'),
    chart: any(pressed, ['KeyM', 'Tab']),
    confirm: any(pressed, ['Enter', 'NumpadEnter']),
    cancel: pressed.has('Escape'),
    digit: digitKey ?? 0,
    click: input.click ? toWorld(input.click.x, input.click.y) : null,
    wheel: input.wheel,
  };
  pressed.clear();
  input.click = null;
  input.wheel = 0;
  return controls;
}

/** Controls with nothing pressed, for scripted scenes. */
export function idleControls(overrides = {}) {
  return { turn: 0, thrust: false, retro: false, boost: false, scan: false, interact: false, interactHeld: false, chart: false, confirm: false, cancel: false, digit: 0, click: null, wheel: 0, ...overrides };
}
