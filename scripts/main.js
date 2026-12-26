// Entry point: wire DOM controls to StarfallGame
document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("game-canvas");

  const ui = {
    score: document.getElementById("score"),
    highScore: document.getElementById("high-score"),
    wave: document.getElementById("wave"),
    lives: document.getElementById("lives"),
    powerupHud: document.getElementById("powerup-hud"),
    startOverlay: document.getElementById("start-overlay"),
    pauseOverlay: document.getElementById("pause-overlay"),
    gameoverOverlay: document.getElementById("gameover-overlay"),
    finalStats: document.getElementById("final-stats"),
    newRecord: document.getElementById("new-record"),
    muteBtn: document.getElementById("mute-btn"),
    pauseBtn: document.getElementById("pause-btn"),
  };

  const game = new StarfallGame(canvas, ui);

  const levelsOverlay = document.getElementById("levels-overlay");
  const howtoOverlay = document.getElementById("howto-overlay");
  const soundOverlay = document.getElementById("sound-overlay");
  const exitOverlay = document.getElementById("exit-overlay");
  const soundToggleBtn = document.getElementById("sound-toggle-btn");

  const syncMuteUI = () => {
    const muted = game.sound.muted;
    ui.muteBtn.textContent = muted ? "🔇" : "🔊";
    soundToggleBtn.textContent = muted ? "OFF 🔇" : "ON 🔊";
  };

  // Main menu buttons
  document.getElementById("start-btn").addEventListener("click", () => game.start(1));
  document.getElementById("levels-btn").addEventListener("click", () => levelsOverlay.classList.add("visible"));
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

  // Level selector buttons
  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const wave = Number(btn.dataset.wave || 1);
      levelsOverlay.classList.remove("visible");
      game.start(wave);
    });
  });

  // Sound toggle in modal
  soundToggleBtn.addEventListener("click", () => {
    game.sound.unlock();
    game.sound.toggleMute();
    syncMuteUI();
  });

  // Pause & Game Over buttons
  document.getElementById("restart-btn").addEventListener("click", () => game.start(1));
  document.getElementById("resume-btn").addEventListener("click", () => game.resume());
  document.getElementById("restart-pause-btn").addEventListener("click", () => game.start(1));

  ui.pauseBtn.addEventListener("click", () => {
    if (game.state === "playing") game.pause();
    else if (game.state === "paused") game.resume();
  });

  ui.muteBtn.addEventListener("click", () => {
    game.sound.unlock();
    game.sound.toggleMute();
    syncMuteUI();
  });
});
