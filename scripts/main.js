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

  document.getElementById("start-btn").addEventListener("click", () => game.start());
  document.getElementById("restart-btn").addEventListener("click", () => game.start());
  document.getElementById("resume-btn").addEventListener("click", () => game.resume());
  document.getElementById("restart-pause-btn").addEventListener("click", () => game.start());

  ui.pauseBtn.addEventListener("click", () => {
    if (game.state === "playing") game.pause();
    else if (game.state === "paused") game.resume();
  });

  ui.muteBtn.addEventListener("click", () => {
    game.sound.unlock();
    const muted = game.sound.toggleMute();
    ui.muteBtn.textContent = muted ? "🔇" : "🔊";
  });
});
