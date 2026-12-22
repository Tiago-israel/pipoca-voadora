import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './ui/styles.css';

import { Sfx } from './audio/sfx';
import { speedForScore } from './core/obstacles';
import { Game, type GameSnapshot } from './core/game';
import { BirdView } from './render/bird';
import { BackgroundView } from './render/background';
import { EffectsView } from './render/effects';
import { GroundView } from './render/ground';
import { ObstaclesView } from './render/obstacles';
import { WorldView } from './render/scene';
import { loadBest, loadMuted, saveBest, saveMuted } from './storage';
import { UiController } from './ui/screen';

/** API exposta apenas com ?test=1 na URL. */
export interface PipocaTestApi {
  getState(): GameSnapshot;
  setSeed(seed: number): void;
  autopilot(on: boolean): void;
}

declare global {
  interface Window {
    __game?: PipocaTestApi;
  }
}

function main(): void {
  const container = document.getElementById('app');
  if (!container) throw new Error('Elemento #app não encontrado');

  const game = new Game();
  game.best = loadBest();

  const sfx = new Sfx();
  sfx.setMuted(loadMuted());

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const world = new WorldView(container);
  const birdView = new BirdView(world.scene);
  const towersView = new ObstaclesView(world.scene, game.obstacles);
  const backgroundView = new BackgroundView(world.scene);
  const groundView = new GroundView(world.scene);
  const effectsView = new EffectsView(world.scene);
  effectsView.setReducedMotion(reducedMotion);

  const ui = new UiController(container, {
    onPlay: () => {
      sfx.unlock();
      game.startFromMenu();
    },
    onResume: () => game.resume(),
    onRestart: () => {
      sfx.unlock();
      game.restart();
    },
    onMenu: () => game.toMenu(),
    onToggleSound: () => {
      sfx.unlock();
      const muted = !sfx.isMuted;
      sfx.setMuted(muted);
      saveMuted(muted);
      ui.setMuted(muted);
    },
    onPause: () => game.pause(),
  });

  ui.setBest(game.best);
  ui.setMuted(sfx.isMuted);
  ui.setScore(0);
  ui.setPhase(game.phase);

  game.setEvents({
    onFlap: () => {
      sfx.flap();
      effectsView.flapFeathers(game.bird.y);
    },
    onScore: (score) => {
      sfx.score();
      ui.setScore(score);
      effectsView.scoreRing(game.getBirdRenderY());
    },
    onCrash: () => {
      sfx.crash();
      if (!reducedMotion) world.shake();
      effectsView.crashFeathers(game.bird.y);
    },
    onGameOver: (score, isRecord) => {
      if (isRecord) {
        saveBest(score);
        sfx.record();
      }
      ui.setBest(game.best);
      ui.showGameOver(score, game.best, isRecord);
    },
    onPhaseChange: (phase) => ui.setPhase(phase),
  });

  // ---------- Controles ----------

  const isButton = (target: EventTarget | null): boolean =>
    target instanceof HTMLElement && target.closest('button') !== null;

  // Toque/clique batem asas; clicar em um botão não bate.
  window.addEventListener('pointerdown', (event) => {
    sfx.unlock();
    if (isButton(event.target)) return;
    game.tap();
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'ArrowUp') {
      // Com um botão focado, espaço ativa o botão (não bate asas).
      if (event.code === 'Space' && isButton(event.target)) return;
      event.preventDefault();
      // Segurar a tecla não repete.
      if (!event.repeat) {
        sfx.unlock();
        game.tap();
      }
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      event.preventDefault();
      if (game.phase === 'playing') game.pause();
      else if (game.phase === 'paused') game.resume();
    } else if (event.code === 'KeyM') {
      if (!event.repeat) {
        sfx.unlock();
        const muted = !sfx.isMuted;
        sfx.setMuted(muted);
        saveMuted(muted);
        ui.setMuted(muted);
      }
    }
  });

  // Trocar de aba ou perder o foco pausa a partida.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.pause();
  });
  window.addEventListener('blur', () => game.pause());

  // ---------- Piloto automático (modo de teste) ----------

  let autopilotOn = false;

  function autopilotStep(): void {
    if (game.phase === 'menu' || game.phase === 'gameover') {
      game.startFromMenu();
      return;
    }
    if (game.phase === 'ready') {
      game.tap();
      return;
    }
    if (game.phase !== 'playing') return;
    // Mesmas batidas de asas do jogador, mirando o centro da abertura
    // do obstáculo que ainda não foi ultrapassado.
    const next = game.obstacles.nextRelevant();
    if (!next) return;
    const target = next.gapCenter - 0.1;
    if (game.bird.y < target - 0.55) game.tap();
  }

  if (new URLSearchParams(window.location.search).get('test') === '1') {
    const api: PipocaTestApi = {
      getState: () => game.getState(),
      setSeed: (seed: number) => {
        game.seed = (seed >>> 0) || 1;
        game.restart();
      },
      autopilot: (on: boolean) => {
        autopilotOn = on;
      },
    };
    window.__game = api;
  }

  // ---------- Loop ----------

  let last = performance.now();

  function frame(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    if (autopilotOn) autopilotStep();
    game.update(dt);

    const scrolling = game.phase === 'playing';
    const speed = scrolling ? speedForScore(game.score) : 0;
    backgroundView.update(speed, dt);
    groundView.update(speed, dt);
    birdView.update(game, dt);
    towersView.sync(game.obstacles, game.getRenderAlpha());
    effectsView.update(dt);
    world.render(dt);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();