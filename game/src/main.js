// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and mission over.
//
// ?seed=N fixes the chart. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.scannableSite(), world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastAnnounce = 0;

  function announce() {
    const ship = world.state.ship;
    if (screen === SCREEN_TITLE) status.textContent = 'Selat Bintang: tekan Enter untuk berlayar.';
    else if (screen === SCREEN_OVER) status.textContent = `Misi selesai. Skor ${world.state.score}. ${world.state.reason}`;
    else status.textContent = `Data ${world.state.surveyedCount} dari 8, bahan bakar ${Math.round(ship.fuel)} persen, waktu ${Math.ceil(world.state.timeLeft)} detik.`;
  }

  function frame(now) {
    const delta = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;

    if (input.takeAction(ACTION_RESTART)) {
      world.reset();
      screen = SCREEN_PLAY;
      input.clearPressed();
      announce();
    } else if (input.takeAction(ACTION_PAUSE) && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce();
    } else if (input.takeAction(ACTION_CONFIRM) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      if (screen === SCREEN_OVER && world.state.score > best) saveBest(world.state.score);
      if (screen === SCREEN_TITLE) {
        screen = SCREEN_PLAY;
      } else {
        world.reset();
        screen = SCREEN_PLAY;
        best = readBest();
      }
      announce();
    }

    if (screen === SCREEN_PLAY) {
      accumulator += delta;
      while (accumulator >= STEP) {
        world.step(STEP, input.read());
        accumulator -= STEP;
      }
      // Keep the spoken status fresh while flying, about once a second.
      if (now - lastAnnounce > 1000) {
        lastAnnounce = now;
        announce();
      }
      if (world.state.over) {
        screen = SCREEN_OVER;
        if (world.state.score > best) saveBest(world.state.score);
        best = Math.max(best, world.state.score);
        announce();
      }
    }

    renderer.draw(world.state, screen, best, world.scannableSite(), world.state.elapsed);
    requestAnimationFrame(frame);
  }

  announce();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
