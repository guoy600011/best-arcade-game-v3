// Procedural sound, made with the Web Audio API — no audio files to load.
// Nothing sounds until the first key or click, because browsers block audio
// before a gesture; in screenshot mode the game never creates a context.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, slideTo) {
    if (!ensure() || context.state === 'suspended') return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, low) {
    if (!ensure() || context.state === 'suspended') return;
    const now = context.currentTime;
    const size = Math.floor(context.sampleRate * dur);
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const src = context.createBufferSource();
    src.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.7, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  return {
    /** Warm the context up on the first gesture so the first blip is on time. */
    unlock() { ensure(); },
    /** A spark eaten: the pitch climbs with the combo. */
    collect(combo) { tone(620 + Math.min(combo, 20) * 28, 0.12, 'sine', 940 + Math.min(combo, 20) * 28); },
    /** A power-up eaten: a bright little arpeggio. */
    powerup() { tone(660, 0.1, 'sine', 880); setTimeout(() => tone(990, 0.16, 'sine', 1320), 90); },
    /** The shield eating a hit: a glassy ping. */
    shield() { tone(1568, 0.18, 'triangle', 1175); },
    /** A comet grazed without a hit. */
    nearMiss() { tone(1240, 0.06, 'triangle'); },
    /** A comet hit: a thud and a falling tone. */
    hit() { noise(0.25, 900); tone(220, 0.35, 'sawtooth', 60); },
    /** A wave cleared: two notes up. */
    waveClear() { tone(523, 0.14, 'triangle'); setTimeout(() => tone(784, 0.2, 'triangle'), 110); },
    /** Game over: three notes down. */
    gameOver() { tone(392, 0.2, 'triangle', 330); setTimeout(() => tone(311, 0.2, 'triangle', 262), 160); setTimeout(() => tone(233, 0.4, 'triangle', 175), 320); },
  };
}
