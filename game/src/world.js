// Ember Orbit — the simulation. The ship flies a circle round the star; sparks
// drift on rings to be eaten, and two kinds of comet cross the field: rock
// comets fly straight and splitters burst into two fast shards near the star.
// Power-ups drift on the rings too — a shield that eats one hit, and frost
// that slows every comet down. Eating sparks in a row without a hit builds
// the combo, and the combo sets a score multiplier. Everything random comes
// from the seeded generator, so the same seed replays the same game — the
// screenshot scenes depend on it.

import {
  COMBO, COMET, FIELD, LIVES, PALETTE, POOL, POWERUP, SHIP, SPARK,
  SPLITTER, WAVE,
} from './config.js';
import { pick, range } from './random.js';

export const EVENT_COLLECT = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_NEAR_MISS = 16;
export const EVENT_POWERUP = 32;
export const EVENT_SHIELD = 64;

/** Polar position (angle round the star, radius from it) to screen x/y. */
export function polarToXY(angle, radius) {
  return { x: FIELD.cx + Math.cos(angle) * radius, y: FIELD.cy + Math.sin(angle) * radius };
}

/** The score multiplier from the current combo: x1, then +1 every four sparks. */
export function comboMultiplier(combo) {
  return Math.min(1 + Math.floor(combo / COMBO.perMultiplier), COMBO.maxMultiplier);
}

