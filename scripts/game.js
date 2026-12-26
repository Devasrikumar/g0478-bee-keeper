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
    this.input = new InputManager(this.canvas);
    this.sprites = new SpriteManager();

    this.stars = Array.from({ length: 85 }, () => new Star(this.width, this.height));
    this.butterflies = Array.from({ length: 4 }, () => new Butterfly(this.width, this.height));
    this.leaves = Array.from({ length: 14 }, () => new FallingLeaf(this.width, this.height));
    this.player = new Player(this.width, this.height);
    this.helperBee = new HelperBee(this.width / 2 + 76, this.height / 2);
    this.bullets = [];
    this.enemies = [];
    this.powerups = [];
    this.particles = [];
    this.flowers = [];
    this.floatingTexts = [];
    this.obstacles = [];
    this.flowerTimer = 1.8;
    this.hive = new Hive(this.width / 2, this.height / 2);
    this.carriedNectar = 0;
    this.deliveredNectar = 0;
    this.nectarGoal = 5;
    this.timeRemaining = 90;
    this.pairWindow = 8;
    this.pairTimer = 0;
    this.pairVisited = 0;
    this.windDir = 0; // -1 = left, 1 = right, 0 = calm
    this.windStrength = 115;
    this.windTimer = 0;
    this.nextWindIn = 7;
    this.rainTimer = 0;
    this.nextRainIn = 12;
    this.shelters = [new Shelter(115, 470), new Shelter(785, 470)];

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

    this.input.onRoleToggle = () => {
      this.switchRole();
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
    this.carriedNectar = 0;
    this.deliveredNectar = 0;
    this.nectarGoal = 6 + this.wave * 2;
    this.timeRemaining = 60;
    this.spawnTimer = 0.6;
    this.shakeTime = 0;
    this.bullets = [];
    this.enemies = [];
    this.powerups = [];
    this.particles = [];
    this.flowers = [];
    this.floatingTexts = [];
    this.obstacles = [];
    this.flowerTimer = 1.8;
    this.hive = new Hive(this.width / 2, this.height / 2);
    this.carriedNectar = 0;
    this.deliveredNectar = 0;
    this.nectarGoal = 5;
    this.timeRemaining = 90;
    this.pairWindow = 8;
    this.pairTimer = 0;
    this.pairVisited = 0;
    this.windDir = 0; // -1 = left, 1 = right, 0 = calm
    this.windStrength = 115;
    this.windTimer = 0;
    this.nextWindIn = 7;
    this.rainTimer = 0;
    this.nextRainIn = 12;
    this.shelters = [new Shelter(115, 470), new Shelter(785, 470)];
    this.player.reset();
    this.hive.reset();
    // Simple garden: 3 colorful flowers around the central hive
    this.flowers.push(new Flower(220, 260, { petal: "#f43f5e", center: "#fde047", points: 50 }));
    this.flowers.push(new Flower(680, 260, { petal: "#a855f7", center: "#fef08a", points: 60 }));
    this.flowers.push(new Flower(450, 490, { petal: "#facc15", center: "#92400e", points: 50 }));
    // Special Golden Bonus Flower
    this.flowers.push(new Flower(450, 145, { petal: "#fde047", center: "#fff7ed", points: 200, golden: true }));
    this.pairTimer = 0;
    this.pairVisited = 0;
    this.selectTargetPair();
    // Garden obstacles that require precise movement around the hive
    this.obstacles = [
      new Obstacle(160, 145, "tree"),
      new Obstacle(740, 145, "tree"),
      new Obstacle(315, 360, "rock"),
      new Obstacle(585, 360, "bush"),
      new Obstacle(315, 220, "bush"),
      new Obstacle(585, 220, "rock"),
    ];
    this.floatingTexts.push(new FloatingText(this.width / 2, 72, "Fly around rocks, bushes & trees!", "#fef08a"));
    // Level 5 Final Challenge: combine wasps, moving hazards, wind, rain, timed flowers & nectar
    if (this.wave >= 5) {
      this.nectarGoal = 12;
      this.timeRemaining = 75;
      this.windStrength = 145;
      this.nextWindIn = 4;
      this.nextRainIn = 8;
      this.spawnTimer = 0.5;
      this.floatingTexts.push(new FloatingText(this.width / 2, 100, "FINAL CHALLENGE: TWILIGHT HIVE!", "#c084fc"));
    }

    this.state = "playing";
    this.setOverlays("none");
    this.syncHUD();
    this.sound.startAmbience();
    this.sound.playVictory();
  }

  switchRole() {
    const role = this.player.toggleRole();
    if (this.ui.roleBtn) {
      this.ui.roleBtn.textContent = role === "guard" ? "🛡" : "🍯";
      this.ui.roleBtn.title = role === "guard" ? "Guard Bee (Q to switch)" : "Worker Bee (Q to switch)";
    }
    this.floatingTexts.push(
      new FloatingText(
        this.player.x,
        this.player.y - 34,
        role === "guard" ? "GUARD BEE 🛡" : "WORKER BEE 🍯",
        role === "guard" ? "#38bdf8" : "#facc15"
      )
    );
    this.sound.playClick();
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.sound.stopAmbience();
    this.setOverlays("pause");
  }

  resume() {
    if (this.state !== "paused") return;
    // Level 5 Final Challenge: combine wasps, moving hazards, wind, rain, timed flowers & nectar
    if (this.wave >= 5) {
      this.nectarGoal = 12;
      this.timeRemaining = 75;
      this.windStrength = 145;
      this.nextWindIn = 4;
      this.nextRainIn = 8;
      this.spawnTimer = 0.5;
      this.floatingTexts.push(new FloatingText(this.width / 2, 100, "FINAL CHALLENGE: TWILIGHT HIVE!", "#c084fc"));
    }

    this.state = "playing";
    this.lastTime = performance.now();
    this.sound.startAmbience();
    this.setOverlays("none");
  }

  goHome() {
    this.state = "start";
    this.sound.stopAmbience();
    this.setOverlays("start");
  }

  gameOver() {
    this.state = "gameover";
    this.sound.stopAmbience();
    this.sound.playGameOver();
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

  levelComplete() {
    this.state = "levelcomplete";
    this.sound.stopAmbience();
    this.sound.playVictory();
    const nextLevel = Math.min(MAX_LEVELS, this.wave + 1);
    if (nextLevel > this.unlockedLevel) {
      this.unlockedLevel = nextLevel;
      localStorage.setItem(UNLOCK_KEY, String(this.unlockedLevel));
      if (this.onProgressChange) this.onProgressChange(this.unlockedLevel);
    }
    if (this.ui.levelCompleteStats) {
      // Calculate final star rating (1-3 stars) from score, remaining time, and hive health
      let stars = 1;
      if (this.hive.hp >= 50 && this.timeRemaining >= 15) stars = 2;
      if (this.hive.hp >= 80 && this.timeRemaining >= 25 && this.score >= 500) stars = 3;
      const starDisplay = "★".repeat(stars) + "☆".repeat(3 - stars);
      this.ui.levelCompleteStats.textContent = `${starDisplay}  •  Score: ${this.score.toLocaleString()}  •  Time Left: ${Math.ceil(this.timeRemaining)}s  •  Hive HP: ${Math.ceil(this.hive.hp)}%`;
    }
    this.setOverlays("levelcomplete");
    this.syncHUD();
  }

  setOverlays(mode) {
    this.ui.startOverlay.classList.toggle("visible", mode === "start");
    this.ui.pauseOverlay.classList.toggle("visible", mode === "pause");
    this.ui.gameoverOverlay.classList.toggle("visible", mode === "gameover");
    if (this.ui.levelCompleteOverlay) {
      this.ui.levelCompleteOverlay.classList.toggle("visible", mode === "levelcomplete");
    }
  }

  selectTargetPair() {
    const active = this.flowers.filter((f) => !f.collecting && !f.dead);
    active.forEach((f) => (f.isTarget = false));
    if (active.length < 2) return;
    active[0].isTarget = true;
    active[1].isTarget = true;
    this.pairVisited = 0;
    this.pairTimer = 0;
  }

  spawnFlower() {
    const palettes = [
      { petal: "#f43f5e", center: "#fde047", points: 50 },
      { petal: "#facc15", center: "#92400e", points: 50 },
      { petal: "#a855f7", center: "#fef08a", points: 60 },
      { petal: "#38bdf8", center: "#fef9c3", points: 50 },
      { petal: "#fb923c", center: "#fef08a", points: 75 },
    ];
    const x = 64 + Math.random() * (this.width - 128);
    const y = 90 + Math.random() * (this.height - 200);
    const palette = palettes[Math.floor(Math.random() * palettes.length)];
    this.flowers.push(new Flower(x, y, palette));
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
    if (this.ui.timeRemaining) {
      const secs = Math.max(0, Math.ceil(this.timeRemaining));
      const mm = String(Math.floor(secs / 60)).padStart(2, "0");
      const ss = String(secs % 60).padStart(2, "0");
      this.ui.timeRemaining.textContent = `${mm}:${ss}`;
    }
    if (this.ui.hiveHp) {
      this.ui.hiveHp.textContent = `${Math.ceil(this.hive.hp)}%`;
    }
    if (this.ui.nectar) {
      const carry = this.carriedNectar > 0 ? ` (+${this.carriedNectar})` : "";
      this.ui.nectar.textContent = `${this.deliveredNectar} / ${this.nectarGoal}${carry}`;
    }
    if (this.ui.objectiveGuide) {
      const showGuide = this.state === "playing";
      this.ui.objectiveGuide.classList.toggle("hidden", !showGuide);
      if (showGuide) {
        if (this.carriedNectar > 0) {
          this.ui.objectiveGuide.textContent = `Step 2: Return to the central beehive to deliver nectar! (${this.deliveredNectar}/${this.nectarGoal})`;
        } else {
          this.ui.objectiveGuide.textContent = `Step 1: Fly to a colorful flower to collect nectar! (${this.deliveredNectar}/${this.nectarGoal})`;
        }
      }
    }
    this.ui.lives.textContent = "♥".repeat(Math.max(0, this.player.lives)) || "—";

    const badges = [];
    if (this.player.shieldActive) {
      badges.push(`<span class="powerup-pill">SHIELD ACTIVE</span>`);
    }
    if (this.player.rapidTimer > 0) {
      badges.push(`<span class="powerup-pill rapid">RAPID FIRE ${Math.ceil(this.player.rapidTimer)}s</span>`);
    }
    if (this.player.speedBoostTimer > 0) {
      badges.push(`<span class="powerup-pill">SPEED BOOST ${Math.ceil(this.player.speedBoostTimer)}s</span>`);
    }
    this.ui.powerupHud.innerHTML = badges.join("");
  }

  update(dt) {
    this.stars.forEach((s) => s.update(dt));
    this.butterflies.forEach((b) => b.update(dt));
    this.leaves.forEach((l) => l.update(dt));
    if (this.state !== "playing") return;

    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.gameOver();
      return;
    }

    if (this.shakeTime > 0) this.shakeTime -= dt;

    this.player.update(dt, this.input);

    // Temporary wind gusts affecting bee movement
    if (this.windTimer > 0) {
      this.windTimer -= dt;
      this.player.x += this.windDir * this.windStrength * dt;
      const padX = this.player.width / 2 + 8;
      this.player.x = Math.max(padX, Math.min(this.width - padX, this.player.x));
      if (this.windTimer <= 0) {
        this.windDir = 0;
        this.nextWindIn = 8 + Math.random() * 5;
      }
    } else {
      this.nextWindIn -= dt;
      if (this.nextWindIn <= 0) {
        this.windDir = Math.random() < 0.5 ? -1 : 1;
        this.windTimer = 5;
        this.floatingTexts.push(
          new FloatingText(this.width / 2, 130, this.windDir > 0 ? "WIND GUST →" : "← WIND GUST", "#bae6fd")
        );
      }
    }

    // Block bee from passing through rocks, bushes, and trees
    const beeRadius = this.player.width * 0.36;
    for (const obs of this.obstacles) {
      const dx = this.player.x - obs.x;
      const dy = this.player.y - obs.y;
      const minDist = beeRadius + obs.radius;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < minDist) {
        const push = minDist - dist;
        this.player.x += (dx / dist) * push;
        this.player.y += (dy / dist) * push;
      }
    }

    // Firing (Space or holding mouse/touch on canvas; Guard bee fires faster!)
    if ((this.input.isDown("Space") || this.input.pointerDown) && this.player.cooldown <= 0) {
      const rapid = this.player.rapidTimer > 0 || this.player.role === "guard";
      this.player.cooldown = rapid ? 0.11 : 0.24;
      if (rapid) {
        this.bullets.push(new Bullet(this.player.x - 10, this.player.y - 20, -640, true, "#facc15"));
        this.bullets.push(new Bullet(this.player.x + 10, this.player.y - 20, -640, true, "#facc15"));
      } else {
        this.bullets.push(new Bullet(this.player.x, this.player.y - 24, -600, true, "#7dd3fc"));
      }
      this.sound.playShoot(rapid);
    }

    // Spawning cartoon wasps from garden edges along predictable paths toward the hive
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const isHeavy = Math.random() < Math.min(0.45, 0.12 + this.wave * 0.04);
      const fromTop = Math.random() < 0.5;
      const x = fromTop ? 50 + Math.random() * (this.width - 100) : Math.random() < 0.5 ? -30 : this.width + 30;
      const y = fromTop ? -35 : 80 + Math.random() * (this.height - 160);
      this.enemies.push(new Enemy(x, y, isHeavy ? "heavy" : "scout", this.wave, this.hive.x, this.hive.y));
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
    this.flowers.forEach((f) => {
      f.closed = this.rainTimer > 0;
      f.update(dt);
    });
    this.floatingTexts.forEach((t) => t.update(dt));
    this.hive.update(dt);
    this.helperBee.update(
      dt,
      this.player.role,
      this.hive,
      this.flowers,
      this.enemies,
      (f) => {
        this.score += f.palette.points || 50;
        this.spawnExplosion(f.x, f.y, "#fde047", 10);
        this.sound.playFlowerCollect();
      },
      () => {
        this.deliveredNectar += 1;
        this.score += 75;
        this.spawnExplosion(this.hive.x, this.hive.y, "#facc15", 12);
        this.floatingTexts.push(new FloatingText(this.hive.x, this.hive.y - 46, "ALLY +1 NECTAR", "#fde047"));
        if (this.deliveredNectar >= this.nectarGoal && this.hive.hp > 0) {
          this.levelComplete();
        }
      },
      (x, y) => {
        this.bullets.push(new Bullet(x, y - 10, -560, true, "#38bdf8"));
      }
    );

    // Periodic rain showers: flowers close while raining
    if (this.rainTimer > 0) {
      this.rainTimer -= dt;
      if (this.rainTimer <= 0) {
        this.rainTimer = 0;
        this.nextRainIn = 14 + Math.random() * 6;
        this.floatingTexts.push(new FloatingText(this.width / 2, 148, "Sun's out! Flowers open!", "#fde047"));
      }
    } else {
      this.nextRainIn -= dt;
      if (this.nextRainIn <= 0) {
        this.rainTimer = 7;
        this.floatingTexts.push(new FloatingText(this.width / 2, 148, "RAIN! Take shelter! 🌧", "#7dd3fc"));
      }
    }

    // Keep garden populated with colorful nectar flowers
    this.flowerTimer -= dt;
    if (this.flowerTimer <= 0 && this.flowers.length < 6) {
      this.spawnFlower();
      this.flowerTimer = 2.4;
    }

    // Active target pair countdown window
    if (this.pairTimer > 0) {
      this.pairTimer -= dt;
      if (this.pairTimer <= 0) {
        this.pairTimer = 0;
        this.pairVisited = 0;
        this.floatingTexts.push(new FloatingText(this.width / 2, 108, "Pair window expired!", "#fb7185"));
        this.selectTargetPair();
      }
    }

    // Worker bee collects nectar from open flowers
    for (const f of this.flowers) {
      if (this.player.role !== "worker" || f.closed || f.collecting || f.dead) continue;
      const dx = f.x - this.player.x;
      const dy = f.y - this.player.y;
      const hitDist = f.radius + this.player.width * 0.42;
      if (dx * dx + dy * dy < hitDist * hitDist) {
        if (f.collect()) {
          const pts = f.palette.points || 50;
          this.score += pts;
          this.carriedNectar += 1;
          this.spawnExplosion(f.x, f.y, "#fde047", 14);
          this.floatingTexts.push(new FloatingText(f.x, f.y - 16, `+${pts} 🍯`, "#fef08a"));
          this.sound.playPowerUp();

          if (f.isTarget) {
            f.isTarget = false;
            this.pairVisited += 1;
            if (this.pairVisited === 1) {
              this.pairTimer = this.pairWindow;
              this.floatingTexts.push(new FloatingText(f.x, f.y - 38, `1/2! Next target: ${this.pairWindow}s`, "#38bdf8"));
            } else if (this.pairVisited >= 2) {
              this.pairTimer = 0;
              this.pairVisited = 0;
              this.score += 150;
              this.carriedNectar += 1;
              this.spawnExplosion(f.x, f.y, "#4ade80", 20);
              this.floatingTexts.push(new FloatingText(this.width / 2, 110, "TWIN BLOOM +150!", "#4ade80"));
              this.sound.playVictory();
              this.selectTargetPair();
            }
          }
        }
      }
    }

    // Return collected nectar to the hive to complete level objective
    if (this.carriedNectar > 0) {
      const hdx = this.hive.x - this.player.x;
      const hdy = this.hive.y - this.player.y;
      const hiveHit = this.hive.radius + this.player.width * 0.45;
      if (hdx * hdx + hdy * hdy < hiveHit * hiveHit) {
        const delivered = this.carriedNectar;
        this.deliveredNectar += delivered;
        this.carriedNectar = 0;
        const bonus = delivered * 100;
        this.score += bonus;
        this.spawnExplosion(this.hive.x, this.hive.y, "#facc15", 20);
        this.floatingTexts.push(new FloatingText(this.hive.x, this.hive.y - 46, `+${bonus} DELIVERED!`, "#fef08a"));
        this.sound.playWave();

        if (this.deliveredNectar >= this.nectarGoal && this.hive.hp > 0) {
          this.levelComplete();
          return;
        }
      }
    }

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

            if (Math.random() < (e.isHeavy ? 0.45 : 0.2)) {
              const kinds = ["speed", "bonus", "heal", "shield", "rapid"];
              const kind = kinds[Math.floor(Math.random() * kinds.length)];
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
        if (p.kind === "shield") {
          this.player.shieldActive = true;
          this.floatingTexts.push(new FloatingText(p.x, p.y - 16, "SHIELD!", "#38bdf8"));
        } else if (p.kind === "rapid") {
          this.player.rapidTimer = 8;
          this.floatingTexts.push(new FloatingText(p.x, p.y - 16, "RAPID FIRE!", "#facc15"));
        } else if (p.kind === "speed") {
          this.player.speedBoostTimer = 7;
          this.floatingTexts.push(new FloatingText(p.x, p.y - 16, "SPEED BOOST ⚡", "#34d399"));
        } else if (p.kind === "bonus") {
          this.score += 250;
          this.floatingTexts.push(new FloatingText(p.x, p.y - 16, "+250 BONUS ⭐", "#facc15"));
        } else if (p.kind === "heal") {
          this.hive.hp = Math.min(this.hive.maxHp, this.hive.hp + 25);
          this.floatingTexts.push(new FloatingText(p.x, p.y - 16, "+25% HIVE HP 💚", "#4ade80"));
        }
        this.sound.playPowerUp();
      }
    }

    // Hazards (enemies & enemy projectiles) vs central beehive
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - this.hive.x;
      const dy = e.y - this.hive.y;
      const hitDist = this.hive.radius + e.width * 0.4;
      if (dx * dx + dy * dy < hitDist * hitDist) {
        e.dead = true;
        const dmg = e.isHeavy ? 20 : 12;
        this.spawnExplosion(e.x, e.y, "#f43f5e", 18);
        this.floatingTexts.push(new FloatingText(this.hive.x, this.hive.y - 68, `-${dmg} HIVE`, "#f43f5e"));
        this.shakeTime = 0.22;
        this.sound.playHit();
        if (this.hive.takeDamage(dmg)) {
          this.gameOver();
          return;
        }
      }
    }

    for (const b of this.bullets) {
      if (b.fromPlayer || b.dead) continue;
      const dx = b.x - this.hive.x;
      const dy = b.y - this.hive.y;
      if (dx * dx + dy * dy < this.hive.radius * this.hive.radius) {
        b.dead = true;
        this.spawnExplosion(b.x, b.y, "#fb7185", 8);
        this.sound.playHit();
        if (this.hive.takeDamage(6)) {
          this.gameOver();
          return;
        }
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
    this.flowers = this.flowers.filter((f) => !f.dead);
    this.floatingTexts = this.floatingTexts.filter((t) => !t.dead);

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

  drawGardenBackground(ctx, timeSec) {
    const w = this.width;
    const h = this.height;

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#38bdf8");
    sky.addColorStop(0.55, "#bae6fd");
    sky.addColorStop(1, "#fef9c3");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    const sunGrad = ctx.createRadialGradient(w * 0.8, h * 0.18, 12, w * 0.8, h * 0.18, 190);
    sunGrad.addColorStop(0, "rgba(254, 240, 138, 0.95)");
    sunGrad.addColorStop(0.45, "rgba(253, 224, 71, 0.35)");
    sunGrad.addColorStop(1, "rgba(254, 249, 195, 0)");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.18, 42, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds
    const drawCloud = (cx, cy, scale) => {
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 46 * scale, 18 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 28 * scale, cy - 10 * scale, 30 * scale, 17 * scale, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 26 * scale, cy - 3 * scale, 24 * scale, 14 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawCloud(((timeSec * 14 + 160) % (w + 180)) - 90, 92, 1.05);
    drawCloud(((timeSec * 10 + 520) % (w + 180)) - 90, 66, 0.85);

    // Far hill
    const farHill = ctx.createLinearGradient(0, h * 0.55, 0, h);
    farHill.addColorStop(0, "#4ade80");
    farHill.addColorStop(1, "#16a34a");
    ctx.fillStyle = farHill;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.quadraticCurveTo(w * 0.25, h * 0.52, w * 0.54, h * 0.65);
    ctx.quadraticCurveTo(w * 0.78, h * 0.74, w, h * 0.6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Near hill
    const nearHill = ctx.createLinearGradient(0, h * 0.68, 0, h);
    nearHill.addColorStop(0, "#22c55e");
    nearHill.addColorStop(1, "#15803d");
    ctx.fillStyle = nearHill;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.78);
    ctx.quadraticCurveTo(w * 0.32, h * 0.65, w * 0.64, h * 0.76);
    ctx.quadraticCurveTo(w * 0.84, h * 0.82, w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Picket fence
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(0, h * 0.705, w, 7);
    ctx.fillRect(0, h * 0.745, w, 7);
    for (let x = 24; x < w; x += 56) {
      ctx.fillRect(x, h * 0.675, 12, 54);
    }

    // Multiple winding cobblestone garden paths connecting hive, flowers, and shelters
    const drawPath = (points) => {
      ctx.save();
      ctx.strokeStyle = "rgba(254, 243, 199, 0.45)";
      ctx.lineWidth = 34;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = "rgba(217, 119, 6, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 16]);
      ctx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    };
    drawPath([{ x: 450, y: 300 }, { x: 290, y: 270 }, { x: 220, y: 260 }, { x: 115, y: 470 }]);
    drawPath([{ x: 450, y: 300 }, { x: 610, y: 270 }, { x: 680, y: 260 }, { x: 785, y: 470 }]);
    drawPath([{ x: 450, y: 300 }, { x: 450, y: 490 }, { x: 450, y: h }]);

    // Swaying garden flowers
    const flowers = [
      { x: 90, y: 505, r: 14, color: "#f43f5e", center: "#fde047" },
      { x: 145, y: 490, r: 18, color: "#facc15", center: "#92400e" },
      { x: 205, y: 515, r: 13, color: "#a855f7", center: "#fef08a" },
      { x: 695, y: 512, r: 15, color: "#fb7185", center: "#fde047" },
      { x: 755, y: 488, r: 19, color: "#fbbf24", center: "#78350f" },
      { x: 815, y: 514, r: 13, color: "#38bdf8", center: "#fef9c3" },
    ];
    for (const f of flowers) {
      const sway = Math.sin(timeSec * 1.8 + f.x * 0.03) * 5;
      ctx.strokeStyle = "#14532d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + 68);
      ctx.quadraticCurveTo(f.x + sway * 0.4, f.y + 30, f.x + sway, f.y);
      ctx.stroke();

      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x + sway, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = f.center;
      ctx.beginPath();
      ctx.arc(f.x + sway, f.y, f.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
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

    this.drawGardenBackground(ctx, performance.now() / 1000);
    this.stars.forEach((s) => s.draw(ctx));
    this.leaves.forEach((l) => l.draw(ctx));
    this.butterflies.forEach((b) => b.draw(ctx));
    this.hive.draw(ctx, this.carriedNectar > 0);
    this.shelters.forEach((s) => s.draw(ctx, this.rainTimer > 0));
    this.obstacles.forEach((o) => o.draw(ctx));
    this.flowers.forEach((f) => f.draw(ctx));
    this.powerups.forEach((p) => p.draw(ctx, this.sprites));
    this.bullets.forEach((b) => b.draw(ctx));
    this.enemies.forEach((e) => e.draw(ctx, this.sprites));
    if (this.state !== "gameover") {
      this.helperBee.draw(ctx);
      this.player.draw(ctx, this.sprites);
    }
    this.particles.forEach((p) => p.draw(ctx));
    this.floatingTexts.forEach((t) => t.draw(ctx));

    // Visual wind streaks & directional indicator
    if (this.windTimer > 0 && this.windDir !== 0) {
      const t = performance.now() / 1000;
      ctx.save();
      ctx.strokeStyle = "rgba(224, 242, 254, 0.55)";
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      for (let i = 0; i < 10; i++) {
        const rawX = ((t * 420 * this.windDir + i * 130) % (this.width + 120) + (this.width + 120)) % (this.width + 120) - 60;
        const sy = 55 + ((i * 57) % (this.height - 110));
        ctx.beginPath();
        ctx.moveTo(rawX, sy);
        ctx.lineTo(rawX + this.windDir * 52, sy);
        ctx.stroke();
      }

      const label = this.windDir > 0 ? `💨 WIND → ${Math.ceil(this.windTimer)}s` : `← WIND ${Math.ceil(this.windTimer)}s 💨`;
      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(this.width - 156, 12, 144, 28, 14);
      ctx.fill();
      ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e0f2fe";
      ctx.fillText(label, this.width - 84, 26);
      ctx.restore();
    }

    // Visual rain streaks & rain indicator pill
    if (this.rainTimer > 0) {
      const t = performance.now() / 1000;
      ctx.save();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 42; i++) {
        const rx = ((i * 73 + t * 90) % (this.width + 40)) - 20;
        const ry = ((i * 47 + t * 440) % (this.height + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 8, ry + 18);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(12, 12, 130, 28, 14);
      ctx.fill();
      ctx.font = "bold 12px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText(`🌧 RAIN ${Math.ceil(this.rainTimer)}s`, 77, 26);
      ctx.restore();
    }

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
