// NEON RIFT — everything that touches. Bolts pop shards, shards chain
// into their neighbours, cores and power-ups fly to the ship, and a shard
// that brushes past without hitting pays a GRAZE bonus. One function,
// called once a frame, keeps the rules in one place.
import { distance } from './util.js';
import { maybeDropPowerUp } from './powerups.js';

const CHAIN_RADIUS = 120;

export function updateCollisions(game) {
  const player = game.player;
  const rng = game.rng;

  // Bolts vs shards.
  for (let bi = game.bolts.length - 1; bi >= 0; bi--) {
    const bolt = game.bolts[bi];
    let consumed = false;
    for (let ei = game.enemies.length - 1; ei >= 0; ei--) {
      const enemy = game.enemies[ei];
      if (enemy.dead) continue;
      const rr = bolt.radius + enemy.radius;
      if (distance(bolt.x, bolt.y, enemy.x, enemy.y) < rr) {
        consumed = true;
        game.bolts.splice(bi, 1);
        if (enemy.takeHit()) {
          killEnemy(game, enemy, 1);
        } else {
          game.audio.tone(300, 180, 0.06, 'square', 0.08);
        }
        break;
      }
    }
    if (consumed) continue;
  }

  // Pending chain detonations.
  for (let i = game.pendingChains.length - 1; i >= 0; i--) {
    const chain = game.pendingChains[i];
    chain.timer -= game.rawDt;
    if (chain.timer > 0) continue;
    game.pendingChains.splice(i, 1);
    for (let ei = game.enemies.length - 1; ei >= 0; ei--) {
      const enemy = game.enemies[ei];
      if (enemy.dead) continue;
      if (distance(chain.x, chain.y, enemy.x, enemy.y) < CHAIN_RADIUS) {
        if (enemy.takeHit()) killEnemy(game, enemy, chain.level + 1);
      }
    }
    game.particles.ring(chain.x, chain.y, '#f0abfc', CHAIN_RADIUS);
  }

  // Shards vs the ship.
  if (player.invulnerable <= 0) {
    for (let ei = game.enemies.length - 1; ei >= 0; ei--) {
      const enemy = game.enemies[ei];
      if (enemy.dead) continue;
      const rr = playerRadius(game) + enemy.radius - 4;
      if (distance(player.x, player.y, enemy.x, enemy.y) < rr) {
        if (player.hasShield) {
          player.shieldUntil = 0;
          player.invulnerable = 1.2;
          killEnemy(game, enemy, 1);
          game.particles.scoreText(player.x, player.y - 36, 'SHIELD SAVE!', '#67e8f9');
          game.audio.hit();
          game.particles.shake(0.5);
        } else {
          killEnemy(game, enemy, 1);
          game.loseLife();
        }
        break;
      }
    }
  }

  // Graze: a shard that slips past within reach, without touching, pays.
  for (const enemy of game.enemies) {
    if (enemy.dead || enemy.grazed) continue;
    const d = distance(player.x, player.y, enemy.x, enemy.y);
    if (d < 78 && d > playerRadius(game) + enemy.radius) {
      enemy.grazed = true;
      game.addScore(50, enemy.x, enemy.y - 20, 'GRAZE +50', '#7df9ff');
      game.audio.graze();
    }
  }

  // Cores vs the ship (magnet pulls them in from further away).
  const collectRadius = player.magnetActive ? 220 : 30;
  for (let i = game.cores.length - 1; i >= 0; i--) {
    const core = game.cores[i];
    const d = distance(player.x, player.y, core.x, core.y);
    if (player.magnetActive && d < collectRadius && d > 30) {
      const pull = 640 * game.rawDt;
      core.x += ((player.x - core.x) / d) * pull;
      core.y += ((player.y - core.y) / d) * pull;
    }
    if (d < 30) {
      game.cores.splice(i, 1);
      game.coresCollected += 1;
      game.addScore(25, core.x, core.y - 12, '+25', '#fde68a');
      game.audio.tone(1320, 1760, 0.07, 'sine', 0.1);
    }
  }

  // Power-ups vs the ship.
  for (let i = game.powerups.length - 1; i >= 0; i--) {
    const power = game.powerups[i];
    if (distance(player.x, player.y, power.x, power.y) < 34) {
      game.powerups.splice(i, 1);
      power.apply(game);
    }
  }
}

function playerRadius(game) {
  return 16;
}

// Score, juice and drops for a popped shard. Chain level multiplies the
// payout and schedules the next ring of the chain reaction.
export function killEnemy(game, enemy, chainLevel) {
  if (enemy.dead) return;
  enemy.dead = true;
  const chainMult = Math.min(chainLevel, 5);
  const points = enemy.score * game.comboMultiplier() * chainMult;
  game.registerKill(enemy, points, chainLevel);
  game.audio.explode(chainLevel >= 3);
  game.particles.burst(enemy.x, enemy.y, enemy.color, chainLevel >= 3 ? 26 : 16, 300, game.rng);
  game.particles.debris(enemy.x, enemy.y, enemy.color, 6, game.rng);
  game.particles.ring(enemy.x, enemy.y, enemy.color, 70);
  game.particles.shake(chainLevel >= 3 ? 0.45 : 0.25);
  game.particles.scoreText(
    enemy.x,
    enemy.y - 22,
    `+${points}${chainLevel > 1 ? ' CHAIN x' + chainLevel : ''}`,
    chainLevel > 1 ? '#f0abfc' : '#ffffff',
  );

  // Chain reaction: neighbours inside the ring pop a beat later.
  if (chainLevel < 5) {
    game.pendingChains.push({ x: enemy.x, y: enemy.y, timer: 0.09, level: chainLevel });
  }

  // Drops: cores often, a power-up rarely.
  if (game.rng() < 0.6) {
    game.cores.push({ x: enemy.x, y: enemy.y, vx: (game.rng() - 0.5) * 60, vy: (game.rng() - 0.5) * 60, age: 0, life: 9 });
  }
  const power = maybeDropPowerUp(game.rng, enemy.x, enemy.y);
  if (power) game.powerups.push(power);
}
