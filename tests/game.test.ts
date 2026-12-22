import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { Game } from '../src/core/game';

const STEP = CONFIG.physics.fixedStep;

function startPlaying(): Game {
  const game = new Game(123);
  game.startFromMenu();
  game.tap();
  return game;
}

/** Move todos os obstáculos para longe do pássaro (sem colisão). */
function clearObstacles(game: Game): void {
  for (const o of game.obstacles.pool) {
    o.x = 500;
    o.prevX = 500;
    o.scored = true;
  }
}

describe('game: transições de estado', () => {
  it('fluxo completo: menu → ready → playing → dying → gameover → ready', () => {
    const game = new Game(1);
    expect(game.phase).toBe('menu');

    game.startFromMenu();
    expect(game.phase).toBe('ready');

    game.tap();
    expect(game.phase).toBe('playing');

    // Força uma colisão com o chão.
    clearObstacles(game);
    game.bird.y = 0.2;
    game.bird.vy = -1;
    game.update(STEP);
    expect(game.phase).toBe('dying');

    // dying dura ~0,7 s (cada update é limitado a 0,1 s).
    for (let i = 0; i < 8; i++) game.update(0.1);
    expect(game.phase).toBe('gameover');

    game.startFromMenu();
    expect(game.phase).toBe('ready');
    expect(game.score).toBe(0);
  });

  it('playing ↔ paused', () => {
    const game = startPlaying();
    game.pause();
    expect(game.phase).toBe('paused');
    game.pause();
    expect(game.phase).toBe('paused');
    game.resume();
    expect(game.phase).toBe('playing');
    // Pausar fora de playing não muda o estado.
    game.toMenu();
    game.pause();
    expect(game.phase).toBe('menu');
  });

  it('pausar e continuar mantém pontos e posição', () => {
    const game = startPlaying();
    clearObstacles(game);
    game.score = 7;
    game.bird.y = 6.3;
    game.bird.vy = 2;
    game.pause();
    game.update(0.5);
    game.update(0.5);
    expect(game.bird.y).toBe(6.3);
    expect(game.bird.vy).toBe(2);
    expect(game.score).toBe(7);
    game.resume();
    game.update(STEP);
    // A física voltou a correr.
    expect(game.bird.vy).toBeLessThan(2);
  });

  it('dying não aceita toque', () => {
    const game = new Game(2);
    game.startFromMenu();
    game.tap();
    clearObstacles(game);
    game.bird.y = 0.2;
    game.update(STEP);
    expect(game.phase).toBe('dying');
    game.bird.vy = -5;
    game.tap();
    game.tap();
    expect(game.phase).toBe('dying');
    expect(game.bird.vy).not.toBe(CONFIG.physics.flapVelocity);
  });

  it('em ready o pássaro flutua e o primeiro toque bate asas', () => {
    const game = new Game(3);
    game.startFromMenu();
    game.update(0.3);
    const { baseY, amplitude } = CONFIG.readyFloat;
    expect(game.bird.y).toBeGreaterThanOrEqual(baseY - amplitude - 1e-9);
    expect(game.bird.y).toBeLessThanOrEqual(baseY + amplitude + 1e-9);
    game.tap();
    expect(game.phase).toBe('playing');
    expect(game.bird.vy).toBe(CONFIG.physics.flapVelocity);
  });

  it('toque em menu não bate asas', () => {
    const game = new Game(4);
    game.tap();
    expect(game.phase).toBe('menu');
    expect(game.bird.vy).toBe(0);
  });
});

