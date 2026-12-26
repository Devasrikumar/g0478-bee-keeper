# Sounds Folder

Starfall Defender uses the **Web Audio API** in `scripts/audio.js` to synthesize all sound effects procedurally with zero external dependencies (laser fire, enemy explosions, power-up chimes, player hits, and wave fanfare).

If you want to replace any synthesized effect with custom audio files in a later phase, place `.wav`, `.mp3`, or `.ogg` files in this folder (for example: `laser.wav`, `explosion.wav`, `powerup.wav`, `hit.wav`, `bgm.mp3`) and wire them up in `scripts/audio.js`.
