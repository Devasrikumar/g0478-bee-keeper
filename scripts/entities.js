// Game entities: Star, Player, Bullet, Enemy, PowerUp, Particle

class Star {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.reset(true);
  }

  reset(randomY = false) {
    this.x = Math.random() * this.width;
    this.y = randomY ? Math.random() * this.height : -4;
    this.size = 0.8 + Math.random() * 2.2;
    this.speed = 35 + Math.random() * 140;
    this.alpha = 0.25 + Math.random() * 0.65;
  }

  update(dt) {
    this.y += this.speed * dt;
    if (this.y > this.height + 4) this.reset(false);
  }

  draw(ctx) {
    ctx.fillStyle = `rgba(226, 232, 240, ${this.alpha})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

class Player {
  constructor(width, height) {
    this.width = 48;
    this.height = 48;
    this.boundsW = width;
    this.boundsH = height;
    this.reset();
  }

  reset() {
    this.x = this.boundsW / 2;
    this.y = this.boundsH - 80;
    this.speed = 340;
    this.cooldown = 0;
    this.lives = 3;
    this.invulnerable = 0;
    this.rapidTimer = 0;
    this.shieldActive = false;
  }

  update(dt, input) {
    let dx = 0;
    let dy = 0;
    if (input.isDown("ArrowLeft", "KeyA")) dx -= 1;
    if (input.isDown("ArrowRight", "KeyD")) dx += 1;
    if (input.isDown("ArrowUp", "KeyW")) dy -= 1;
    if (input.isDown("ArrowDown", "KeyS")) dy += 1;

    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }

    this.x += dx * this.speed * dt;
    this.y += dy * this.speed * dt;

    const padX = this.width / 2 + 8;
    const padY = this.height / 2 + 8;
    this.x = Math.max(padX, Math.min(this.boundsW - padX, this.x));
    this.y = Math.max(padY, Math.min(this.boundsH - padY, this.y));

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.rapidTimer > 0) this.rapidTimer -= dt;
  }

  draw(ctx, sprites) {
    ctx.save();
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    if (this.shieldActive) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, 34, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.fill();
    }

    const img = sprites.get("player");
    if (img) {
      ctx.drawImage(img, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    } else {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - 22);
      ctx.lineTo(this.x + 18, this.y + 20);
      ctx.lineTo(this.x - 18, this.y + 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

class Bullet {
  constructor(x, y, vy, fromPlayer = true, color = "#7dd3fc") {
    this.x = x;
    this.y = y;
    this.vy = vy;
    this.fromPlayer = fromPlayer;
    this.color = color;
    this.radius = fromPlayer ? 4 : 5;
    this.dead = false;
  }

  update(dt, height) {
    this.y += this.vy * dt;
    if (this.y < -20 || this.y > height + 20) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    if (this.fromPlayer) {
      ctx.roundRect(this.x - 2.5, this.y - 10, 5, 18, 3);
    } else {
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
}

class Enemy {
  constructor(x, y, type, wave) {
    this.x = x;
    this.y = y;
    this.type = type; // "scout" | "heavy"
    this.isHeavy = type === "heavy";
    this.width = this.isHeavy ? 54 : 40;
    this.height = this.isHeavy ? 54 : 40;
    this.hp = this.isHeavy ? 3 + Math.floor(wave / 3) : 1;
    this.maxHp = this.hp;
    this.vy = this.isHeavy ? 60 + wave * 6 : 115 + wave * 12;
    this.swayAmp = this.isHeavy ? 28 : 48;
    this.swaySpeed = this.isHeavy ? 1.5 : 2.8;
    this.phase = Math.random() * Math.PI * 2;
    this.baseX = x;
    this.shootTimer = 1.1 + Math.random() * 1.8;
    this.points = this.isHeavy ? 250 : 100;
    this.dead = false;
  }

  update(dt, width, height) {
    this.phase += this.swaySpeed * dt;
    this.y += this.vy * dt;
    this.x = Math.max(30, Math.min(width - 30, this.baseX + Math.sin(this.phase) * this.swayAmp));
    this.shootTimer -= dt;
    if (this.y > height + 50) {
      this.dead = true;
    }
  }

  draw(ctx, sprites) {
    const img = sprites.get(this.isHeavy ? "enemyHeavy" : "enemyScout");
    if (img) {
      ctx.drawImage(img, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    } else {
      ctx.fillStyle = this.isHeavy ? "#a855f7" : "#fb7185";
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.width / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.isHeavy && this.hp < this.maxHp) {
      const barW = 40;
      const ratio = Math.max(0, this.hp / this.maxHp);
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(this.x - barW / 2, this.y - this.height / 2 - 8, barW, 4);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(this.x - barW / 2, this.y - this.height / 2 - 8, barW * ratio, 4);
    }
  }
}

class PowerUp {
  constructor(x, y, kind) {
    this.x = x;
    this.y = y;
    this.kind = kind; // "shield" | "rapid"
    this.size = 30;
    this.vy = 110;
    this.dead = false;
  }

  update(dt, height) {
    this.y += this.vy * dt;
    if (this.y > height + 30) this.dead = true;
  }

  draw(ctx, sprites) {
    const img = sprites.get(this.kind === "shield" ? "powerupShield" : "powerupRapid");
    if (img) {
      ctx.drawImage(img, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
    } else {
      ctx.fillStyle = this.kind === "shield" ? "#38bdf8" : "#facc15";
      ctx.beginPath();
      ctx.arc(this.x, this.y, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 200;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 0.35 + Math.random() * 0.35;
    this.maxLife = this.life;
    this.size = 2 + Math.random() * 3.5;
    this.color = color;
    this.dead = false;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

window.Star = Star;
window.Player = Player;
window.Bullet = Bullet;
window.Enemy = Enemy;
window.PowerUp = PowerUp;
window.Particle = Particle;
