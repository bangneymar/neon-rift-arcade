// NEON RIFT — shared math helpers and the seeded random source.
// Every staged screenshot and every wave uses the same seeded stream,
// so a scene can be rebuilt exactly from its seed.
export const TAU = Math.PI * 2;
export const WORLD_W = 1280;
export const WORLD_H = 800;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function rand(rng, min, max) {
  return min + rng() * (max - min);
}

export function randInt(rng, min, max) {
  return Math.floor(rand(rng, min, max + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function chance(rng, probability) {
  return rng() < probability;
}

export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function formatScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

export function formatWave(n) {
  return String(Math.max(1, Math.floor(n))).padStart(2, '0');
}