export function createWorld(random) {
  const state = {
    ship: { angle: -Math.PI / 2, radius: 220, spin: SHIP.baseSpin, radial: 0 },
    sparks: [],
    comets: [],
    powerups: [],
    trail: [],
    floats: [],
    score: 0,
    combo: 0,
    lives: LIVES,
    wave: 1,
    waveTime: 0,
    best: 0,
    sparkTimer: 0,
    cometTimer: 1.2,
    powerupTimer: POWERUP.firstAt,
    shield: 0, // seconds of shield left; a hit eats it instead of a life
    slow: 0, // seconds of frost left; comets crawl while it runs
    invulnerable: 0,
    over: false,
    overReason: '',
    time: 0,
  };

  function reset() {
    state.ship.angle = -Math.PI / 2;
    state.ship.radius = 220;
    state.ship.spin = SHIP.baseSpin;
    state.ship.radial = 0;
    state.sparks = [];
    state.comets = [];
    state.powerups = [];
    state.trail = [];
    state.floats = [];
    state.score = 0;
    state.combo = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.waveTime = 0;
    state.sparkTimer = 0;
    state.cometTimer = 1.2;
    state.powerupTimer = POWERUP.firstAt;
    state.shield = 0;
    state.slow = 0;
    state.invulnerable = 0;
    state.over = false;
    state.overReason = '';
    state.time = 0;
    for (let i = 0; i < 3; i += 1) spawnSpark();
  }

  function spawnSpark() {
    if (state.sparks.length >= POOL.sparks) return;
    const radius = range(random, SHIP.minOrbit + 12, SHIP.maxOrbit - 10);
    state.sparks.push({
      angle: random() * Math.PI * 2,
      radius,
      drift: range(random, -SPARK.drift, SPARK.drift),
      hot: radius < SPARK.hotRadius,
      alive: true,
    });
  }

  /** Which comet kinds may appear on this wave: rock always, splitters from
   *  wave 2. */
  function cometKinds() {
    const kinds = ['rock', 'rock', 'rock'];
    if (state.wave >= SPLITTER.minWave) kinds.push('splitter', 'splitter');
    return kinds;
  }

  function spawnComet() {
    if (state.comets.length >= POOL.comets) return;
    const baseSpeed = Math.min(COMET.speed + COMET.speedPerWave * (state.wave - 1), COMET.maxSpeed);
    const kind = pick(random, cometKinds());
    // Start just off one edge, aimed through the field near the star.
    const side = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = range(random, 0, FIELD.width); y = -30; }
    else if (side === 1) { x = FIELD.width + 30; y = range(random, 0, FIELD.height); }
    else if (side === 2) { x = range(random, 0, FIELD.width); y = FIELD.height + 30; }
    else { x = -30; y = range(random, 0, FIELD.height); }
    const aimX = FIELD.cx + range(random, -220, 220);
    const aimY = FIELD.cy + range(random, -220, 220);
    const dx = aimX - x;
    const dy = aimY - y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = baseSpeed;
    const radius = kind === 'splitter' ? SPLITTER.radius : COMET.radius;
    state.comets.push({
      kind,
      x, y,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed,
      radius,
      alive: true,
      grazed: false,
      split: false,
      trail: [],
    });
  }

  /** A splitter bursts into two shards flying off either side of its heading. */
  function splitComet(parent) {
    parent.alive = false;
    const speed = Math.hypot(parent.vx, parent.vy) * SPLITTER.shardSpeed;
    const heading = Math.atan2(parent.vy, parent.vx);
    for (const side of [-1, 1]) {
      const angle = heading + side * SPLITTER.shardSpread;
      state.comets.push({
        kind: 'shard',
        x: parent.x, y: parent.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: SPLITTER.shardRadius,
        alive: true,
        grazed: false,
        split: true,
        trail: [],
      });
    }
    addFloat(parent.x, parent.y - 16, 'SPLIT!', PALETTE.splitter);
  }

  function spawnPowerup() {
    if (state.powerups.length >= POOL.powerups) return;
    const radius = range(random, SHIP.minOrbit + 12, SHIP.maxOrbit - 10);
    state.powerups.push({
      kind: pick(random, ['shield', 'frost']),
      angle: random() * Math.PI * 2,
      radius,
      drift: range(random, -SPARK.drift, SPARK.drift),
      life: POWERUP.lifetime,
      alive: true,
    });
  }

  function addFloat(x, y, text, colour) {
    state.floats.push({ x, y, text, colour, life: 1 });
  }

  function shipXY() {
    return polarToXY(state.ship.angle, state.ship.radius);
  }

  /** Advance the world one fixed step. `attract` runs the title-screen demo:
   *  the ship orbits on its own, sparks drift, no comets, no score. */
  function step(dt, steer, attract) {
    let events = 0;
    state.time += dt;
    const ship = state.ship;

    if (attract) {
      ship.spin += (SHIP.baseSpin - ship.spin) * 0.8 * dt;
      ship.radial += (0 - ship.radial) * 0.8 * dt;
      ship.radius += (220 - ship.radius) * 0.3 * dt;
    } else {
      ship.spin += steer.spin * SHIP.spinAccel * dt;
      ship.spin += (SHIP.baseSpin - ship.spin) * 0.8 * dt;
      ship.spin = Math.min(SHIP.maxSpin, Math.max(SHIP.minSpin, ship.spin));
      ship.radial += steer.radial * SHIP.radialAccel * dt;
      ship.radial *= Math.max(0, 1 - 2.5 * dt);
      ship.radial = Math.min(SHIP.maxRadial, Math.max(-SHIP.maxRadial, ship.radial));
      ship.radius += ship.radial * dt;
      if (ship.radius < SHIP.minOrbit) { ship.radius = SHIP.minOrbit; ship.radial = 0; }
      if (ship.radius > SHIP.maxOrbit) { ship.radius = SHIP.maxOrbit; ship.radial = 0; }
    }
    ship.angle += ship.spin * dt;

    // The glowing trail follows the ship's last positions.
    const pos = shipXY();
    state.trail.push({ x: pos.x, y: pos.y });
    if (state.trail.length > 16) state.trail.shift();

    if (state.invulnerable > 0) state.invulnerable -= dt;
    if (state.shield > 0) state.shield = Math.max(0, state.shield - dt);
    if (state.slow > 0) state.slow = Math.max(0, state.slow - dt);

    // Sparks drift round the star and are replaced as they are eaten.
    for (const spark of state.sparks) {
      if (!spark.alive) continue;
      spark.angle += spark.drift * dt;
    }
    state.sparkTimer -= dt;
    if (state.sparkTimer <= 0) {
      spawnSpark();
      state.sparkTimer = SPARK.interval;
    }

    if (!attract) {
      // Comets arrive faster and faster as the waves climb.
      state.cometTimer -= dt;
      if (state.cometTimer <= 0) {
        spawnComet();
        const interval = Math.max(
          COMET.minInterval,
          COMET.interval * Math.pow(COMET.intervalScale, state.wave - 1),
        );
        state.cometTimer = interval * range(random, 0.8, 1.2);
      }

      // Power-ups arrive on their own slower rhythm.
      state.powerupTimer -= dt;
      if (state.powerupTimer <= 0) {
        spawnPowerup();
        state.powerupTimer = POWERUP.interval;
      }

      // A wave clears every WAVE.seconds: bonus, then the next wave.
      state.waveTime += dt;
      if (state.waveTime >= WAVE.seconds) {
        state.waveTime = 0;
        if (state.wave < WAVE.max) state.wave += 1;
        const bonus = WAVE.clearBonus * state.wave;
        state.score += bonus;
        addFloat(FIELD.cx, FIELD.cy - 190, `WAVE ${state.wave}  +${bonus}`, PALETTE.gold);
        events |= EVENT_WAVE;
      }
    }

    // Sparks eaten: hot ones near the star pay double, and the combo
    // multiplier pays on top of that.
    for (const spark of state.sparks) {
      if (!spark.alive) continue;
      const at = polarToXY(spark.angle, spark.radius);
      const d = Math.hypot(at.x - pos.x, at.y - pos.y);
      if (d < SPARK.collect) {
        spark.alive = false;
        state.combo = Math.min(state.combo + 1, 20);
        const mult = comboMultiplier(state.combo);
        const points = SPARK.points * (spark.hot ? 2 : 1) * mult;
        state.score += points;
        addFloat(at.x, at.y - 14, mult > 1 ? `+${points} x${mult}` : `+${points}`, spark.hot ? PALETTE.sparkHot : PALETTE.spark);
        events |= EVENT_COLLECT;
      }
    }
    state.sparks = state.sparks.filter((s) => s.alive);

    // Power-ups drift on the rings and fade; eating one turns it on.
    for (const power of state.powerups) {
      if (!power.alive) continue;
      power.angle += power.drift * dt;
      power.life -= dt;
      if (power.life <= 0) { power.alive = false; continue; }
      const at = polarToXY(power.angle, power.radius);
      const d = Math.hypot(at.x - pos.x, at.y - pos.y);
      if (!attract && d < POWERUP.collect) {
        power.alive = false;
        if (power.kind === 'shield') {
          state.shield = POWERUP.shieldSeconds;
          addFloat(at.x, at.y - 14, 'SHIELD!', PALETTE.shield);
        } else {
          state.slow = POWERUP.slowSeconds;
          addFloat(at.x, at.y - 14, 'FROST! COMETS SLOW', PALETTE.frost);
        }
        events |= EVENT_POWERUP;
      }
    }
    state.powerups = state.powerups.filter((p) => p.alive);

    // Comets fly straight, splitters burst near the star. Frost slows them
    // all down.
    const slowFactor = state.slow > 0 ? POWERUP.slowFactor : 1;
    for (const comet of state.comets) {
      if (!comet.alive) continue;
      comet.x += comet.vx * slowFactor * dt;
      comet.y += comet.vy * slowFactor * dt;
      comet.trail.push({ x: comet.x, y: comet.y });
      if (comet.trail.length > 8) comet.trail.shift();
      if (comet.x < -90 || comet.x > FIELD.width + 90 || comet.y < -90 || comet.y > FIELD.height + 90) {
        comet.alive = false;
        continue;
      }
      // A splitter bursts as it nears the star.
      if (comet.kind === 'splitter' && !comet.split) {
        const fromStar = Math.hypot(comet.x - FIELD.cx, comet.y - FIELD.cy);
        if (fromStar < SPLITTER.splitRadius) {
          comet.split = true;
          splitComet(comet);
          continue;
        }
      }
      const d = Math.hypot(comet.x - pos.x, comet.y - pos.y);
      if (!attract && state.invulnerable <= 0 && d < SHIP.radius + comet.radius) {
        comet.alive = false;
        if (state.shield > 0) {
          // The shield eats the hit: no life lost, combo kept.
          state.shield = 0;
          state.invulnerable = SHIP.invulnerable;
          addFloat(pos.x, pos.y - 24, 'SHIELD ABSORBED', PALETTE.shield);
          events |= EVENT_SHIELD;
        } else {
          state.lives -= 1;
          state.combo = 0;
          state.invulnerable = SHIP.invulnerable;
          state.overReason = 'A comet caught your ember';
          addFloat(pos.x, pos.y - 24, 'HIT!', PALETTE.danger);
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      } else if (!attract && !comet.grazed && d < COMET.nearMiss && d >= SHIP.radius + comet.radius) {
        comet.grazed = true;
        state.score += COMET.nearMissPoints;
        addFloat(pos.x, pos.y - 24, `CLOSE +${COMET.nearMissPoints}`, PALETTE.muted);
        events |= EVENT_NEAR_MISS;
      }
    }
    state.comets = state.comets.filter((c) => c.alive);

    // Floating score popups rise and fade.
    for (const f of state.floats) {
      f.y -= 26 * dt;
      f.life -= dt * 0.9;
    }
    state.floats = state.floats.filter((f) => f.life > 0);

    return events;
  }

  return { state, reset, step, shipXY };
}
