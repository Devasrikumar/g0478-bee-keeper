// Core game loop, spawning, collision handling, and HUD updates
const STORAGE_KEY = "starfall_defender_highscore";
const UNLOCK_KEY = "starfall_defender_unlocked_level";
const MAX_LEVELS = 5;

class StarfallGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.width = canvas.width;
    this.height = canvas.height;
    this.ui = ui;

    this.sound = new SoundEngine();
    this.input = new InputManager();
    this.sprites = new SpriteManager();

    this.stars = Array.from({ length: 85 }, () => new Star(this.width, this.height));
    this.player = new Player(this.width, this.height);
    this.bullets = [];
    this.enemies = [];
    this.powerups = [];
    this.particles = [];

    this.state = "start"; // start | playing | paused | gameover
    this.score = 0;
    this.highScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
    this.unlockedLevel = Math.max(1, Math.min(MAX_LEVELS, Number(localStorage.getItem(UNLOCK_KEY) || 1)));
    this.onProgressChange = null;
    this.wave = 1;
    this.waveKills = 0;
    this.spawnTimer = 0.8;
    this.lastTime = 0;
    this.shakeTime = 0;

    this.input.onPauseToggle = () => {
      if (this.state === "playing") this.pause();
      else if (this.state === "paused") this.resume();
    };

    this.input.onMuteToggle = () => {
      const muted = this.sound.toggleMute();
      this.ui.muteBtn.textContent = muted ? "🔇" : "🔊";
    };

    this.sprites.loadAll();
    this.syncHUD();
    requestAnimationFrame((t) => this.loop(t));
  }

  start(startWave = 1) {
    this.sound.unlock();
    this.score = 0;
    this.wave = startWave;
    this.waveKills = 0;
    this.spawnTimer = 0.6;
    this.shakeTime = 0;
    this.bullets = [];
    this.enemies = [];
    this.powerups = [];
    this.particles = [];
    this.player.reset();
    this.state = "playing";
    this.setOverlays("none");
    this.syncHUD();
    this.sound.playWave();
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.setOverlays("pause");
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.lastTime = performance.now();
    this.setOverlays("none");
  }

  gameOver() {
    this.state = "gameover";
    const isRecord = this.score > this.highScore;
    if (isRecord) {
      this.highScore = this.score;
      localStorage.setItem(STORAGE_KEY, String(this.highScore));
    }
    this.ui.finalStats.textContent = `Score: ${this.score.toLocaleString()} • Wave: ${this.wave}`;
    this.ui.newRecord.classList.toggle("hidden", !isRecord);
    this.setOverlays("gameover");
    this.syncHUD();
  }

  setOverlays(mode) {
    this.ui.startOverlay.classList.toggle("visible", mode === "start");
    this.ui.pauseOverlay.classList.toggle("visible", mode === "pause");
    this.ui.gameoverOverlay.classList.toggle("visible", mode === "gameover");
  }

  spawnExplosion(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      this.particles.push(new Particle(x, y, color));
    }
  }

  syncHUD() {
    this.ui.score.textContent = this.score.toLocaleString();
    this.ui.highScore.textContent = this.highScore.toLocaleString();
    this.ui.wave.textContent = String(this.wave);
    this.ui.lives.textContent = "♥".repeat(Math.max(0, this.player.lives)) || "—";

    const badges = [];
    if (this.player.shieldActive) {
      badges.push(`<span class="powerup-pill">SHIELD ACTIVE</span>`);
    }
    if (this.player.rapidTimer > 0) {
      badges.push(`<span class="powerup-pill rapid">RAPID FIRE ${Math.ceil(this.player.rapidTimer)}s</span>`);
    }
    this.ui.powerupHud.innerHTML = badges.join("");
  }

  update(dt) {
    this.stars.forEach((s) => s.update(dt));
    if (this.state !== "playing") return;

    if (this.shakeTime > 0) this.shakeTime -= dt;

    this.player.update(dt, this.input);

    // Firing
    if (this.input.isDown("Space") && this.player.cooldown <= 0) {
      const rapid = this.player.rapidTimer > 0;
      this.player.cooldown = rapid ? 0.11 : 0.22;
      if (rapid) {
        this.bullets.push(new Bullet(this.player.x - 10, this.player.y - 20, -640, true, "#facc15"));
        this.bullets.push(new Bullet(this.player.x + 10, this.player.y - 20, -640, true, "#facc15"));
      } else {
        this.bullets.push(new Bullet(this.player.x, this.player.y - 24, -600, true, "#7dd3fc"));
      }
      this.sound.playShoot(rapid);
    }

    // Spawning enemies
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const isHeavy = Math.random() < Math.min(0.45, 0.12 + this.wave * 0.04);
      const x = 50 + Math.random() * (this.width - 100);
      this.enemies.push(new Enemy(x, -40, isHeavy ? "heavy" : "scout", this.wave));
      this.spawnTimer = Math.max(0.42, 1.35 - this.wave * 0.08);
    }

    // Update entities
    this.bullets.forEach((b) => b.update(dt, this.height));
    this.enemies.forEach((e) => {
      e.update(dt, this.width, this.height);
      if (e.shootTimer <= 0 && e.y > 20 && e.y < this.height - 160) {
        this.bullets.push(new Bullet(e.x, e.y + e.height / 2, 260 + this.wave * 20, false, "#fb7185"));
        e.shootTimer = e.isHeavy ? 1.8 : 2.6;
      }
    });
    this.powerups.forEach((p) => p.update(dt, this.height));
    this.particles.forEach((p) => p.update(dt));

    // Player bullets vs enemies
    for (const b of this.bullets) {
      if (!b.fromPlayer || b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const hitDist = e.width * 0.48;
        if (dx * dx + dy * dy < hitDist * hitDist) {
          b.dead = true;
          e.hp -= 1;
          this.spawnExplosion(b.x, b.y, "#fde047", 5);
          if (e.hp <= 0) {
            e.dead = true;
            this.score += e.points;
            this.waveKills += 1;
            this.spawnExplosion(e.x, e.y, e.isHeavy ? "#c084fc" : "#fb7185", e.isHeavy ? 24 : 14);
            this.sound.playExplosion(e.isHeavy);

            if (Math.random() < (e.isHeavy ? 0.38 : 0.12)) {
              const kind = Math.random() < 0.5 ? "shield" : "rapid";
              this.powerups.push(new PowerUp(e.x, e.y, kind));
            }

            if (this.waveKills >= 8 + this.wave * 2) {
              this.wave += 1;
              this.waveKills = 0;
              if (this.wave <= MAX_LEVELS && this.wave > this.unlockedLevel) {
                this.unlockedLevel = this.wave;
                localStorage.setItem(UNLOCK_KEY, String(this.unlockedLevel));
                if (this.onProgressChange) this.onProgressChange(this.unlockedLevel);
              }
              this.sound.playWave();
            }
          }
          break;
        }
      }
    }

    // Power-ups vs player
    for (const p of this.powerups) {
      if (p.dead) continue;
      const dx = p.x - this.player.x;
      const dy = p.y - this.player.y;
      if (dx * dx + dy * dy < 34 * 34) {
        p.dead = true;
        if (p.kind === "shield") this.player.shieldActive = true;
        else this.player.rapidTimer = 8;
        this.sound.playPowerUp();
      }
    }

    // Enemy bullets & enemies vs player
    if (this.player.invulnerable <= 0) {
      for (const b of this.bullets) {
        if (b.fromPlayer || b.dead) continue;
        const dx = b.x - this.player.x;
        const dy = b.y - this.player.y;
        if (dx * dx + dy * dy < 22 * 22) {
          b.dead = true;
          this.damagePlayer();
          break;
        }
      }

      if (this.player.invulnerable <= 0) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          const dx = e.x - this.player.x;
          const dy = e.y - this.player.y;
          const hit = (e.width + this.player.width) * 0.36;
          if (dx * dx + dy * dy < hit * hit) {
            e.dead = true;
            this.spawnExplosion(e.x, e.y, "#fb7185", 16);
            this.damagePlayer();
            break;
          }
        }
      }
    }

    // Cleanup dead entities
    this.bullets = this.bullets.filter((b) => !b.dead);
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.powerups = this.powerups.filter((p) => !p.dead);
    this.particles = this.particles.filter((p) => !p.dead);

    this.syncHUD();
  }

  damagePlayer() {
    this.shakeTime = 0.25;
    if (this.player.shieldActive) {
      this.player.shieldActive = false;
      this.player.invulnerable = 1.1;
      this.spawnExplosion(this.player.x, this.player.y, "#38bdf8", 18);
      this.sound.playHit();
      return;
    }

    this.player.lives -= 1;
    this.player.invulnerable = 1.6;
    this.spawnExplosion(this.player.x, this.player.y, "#f43f5e", 22);
    this.sound.playHit();

    if (this.player.lives <= 0) {
      this.gameOver();
    }
  }

  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.shakeTime > 0) {
      const mag = 6 * (this.shakeTime / 0.25);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.stars.forEach((s) => s.draw(ctx));
    this.powerups.forEach((p) => p.draw(ctx, this.sprites));
    this.bullets.forEach((b) => b.draw(ctx));
    this.enemies.forEach((e) => e.draw(ctx, this.sprites));
    if (this.state !== "gameover") {
      this.player.draw(ctx, this.sprites);
    }
    this.particles.forEach((p) => p.draw(ctx));

    ctx.restore();
  }

  loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - (this.lastTime || timestamp)) / 1000);
    this.lastTime = timestamp;

    this.update(dt);
    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.StarfallGame = StarfallGame;