describe('game: regras', () => {
  it('batida de asas durante playing substitui a velocidade', () => {
    const game = startPlaying();
    clearObstacles(game);
    game.bird.vy = -7;
    game.tap();
    expect(game.bird.vy).toBe(CONFIG.physics.flapVelocity);
  });

  it('tocar o chão encerra a partida', () => {
    const game = startPlaying();
    clearObstacles(game);
    game.bird.y = 0.33;
    game.bird.vy = -5;
    game.update(STEP);
    expect(game.phase).toBe('dying');
  });

  it('tocar obstáculo encerra a partida', () => {
    const game = startPlaying();
    // Coloca um obstáculo em cima do pássaro, com a abertura longe.
    const o = game.obstacles.pool[0];
    o.x = 0;
    o.prevX = 0;
    o.gapCenter = 9;
    o.gap = 3;
    for (const other of game.obstacles.pool.slice(1)) {
      other.x = 500;
      other.prevX = 500;
    }
    game.bird.y = 4.6;
    game.update(STEP);
    expect(game.phase).toBe('dying');
  });

  it('bater no teto só limita a posição (não encerra)', () => {
    const game = startPlaying();
    clearObstacles(game);
    game.bird.y = 9.7;
    game.bird.vy = 8.5;
    for (let i = 0; i < 30; i++) game.update(STEP);
    expect(game.phase).toBe('playing');
    expect(game.bird.y).toBeLessThanOrEqual(
      CONFIG.world.height - CONFIG.physics.birdRadius + 1e-9,
    );
  });

  it('o ponto conta uma única vez por obstáculo', () => {
    const game = startPlaying();
    let scoreEvents = 0;
    game.setEvents({ onScore: () => (scoreEvents += 1) });
    const o = game.obstacles.pool[0];
    o.x = 0.05;
    for (const other of game.obstacles.pool.slice(1)) {
      other.x = 500;
      other.prevX = 500;
      other.scored = true;
    }
    // Passos suficientes para o centro do obstáculo cruzar o pássaro.
    for (let i = 0; i < 10; i++) game.update(STEP);
    expect(game.score).toBe(1);
    expect(scoreEvents).toBe(1);
    // Mais alguns passos com o mesmo obstáculo já passado.
    for (let i = 0; i < 10; i++) game.update(STEP);
    expect(game.score).toBe(1);
  });

  it('delta é limitado a 0,1 s', () => {
    const game = startPlaying();
    clearObstacles(game);
    game.bird.y = 5;
    game.bird.vy = 0;
    game.update(10);
    expect(game.bird.vy).toBeCloseTo(-2.8, 6);
    expect(game.phase).toBe('playing');
  });

  it('dificuldade aplicada ao estado', () => {
    const game = startPlaying();
    game.score = 25;
    expect(game.getState().speed).toBeCloseTo(4.1, 9);
    game.score = 100;
    expect(game.getState().speed).toBe(4.6);
  });

  it('gameover anuncia recorde apenas quando supera o recorde', () => {
    const game = new Game(5);
    game.best = 10;
    game.startFromMenu();
    game.tap();
    clearObstacles(game);
    game.score = 3;
    let record: boolean | null = null;
    game.setEvents({ onGameOver: (_score, isRecord) => (record = isRecord) });
    game.bird.y = 0.2;
    game.update(STEP);
    for (let i = 0; i < 8; i++) game.update(0.1);
    expect(record).toBe(false);
    expect(game.best).toBe(10);

    // Nova partida com pontuação maior.
    game.startFromMenu();
    game.tap();
    clearObstacles(game);
    game.score = 42;
    game.bird.y = 0.2;
    game.bird.vy = -1;
    game.update(STEP);
    for (let i = 0; i < 8; i++) game.update(0.1);
    expect(record).toBe(true);
    expect(game.best).toBe(42);
  });

  it('alpha de interpolação só vale durante playing', () => {
    const game = new Game(6);
    expect(game.getRenderAlpha()).toBe(1);
    game.startFromMenu();
    expect(game.getRenderAlpha()).toBe(1);
    game.tap();
    expect(game.phase).toBe('playing');
    const alpha = game.getRenderAlpha();
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
    game.pause();
    expect(game.getRenderAlpha()).toBe(1);
  });
});