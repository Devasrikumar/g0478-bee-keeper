// Entry point: wire DOM controls to StarfallGame
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    score: document.getElementById("score"),
    highScore: document.getElementById("high-score"),
    wave: document.getElementById("wave"),
    timeRemaining: document.getElementById("time-remaining"),
    nectar: document.getElementById("nectar"),
    hiveHp: document.getElementById("hive-hp"),
    lives: document.getElementById("lives"),
    powerupHud: document.getElementById("powerup-hud"),
    startOverlay: document.getElementById("start-overlay"),
    pauseOverlay: document.getElementById("pause-overlay"),
    gameoverOverlay: document.getElementById("gameover-overlay"),
    levelCompleteOverlay: document.getElementById("levelcomplete-overlay"),
    levelCompleteStats: document.getElementById("levelcomplete-stats"),
    objectiveGuide: document.getElementById("objective-guide"),
    finalStats: document.getElementById("final-stats"),
    newRecord: document.getElementById("new-record"),
    muteBtn: document.getElementById("mute-btn"),
    pauseBtn: document.getElementById("pause-btn"),
    roleBtn: document.getElementById("role-btn"),
  };

  const game = new StarfallGame(canvas, ui);

  const levelsOverlay = document.getElementById("levels-overlay");
  const howtoOverlay = document.getElementById("howto-overlay");
  const soundOverlay = document.getElementById("sound-overlay");
  const exitOverlay = document.getElementById("exit-overlay");
  const soundToggleBtn = document.getElementById("sound-toggle-btn");
  const volumeSlider = document.getElementById("volume-slider");
  const volumeValue = document.getElementById("volume-value");

  const syncMuteUI = () => {
    const muted = game.sound.muted;
    ui.muteBtn.textContent = muted ? "🔇" : "🔊";
    soundToggleBtn.textContent = muted ? "OFF 🔇" : "ON 🔊";
    const pct = Math.round(game.sound.volume * 100);
    volumeSlider.value = String(pct);
    volumeValue.textContent = `${pct}%`;
  };

  volumeSlider.addEventListener("input", () => {
    game.sound.unlock();
    const pct = Number(volumeSlider.value);
    game.sound.setVolume(pct / 100);
    volumeValue.textContent = `${pct}%`;
  });

  // Play crisp click sound on all buttons
  document.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => game.sound.playClick());
  });

  const levelCards = document.querySelectorAll(".level-card");

  const syncLevelCards = () => {
    levelCards.forEach((card) => {
      const level = Number(card.dataset.level || 1);
      const unlocked = level <= game.unlockedLevel;
      card.disabled = !unlocked;
      card.classList.toggle("locked", !unlocked);
      card.setAttribute("aria-disabled", String(!unlocked));
      const statusEl = card.querySelector(".level-status");
      if (statusEl) {
        statusEl.textContent = unlocked ? "Unlocked" : "🔒 Locked";
      }
    });
  };

  game.onProgressChange = syncLevelCards;
  syncLevelCards();

  // Main menu buttons
  document.getElementById("start-btn").addEventListener("click", () => game.start(1));
  document.getElementById("levels-btn").addEventListener("click", () => {
    syncLevelCards();
    levelsOverlay.classList.add("visible");
  });
  document.getElementById("howto-btn").addEventListener("click", () => howtoOverlay.classList.add("visible"));
  document.getElementById("sound-settings-btn").addEventListener("click", () => {
    syncMuteUI();
    soundOverlay.classList.add("visible");
  });
  document.getElementById("exit-btn").addEventListener("click", () => exitOverlay.classList.add("visible"));

  // Close buttons for menu modals
  document.getElementById("close-levels-btn").addEventListener("click", () => levelsOverlay.classList.remove("visible"));
  document.getElementById("close-howto-btn").addEventListener("click", () => howtoOverlay.classList.remove("visible"));
  document.getElementById("close-sound-btn").addEventListener("click", () => soundOverlay.classList.remove("visible"));
  document.getElementById("close-exit-btn").addEventListener("click", () => exitOverlay.classList.remove("visible"));

  // Level selector cards
  levelCards.forEach((card) => {
    card.addEventListener("click", () => {
      const level = Number(card.dataset.level || 1);
      if (level > game.unlockedLevel) return;
      levelsOverlay.classList.remove("visible");
      game.start(level);
    });
  });

  // Sound toggle in modal
  soundToggleBtn.addEventListener("click", () => {
    game.sound.unlock();
    game.sound.toggleMute();
    syncMuteUI();
  });

  // Pause, Game Over & Level Complete buttons
  document.getElementById("restart-btn").addEventListener("click", () => game.start(game.wave));
  document.getElementById("resume-btn").addEventListener("click", () => game.resume());
  document.getElementById("restart-pause-btn").addEventListener("click", () => game.start(game.wave));
  document.getElementById("mainmenu-pause-btn").addEventListener("click", () => game.goHome());
  document.getElementById("next-level-btn").addEventListener("click", () => {
    const next = Math.min(5, game.wave + 1);
    game.start(next);
  });
  document.getElementById("levelcomplete-home-btn").addEventListener("click", () => game.goHome());

  ui.roleBtn.addEventListener("click", () => {
    game.switchRole();
  });

  ui.pauseBtn.addEventListener("click", () => {
    if (game.state === "playing") game.pause();
    else if (game.state === "paused") game.resume();
  });

  document.getElementById("restart-hud-btn").addEventListener("click", () => {
    game.start(game.wave);
  });

  document.getElementById("home-btn").addEventListener("click", () => {
    game.goHome();
  });

  ui.muteBtn.addEventListener("click", () => {
    game.sound.unlock();
    game.sound.toggleMute();
    syncMuteUI();
  });
});
