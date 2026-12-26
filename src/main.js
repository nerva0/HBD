// Точка входа HBD v2.
import { Engine } from './core/engine.js?v=045';
import { Input } from './core/input.js?v=045';
import { AudioSys } from './systems/audio.js?v=045';
import { UI } from './ui/ui.js?v=045';
import { Game } from './systems/game.js?v=045';

function showFatal(msg) {
  const e = document.getElementById('fatal-error');
  if (e) { e.textContent = msg; e.classList.remove('hidden'); }
}

try {
  const container = document.getElementById('game-container');
  const engine = new Engine(container);
  const input = new Input(engine.canvas);
  const audio = new AudioSys();
  const ui = new UI();
  const game = new Game({ engine, input, audio, ui });
  window.__HBD__ = game;
  game.boot();
} catch (err) {
  console.error('[HBD] fatal', err);
  showFatal('Не удалось запустить игру: ' + (err && err.message ? err.message : err) + '. Попробуй обновить страницу или открыть игру в Chrome.');
}
