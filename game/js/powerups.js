// NEON RIFT — power-ups dropped by popped shards. Four kinds, each with
// its own colour and letter so the player reads them at a glance:
// S shield, T slow-time, M magnet, O overdrive.
import { TAU, WORLD_W, WORLD_H, rand } from './util.js';

export const POWERUP_DEFS = {
  shield: { color: '#67e8f9', label: 'S', name: 'SHIELD', seconds: 20 },
  slow: { color: '#818cf8', label: 'T', name: 'SLOW-TIME', seconds: 5 },
  magnet: { color: '#f472b6', label: 'M', name: 'MAGNET', seconds: 12 },
  overdrive: { color: '#facc15', label: 'O', name: 'OVERDRIVE', seconds: 6 },
};

export class PowerUp {
  constructor(kind, x, y) {
    const def = POWERUP_DEFS[kind];
    this.kind = kind;
    this.x = x;
    this.y = y;
    this.vx = rand(Math.random, -20, 20);
    this.vy = 26;
    this.radius = 15;
    this.color = def.color;
    this.label = def.label;
    this.name = def.name;
    this.seconds = def.seconds;
    this.life = 12;
    this.age = 0;
  }

  update(dt) {
    this.age += dt;
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt + Math.sin(this.age * 3) * 12 * dt;
    if (this.x < 20) this.x = 20;
    if (this.x > WORLD_W - 20) this.x = WORLD_W - 20;
    if (this.y > WORLD_H - 40) this.y = WORLD_H - 40;
  }

  apply(game) {
    const player = game.player;
    if (this.kind === 'shield') player.shieldUntil = this.seconds;
    if (this.kind === 'slow') player.slowUntil = this.seconds;
    if (this.kind === 'magnet') player.magnetUntil = this.seconds;
    if (this.kind === 'overdrive') player.overdriveUntil = this.seconds;
    game.audio.powerup();
    game.particles.ring(player.x, player.y, this.color, 110);
    game.particles.scoreText(player.x, player.y - 34, this.name + '!', this.color);
  }

  draw(ctx, time) {
    const blink = this.life < 3 && Math.floor(time * 8) % 2 === 0;
    if (blink) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(5,1,15,0.9)';
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = this.color;
    ctx.font = '900 17px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.label, 0, 1);
    ctx.restore();
  }
}

export function maybeDropPowerUp(rng, x, y) {
  if (rng() >= 0.07) return null;
  const kinds = ['shield', 'slow', 'magnet', 'overdrive'];
  return new PowerUp(kinds[Math.floor(rng() * kinds.length)], x, y);
}
