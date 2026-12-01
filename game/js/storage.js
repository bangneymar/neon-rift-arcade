// NEON RIFT — high-score and preference persistence. localStorage only;
// the game itself never needs the network, and a missing store is fine.
const BEST_KEY = 'neon-rift-best-v1';
const MUTE_KEY = 'neon-rift-muted-v1';

function safeGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (err) {
    return null;
  }
}

function safeSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch (err) {
    // Storage unavailable (private mode, file://, hosted sandbox): play on.
  }
}

export function loadBestScore() {
  const raw = safeGet(BEST_KEY);
  const n = raw === null ? 0 : parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function saveBestScore(score) {
  safeSet(BEST_KEY, String(Math.floor(score)));
}

export function loadMuted() {
  return safeGet(MUTE_KEY) === '1';
}

export function saveMuted(muted) {
  safeSet(MUTE_KEY, muted ? '1' : '0');
}
