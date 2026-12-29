import { HerbariumGame } from './game.js';
import { sound } from './audio.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Could not find #game-canvas element.');
  }

  const hud = {
    level: document.getElementById('hud-level'),
    archived: document.getElementById('hud-archived'),
    tide: document.getElementById('hud-tide'),
    faults: document.getElementById('hud-faults'),
    cycles: document.getElementById('hud-cycles'),
    pressure: document.getElementById('hud-pressure'),
    status: document.getElementById('hud-status'),
    levelButtons: Array.from(document.querySelectorAll('.lvl-btn')),
    btnPause: document.getElementById('btn-pause'),
    overlay: document.getElementById('overlay-screen'),
    overlayKicker: document.getElementById('overlay-kicker'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayBody: document.getElementById('overlay-body'),
    overlayPrimary: document.getElementById('overlay-primary'),
    overlaySecondary: document.getElementById('overlay-secondary'),
  };

  const game = new HerbariumGame(canvas, hud);
  game.start();

  const btnMute = document.getElementById('btn-mute');
  if (btnMute) {
    btnMute.addEventListener('click', () => {
      const muted = sound.toggleMute();
      btnMute.textContent = muted ? 'SFX Off' : 'SFX On';
    });
  }
  if (hud.btnPause) {
    hud.btnPause.addEventListener('click', () => game.togglePause());
  }
  if (hud.overlayPrimary) {
    hud.overlayPrimary.addEventListener('click', () => game.handleOverlayPrimary());
  }
  if (hud.overlaySecondary) {
    hud.overlaySecondary.addEventListener('click', () => game.reset());
  }

  for (const btn of hud.levelButtons) {
    btn.addEventListener('click', () => {
      const lvl = Number(btn.dataset.level);
      game.selectLevel(lvl);
    });
  }

  const btnCycleAll = document.getElementById('btn-cycle-all');
  const btnReset = document.getElementById('btn-reset');

  if (btnCycleAll) {
    btnCycleAll.addEventListener('click', () => game.sealAndCycleAll());
  }
  if (btnReset) {
    btnReset.addEventListener('click', () => game.reset());
  }

  // Expose handle for debugging / console inspection
  window.herbariumGame = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
