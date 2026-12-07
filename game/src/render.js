// Everything the player sees: the star chart, the ship, the places, and the
// instruments. The renderer only paints the state it is given; it never moves it.
import { BASE, COLORS, FIELD, LOG_LINES, SCAN, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function bar(ctx, x, y, width, height, fraction, color, label, value) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
  ctx.strokeStyle = COLORS.panelLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  ctx.fillStyle = COLORS.hud;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + height / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(value, x + width - 6, y + height / 2 + 0.5);
}

function drawPlanet(ctx, site, time) {
  const { x, y, radius: r } = site;
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.1);
  glow.addColorStop(0, site.color + '55');
  glow.addColorStop(1, site.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'anomaly') {
    // A pulsing void: concentric rings that breathe.
    for (let i = 0; i < 3; i += 1) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.3);
      ctx.strokeStyle = site.ring;
      ctx.globalAlpha = 0.25 + 0.45 * pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r * (0.5 + i * 0.45) + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (site.kind === 'wreck') {
    // The Kencana: a broken hull, listing, gold trim catching the light.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35 + Math.sin(time * 0.4) * 0.02);
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.moveTo(-r, -6);
    ctx.lineTo(r * 0.7, -10);
    ctx.lineTo(r, 2);
    ctx.lineTo(-r * 0.6, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = site.ring;
    ctx.fillRect(-r * 0.5, -2, r * 0.9, 3);
    ctx.fillStyle = '#2a2f3a';
    ctx.fillRect(-r * 0.2, -12, 8, 8);
    ctx.restore();
    return;
  }

  if (site.kind === 'comet') {
    // A bright head with a long fading tail.
    const tail = ctx.createLinearGradient(x + r, y, x + r * 4.5, y);
    tail.addColorStop(0, site.color + 'aa');
    tail.addColorStop(1, site.color + '00');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.4, y - r * 0.5);
    ctx.lineTo(x + r * 4.5, y);
    ctx.lineTo(x + r * 0.4, y + r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eafff7';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = site.color;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // A world: shaded sphere, a ring for the ringed ones, a few craters.
  const shade = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(0.25, site.color);
  shade.addColorStop(1, '#0a0e1e');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  for (let i = 0; i < 3; i += 1) {
    const angle = 1.1 + i * 1.9;
    ctx.beginPath();
    ctx.arc(x + Math.cos(angle) * r * 0.45, y + Math.sin(angle) * r * 0.4, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  if (site.kind === 'planet' || site.kind === 'moon') {
    ctx.strokeStyle = site.ring;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.5, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.floor(canvas.clientWidth * dpr);
    const height = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const offsetX = (canvas.width - FIELD.width * scale) / 2;
    const offsetY = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    return scale;
  }

  function drawBackground(state, time) {
    ctx.fillStyle = COLORS.space;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const glow = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      glow.addColorStop(0, `hsla(${nebula.hue}, 70%, 45%, 0.16)`);
      glow.addColorStop(1, `hsla(${nebula.hue}, 70%, 45%, 0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
    }
    for (const star of state.stars) {
      const alpha = 0.45 + 0.4 * Math.sin(time * 1.5 + star.twinkle);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = COLORS.star;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBase(state, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2);
    ctx.strokeStyle = `rgba(255, 209, 102, ${0.25 + 0.3 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BASE.x, BASE.y, BASE.dockRange + BASE.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#1c2b4a';
    ctx.strokeStyle = COLORS.beacon;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(BASE.x, BASE.y, BASE.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.beacon;
    ctx.beginPath();
    ctx.arc(BASE.x, BASE.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PANGKALAN CAKRAWALA', BASE.x, BASE.y + BASE.radius + 18);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('dock pelan di sini — isi bahan bakar', BASE.x, BASE.y + BASE.radius + 34);
  }

  function drawShip(state, time) {
    const ship = state.ship;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 14 + Math.random() * 8;
      const grad = ctx.createLinearGradient(-10, 0, -10 - flame, 0);
      grad.addColorStop(0, '#ffd166');
      grad.addColorStop(1, 'rgba(255, 93, 93, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-10 - flame, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#e8f1ff';
    ctx.strokeStyle = '#7ce8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(4, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // A faint trail so the drift reads on screen.
    ctx.strokeStyle = COLORS.trail;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x - ship.vx * 0.12, ship.y - ship.vy * 0.12);
    ctx.lineTo(ship.x, ship.y);
    ctx.stroke();
    void time;
  }

  function drawSites(state, time, scanTarget) {
    for (const site of state.sites) {
      drawPlanet(ctx, site, time);
      if (site.surveyed) {
        ctx.strokeStyle = '#5fd68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(site.x, site.y, site.radius + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#5fd68a';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✓', site.x + site.radius + 10, site.y - site.radius - 2);
      } else if (site === scanTarget) {
        ctx.strokeStyle = COLORS.scan;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(site.x, site.y, site.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (site.scan > 0) {
          ctx.strokeStyle = COLORS.scan;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(site.x, site.y, site.radius + 16, -Math.PI / 2, -Math.PI / 2 + site.scan * Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = site.surveyed ? '#9fd8ae' : COLORS.hud;
      ctx.font = `${site.surveyed ? '12px' : 'bold 13px'} system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(site.name.toUpperCase(), site.x, site.y + site.radius + 20);
      if (!site.surveyed) {
        ctx.fillStyle = COLORS.hudDim;
        ctx.font = '11px system-ui, sans-serif';
        ctx.fillText(`${site.data} data · ${site.credit} kredit`, site.x, site.y + site.radius + 36);
      }
    }
  }

  function drawAsteroids(state) {
    for (const rock of state.asteroids) {
      ctx.save();
      ctx.translate(rock.x, rock.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = rock.ore ? '#6b5a3e' : '#4a4f5e';
      ctx.strokeStyle = rock.ore ? '#ffd166' : '#8a94a6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        const r = rock.radius * (0.82 + 0.18 * Math.sin(rock.seed + i * 2.4));
        if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
        else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (rock.ore) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBeacon(state) {
    if (!state.beacon) return;
    const ship = state.ship;
    ctx.strokeStyle = COLORS.beacon;
    ctx.globalAlpha = 0.7;
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(state.beacon.x, state.beacon.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(state.beacon.x, state.beacon.y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(state.beacon.x - 12, state.beacon.y);
    ctx.lineTo(state.beacon.x + 12, state.beacon.y);
    ctx.moveTo(state.beacon.x, state.beacon.y - 12);
    ctx.lineTo(state.beacon.x, state.beacon.y + 12);
    ctx.stroke();
  }

  function drawHud(state, scanTarget) {
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(FIELD.width, 64.5);
    ctx.stroke();

    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('SELAT BINTANG', 16, 26);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('KM Cakrawala · survei delapan tempat sebelum waktu habis', 16, 46);

    bar(ctx, 330, 14, 180, 18, state.ship.fuel / SHIP.fuelMax, COLORS.fuel, 'BAHAN BAKAR', `${Math.round(state.ship.fuel)}%`);
    bar(ctx, 330, 38, 180, 18, state.ship.hull / SHIP.hullMax, COLORS.hull, 'LAMBUNG', `${Math.round(state.ship.hull)}%`);

    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DATA  ${state.surveyedCount}/8  ·  ${state.data} pts`, 540, 26);
    ctx.fillText(`KREDIT  ${state.credit}  ·  BIJIH  ${state.ore}`, 540, 48);

    const timeColor = state.timeLeft < 30 ? COLORS.danger : COLORS.hud;
    ctx.fillStyle = timeColor;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(formatTime(state.timeLeft), FIELD.width - 24, 30);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('SISA WAKTU', FIELD.width - 24, 50);

    if (scanTarget) {
      ctx.fillStyle = COLORS.scan;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`MEMINDAI ${scanTarget.name.toUpperCase()} — tahan E … ${Math.round(scanTarget.scan * 100)}%`, FIELD.width / 2, 84);
    } else if (state.docked) {
      ctx.fillStyle = '#5fd68a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MERAPAT DI PANGKALAN — mengisi bahan bakar dan memperbaiki lambung', FIELD.width / 2, 84);
    }
  }

  function drawLog(state) {
    const width = 430;
    const height = 24 + LOG_LINES * 17;
    const x = 16;
    const y = FIELD.height - height - 14;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LOG PENEMUAN', x + 10, y + 17);
    ctx.font = '12px system-ui, sans-serif';
    const lines = state.log.slice(-LOG_LINES);
    lines.forEach((line, i) => {
      ctx.fillStyle = i === lines.length - 1 ? COLORS.hud : COLORS.hudDim;
      ctx.fillText(`› ${line}`, x + 10, y + 38 + i * 17, width - 20);
    });
  }

  function drawHint() {
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('W/↑ dorong · A D belok · S rem · E pindai · klik: tandai tujuan · P jeda · R ulang', FIELD.width - 16, FIELD.height - 18);
  }

  function panel(width, height) {
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(6, 10, 24, 0.88)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = COLORS.panelLine;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    return { x, y };
  }

  function drawTitle(state, best) {
    const { x, y } = panel(640, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.beacon;
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('SELAT BINTANG', FIELD.width / 2, y + 78);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Survei delapan tempat di selat antarbintang — sebelum waktu habis.', FIELD.width / 2, y + 112);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '14px system-ui, sans-serif';
    const lines = [
      'Terbang dengan W / ↑, belok dengan A D, rem dengan S.',
      'Dekati sebuah tempat lalu tahan E (atau klik) untuk memindai.',
      'Tambang bijih dari asteroid kecil, hindari batu besar.',
      'Merapat pelan ke Pangkalan Cakrawala untuk mengisi bahan bakar.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, y + 152 + i * 24));
    ctx.fillStyle = COLORS.scan;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Tekan ENTER untuk berlayar', FIELD.width / 2, y + 282);
    if (best > 0) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(`Skor terbaik: ${best}`, FIELD.width / 2, y + 312);
    }
    void x;
  }

  function drawPaused() {
    const { y } = panel(420, 170);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('JEDA', FIELD.width / 2, y + 66);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Tekan P untuk lanjut · R untuk mengulang misi', FIELD.width / 2, y + 102);
  }

  function drawOver(state, best) {
    const { y } = panel(680, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = state.complete ? '#5fd68a' : COLORS.beacon;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(state.complete ? 'PETA LENGKAP!' : 'MISI SELESAI', FIELD.width / 2, y + 62);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(state.reason, FIELD.width / 2, y + 96, 620);
    const rows = [
      ['Tempat disurvei', `${state.surveyedCount} / 8`],
      ['Data terkumpul', `${state.data} pts`],
      ['Kredit', `${state.credit}`],
      ['Bijih ditambang', `${state.ore}`],
      ['Lambung tersisa', `${Math.round(state.ship.hull)}%`],
      ['SKOR AKHIR', `${state.score}`],
    ];
    rows.forEach(([label, value], i) => {
      const rowY = y + 140 + i * 30;
      ctx.fillStyle = i === rows.length - 1 ? COLORS.beacon : COLORS.hudDim;
      ctx.font = i === rows.length - 1 ? 'bold 17px system-ui, sans-serif' : '14px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, FIELD.width / 2 - 220, rowY);
      ctx.textAlign = 'right';
      ctx.fillText(value, FIELD.width / 2 + 220, rowY);
    });
    ctx.fillStyle = COLORS.scan;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Tekan ENTER untuk misi baru · R untuk mengulang', FIELD.width / 2, y + 348);
    if (state.score > best) {
      ctx.fillStyle = '#5fd68a';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText('★ Skor terbaik baru!', FIELD.width / 2, y + 374);
    }
  }

  /** Paint one frame: the chart behind the screen on top of it. */
  function draw(state, screen, best, scanTarget, time) {
    fit();
    drawBackground(state, time);
    drawBase(state, time);
    drawAsteroids(state);
    drawSites(state, time, scanTarget);
    drawBeacon(state);
    drawShip(state, time);
    drawHud(state, scanTarget);
    drawLog(state);
    drawHint();
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw };
}
