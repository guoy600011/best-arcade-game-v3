// Ember Orbit — every tuning number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800, cx: 640, cy: 400 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const STAR = { radius: 46, glow: 150 };

/** The ember ship flies a circle round the star. */
export const SHIP = {
  radius: 12,
  baseSpin: 0.85, // radians per second it drifts round the star with no input
  minSpin: 0.25,
  maxSpin: 2.3,
  spinAccel: 2.4, // left / right keys
  radialAccel: 300, // up / down keys
  maxRadial: 230,
  minOrbit: 98, // closest the ship may fly to the star's edge
  maxOrbit: 330, // farthest the ship may fly
  invulnerable: 1.6, // seconds of grace after a comet hit
};

export const LIVES = 3;

/** Sparks the ship eats. The hot ring hugs the star and pays double. */
export const SPARK = {
  radius: 10,
  collect: 30, // ship centre to spark centre
  interval: 1.05,
  max: 6,
  drift: 0.06, // radians per second they wander round the star
  hotRadius: 165, // inside this radius a spark pays double
  points: 10,
};

/** Comets cross the field on straight chords and end a life on contact. */
export const COMET = {
  radius: 13,
  interval: 1.7, // seconds between spawns on wave 1
  intervalScale: 0.9, // per wave
  minInterval: 0.55,
  speed: 150, // pixels per second on wave 1
  speedPerWave: 22,
  maxSpeed: 340,
  nearMiss: 44, // inside this, a comet that misses still pays
  nearMissPoints: 5,
};

/**
 * Splitter comets: violet, they burst into two fast shards as they near the
 * star. They join the field from wave 2, and a shard never splits again.
 */
export const SPLITTER = {
  radius: 14,
  minWave: 2,
  splitRadius: 280, // distance from the star's centre where it bursts
  shardRadius: 8,
  shardSpeed: 1.3, // times the parent's speed
  shardSpread: 0.6, // radians either side of the parent's heading
};

/**
 * Power-ups drift on the rings like sparks and fade after a while. One is on
 * the field at most; the next arrives a few seconds after the last is taken
 * or fades. Shield eats one comet hit for you; frost slows every comet down.
 */
export const POWERUP = {
  radius: 13,
  collect: 34,
  interval: 13, // seconds between spawn attempts
  firstAt: 11, // seconds into the game before the first one appears
  lifetime: 12, // seconds on the field before it fades
  shieldSeconds: 12, // a shield lasts this long if nothing hits it
  slowSeconds: 6, // frost slows comets for this long
  slowFactor: 0.45, // comet speed while frost is running
};

/**
 * The combo multiplier: every spark eaten without taking a hit raises the
 * combo by one, and every four steps of it raises the multiplier by one,
 * up to x5. A hit resets the combo to zero. Every spark's points are its
 * base value times the multiplier.
 */
export const COMBO = {
  perMultiplier: 4, // combo steps per extra x1
  maxMultiplier: 5,
};

/** Seconds of play per wave; speeds and spawn rates stop growing at max. */
export const WAVE = { seconds: 20, max: 12, clearBonus: 25 };

/** How many sparks, comets and power-ups can exist at once. */
export const POOL = { sparks: 8, comets: 24, powerups: 1 };

export const PALETTE = {
  backdrop: '#070b16',
  spaceA: '#0b1024',
  ring: '#1c2440',
  ringHot: '#3a2a18',
  starCore: '#ffd76a',
  starMid: '#ff9a3c',
  starEdge: '#ff5a2a',
  ship: '#ffcf5c',
  shipTrail: '#ff8a3c',
  spark: '#ffd23f',
  sparkHot: '#ff7a3c',
  comet: '#ff5a4e',
  cometTail: '#ff8a5a',
  splitter: '#b78cff',
  splitterTail: '#8f6fe8',
  shard: '#d3b8ff',
  shield: '#5ce8ff',
  frost: '#7db8ff',
  text: '#f4f6fb',
  muted: '#8b93a3',
  danger: '#ff5a4e',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-orbit.best';
