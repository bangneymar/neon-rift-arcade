// NEON RIFT — particles, shockwave rings, floating score text and the
// screen shake that sells every explosion. Pure canvas, no assets.
import { TAU, clamp, rand } from './util.js';

export class Particles {
  constructor() {
    this.sparks = [];
    this.rings = [];
    this.texts = [];
    this.trauma = 0;
  }

  burst(x, y, color, count, speed, rng) {
    for (let i = 0; i < count; i++) {
      const angle = rng() * TAU;
      const v = rand(rng, speed * 0.25, speed);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: rand(rng, 0.3, 0.8),
        maxLife: 0.8,
        size: rand(rng, 1.5, 3.5),
        color,
      });
    }
  }

  debris(x, y, color, count, rng) {
    for (let i = 0; i < count; i++) {
      const angle = rng() * TAU;
      const v = rand(rng, 40, 260);
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: rand(rng, 0.5, 1.2),
        maxLife: 1.2,
        size: rand(rng, 3, 6),
        color,
        square: true,
      });
    }
  }

  ring(x, y, color, maxRadius) {
    this.rings.push({ x, y, radius: 6, maxRadius, color, life: 0.45, maxLife: 0.45 });
  }

  scoreText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  }

  shake(amount) {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 1 - 2.2 * dt;
      s.vy *= 1 - 2.2 * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.radius = 6 + (r.maxRadius - 6) * (1 - (1 - t) * (1 - t));
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      t.y -= 42 * dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  offset(rng) {
    const mag = this.trauma * this.trauma * 16;
    return { x: (rng() * 2 - 1) * mag, y: (rng() * 2 - 1) * mag };
  }

  draw(ctx) {
    for (const s of this.sparks) {
      const alpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      if (s.square) {
        ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
      } else {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const r of this.rings) {
      const alpha = clamp(r.life / r.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const alpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = '900 20px "Arial Black", "Segoe UI", sans-serif';
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
