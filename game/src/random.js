// A small seeded random number generator: the same seed gives the same game,
// which is what makes the screenshot scenes repeatable.
export function createRandom(seed) {
  let state = seed | 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from a random function. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one entry of an array. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}
