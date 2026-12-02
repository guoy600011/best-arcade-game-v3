// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the nearest spark, keep clear of comets), so
// the frame is what a short game really looks like and the same seed always
// gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 58;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer the ship toward the nearest uneaten spark — or a power-up, which the
 *  pilot prefers when one is close, since it is rarer and worth the detour. */
function chaseSpark(state) {
  const ship = state.ship;
  let target = null;
  let bestD = Infinity;
  for (const spark of state.sparks) {
    const d = Math.hypot(
      Math.cos(spark.angle) * spark.radius - Math.cos(ship.angle) * ship.radius,
      Math.sin(spark.angle) * spark.radius - Math.sin(ship.angle) * ship.radius,
    );
    if (d < bestD) { bestD = d; target = spark; }
  }
  for (const power of state.powerups) {
    const d = Math.hypot(
      Math.cos(power.angle) * power.radius - Math.cos(ship.angle) * ship.radius,
      Math.sin(power.angle) * power.radius - Math.sin(ship.angle) * ship.radius,
    );
    if (d < 260 && d < bestD + 120) { bestD = d; target = power; }
  }
  if (target === null) return { spin: 0, radial: 0 };
  // Turn the orbit speed up or down so the ship's angle closes on the spark.
  let diff = target.angle - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const spin = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  const radial = target.radius > ship.radius + 14 ? 1 : target.radius < ship.radius - 14 ? -1 : 0;
  return { spin, radial };
}

/** Is a comet about to cross the ship's orbit near where the ship will be?
 *  The ship's angle is projected forward at its current spin, so the check
 *  measures the real closest approach, not a snapshot. */
function cometThreat(state, horizon) {
  const ship = state.ship;
  let worst = null;
  for (const comet of state.comets) {
    for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
      const cx = comet.x + comet.vx * t;
      const cy = comet.y + comet.vy * t;
      const futureAngle = ship.angle + ship.spin * t;
      const sx = FIELD.cx + Math.cos(futureAngle) * ship.radius;
      const sy = FIELD.cy + Math.sin(futureAngle) * ship.radius;
      const d = Math.hypot(cx - sx, cy - sy);
      if (d < 55 && (worst === null || t < worst.time)) {
        worst = { time: t, radius: Math.hypot(cx - FIELD.cx, cy - FIELD.cy) };
      }
    }
  }
  return worst;
}

/** The good pilot chases sparks and dodges; the hurried one chases only. */
function autopilot(state, dodge) {
  const steer = chaseSpark(state);
  if (!dodge) return steer;
  const threat = cometThreat(state, 1.2);
  if (threat !== null && threat.time < 0.7) {
    // Slip to the other side of the comet's radius; it crosses in under a
    // second and the ship's radial speed clears it in that time.
    steer.radial = threat.radius > state.ship.radius ? -1 : 1;
    steer.spin = 0;
  }
  return steer;
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { spin: 0, radial: 0 }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'wave' ? WAVE_SECONDS : name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const dodge = name !== 'end';
  for (let i = 0; i < seconds / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state, dodge), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
