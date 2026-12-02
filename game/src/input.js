// Keyboard and mouse input, read once a frame.
// Arrow keys / WASD steer the ship: left and right speed the orbit up or
// slow it down, up and down push the orbit out or pull it in. Space, Enter or
// a click confirms (start, restart); P or Escape pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'confirm', Enter: 'confirm', KeyR: 'confirm',
  KeyP: 'pause', Escape: 'pause',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;

  function onKey(event) {
    const name = KEYS[event.code];
    if (name === undefined) return;
    event.preventDefault();
    if (event.repeat) return;
    if (name === 'confirm') actions |= ACTION_CONFIRM;
    else if (name === 'pause') actions |= ACTION_PAUSE;
    else held.add(name);
  }

  function onKeyUp(event) {
    const name = KEYS[event.code];
    if (name !== undefined) held.delete(name);
  }

  function onPointer(event) {
    event.preventDefault();
    actions |= ACTION_CONFIRM;
  }

  canvas.addEventListener('keydown', onKey);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);
  canvas.tabIndex = 0;
  canvas.focus();

  return {
    /** -1, 0 or 1 for the orbit speed; -1, 0 or 1 for the orbit radius. */
    steer() {
      const spin = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      // Up widens the orbit, Down tightens it.
      const radial = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);
      return { spin, radial };
    },
    /** Actions pressed since the last call, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
