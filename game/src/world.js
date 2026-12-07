// The chart and its rules: one ship, eight places worth reaching, drifting ore,
// hungry rocks, a home base, and a mission clock. Everything the renderer paints
// comes from the state this file owns; nothing here touches the screen.
import { ASTEROID, BASE, BONUS, FIELD, LOG_LINES, MISSION_SECONDS, SCAN, SHIP, SITES } from './config.js';
import { range } from './random.js';

export const EVENT_SURVEYED = 1;
export const EVENT_ORE = 2;
export const EVENT_HIT = 4;
export const EVENT_DOCKED = 8;
export const EVENT_OVER = 16;
export const EVENT_COMPLETE = 32;

/** What a fresh chart looks like: the ship at the base, full tanks, nothing surveyed. */
export function freshState(random) {
  const stars = [];
  for (let i = 0; i < 190; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 0.5 + random() * 1.4,
      twinkle: random() * Math.PI * 2,
    });
  }
  const nebulae = [];
  for (let i = 0; i < 5; i += 1) {
    nebulae.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      r: 150 + random() * 160,
      hue: 215 + Math.floor(random() * 70),
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID.count; i += 1) {
    const big = i < 3;
    asteroids.push({
      x: range(random, 180, FIELD.width - 60),
      y: range(random, 80, FIELD.height - 80),
      vx: range(random, -14, 14),
      vy: range(random, -10, 10),
      radius: big ? 26 : 12,
      ore: !big,
      spin: range(random, -0.6, 0.6),
      angle: random() * Math.PI * 2,
      seed: random() * 100,
    });
  }
  return {
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    ship: { x: BASE.x + 70, y: BASE.y - 20, vx: 0, vy: 0, angle: -Math.PI / 2, fuel: SHIP.fuelMax, hull: SHIP.hullMax, thrusting: false },
    sites: SITES.map((site) => ({ ...site, surveyed: false, scan: 0 })),
    asteroids,
    stars,
    nebulae,
    ore: 0,
    credit: 0,
    data: 0,
    surveyedCount: 0,
    log: ['Misi dimulai — petakan delapan tempat di Selat Bintang.', 'Pangkalan Cakrawala siap mengisi bahan bakar.'],
    beacon: null,
    docked: false,
    tankFullAnnounced: false,
    over: false,
    complete: false,
    reason: '',
    score: 0,
  };
}

