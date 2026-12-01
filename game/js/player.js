// NEON RIFT — the player's star-skiff. It thrusts with keys or steers
// toward the pointer, auto-fires at the nearest shard, and flips gravity
// with Space or a click: the flip is the game's signature move, a dodge
// and a slingshot in one.
import { TAU, WORLD_W, WORLD_H, clamp, distance } from './util.js';

export const PLAYER_RADIUS = 16;

export class Player {
  constructor(x, y) {
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2;
    this.gravityDir = 1;
    this.flipCooldown = 0;
    this.fireTimer = 0;
    this.invulnerable = 0;
    this.shieldUntil = 0;
    this.slowUntil = 0;
    this.magnetUntil = 0;
    this.overdriveUntil = 0;
    this.trailTimer = 0;
  }

  get hasShield() {
    return this.shieldUntil > 0;
  }

  get slowActive() {
    return this.slowUntil > 0;
  }

  get magnetActive() {
    return this.magnetUntil > 0;
  }

  get overdriveActive() {
    return this.overdriveUntil > 0;
  }

  flip(game) {
    if (this.flipCooldown > 0) return;
    this.gravityDir *= -1;
    this.flipCooldown = 0.28;
    this.vy = -this.vy * 0.4;
    game.audio.flip();
    game.particles.ring(this.x, this.y, '#7df9ff', 90);
    game.particles.burst(this.x, this.y, '#7df9ff', 10, 160, game.rng);
  }

  update(dt, input, game) {
    this.flipCooldown = Math.max(0, this.flipCooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.shieldUntil = Math.max(0, this.shieldUntil - dt);
    this.slowUntil = Math.max(0, this.slowUntil - dt);
    this.magnetUntil = Math.max(0, this.magnetUntil - dt);
    this.overdriveUntil = Math.max(0, this.overdriveUntil - dt);

    // Thrust: keyboard vector wins; otherwise steer toward the pointer.
    const thrust = input.thrustVector();
    let ax = thrust.x * 2600;
    let ay = thrust.y * 2600;
    if (thrust.x === 0 && thrust.y === 0 && input.lastDevice === 'mouse' && input.mouse.inside) {
      const dx = input.mouse.x - this.x;
      const dy = input.mouse.y - this.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 24) {
        ax = (dx / d) * 2200;
        ay = (dy / d) * 2200;
      }
    }
    this.vx += ax * dt;
    this.vy += ay * dt;

    // Gravity pulls toward the current floor (or ceiling when flipped).
    this.vy += 520 * this.gravityDir * dt;

    // Drag and speed cap.
    const damp = Math.pow(0.4, dt);
    this.vx *= damp;
    this.vy *= damp;
    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    const maxSpeed = 460;
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Soft walls: bounce off the sides, rest on the gravity floor.
    if (this.x < PLAYER_RADIUS) {
      this.x = PLAYER_RADIUS;
      this.vx = Math.abs(this.vx) * 0.5;
    }
    if (this.x > WORLD_W - PLAYER_RADIUS) {
      this.x = WORLD_W - PLAYER_RADIUS;
      this.vx = -Math.abs(this.vx) * 0.5;
    }
    const floorY = WORLD_H - 46 - PLAYER_RADIUS;
    const ceilY = 96 + PLAYER_RADIUS;
    if (this.gravityDir > 0 && this.y > floorY) {
      this.y = floorY;
      if (this.vy > 60) this.vy = -this.vy * 0.25;
      else this.vy = 0;
    }
    if (this.gravityDir < 0 && this.y < ceilY) {
      this.y = ceilY;
      if (this.vy < -60) this.vy = -this.vy * 0.25;
      else this.vy = 0;
    }
    if (this.y < 70) {
      this.y = 70;
      this.vy = Math.abs(this.vy) * 0.4;
    }
    if (this.y > WORLD_H - 30) {
      this.y = WORLD_H - 30;
      this.vy = -Math.abs(this.vy) * 0.4;
    }

    // Face the velocity; fall back to facing up when nearly still.
    if (speed > 40) this.angle = Math.atan2(this.vy, this.vx);

    // Engine trail.
    this.trailTimer -= dt;
    if (this.trailTimer <= 0 && speed > 60) {
      this.trailTimer = 0.03;
      const backX = this.x - Math.cos(this.angle) * 18;
      const backY = this.y - Math.sin(this.angle) * 18;
      game.particles.burst(backX, backY, this.gravityDir > 0 ? '#22d3ee' : '#f472b6', 1, 40, game.rng);
    }

    if (input.wantsFlip()) this.flip(game);

    // Auto-fire at the nearest shard.
    this.fireTimer -= dt;
    const interval = this.overdriveActive ? 0.07 : 0.16;
    if (this.fireTimer <= 0) {
      this.fireTimer = interval;
      game.fireBolt(this);
    }
  }

  draw(ctx, time) {
    if (this.invulnerable > 0 && Math.floor(time * 18) % 2 === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle + Math.PI / 2);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;
    const body = ctx.createLinearGradient(0, -20, 0, 14);
    body.addColorStop(0, '#e0faff');
    body.addColorStop(0.45, '#22d3ee');
    body.addColorStop(1, '#0e7490');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(13, 10);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 12);
    ctx.lineTo(-5, 6);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.arc(0, -4, 4.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Shield ring.
    if (this.hasShield) {
      ctx.save();
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 6);
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#67e8f9';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 30, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
}
