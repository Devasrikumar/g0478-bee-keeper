// Keyboard, mouse, and touch input tracker
class InputManager {
  constructor(canvas = null) {
    this.keys = new Set();
    this.onPauseToggle = null;
    this.onMuteToggle = null;
    this.onRoleToggle = null;

    this.canvas = canvas;
    this.pointerActive = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.pointerDown = false;

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        if (code === "KeyP" && this.onPauseToggle) this.onPauseToggle();
        if (code === "KeyM" && this.onMuteToggle) this.onMuteToggle();
        if (code === "KeyQ" && this.onRoleToggle) this.onRoleToggle();
      }
      this.keys.add(code);
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.pointerActive = false;
      this.pointerDown = false;
    });

    if (this.canvas) {
      this.bindPointer(this.canvas);
    }
  }

  bindPointer(canvas) {
    this.canvas = canvas;
    const toCanvasCoords = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height,
      };
    };

    const updateFromEvent = (e) => {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      if (!pt) return;
      this.pointerX = pt.x;
      this.pointerY = pt.y;
      this.pointerActive = true;
    };

    canvas.addEventListener("pointerdown", (e) => {
      this.pointerDown = true;
      updateFromEvent(e);
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
    });

    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse" || this.pointerDown) {
        updateFromEvent(e);
      }
    });

    const endPointer = () => {
      this.pointerDown = false;
    };

    canvas.addEventListener("pointerup", endPointer);
    canvas.addEventListener("pointercancel", () => {
      this.pointerDown = false;
      this.pointerActive = false;
    });
    canvas.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse" && !this.pointerDown) {
        this.pointerActive = false;
      }
    });
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }
}

window.InputManager = InputManager;
