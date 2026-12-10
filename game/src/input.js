// Keyboard input, abstracted into actions: the game logic never sees a key
// code, only a direction, a menu choice, or a one-shot press. A pressed
// direction is queued and taken once by the loop; one-shot presses are queued
// as flags and taken once, so a press between two frames is never lost and
// never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_EAT = 8;

const MOVE = {
  ArrowUp: 'up', KeyW: 'up', KeyK: 'up',
  ArrowDown: 'down', KeyS: 'down', KeyJ: 'down',
  ArrowLeft: 'left', KeyA: 'left', KeyH: 'left',
  ArrowRight: 'right', KeyD: 'right', KeyL: 'right',
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const EAT = new Set(['KeyE']);
const CHOICES = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4']);

export function createInput() {
  let direction = null;
  let actions = 0;
  let choice = null;

  // A pressed direction stays queued until the loop takes it: a tap is one
  // step, and a held key re-queues on the key's own repeat, so walking works
  // for a tap and for a hold alike. Keyup never clears a queued step.
  window.addEventListener('keydown', (event) => {
    if (MOVE[event.code]) {
      direction = MOVE[event.code];
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (CHOICES.has(event.code)) {
      if (!event.repeat) choice = event.code.replace('Digit', '').replace('Numpad', '');
    } else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => {
    direction = null;
  });

  return {
    /** The held movement direction, or null. */
    takeDirection() {
      const taken = direction;
      direction = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The encounter choice key pressed since the last call ('1'..'4'), or null. */
    takeChoice() {
      const taken = choice;
      choice = null;
      return taken;
    },
  };
}
