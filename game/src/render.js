// Ember Orbit — everything drawn: the star, the ship and its trail, sparks,
// comets, the HUD (score on top, lives in a corner, wave number) and the
// title, pause and game-over screens. The canvas is the 1280x800 field,
// scaled to fit the window.

import { FIELD, PALETTE, POWERUP, SPARK, WAVE } from './config.js';
import { comboMultiplier, polarToXY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function mulberry(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = mulberry(20261202);
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({ x: rng() * FIELD.width, y: rng() * FIELD.height, r: 0.6 + rng() * 1.5, tw: rng() * Math.PI * 2 });
  }

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * (w - FIELD.width * scale) / 2, dpr * (h - FIELD.height * scale) / 2);
  }

  function drawBackdrop(time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.spaceA);
    g.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const s of stars) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cdd6f4';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRings() {
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = 1.5;
    for (const r of [130, 200, 270, 330]) {
      ctx.beginPath();
      ctx.arc(FIELD.cx, FIELD.cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The hot ring hugs the star: sparks inside it pay double.
    ctx.strokeStyle = PALETTE.ringHot;
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD.cx, FIELD.cy, SPARK.hotRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawStar(time) {
    const pulse = 1 + 0.03 * Math.sin(time * 2.2);
    const glow = ctx.createRadialGradient(FIELD.cx, FIELD.cy, 10, FIELD.cx, FIELD.cy, 150 * pulse);
    glow.addColorStop(0, PALETTE.starCore);
    glow.addColorStop(0.35, PALETTE.starMid);
    glow.addColorStop(1, 'rgba(255, 90, 42, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(FIELD.cx, FIELD.cy, 150 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.starCore;
    ctx.beginPath();
    ctx.arc(FIELD.cx, FIELD.cy, 46 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(FIELD.cx - 10, FIELD.cy - 10, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSparks(state, time) {
    for (const spark of state.sparks) {
      const at = polarToXY(spark.angle, spark.radius);
      const pulse = 1 + 0.18 * Math.sin(time * 5 + spark.angle * 7);
      const colour = spark.hot ? PALETTE.sparkHot : PALETTE.spark;
      const glow = ctx.createRadialGradient(at.x, at.y, 1, at.x, at.y, 22);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(255, 210, 63, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8d6';
      ctx.beginPath();
      ctx.arc(at.x, at.y, SPARK.radius * 0.45 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Each comet kind reads differently at a glance: rock comets burn red,
  // splitters glow violet with a twin core, shards are small and pale.
  function drawComets(state) {
    for (const comet of state.comets) {
      const kind = comet.kind ?? 'rock';
      const body = kind === 'splitter' ? PALETTE.splitter : kind === 'shard' ? PALETTE.shard
        : PALETTE.comet;
      const tail = kind === 'splitter' ? PALETTE.splitterTail : kind === 'shard' ? PALETTE.splitterTail
        : PALETTE.cometTail;
      ctx.strokeStyle = tail;
      ctx.lineWidth = kind === 'shard' ? 3 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const trail = comet.trail;
      for (let i = 0; i < trail.length; i += 1) {
        const p = trail[i];
        const alpha = (i + 1) / trail.length;
        ctx.globalAlpha = alpha * 0.7;
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      const glowR = comet.radius * 2.3;
      const glow = ctx.createRadialGradient(comet.x, comet.y, 1, comet.x, comet.y, glowR);
      glow.addColorStop(0, body);
      glow.addColorStop(1, 'rgba(255, 90, 78, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(comet.x, comet.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = kind === 'rock' ? '#ffd9d0' : '#ffffff';
      ctx.beginPath();
      ctx.arc(comet.x, comet.y, comet.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      if (kind === 'splitter') {
        // Twin core: the sign it is about to burst into shards.
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(comet.x - 5, comet.y, 3, 0, Math.PI * 2);
        ctx.arc(comet.x + 5, comet.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Power-ups on the rings: a cyan ring for the shield, a blue six-point
  // star for frost. They blink in their last three seconds.
  function drawPowerups(state, time) {
    for (const power of state.powerups) {
      const at = polarToXY(power.angle, power.radius);
      if (power.life < 3 && Math.floor(time * 6) % 2 === 0) continue;
      const pulse = 1 + 0.15 * Math.sin(time * 6 + power.angle * 5);
      const colour = power.kind === 'shield' ? PALETTE.shield : PALETTE.frost;
      const glow = ctx.createRadialGradient(at.x, at.y, 1, at.x, at.y, 30);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(92, 232, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, 30, 0, Math.PI * 2);
      ctx.fill();
      if (power.kind === 'shield') {
        ctx.strokeStyle = '#eafcff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(at.x, at.y, POWERUP.radius * 0.8 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#eafcff';
        ctx.beginPath();
        ctx.arc(at.x, at.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = '#eaf4ff';
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          const a = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(at.x - Math.cos(a) * 11 * pulse, at.y - Math.sin(a) * 11 * pulse);
          ctx.lineTo(at.x + Math.cos(a) * 11 * pulse, at.y + Math.sin(a) * 11 * pulse);
          ctx.stroke();
        }
        ctx.fillStyle = '#eaf4ff';
        ctx.beginPath();
        ctx.arc(at.x, at.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = colour;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(power.kind === 'shield' ? 'SHIELD' : 'FROST', at.x, at.y + 30);
    }
  }

  function drawShip(state, time) {
    const ship = state.ship;
    const pos = polarToXY(ship.angle, ship.radius);
    // Trail: a fading ember ribbon behind the ship.
    const trail = state.trail;
    for (let i = 1; i < trail.length; i += 1) {
      const p0 = trail[i - 1];
      const p1 = trail[i];
      ctx.strokeStyle = PALETTE.shipTrail;
      ctx.globalAlpha = (i / trail.length) * 0.55;
      ctx.lineWidth = 3 + (i / trail.length) * 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Blink while invulnerable after a hit.
    if (state.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    // The ship points along its orbit, nose first.
    const heading = ship.angle + Math.PI / 2;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(heading);
    const flame = 1 + 0.12 * Math.sin(time * 14);
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(16 * flame, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(4, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A live shield shows as a cyan ring round the ship.
    if (state.shield > 0) {
      ctx.strokeStyle = PALETTE.shield;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 6);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function drawFloats(state) {
    ctx.textAlign = 'center';
    ctx.font = '700 22px system-ui, sans-serif';
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.colour;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawLives(lives) {
    ctx.textAlign = 'left';
    ctx.font = '700 26px system-ui, sans-serif';
    for (let i = 0; i < 3; i += 1) {
      const x = 36 + i * 34;
      const y = 52;
      ctx.fillStyle = i < lives ? PALETTE.ship : '#2a3040';
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
      if (i < lives) {
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(x - 3, y - 3, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('LIVES', 36, 82);
  }

  function drawHud(state, best) {
    // Score, big, at the top centre; wave number top right; lives top left.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 46px system-ui, sans-serif';
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.cx, 62);
    // The combo multiplier sits under the score, so the risk reward is
    // always in view: it climbs with every spark eaten without a hit.
    const mult = comboMultiplier(state.combo);
    ctx.fillStyle = mult > 1 ? PALETTE.gold : PALETTE.muted;
    ctx.font = '800 19px system-ui, sans-serif';
    ctx.fillText(mult > 1 ? `COMBO x${mult}  ·  ${state.combo} IN A ROW` : 'COMBO x1', FIELD.cx, 88);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText(`BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.cx, 110);
    drawLives(state.lives);
    // Live power-ups report under the lives: shield time, frost time.
    ctx.textAlign = 'left';
    ctx.font = '700 17px system-ui, sans-serif';
    let statusY = 108;
    if (state.shield > 0) {
      ctx.fillStyle = PALETTE.shield;
      ctx.fillText(`SHIELD ${Math.ceil(state.shield)}s`, 36, statusY);
      statusY += 22;
    }
    if (state.slow > 0) {
      ctx.fillStyle = PALETTE.frost;
      ctx.fillText(`FROST ${Math.ceil(state.slow)}s`, 36, statusY);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}`, FIELD.width - 36, 60);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 15px system-ui, sans-serif';
    const waveLeft = Math.ceil(WAVE.seconds - state.waveTime);
    ctx.fillText(`${waveLeft}s TO NEXT WAVE`, FIELD.width - 36, 82);
    if (state.combo >= 3) {
      const pos = polarToXY(state.ship.angle, state.ship.radius);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.fillText(`COMBO x${mult}`, pos.x, pos.y - 30);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(7, 11, 22, 0.82)';
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    panel(290, 170, 700, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.starCore;
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.fillText('EMBER ORBIT', FIELD.cx, 272);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 26px system-ui, sans-serif';
    ctx.fillText('Steer your ember round the star. Eat sparks. Dodge comets.', FIELD.cx, 322);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 21px system-ui, sans-serif';
    ctx.fillText('← →  speed the orbit up or slow it down      ↑ ↓  widen or tighten it', FIELD.cx, 382);
    ctx.fillText('Sparks near the star pay double  ·  grazing a comet pays +5', FIELD.cx, 414);
    ctx.fillText('Violet splitters burst into shards  ·  every comet flies straight', FIELD.cx, 444);
    ctx.fillStyle = PALETTE.shield;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Shield eats one hit  ·  frost slows the comets  ·  sparks in a row build a x5 combo', FIELD.cx, 474);
    ctx.fillStyle = PALETTE.ship;
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', FIELD.cx, 528);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillText(`BEST  ${best.toLocaleString('en-US')}`, FIELD.cx, 566);
    }
  }

  function drawPaused() {
    panel(440, 300, 400, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.cx, 360);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 20px system-ui, sans-serif';
    ctx.fillText('Press P to fly on', FIELD.cx, 400);
  }

  function drawOver(state, best) {
    panel(340, 180, 600, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillText('GAME OVER', FIELD.cx, 272);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 22px system-ui, sans-serif';
    ctx.fillText(state.overReason, FIELD.cx, 312);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('FINAL SCORE', FIELD.cx, 366);
    ctx.fillStyle = PALETTE.starCore;
    ctx.font = '900 58px system-ui, sans-serif';
    ctx.fillText(state.score.toLocaleString('en-US'), FIELD.cx, 432);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(`WAVE ${state.wave}    ·    BEST ${Math.max(best, state.score).toLocaleString('en-US')}`, FIELD.cx, 472);
    ctx.fillStyle = PALETTE.ship;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.cx, 528);
  }

  function draw(state, screen, best) {
    fit();
    const time = state.time;
    drawBackdrop(time);
    drawRings();
    drawStar(time);
    drawSparks(state, time);
    drawPowerups(state, time);
    drawComets(state);
    drawShip(state, time);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      drawHud({ ...state, score: 0, lives: 3, wave: 1, waveTime: 0, combo: 0 }, 0);
      drawTitle(state, best);
    } else if (screen === SCREEN_PAUSED) {
      drawHud(state, best);
      drawPaused();
    } else if (screen === SCREEN_OVER) {
      drawHud(state, best);
      drawOver(state, best);
    } else {
      drawHud(state, best);
    }
  }

  return { draw };
}
