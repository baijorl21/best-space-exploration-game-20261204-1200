// Keyboard and mouse, read every frame: thrust and turn, brake, hold-to-scan,
// pause, restart, and a click that drops a nav beacon on the chart.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_SCAN = 'scan';

/** Which keys count as held right now, and which action keys were just pressed. */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let beacon = null;
  let beaconFresh = false;

  function logicalPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerDown(event) {
    beacon = logicalPoint(event);
    beaconFresh = true;
    held.add('Pointer');
    event.preventDefault();
  }

  function onPointerUp() {
    held.delete('Pointer');
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  /** Thrust, turn and scan for this frame, plus a fresh beacon when one was set. */
  function read() {
    const thrust = held.has('ArrowUp') || held.has('KeyW') ? 1 : 0;
    const turn = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
    const brake = held.has('ArrowDown') || held.has('KeyS');
    const scan = held.has('KeyE') || held.has('Pointer');
    const out = { thrust, turn, brake, scan, beacon: beaconFresh ? beacon : null };
    beaconFresh = false;
    return out;
  }

  /** True once when an action key is pressed, then cleared until the next press. */
  function takeAction(action) {
    const codes = {
      [ACTION_CONFIRM]: ['Enter', 'Space'],
      [ACTION_PAUSE]: ['KeyP', 'Escape'],
      [ACTION_RESTART]: ['KeyR'],
      [ACTION_SCAN]: ['KeyE'],
    }[action] ?? [];
    for (const code of codes) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
    }
    return false;
  }

  function clearPressed() {
    pressed.clear();
  }

  return { read, takeAction, clearPressed };
}
