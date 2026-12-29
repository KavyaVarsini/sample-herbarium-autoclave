import { HerbariumGame } from './game.js';

function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Could not find #game-canvas element.');
  }

  const hud = {
    level: document.getElementById('hud-level'),
    archived: document.getElementById('hud-archived'),
    cycles: document.getElementById('hud-cycles'),
    pressure: document.getElementById('hud-pressure'),
    status: document.getElementById('hud-status'),
  };

  const game = new HerbariumGame(canvas, hud);
  game.start();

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
