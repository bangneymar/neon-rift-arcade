// NEON RIFT — the wave director. Each wave fields a bigger, faster
// budget of shards; every fifth wave is a RIFT SURGE, a full ring of
// drifters closing in at once. The wave ends when the last shard pops.
import { TAU, WORLD_W, WORLD_H, rand, clamp } from './util.js';
import { spawnEnemy, pickKind } from './enemies.js';

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.queue = 0;
    this.spawnTimer = 0;
    this.betweenTimer = 0;
    this.announceTimer = 0;
  }

  get active() {
    return this.queue > 0;
  }

  get speedScale() {
    return 1 + (this.wave - 1) * 0.06;
  }

  get spawnInterval() {
    return Math.max(0.32, 1.05 - this.wave * 0.05);
  }

  startWave(wave, game) {
    this.wave = wave;
    const surge = wave % 5 === 0;
    this.queue = surge ? 12 : 5 + wave * 3;
    this.spawnTimer = 0.2;
    this.betweenTimer = 0;
    this.announceTimer = 2.2;
    game.banner = surge ? `WAVE ${wave} — RIFT SURGE!` : `WAVE ${wave}`;
    game.bannerSub = surge
      ? 'A full ring closes in — flip and chain them'
      : wave === 2
        ? 'Weavers incoming — they ride a sine wave'
        : wave === 3
          ? 'Chargers incoming — watch for the white flash'
          : wave === 1
            ? 'Flip gravity with SPACE or CLICK'
            : 'The rift gets faster';
    game.audio.waveStart();
    if (surge) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * TAU;
        const enemy = spawnEnemy(game.rng, 'drifter', wave, this.speedScale);
        enemy.x = WORLD_W / 2 + Math.cos(angle) * 560;
        enemy.y = WORLD_H / 2 + Math.sin(angle) * 300;
        enemy.vx = -Math.cos(angle) * 120 * this.speedScale;
        enemy.vy = -Math.sin(angle) * 120 * this.speedScale;
        game.enemies.push(enemy);
      }
      this.queue = 0;
    }
  }

  update(dt, game) {
    this.announceTimer = Math.max(0, this.announceTimer - dt);
    if (this.announceTimer <= 0) game.banner = '';
    if (this.queue <= 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = this.spawnInterval * rand(game.rng, 0.7, 1.3);
    const kind = pickKind(game.rng, this.wave);
    game.enemies.push(spawnEnemy(game.rng, kind, this.wave, this.speedScale));
    this.queue -= 1;
  }

  waveCleared(game) {
    return this.queue <= 0 && game.enemies.length === 0;
  }
}
