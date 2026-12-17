/* BruinBrain sound engine — everything synthesised with the Web Audio API.
   No audio files, no licensing, nothing to download. Muted state persists. */
let ctx = null, musicGain = null, musicTimer = null, muted = false;

try { muted = localStorage.getItem('bb_muted') === '1'; } catch (e) {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.18) {
  const c = ac(); if (!c || muted) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, c.currentTime + start);
  g.gain.setValueAtTime(0, c.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g); g.connect(c.destination);
  o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.02);
}

const seq = (notes, type = 'triangle', vol = 0.18) =>
  notes.forEach(([f, t, d]) => tone(f, t, d, type, vol));

export const sfx = {
  join:     () => seq([[523.25,0,.1],[783.99,.08,.14]]),
  start:    () => seq([[392,0,.12],[523.25,.1,.12],[659.25,.2,.12],[783.99,.3,.28]], 'triangle', .2),
  reveal:   () => seq([[659.25,0,.1],[880,.07,.18]], 'sine', .17),
  correct:  () => seq([[523.25,0,.1],[659.25,.08,.1],[783.99,.16,.26]], 'triangle', .2),
  wrong:    () => seq([[196,0,.18],[155.56,.12,.3]], 'sawtooth', .13),
  tick:     () => tone(880, 0, .05, 'square', .07),
  hurry:    () => tone(1174.66, 0, .07, 'square', .11),
  finish:   () => seq([[523.25,0,.14],[659.25,.13,.14],[783.99,.26,.14],[1046.5,.39,.45]], 'triangle', .22),
  click:    () => tone(660, 0, .04, 'sine', .08),
};

/* Looping lobby bed — calm arpeggio over a soft pad. */
export function startMusic() {
  const c = ac(); if (!c || muted || musicTimer) return;
  musicGain = c.createGain();
  musicGain.gain.value = 0.055;
  musicGain.connect(c.destination);

  const notes = [261.63, 329.63, 392, 523.25, 392, 329.63];
  let i = 0;
  const step = () => {
    if (!musicGain) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = notes[i % notes.length];
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(1, c.currentTime + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.85);
    o.connect(g); g.connect(musicGain);
    o.start(); o.stop(c.currentTime + 0.9);
    i++;
  };
  step();
  musicTimer = setInterval(step, 620);
}

export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (musicGain) {
    try {
      musicGain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    } catch (e) {}
    const g = musicGain; musicGain = null;
    setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 600);
  }
}

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('bb_muted', muted ? '1' : '0'); } catch (e) {}
  if (muted) stopMusic();
  return muted;
}
export const isMuted = () => muted;

/* Browsers block audio until the first gesture — prime on any interaction. */
export function primeAudio() {
  const go = () => { ac(); window.removeEventListener('pointerdown', go); window.removeEventListener('keydown', go); };
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}
