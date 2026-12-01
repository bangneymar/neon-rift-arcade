// NEON RIFT — the shards. Three kinds, each readable at a glance:
// drifters slide straight across, weavers sine-wave in, chargers flash
// a telegraph and then dash at the ship. All of them die to one chain.
import { TAU, WORLD_W, WORLD_H, rand, pick, clamp } from './util.js';

export const ENEMY_KINDS = {
  drifter: { hp: 1, radius: 18, score: 100, color: '#22d3ee', speed: [70, 130] },
  weaver: { hp: 2, radius: 16, score: 150, color: '#e879f9', speed: [90, 150] },
  charger: { hp: 2, radius: 17, score: 200, color: '#fb923c', speed: [60, 90] },
};

export class Enemy {
  constructor(kind, x, y, vx, vy, speedScale) {
    const def = ENEMY_KINDS[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = def.radius;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.score = def.score;
    this.color = def.color;
    this.speedScale = speedScale;
    this.age = 0;
    this.phase = Math.random() * TAU;
    this.baseVy = vy;
    this.state = 'roam';
    this.stateTimer = 0;
    this.grazed = false;
    this.dead = false;
    this.flash = 0;
  }

  update(dt, game) {
    this.age += dt;
    this.flash = Math.max(0, this.flash - dt * 6);
    const player = game.player;

    if (this.kind === 'drifter') {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    } else if (this.kind === 'weaver') {
      this.x += this.vx * dt;
      this.y = this.baseY + Math.sin(this.age * 2.4 + this.phase) * 90;
    } else if (this.kind === 'charger') {
      if (this.state === 'roam') {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.stateTimer += dt;
        const d = Math.hypot(player.x - this.x, player.y - this.y);
        if (d < 340 && this.stateTimer > 0.8) {
          this.state = 'telegraph';
          this.stateTimer = 0;
        }
      } else if (this.state === 'telegraph') {
        this.stateTimer += dt;
        this.x += this.vx * dt * 0.15;
        this.y += this.vy * dt * 0.15;
        if (this.stateTimer > 0.55) {
          this.state = 'dash';
          this.stateTimer = 0;
          const d = Math.max(1, Math.hypot(player.x - this.x, player.y - this.y));
          const dashSpeed = 520 * this.speedScale;
          this.vx = ((player.x - this.x) / d) * dashSpeed;
          this.vy = ((player.y - this.y) / d) * dashSpeed;
          game.audio.tone(180, 60, 0.18, 'sawtooth', 0.14);
        }
      } else {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.stateTimer += dt;
        if (this.stateTimer > 0.7) {
          this.state = 'roam';
          this.stateTimer = 0;
          this.vx *= 0.25;
          this.vy *= 0.25;
        }
      }
    }

    // Wrap around the sides so nothing escapes the rift.
    const m = 60;
    if (this.x < -m) this.x = WORLD_W + m - 4;
    if (this.x > WORLD_W + m) this.x = -m + 4;
    if (this.y < 60) this.y = 60;
    if (this.y > WORLD_H - 30) this.y = WORLD_H - 30;
  }

  takeHit() {
    this.hp -= 1;
    this.flash = 1;
    return this.hp <= 0;
  }

  draw(ctx, time) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 14;
    const flashMix = this.flash > 0 ? '#ffffff' : this.color;
    if (this.kind === 'drifter') {
      ctx.rotate(this.age * 1.4);
      ctx.fillStyle = flashMix;
      ctx.beginPath();
      ctx.moveTo(0, -this.radius);
      ctx.lineTo(this.radius * 0.8, 0);
      ctx.lineTo(0, this.radius);
      ctx.lineTo(-this.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(5,1,15,0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, TAU);
      ctx.fill();
    } else if (this.kind === 'weaver') {
      ctx.fillStyle = flashMix;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 0.55, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, TAU);
      ctx.fill();
    } else {
      // Charger: arrowhead, flashing white while it telegraphs.
      const ang = Math.atan2(this.vy, this.vx);
      ctx.rotate(ang);
      const telegraphing = this.state === 'telegraph' && Math.floor(time * 14) % 2 === 0;
      ctx.fillStyle = telegraphing ? '#ffffff' : flashMix;
      ctx.beginPath();
      ctx.moveTo(this.radius + 4, 0);
      ctx.lineTo(-this.radius, this.radius * 0.85);
      ctx.lineTo(-this.radius * 0.45, 0);
      ctx.lineTo(-this.radius, -this.radius * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Health pips for two-hit shards.
    if (this.maxHp > 1 && this.hp < this.maxHp) {
      ctx.fillStyle = '#fff';
      ctx.fillRect(this.x - 8, this.y - this.radius - 12, 16, 3);
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x - 8, this.y - this.radius - 12, 16 * (this.hp / this.maxHp), 3);
    }
  }
}

// Spawn one shard just outside a random edge, drifting into the arena.
export function spawnEnemy(rng, kind, wave, speedScale) {
  const edge = Math.floor(rng() * 4);
  const def = ENEMY_KINDS[kind];
  const speed = rand(rng, def.speed[0], def.speed[1]) * speedScale;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;
  if (edge === 0) {
    x = -30;
    y = rand(rng, 140, WORLD_H - 80);
    vx = speed;
    vy = rand(rng, -30, 30);
  } else if (edge === 1) {
    x = WORLD_W + 30;
    y = rand(rng, 140, WORLD_H - 80);
    vx = -speed;
    vy = rand(rng, -30, 30);
  } else if (edge === 2) {
    x = rand(rng, 80, WORLD_W - 80);
    y = 110;
    vx = rand(rng, -40, 40);
    vy = speed * 0.7;
  } else {
    x = rand(rng, 80, WORLD_W - 80);
    y = WORLD_H - 40;
    vx = rand(rng, -40, 40);
    vy = -speed * 0.7;
  }
  const enemy = new Enemy(kind, x, y, vx, vy, speedScale);
  if (kind === 'weaver') enemy.baseY = clamp(y, 160, WORLD_H - 120);
  return enemy;
}

// Kinds unlocked by wave: drifters always, weavers from wave 2, chargers from 3.
export function pickKind(rng, wave) {
  const pool = ['drifter', 'drifter', 'drifter'];
  if (wave >= 2) pool.push('weaver', 'weaver');
  if (wave >= 3) pool.push('charger', 'charger');
  if (wave >= 6) pool.push('charger');
  return pick(rng, pool);
}
