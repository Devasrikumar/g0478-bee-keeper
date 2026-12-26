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
    this.vx = 0;
    this.vy = 0;
    this.speed = 340;
    this.accel = 12;
    this.facing = 1; // 1 = right, -1 = left
    this.tilt = 0;
    this.wingPhase = 0;
    this.hoverPhase = 0;
    this.cooldown = 0;
    this.lives = 3;
    this.invulnerable = 0;
    this.rapidTimer = 0;
    this.speedBoostTimer = 0;
    this.shieldActive = false;
    this.role = "worker"; // "worker" | "guard"
  }

  toggleRole() {
    this.role = this.role === "worker" ? "guard" : "worker";
    this.speed = this.role === "worker" ? 370 : 320;
    return this.role;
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
    } else if (dx === 0 && dy === 0 && input.pointerActive) {
      // Optional mouse / touch steering when no movement key is pressed
      const tx = input.pointerX - this.x;
      const ty = input.pointerY - this.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        const strength = Math.min(1, dist / 60);
        dx = (tx / dist) * strength;
        dy = (ty / dist) * strength;
      }
    }

    // Smooth flying velocity interpolation
    const effectiveSpeed = this.speedBoostTimer > 0 ? this.speed * 1.45 : this.speed;
    const targetVx = dx * effectiveSpeed;
    const targetVy = dy * effectiveSpeed;
    const blend = 1 - Math.exp(-this.accel * dt);
    this.vx += (targetVx - this.vx) * blend;
    this.vy += (targetVy - this.vy) * blend;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Facing direction & smooth banking tilt
    if (Math.abs(dx) > 0.1) this.facing = dx > 0 ? 1 : -1;
    const targetTilt = (this.vx / this.speed) * 0.28 + (this.vy / this.speed) * 0.08 * this.facing;
    this.tilt += (targetTilt - this.tilt) * Math.min(1, 10 * dt);

    // Flapping wings (faster when flying) & gentle hover bob
    const moveFactor = Math.min(1, Math.hypot(this.vx, this.vy) / this.speed);
    this.wingPhase += dt * (28 + moveFactor * 16);
    this.hoverPhase += dt * 4.5;

    const padX = this.width / 2 + 8;
    const padY = this.height / 2 + 8;
    this.x = Math.max(padX, Math.min(this.boundsW - padX, this.x));
    this.y = Math.max(padY, Math.min(this.boundsH - padY, this.y));

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.rapidTimer > 0) this.rapidTimer -= dt;
    if (this.speedBoostTimer > 0) this.speedBoostTimer -= dt;
  }

  draw(ctx) {
    ctx.save();
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const bobY = Math.sin(this.hoverPhase) * 4;
    ctx.translate(this.x, this.y + bobY);

    if (this.shieldActive) {
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.9)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.fill();
    }

    ctx.rotate(this.tilt);
    ctx.scale(this.facing, 1);

    // Animated flapping wings
    const flap = Math.sin(this.wingPhase) * 0.52;

    ctx.save();
    ctx.translate(-3, -9);
    ctx.rotate(-0.45 + flap);
    ctx.fillStyle = "rgba(224, 242, 254, 0.88)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-6, -10, 12, 7.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(5, -8);
    ctx.rotate(0.25 - flap * 0.9);
    ctx.fillStyle = "rgba(240, 249, 255, 0.82)";
    ctx.strokeStyle = "rgba(125, 211, 252, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(3, -9, 10.5, 6.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Cute stinger
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(-24, 1);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = this.role === "guard" ? "#fbbf24" : "#facc15";
    ctx.strokeStyle = this.role === "guard" ? "#1e3a8a" : "#422006";
    ctx.lineWidth = this.role === "guard" ? 2.6 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Guard bee armored crest
    if (this.role === "guard") {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(4, -12);
      ctx.lineTo(14, -7);
      ctx.lineTo(4, -4);
      ctx.closePath();
      ctx.fill();
    }

    // Stripes
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.quadraticCurveTo(-10, 1, -8, 11);
    ctx.moveTo(1, -11);
    ctx.quadraticCurveTo(-1, 1, 1, 13);
    ctx.stroke();

    // Antennae
    const antBob = Math.sin(this.hoverPhase * 1.6) * 2;
    ctx.strokeStyle = "#422006";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(12, -8);
    ctx.quadraticCurveTo(17, -17 + antBob, 21, -16 + antBob);
    ctx.stroke();
    ctx.fillStyle = "#422006";
    ctx.beginPath();
    ctx.arc(21, -16 + antBob, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheek
    ctx.fillStyle = "rgba(251, 113, 133, 0.55)";
    ctx.beginPath();
    ctx.ellipse(10.5, 4, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eye & sparkle
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(11.5, -2.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(12.4, -3.5, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Cute smile
    ctx.strokeStyle = "#422006";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(12, 3.2, 3.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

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
  constructor(x, y, type, wave, targetX = 450, targetY = 300) {
    this.x = x;
    this.y = y;
    this.targetX = targetX;
    this.targetY = targetY;
    this.type = type; // "scout" | "heavy"
    this.isHeavy = type === "heavy";
    this.width = this.isHeavy ? 52 : 40;
    this.height = this.isHeavy ? 42 : 34;
    this.hp = this.isHeavy ? 3 + Math.floor(wave / 3) : 1;
    this.maxHp = this.hp;
    this.speed = this.isHeavy ? 52 + wave * 6 : 82 + wave * 9;
    this.phase = Math.random() * Math.PI * 2;
    this.wingPhase = Math.random() * Math.PI * 2;
    this.shootTimer = 1.4 + Math.random() * 1.8;
    this.points = this.isHeavy ? 250 : 100;
    this.dead = false;
  }

  update(dt, width, height) {
    this.phase += dt * 4.5;
    this.wingPhase += dt * 32;

    // Predictable straight-line approach toward the central beehive with gentle bob
    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.x += (dx / dist) * this.speed * dt;
    this.y += (dy / dist) * this.speed * dt + Math.sin(this.phase) * 14 * dt;

    this.shootTimer -= dt;
    if (this.x < -80 || this.x > width + 80 || this.y < -80 || this.y > height + 80) {
      this.dead = true;
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const facing = this.targetX >= this.x ? 1 : -1;
    ctx.scale(facing * (this.isHeavy ? 1.25 : 1), this.isHeavy ? 1.25 : 1);

    // Flapping cartoon wasp wings
    const flap = Math.sin(this.wingPhase) * 0.55;
    ctx.save();
    ctx.translate(-2, -8);
    ctx.rotate(-0.4 + flap);
    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.8)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-4, -9, 10, 5.5, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Sharp stinger
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.moveTo(-14, -2);
    ctx.lineTo(-22, 1);
    ctx.lineTo(-14, 4);
    ctx.closePath();
    ctx.fill();

    // Wasp abdomen
    ctx.fillStyle = this.isHeavy ? "#f97316" : "#facc15";
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stripes
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-7, -7);
    ctx.lineTo(-7, 9);
    ctx.moveTo(1, -9);
    ctx.lineTo(1, 10);
    ctx.stroke();

    // Angry cartoon eye & eyebrow
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(9.5, -1.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.arc(10.5, -1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6.5, -5.5);
    ctx.lineTo(13, -3.8);
    ctx.stroke();

    // Antenna
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(12, -7);
    ctx.lineTo(18, -14);
    ctx.stroke();

    ctx.restore();

    if (this.isHeavy && this.hp < this.maxHp) {
      const barW = 40;
      const ratio = Math.max(0, this.hp / this.maxHp);
      ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
      ctx.fillRect(this.x - barW / 2, this.y - this.height / 2 - 12, barW, 4);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(this.x - barW / 2, this.y - this.height / 2 - 12, barW * ratio, 4);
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
    if (this.kind === "shield" || this.kind === "rapid") {
      const img = sprites.get(this.kind === "shield" ? "powerupShield" : "powerupRapid");
      if (img) {
        ctx.drawImage(img, this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        return;
      }
    }

    const styles = {
      speed: { bg: "#064e3b", ring: "#34d399", label: "⚡" },
      bonus: { bg: "#422006", ring: "#facc15", label: "⭐" },
      heal: { bg: "#14532d", ring: "#4ade80", label: "💚" },
      shield: { bg: "#0c4a6e", ring: "#38bdf8", label: "🛡" },
      rapid: { bg: "#422006", ring: "#facc15", label: "🔥" },
    };
    const st = styles[this.kind] || styles.bonus;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.fillStyle = st.bg;
    ctx.strokeStyle = st.ring;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = "15px 'Segoe UI Emoji', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(st.label, 0, 1);
    ctx.restore();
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

class Flower {
  constructor(x, y, palette) {
    this.x = x;
    this.y = y;
    this.palette = palette || { petal: "#f43f5e", center: "#fde047", points: 50 };
    this.radius = 20;
    this.swayPhase = Math.random() * Math.PI * 2;
    this.scale = 0.2;
    this.isTarget = false;
    this.isGolden = Boolean(palette && palette.golden);
    this.closed = false;
    this.collecting = false;
    this.collectTimer = 0;
    this.dead = false;
  }

  collect() {
    if (this.collecting) return false;
    this.collecting = true;
    this.collectTimer = 0.35;
    return true;
  }

  update(dt) {
    this.swayPhase += dt * 2.4;
    if (this.collecting) {
      this.collectTimer -= dt;
      this.scale += dt * 2.6;
      if (this.collectTimer <= 0) this.dead = true;
    } else if (this.scale < 1) {
      this.scale = Math.min(1, this.scale + dt * 4);
    }
  }

  draw(ctx) {
    ctx.save();
    const sway = Math.sin(this.swayPhase) * 3;
    ctx.translate(this.x + sway, this.y);
    if (this.collecting) {
      ctx.globalAlpha = Math.max(0, this.collectTimer / 0.35);
    }
    ctx.scale(this.scale, this.scale);

    // Golden flower bonus shimmer halo
    if (this.isGolden && !this.collecting) {
      ctx.save();
      ctx.fillStyle = "rgba(250, 204, 21, 0.25)";
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(this.swayPhase * 4) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pulsing golden ring for active pair target flowers
    if (this.isTarget && !this.collecting) {
      const pulseR = 28 + Math.sin(this.swayPhase * 3) * 4;
      ctx.save();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Stem & leaf
    ctx.strokeStyle = "#15803d";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 32);
    ctx.stroke();

    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.ellipse(-8, 22, 7, 4, -0.5, 0, Math.PI * 2);
    ctx.ellipse(8, 20, 7, 4, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Petals (folded into a bud during rain)
    if (this.closed) {
      ctx.fillStyle = this.palette.petal;
      ctx.beginPath();
      ctx.ellipse(-4, -2, 6, 11, -0.25, 0, Math.PI * 2);
      ctx.ellipse(4, -2, 6, 11, 0.25, 0, Math.PI * 2);
      ctx.ellipse(0, -4, 6.5, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = this.palette.petal;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6 + this.swayPhase * 0.1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 12, Math.sin(a) * 12, 8.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing nectar center
      ctx.fillStyle = this.palette.center;
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = this.collecting ? 18 : 8;
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

class FloatingText {
  constructor(x, y, text, color = "#fef08a") {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.life = 0.75;
    this.maxLife = 0.75;
    this.dead = false;
  }

  update(dt) {
    this.y -= 52 * dt;
    this.life -= dt;
    if (this.life <= 0) this.dead = true;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
    ctx.font = "bold 18px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#422006";
    ctx.fillText(this.text, this.x + 1, this.y + 1);
    ctx.fillStyle = this.color;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

class Hive {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 40;
    this.maxHp = 100;
    this.hp = 100;
    this.hitFlash = 0;
    this.pulse = 0;
  }

  reset() {
    this.hp = this.maxHp;
    this.hitFlash = 0;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.25;
    return this.hp <= 0;
  }

  update(dt) {
    this.pulse += dt * 3.5;
    if (this.hitFlash > 0) this.hitFlash -= dt;
  }

  draw(ctx, hasNectar = false) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Hit flash ring when damaged
    if (this.hitFlash > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(244, 63, 94, 0.28)";
      ctx.fill();
    }

    // Glowing drop-off halo when bee is carrying nectar
    if (hasNectar) {
      const r = 48 + Math.sin(this.pulse) * 6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
      ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
      ctx.lineWidth = 3;
      ctx.fill();
      ctx.stroke();
    }

    // Layered golden beehive skep
    const tiers = [
      { y: -18, rx: 20, ry: 9, color: "#fde047" },
      { y: -8, rx: 27, ry: 10, color: "#facc15" },
      { y: 3, rx: 32, ry: 11, color: "#eab308" },
      { y: 15, rx: 29, ry: 11, color: "#ca8a04" },
      { y: 26, rx: 22, ry: 8, color: "#a16207" },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.color;
      ctx.strokeStyle = "#713f12";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, t.y, t.rx, t.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Entrance arch
    ctx.fillStyle = "#422006";
    ctx.beginPath();
    ctx.arc(0, 18, 9, Math.PI, 0);
    ctx.lineTo(9, 26);
    ctx.lineTo(-9, 26);
    ctx.closePath();
    ctx.fill();

    // Health bar above hive
    const barW = 74;
    const barH = 9;
    const ratio = Math.max(0, this.hp / this.maxHp);
    const barColor = ratio > 0.55 ? "#22c55e" : ratio > 0.25 ? "#facc15" : "#f43f5e";

    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.beginPath();
    ctx.roundRect(-barW / 2 - 2, -48, barW + 4, barH + 4, 6);
    ctx.fill();

    ctx.fillStyle = barColor;
    if (ratio > 0) {
      ctx.beginPath();
      ctx.roundRect(-barW / 2, -46, barW * ratio, barH, 4);
      ctx.fill();
    }

    // Label
    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#422006";
    ctx.fillText(`HIVE ${Math.ceil(this.hp)}%`, 0, -54);

    ctx.restore();
  }
}

class Obstacle {
  constructor(x, y, kind = "rock") {
    this.x = x;
    this.y = y;
    this.kind = kind; // "rock" | "bush" | "tree"
    this.radius = kind === "tree" ? 34 : kind === "bush" ? 28 : 24;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Soft ground shadow
    ctx.fillStyle = "rgba(20, 83, 45, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, this.radius * 0.65, this.radius * 0.9, this.radius * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.kind === "rock") {
      ctx.fillStyle = "#64748b";
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, 10);
      ctx.quadraticCurveTo(-24, -12, -4, -18);
      ctx.quadraticCurveTo(18, -20, 24, 2);
      ctx.quadraticCurveTo(20, 16, -22, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(226, 232, 240, 0.38)";
      ctx.beginPath();
      ctx.ellipse(-6, -8, 10, 5, -0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.kind === "bush") {
      ctx.fillStyle = "#15803d";
      ctx.strokeStyle = "#14532d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-12, 4, 15, 0, Math.PI * 2);
      ctx.arc(12, 4, 15, 0, Math.PI * 2);
      ctx.arc(0, -8, 17, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(-6, -10, 9, 0, Math.PI * 2);
      ctx.arc(9, -3, 8, 0, Math.PI * 2);
      ctx.fill();

      // Little berries
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(-10, 2, 3, 0, Math.PI * 2);
      ctx.arc(7, 6, 3, 0, Math.PI * 2);
      ctx.arc(2, -12, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Tree trunk
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = "#451a03";
      ctx.lineWidth = 2;
      ctx.fillRect(-7, 2, 14, 28);
      ctx.strokeRect(-7, 2, 14, 28);

      // Leafy canopy
      ctx.fillStyle = "#166534";
      ctx.beginPath();
      ctx.arc(-14, -4, 18, 0, Math.PI * 2);
      ctx.arc(14, -4, 18, 0, Math.PI * 2);
      ctx.arc(0, -18, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.arc(-6, -22, 12, 0, Math.PI * 2);
      ctx.arc(10, -12, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

class Butterfly {
  constructor(width, height) {
    this.boundsW = width;
    this.boundsH = height;
    const colors = ["#f472b6", "#38bdf8", "#a78bfa", "#fb923c"];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.x = Math.random() * width;
    this.y = 70 + Math.random() * (height - 160);
    this.vx = (Math.random() < 0.5 ? 1 : -1) * (45 + Math.random() * 35);
    this.phase = Math.random() * Math.PI * 2;
    this.wingPhase = Math.random() * Math.PI * 2;
  }

  update(dt) {
    this.phase += dt * 2.2;
    this.wingPhase += dt * 16;
    this.x += this.vx * dt;
    this.y += Math.sin(this.phase) * 32 * dt;

    if (this.x < -30) this.x = this.boundsW + 25;
    if (this.x > this.boundsW + 30) this.x = -25;
    if (this.y < 55) this.y = 55;
    if (this.y > this.boundsH - 80) this.y = this.boundsH - 80;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.vx >= 0 ? 1 : -1, 1);
    const flap = Math.abs(Math.sin(this.wingPhase)) * 0.85 + 0.15;

    ctx.fillStyle = this.color;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-4, -5 * flap, 8, 6 * flap, -0.4, 0, Math.PI * 2);
    ctx.ellipse(-5, 4 * flap, 6, 4.5 * flap, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.ellipse(0, 0, 2, 7, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class FallingLeaf {
  constructor(width, height) {
    this.boundsW = width;
    this.boundsH = height;
    const colors = ["#4ade80", "#facc15", "#fb923c", "#a3e635"];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.reset(true);
  }

  reset(randomY = false) {
    this.x = Math.random() * this.boundsW;
    this.y = randomY ? Math.random() * this.boundsH : -20;
    this.vy = 28 + Math.random() * 26;
    this.swayAmp = 18 + Math.random() * 22;
    this.phase = Math.random() * Math.PI * 2;
    this.angle = Math.random() * Math.PI * 2;
    this.rotSpeed = (Math.random() - 0.5) * 2.2;
  }

  update(dt) {
    this.phase += dt * 1.8;
    this.y += this.vy * dt;
    this.x += Math.sin(this.phase) * this.swayAmp * dt;
    this.angle += this.rotSpeed * dt;
    if (this.y > this.boundsH + 24) this.reset(false);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.fillStyle = this.color;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20, 83, 45, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.restore();
  }
}

class Shelter {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 44;
  }

  draw(ctx, isRaining = false) {
    ctx.save();
    ctx.translate(this.x, this.y);

    if (isRaining) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Wooden posts
    ctx.fillStyle = "#78350f";
    ctx.fillRect(-26, -6, 6, 32);
    ctx.fillRect(20, -6, 6, 32);

    // Cozy leaf canopy roof
    ctx.fillStyle = "#15803d";
    ctx.strokeStyle = "#14532d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-36, -2);
    ctx.quadraticCurveTo(0, -34, 36, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fef9c3";
    ctx.fillText("SHELTER", 0, -8);

    ctx.restore();
  }
}

class HelperBee {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.role = "guard"; // automatically complements the player's role
    this.speed = 210;
    this.cooldown = 0.4;
    this.orbitAngle = 0;
    this.wingPhase = 0;
    this.carrying = false;
  }

  update(dt, playerRole, hive, flowers, enemies, onCollect, onDeliver, onShoot) {
    this.role = playerRole === "worker" ? "guard" : "worker";
    this.wingPhase += dt * 30;
    if (this.cooldown > 0) this.cooldown -= dt;

    if (this.role === "guard") {
      // Orbit central hive and shoot nearest approaching wasp
      this.orbitAngle += dt * 1.9;
      const tx = hive.x + Math.cos(this.orbitAngle) * 76;
      const ty = hive.y + Math.sin(this.orbitAngle) * 56;
      this.x += (tx - this.x) * Math.min(1, 5 * dt);
      this.y += (ty - this.y) * Math.min(1, 5 * dt);

      if (this.cooldown <= 0 && enemies.length > 0) {
        this.cooldown = 0.75;
        if (onShoot) onShoot(this.x, this.y);
      }
    } else {
      // AI Worker Bee collects open flowers and returns nectar to the hive
      let target = null;
      if (this.carrying) {
        target = hive;
      } else {
        target = flowers.find((f) => !f.closed && !f.collecting && !f.dead) || hive;
      }
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > 14) {
        this.x += (dx / dist) * this.speed * dt;
        this.y += (dy / dist) * this.speed * dt;
      } else if (this.carrying && target === hive) {
        this.carrying = false;
        if (onDeliver) onDeliver(this.x, this.y);
      } else if (!this.carrying && target !== hive && target.collect) {
        if (target.collect()) {
          this.carrying = true;
          if (onCollect) onCollect(target);
        }
      }
    }
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const flap = Math.sin(this.wingPhase) * 0.45;
    ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
    ctx.beginPath();
    ctx.ellipse(-4, -8, 8, 5, -0.35 + flap, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.role === "guard" ? "#38bdf8" : "#fde047";
    ctx.strokeStyle = this.role === "guard" ? "#1e3a8a" : "#713f12";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (this.carrying) {
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(0, 11, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.font = "bold 9px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.fillText(this.role === "guard" ? "GUARD" : "WORKER", 0, -14);
    ctx.restore();
  }
}

window.Star = Star;
window.Player = Player;
window.Bullet = Bullet;
window.Enemy = Enemy;
window.PowerUp = PowerUp;
window.Particle = Particle;
window.Flower = Flower;
window.FloatingText = FloatingText;
window.Hive = Hive;
window.Obstacle = Obstacle;
window.Butterfly = Butterfly;
window.FallingLeaf = FallingLeaf;
window.Shelter = Shelter;
window.HelperBee = HelperBee;
