// Loads SVG sprite assets from sprites/
class SpriteManager {
  constructor() {
    this.sprites = {};
    this.loaded = false;
  }

  loadAll() {
    const manifest = {
      player: "sprites/player.svg",
      enemyScout: "sprites/enemy-scout.svg",
      enemyHeavy: "sprites/enemy-heavy.svg",
      powerupShield: "sprites/powerup-shield.svg",
      powerupRapid: "sprites/powerup-rapid.svg",
    };

    const entries = Object.entries(manifest);
    const promises = entries.map(([key, src]) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.sprites[key] = img;
          resolve();
        };
        img.onerror = () => resolve();
        img.src = src;
      });
    });

    return Promise.all(promises).then(() => {
      this.loaded = true;
    });
  }

  get(name) {
    return this.sprites[name] || null;
  }
}

window.SpriteManager = SpriteManager;
