// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (turn toward the nearest unsurveyed place, thrust when lined up, hold
// the scan when close, fly around big rocks on a planned detour, head home when
// the tanks run low), so the frame is what a real game looks like and the same
// seed always gives the same frame.
import { BASE, FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 180;
const SAMPLE = STEP;

/** Signed smallest angle from `from` to `to`, in (-PI, PI]. */
function angleTo(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * The point to steer at on the way to (`tx`, `ty`): the target itself, unless a
 * big rock sits on the straight line there, in which case a detour point beside
 * the rock, on the far side of it. Re-planned every step, so the detour melts
 * away once the rock is behind the ship.
 */
function waypointFor(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const length = Math.hypot(dx, dy) || 1;
  for (const rock of state.asteroids) {
    if (rock.ore) continue;
    let t = ((rock.x - ship.x) * dx + (rock.y - ship.y) * dy) / (length * length);
    t = clamp(t, 0, 1);
    const px = ship.x + dx * t;
    const py = ship.y + dy * t;
    const d = Math.hypot(rock.x - px, rock.y - py);
    if (d >= rock.radius + 50) continue;
    const nx = -dy / length;
    const ny = dx / length;
    const away = (rock.x - px) * nx + (rock.y - py) * ny > 0 ? -1 : 1;
    return {
      x: clamp(px + nx * away * (rock.radius + 90), 40, FIELD.width - 40),
      y: clamp(py + ny * away * (rock.radius + 90), 40, FIELD.height - 40),
    };
  }
  return { x: tx, y: ty };
}

/**
 * Steer at a point with arrive behaviour: ease off as it nears so the ship
 * settles instead of blowing past it and circling back.
 */
function steerAt(state, point, closeDistance) {
  const ship = state.ship;
  const dx = point.x - ship.x;
  const dy = point.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  const wanted = Math.atan2(dy, dx);
  const diff = angleTo(ship.angle, wanted);
  const turn = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const close = distance < closeDistance;
  // Thrust only while the whole speed is below the speed the leg wants: the
  // ship then coasts at cruise speed instead of burning fuel to push a velocity
  // that already points the wrong way.
  const desired = Math.min(150, distance * 0.9);
  return {
    thrust: close || speed > desired ? 0 : Math.abs(diff) < 0.6 ? 1 : 0,
    turn,
    brake: close && speed > 40,
    scan: false,
    beacon: null,
  };
}

/** Steer at the nearest unsurveyed place; brake and hold the scan when close.
 *  When the tanks run low, fly home first: dock slow at the base until full. */
function autopilot(state) {
  const ship = state.ship;
  // Low on fuel: head for the base and sit beside it until the tanks are full.
  if (ship.fuel < 55 || (state.docked && ship.fuel < 95)) {
    if (state.docked && ship.fuel < 95) return { thrust: 0, turn: 0, brake: true, scan: false, beacon: null };
    const point = waypointFor(state, BASE.x, BASE.y);
    return steerAt(state, point, 70);
  }
  let target = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDistance) {
      bestDistance = d;
      target = site;
    }
  }
  if (!target) return { thrust: 0, turn: 0, brake: true, scan: false, beacon: null };
  const point = waypointFor(state, target.x, target.y);
  const out = steerAt(state, point, 60);
  out.scan = bestDistance < 110;
  return out;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, { thrust: 0, turn: 0, brake: false, scan: false, beacon: null });
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    if (world.step(SAMPLE, autopilot(world.state)) & EVENT_OVER) break;
  }
  const over = world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}

/** The autopilot factory, exported so a test can drive the same pilot it stages. */
export function createAutopilot() {
  return autopilot;
}
