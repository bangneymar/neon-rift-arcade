// NEON RIFT — game shell: state machine, loop, scoring, waves and the
// staged screenshot scenes (?shot=menu|action|powerup|gameover&seed=N).
// The staged scenes drive the game's own update and render code with a
// fixed seed, so every screenshot is a real render of this game.
import { TAU, WORLD_W, WORLD_H, mulberry32, rand, clamp, formatScore } from './util.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { WaveDirector } from './waves.js';
import { Particles } from './particles.js';
import { updateCollisions } from './collisions.js';
import { loadBestScore, saveBestScore, loadMuted, saveMuted } from './storage.js';
import { drawBackground, drawWorld, drawHUD, drawTitle, drawGameOver, drawPaused } from './render.js';
import { spawnEnemy } from './enemies.js';
import { PowerUp } from './powerups.js';

const BOLT_SPEED = 760;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const params = new URLSearchParams(window.location.search);
    const seedParam = parseInt(params.get('seed') || '20261201', 10);
    this.seed = Number.isFinite(seedParam) ? seedParam : 20261201;
    this.rng = mulberry32(this.seed);
    this.shot = params.get('shot') || '';

    this.audio = new SoundEngine();
    this.audio.setMuted(loadMuted());
    this.input = new Input(canvas);
    this.particles = new Particles();
    this.director = new WaveDirector();
    this.player = new Player(WORLD_W / 2, WORLD_H - 200);

    this.state = 'title';
    this.paused = false;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.lives = 3;
    this.wave = 0;
    this.kills = 0;
    this.coresCollected = 0;
    this.best = loadBestScore();
    this.newBest = false;
    this.banner = '';
    this.bannerSub = '';
    this.time = 0;
    this.rawDt = 0;
    this.slowmoTimer = 0;
    this.betweenTimer = 0;
    this.staged = false;

    this.enemies = [];
    this.bolts = [];
    this.cores = [];
    this.powerups = [];
    this.pendingChains = [];

    this.buildBackdrop();
    this.spawnAttractShards();

    if (this.shot) {
      this.stageShot(this.shot);
      const hint = document.getElementById('hint');
      if (hint) hint.style.display = 'none';
    }

    window.addEventListener('pointerdown', () => this.audio.unlock(), { once: true });
    window.addEventListener('keydown', () => this.audio.unlock(), { once: true });
    this.lastStamp = 0;
    this.draw();
  }

  buildBackdrop() {
    const rng = mulberry32(this.seed ^ 0x9e3779b9);
    this.stars = [];
    const colors = ['#ffffff', '#a5f3fc', '#f0abfc', '#fde68a'];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: rng() * WORLD_W,
        y: rng() * WORLD_H,
        size: rng() < 0.85 ? 1 : 2,
        alpha: 0.3 + rng() * 0.7,
        speed: 6 + rng() * 26,
        twinkle: 0.5 + rng() * 2,
        phase: rng() * TAU,
        color: colors[Math.floor(rng() * colors.length)],
      });
    }
    this.nebula = [
      { x: 220, y: 180, r: 320, color: 'rgba(34,211,238,0.10)' },
      { x: 1080, y: 260, r: 360, color: 'rgba(232,121,249,0.09)' },
      { x: 640, y: 700, r: 380, color: 'rgba(129,140,248,0.08)' },
      { x: 900, y: 620, r: 260, color: 'rgba(253,230,138,0.05)' },
    ];
  }

  spawnAttractShards() {
    for (let i = 0; i < 6; i++) {
      const kind = i % 3 === 0 ? 'weaver' : 'drifter';
      const enemy = spawnEnemy(this.rng, kind, 1, 0.7);
      enemy.x = rand(this.rng, 120, WORLD_W - 120);
      enemy.y = rand(this.rng, 180, WORLD_H - 160);
      if (kind === 'weaver') enemy.baseY = enemy.y;
      this.enemies.push(enemy);
    }
  }

  comboMultiplier() {
    return Math.min(1 + Math.floor(this.combo / 4), 5);
  }

  addScore(points, x, y, text, color) {
    this.score += points;
    if (text) this.particles.scoreText(x, y, text, color || '#ffffff');
  }

  registerKill(enemy, points, chainLevel) {
    this.score += points;
    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 2.5;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
  }

  fireBolt(player) {
    let target = null;
    let bestDist = 780;
    for (const enemy of this.enemies) {
      if (enemy.dead) continue;
      const d = Math.hypot(enemy.x - player.x, enemy.y - player.y);
      if (d < bestDist) {
        bestDist = d;
        target = enemy;
      }
    }
    const baseAngle = target
      ? Math.atan2(target.y - player.y, target.x - player.x)
      : player.angle;
    const spreads = player.overdriveActive ? [-0.09, 0.09] : [0];
    for (const spread of spreads) {
      const a = baseAngle + spread;
      this.bolts.push({
        x: player.x + Math.cos(a) * 22,
        y: player.y + Math.sin(a) * 22,
        vx: Math.cos(a) * BOLT_SPEED,
        vy: Math.sin(a) * BOLT_SPEED,
        radius: 5,
        life: 1.1,
      });
    }
    this.audio.shoot();
  }

  startRun() {
    this.enemies = [];
    this.bolts = [];
    this.cores = [];
    this.powerups = [];
    this.pendingChains = [];
    this.player.reset(WORLD_W / 2, WORLD_H - 200);
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.lives = 3;
    this.kills = 0;
    this.coresCollected = 0;
    this.newBest = false;
    this.paused = false;
    this.slowmoTimer = 0;
    this.betweenTimer = 0;
    this.state = 'playing';
    this.director.startWave(1, this);
    this.wave = 1;
    this.audio.click();
  }

  endRun() {
    this.state = 'gameover';
    this.audio.gameOver();
    this.particles.shake(0.6);
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      saveBestScore(this.best);
    }
  }

  loseLife() {
    if (this.staged) {
      this.particles.shake(0.4);
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.player.invulnerable = 2;
    this.slowmoTimer = 0.45;
    this.particles.shake(0.8);
    this.audio.hit();
    if (this.lives <= 0) this.endRun();
  }

  nextWave() {
    this.wave += 1;
    this.director.startWave(this.wave, this);
    this.addScore(250 * this.wave, this.player.x, this.player.y - 40, `WAVE BONUS +${250 * this.wave}`, '#fde68a');
  }

  update(dt) {
    this.rawDt = dt;
    this.time += dt;

    if (this.input.wasPressed('KeyM')) {
      const muted = !this.audio.muted;
      this.audio.setMuted(muted);
      saveMuted(muted);
    }

    if (this.state === 'title') {
      this.particles.update(dt);
      for (const enemy of this.enemies) enemy.update(dt, this);
      this.audio.musicUpdate(dt);
      if (this.input.wantsConfirm()) this.startRun();
      return;
    }

    if (this.state === 'gameover') {
      this.particles.update(dt);
      for (const enemy of this.enemies) enemy.update(dt * 0.4, this);
      if (this.input.wantsRestart()) this.startRun();
      return;
    }

    // Playing.
    if (this.input.wasPressed('KeyP')) {
      this.paused = !this.paused;
      this.audio.click();
    }
    if (this.paused) return;

    const timeScale = this.slowmoTimer > 0 ? 0.35 : this.player.slowActive ? 0.45 : 1;
    this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);
    const gdt = dt * timeScale;

    this.audio.musicUpdate(dt);
    this.player.update(gdt, this.input, this);
    this.director.update(gdt, this);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.dead) {
        this.enemies.splice(i, 1);
        continue;
      }
      enemy.update(gdt, this);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bolt = this.bolts[i];
      bolt.life -= gdt;
      bolt.x += bolt.vx * gdt;
      bolt.y += bolt.vy * gdt;
      if (bolt.life <= 0 || bolt.x < -20 || bolt.x > WORLD_W + 20 || bolt.y < 50 || bolt.y > WORLD_H + 20) {
        this.bolts.splice(i, 1);
      }
    }
    for (let i = this.cores.length - 1; i >= 0; i--) {
      const core = this.cores[i];
      core.age += gdt;
      core.life -= gdt;
      core.x += core.vx * gdt;
      core.y += core.vy * gdt;
      if (core.life <= 0) this.cores.splice(i, 1);
    }
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const power = this.powerups[i];
      power.update(gdt);
      if (power.life <= 0) this.powerups.splice(i, 1);
    }

    this.comboTimer -= gdt;
    if (this.comboTimer <= 0) this.combo = 0;

    updateCollisions(this);
    this.particles.update(gdt);

    if (this.director.waveCleared(this)) {
      this.betweenTimer += dt;
      if (this.betweenTimer > 1.4) {
        this.betweenTimer = 0;
        this.nextWave();
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    const shake = this.particles.offset(this.rng);
    ctx.translate(shake.x, shake.y);
    drawBackground(ctx, this, this.time);
    if (this.state === 'title') {
      drawWorld(ctx, this, this.time);
      drawTitle(ctx, this, this.time);
    } else if (this.state === 'gameover') {
      drawWorld(ctx, this, this.time);
      drawGameOver(ctx, this, this.time);
    } else {
      drawWorld(ctx, this, this.time);
      drawHUD(ctx, this);
      if (this.paused) drawPaused(ctx);
    }
    ctx.restore();
  }

  loop = (stamp) => {
    const dt = this.lastStamp === 0 ? 0.016 : clamp((stamp - this.lastStamp) / 1000, 0, 1 / 30);
    this.lastStamp = stamp;
    this.update(dt);
    this.draw();
    this.input.beginFrame();
    window.requestAnimationFrame(this.loop);
  };

  start() {
    window.requestAnimationFrame(this.loop);
  }

  // Staged scenes for screenshots. Each one drives the real game state,
  // so the render is the game itself, frozen at a dramatic moment.
  stageShot(kind) {
    this.staged = true;
    if (kind === 'menu') {
      this.state = 'title';
      this.forcePrompt = true;
      return;
    }
    if (kind === 'gameover') {
      this.state = 'gameover';
      this.forcePrompt = true;
      this.score = 48200;
      this.best = 48200;
      this.newBest = true;
      this.wave = 7;
      this.kills = 143;
      this.maxCombo = 9;
      this.coresCollected = 87;
      this.lives = 0;
      this.particles.burst(640, 420, '#fb923c', 30, 320, this.rng);
      this.particles.ring(640, 420, '#f0abfc', 160);
      return;
    }
    // Action scenes: a live run, pre-loaded with a busy wave.
    this.startRun();
    this.staged = true;
    this.best = Math.max(this.best, 48200);
    if (kind === 'action') {
      this.score = 12450;
      this.combo = 8;
      this.comboTimer = 2.2;
      this.wave = 3;
      this.director.wave = 3;
      this.director.queue = 0;
      this.banner = 'WAVE 03';
      this.bannerSub = 'Chargers incoming — watch for the white flash';
      this.director.announceTimer = 2.2;
    } else if (kind === 'powerup') {
      this.score = 31200;
      this.combo = 14;
      this.comboTimer = 2.4;
      this.wave = 5;
      this.director.wave = 5;
      this.director.queue = 0;
      this.player.shieldUntil = 18;
      this.player.slowUntil = 4;
      this.player.magnetUntil = 10;
      this.player.overdriveUntil = 5;
      this.banner = 'WAVE 05 — RIFT SURGE!';
      this.bannerSub = 'A full ring closes in — flip and chain them';
      this.director.announceTimer = 2.2;
    } else {
      return;
    }
    this.player.x = 640;
    this.player.y = 430;
    this.player.vx = 120;
    this.player.vy = -60;
    const spots = [
      ['drifter', 300, 260], ['drifter', 980, 240], ['weaver', 820, 330],
      ['weaver', 430, 300], ['charger', 1050, 470], ['drifter', 180, 520],
      ['weaver', 640, 210], ['charger', 900, 560],
    ];
    for (const [kindName, x, y] of spots) {
      const enemy = spawnEnemy(this.rng, kindName, this.wave, 1.1);
      enemy.x = x;
      enemy.y = y;
      enemy.vx = kindName === 'charger' ? -40 : 60;
      enemy.vy = 20;
      if (kindName === 'weaver') enemy.baseY = y;
      if (kindName === 'charger') {
        enemy.state = 'telegraph';
        enemy.stateTimer = 0.3;
      }
      this.enemies.push(enemy);
    }
    for (let i = 0; i < 6; i++) {
      this.cores.push({
        x: 520 + i * 48, y: 500 + (i % 2) * 36,
        vx: 0, vy: 0, age: 0, life: 9,
      });
    }
    this.particles.burst(760, 300, '#e879f9', 22, 280, this.rng);
    this.particles.ring(760, 300, '#f0abfc', 120);
    this.particles.scoreText(760, 268, '+600 CHAIN x3', '#f0abfc');
    if (kind === 'powerup') {
      // A live overdrive drop drifts down the middle of the frame.
      this.powerups.push(new PowerUp('overdrive', 640, 300));
      this.powerups.push(new PowerUp('shield', 420, 250));
    }
  }
}

const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__neonRift = game;
game.start();