export function createWorld(random) {
  const state = freshState(random);
  let logCount = 0;

  function addLog(line) {
    logCount += 1;
    state.log.push(line);
    if (state.log.length > LOG_LINES) state.log.splice(0, state.log.length - LOG_LINES);
  }

  function finish(reason) {
    if (state.over) return EVENT_OVER;
    state.over = true;
    state.reason = reason;
    const hullBonus = state.ship.hull > 50 ? BONUS.hullSafe : 0;
    const chartBonus = state.complete ? BONUS.allSurveyed : 0;
    state.score = state.data + state.credit + state.ore * 2 + chartBonus + hullBonus;
    addLog(reason);
    return EVENT_OVER;
  }

  function reset() {
    const next = freshState(random);
    for (const key of Object.keys(next)) state[key] = next[key];
    logCount = 0;
  }

  /** Distance between the ship and a point on the chart. */
  function distanceTo(x, y) {
    const dx = state.ship.x - x;
    const dy = state.ship.y - y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /** The nearest unsurveyed site inside scan range, or null. */
  function scannableSite() {
    let best = null;
    let bestDistance = Infinity;
    for (const site of state.sites) {
      if (site.surveyed) continue;
      const d = distanceTo(site.x, site.y) - site.radius;
      if (d < SCAN.range && d < bestDistance) {
        best = site;
        bestDistance = d;
      }
    }
    return best;
  }

  /**
   * One fixed step. `input` carries thrust (-1..1), turn (-1..1), brake, scan and
   * the nav beacon. Returns a bitmask of the events this step raised.
   */
  function step(dt, input) {
    if (state.over) return 0;
    let events = 0;
    const ship = state.ship;

    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      if (state.surveyedCount === SITES.length) state.complete = true;
      return finish(state.complete ? 'Peta lengkap — semua tempat sudah disurvei!' : 'Waktu habis — misi berakhir, bawa pulang peta yang ada.');
    }

    // Steering: turn, then thrust along the nose, with a little drag so the ship
    // drifts instead of stopping dead. Fuel burns only while thrusting.
    ship.angle += input.turn * SHIP.turnSpeed * dt;
    ship.thrusting = input.thrust > 0 && ship.fuel > 0;
    if (ship.thrusting) {
      ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
      ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    }
    if (input.brake) {
      ship.vx *= Math.pow(SHIP.brake, dt * 60);
      ship.vy *= Math.pow(SHIP.brake, dt * 60);
    }
    // Drag is a gentle pull, a fraction of speed lost each second: at cruise
    // speed it costs a short pulse of thrust to hold, not a constant burn.
    const drag = Math.pow(1 - SHIP.drag, dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // The chart has edges: bounce softly instead of flying off it.
    if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // The comet drifts across the chart; the other sites hold still.
    for (const site of state.sites) {
      if (site.kind === 'comet') {
        site.x += 6 * dt;
        if (site.x > FIELD.width + 40) site.x = -40;
      }
    }

    // Asteroids drift and spin; small ones carry ore, big ones carry a bruise.
    for (const rock of state.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.angle += rock.spin * dt;
      if (rock.x < -40) rock.x = FIELD.width + 40;
      if (rock.x > FIELD.width + 40) rock.x = -40;
      if (rock.y < -40) rock.y = FIELD.height + 40;
      if (rock.y > FIELD.height + 40) rock.y = -40;
      const d = distanceTo(rock.x, rock.y);
      if (d < rock.radius + SHIP.radius) {
        if (rock.ore) {
          state.ore += 1;
          state.credit += ASTEROID.oreValue;
          addLog(`Bijih ditambang (+${ASTEROID.oreValue} kredit).`);
          events |= EVENT_ORE;
          rock.x = range(random, 180, FIELD.width - 60);
          rock.y = range(random, 80, FIELD.height - 80);
        } else {
          ship.hull = Math.max(0, ship.hull - ASTEROID.damage);
          addLog(`Tabrakan asteroid! Lambung -${ASTEROID.damage}.`);
          events |= EVENT_HIT;
          // Shove the ship clear so one rock cannot hit twice in a row.
          const push = 90;
          ship.vx += ((ship.x - rock.x) / (d || 1)) * push;
          ship.vy += ((ship.y - rock.y) / (d || 1)) * push;
          rock.vx = -rock.vx;
          rock.vy = -rock.vy;
          if (ship.hull <= 0) return finish('Lambung hancur — kapal ditarik pulang oleh Pangkalan.');
        }
      }
    }

    // Docking: slow beside the base and the tanks fill, the hull patches itself.
    const baseDistance = distanceTo(BASE.x, BASE.y);
    const slow = Math.hypot(ship.vx, ship.vy) < 60;
    state.docked = baseDistance < BASE.dockRange + BASE.radius && slow;
    if (!state.docked) state.tankFullAnnounced = false;
    if (state.docked) {
      const before = ship.fuel;
      ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + BASE.refuelPerSecond * dt);
      ship.hull = Math.min(SHIP.hullMax, ship.hull + BASE.repairPerSecond * dt);
      // Say it once per visit, not once per pulse of the pump.
      if (before < SHIP.fuelMax && ship.fuel >= SHIP.fuelMax && !state.tankFullAnnounced) {
        state.tankFullAnnounced = true;
        addLog('Tangki penuh — selamat jalan, Kapten.');
        events |= EVENT_DOCKED;
      }
    }

    // Scanning: hold the scan key (or a click) inside range and the site is charted.
    const target = scannableSite();
    for (const site of state.sites) {
      if (site !== target) site.scan = 0;
    }
    if (target && input.scan) {
      target.scan += dt / SCAN.seconds;
      if (target.scan >= 1) {
        target.surveyed = true;
        target.scan = 0;
        state.surveyedCount += 1;
        state.data += target.data;
        state.credit += target.credit;
        addLog(`Disurvei: ${target.name} (+${target.data} data, +${target.credit} kredit).`);
        addLog(target.note);
        events |= EVENT_SURVEYED;
        if (state.surveyedCount === SITES.length) {
          state.complete = true;
          return finish('Peta lengkap — semua delapan tempat sudah disurvei!');
        }
      }
    }

    if (input.beacon) state.beacon = { x: input.beacon.x, y: input.beacon.y };
    return events;
  }

  return { state, step, reset, addLog, finish, scannableSite, distanceTo };
}
