// Keyboard input tracker
class InputManager {
  constructor() {
    this.keys = new Set();
    this.onPauseToggle = null;
    this.onMuteToggle = null;

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (code === "KeyP" && this.onPauseToggle) this.onPauseToggle();
        if (code === "KeyM" && this.onMuteToggle) this.onMuteToggle();
      }
      this.keys.add(code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
    });
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }
}

window.InputManager = InputManager;
