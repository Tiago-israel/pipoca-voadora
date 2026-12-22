import { CONFIG } from '../config';
import { circleIntersectsRect } from './collision';
import {
  ObstacleField,
  obstacleRects,
  speedForScore,
  type Obstacle,
} from './obstacles';
import {
  clampCeiling,
  createBird,
  flap,
  hitFloor,
  resetBird,
  stepBird,
  type Bird,
} from './physics';

export type GamePhase =
  | 'menu'
  | 'ready'
  | 'playing'
  | 'dying'
  | 'gameover'
  | 'paused';

export interface GameEvents {
  onFlap?: () => void;
  onScore?: (score: number) => void;
  onCrash?: () => void;
  onGameOver?: (score: number, isRecord: boolean) => void;
  onPhaseChange?: (phase: GamePhase) => void;
}

export interface GameSnapshot {
  phase: GamePhase;
  score: number;
  best: number;
  seed: number;
  speed: number;
  bird: { x: number; y: number; vy: number };
  obstacles: Array<{ x: number; gapCenter: number; gap: number; scored: boolean }>;
}

/**
 * Máquina de estados e pontuação. Lógica pura: não importa Three.js nem DOM.
 * Estados: menu → ready → playing → dying → gameover → ready;
 * e playing ↔ paused.
 */
export class Game {
  phase: GamePhase = 'menu';
  score = 0;
  best = 0;
  seed: number;
  bird: Bird;
  readonly obstacles: ObstacleField;

  /** Pulso de batida de asas (0..1), usado pelo render para esticar o pássaro. */
  flapPulse = 0;

  private accumulator = 0;
  private clock = 0;
  private dyingTimer = 0;
  private events: GameEvents = {};

  constructor(seed?: number) {
    this.seed = seed ?? Math.floor(Math.random() * 0x7fffffff) + 1;
    this.bird = createBird(CONFIG.readyFloat.baseY);
    this.obstacles = new ObstacleField(this.seed);
    this.obstacles.reset();
  }

  setEvents(events: GameEvents): void {
    this.events = events;
  }

  private setPhase(phase: GamePhase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    this.events.onPhaseChange?.(phase);
  }

  /** menu ou gameover → ready. */
  startFromMenu(): void {
    if (this.phase === 'menu' || this.phase === 'gameover') {
      this.resetRun();
      this.setPhase('ready');
    }
  }

  /** Reinicia a partida e vai para ready (usado por "Jogar de novo"/"Recomeçar"). */
  restart(): void {
    this.resetRun();
    this.setPhase('ready');
  }

  toMenu(): void {
    this.resetRun();
    this.setPhase('menu');
  }

  pause(): void {
    if (this.phase === 'playing') this.setPhase('paused');
  }

  resume(): void {
    if (this.phase === 'paused') this.setPhase('playing');
  }

  private resetRun(): void {
    this.score = 0;
    this.accumulator = 0;
    this.dyingTimer = 0;
    this.flapPulse = 0;
    resetBird(this.bird, CONFIG.readyFloat.baseY);
    this.obstacles.reset(this.score, this.seed);
  }

  /**
   * Toque/clique/espaço. Em ready, o primeiro toque já é uma batida de asas.
   * dying, gameover, paused e menu não aceitam toque.
   */
  tap(): void {
    if (this.phase === 'ready') {
      this.setPhase('playing');
      this.doFlap();
      return;
    }
    if (this.phase === 'playing') {
      this.doFlap();
    }
  }

  private doFlap(): void {
    flap(this.bird);
    this.flapPulse = 1;
    this.events.onFlap?.();
  }

  /** Avança o jogo com o delta real (limitado a 0,1 s). Passo fixo + acumulador. */
  update(dt: number): void {
    const clamped = Math.min(dt, CONFIG.physics.maxDelta);
    this.clock += clamped;
    this.flapPulse = Math.max(0, this.flapPulse - clamped * 5);

    switch (this.phase) {
      case 'menu':
      case 'ready': {
        // O pássaro flutua suavemente.
        const y =
          CONFIG.readyFloat.baseY +
          Math.sin(this.clock * CONFIG.readyFloat.speed) *
            CONFIG.readyFloat.amplitude;
        this.bird.prevY = this.bird.y;
        this.bird.y = y;
        this.bird.vy = 0;
        break;
      }
      case 'playing': {
        this.accumulator += clamped;
        const step = CONFIG.physics.fixedStep;
        while (this.accumulator >= step) {
          this.accumulator -= step;
          this.stepPlaying(step);
          if (this.phase !== 'playing') break;
        }
        break;
      }
      case 'dying': {
        this.dyingTimer -= clamped;
        // O pássaro continua caindo, mas o estado não aceita toque.
        stepBird(this.bird, clamped);
        clampCeiling(this.bird);
        const floorLimit = CONFIG.physics.birdRadius;
        if (this.bird.y < floorLimit) {
          this.bird.y = floorLimit;
          if (this.bird.vy < 0) this.bird.vy = 0;
        }
        if (this.dyingTimer <= 0) this.finishGameOver();
        break;
      }
      default:
        break;
    }
  }

  private stepPlaying(dt: number): void {
    stepBird(this.bird, dt);
    // Bater no teto só limita a posição.
    clampCeiling(this.bird);

    const speed = speedForScore(this.score);
    this.obstacles.update(speed, dt, this.score, () => {
      this.score += 1;
      this.events.onScore?.(this.score);
    });

    // Tocar obstáculo ou chão encerra a partida.
    if (hitFloor(this.bird)) {
      this.bird.y = CONFIG.physics.birdRadius;
      this.crash();
      return;
    }
    const r = CONFIG.physics.birdRadius;
    const birdX = CONFIG.physics.birdX;
    const broadphase = CONFIG.obstacles.width / 2 + r + 0.5;
    for (const o of this.obstacles.pool) {
      if (!o.active) continue;
      if (Math.abs(o.x - birdX) > broadphase) continue;
      for (const rect of obstacleRects(o)) {
        if (rect.h <= 0) continue;
        if (circleIntersectsRect(birdX, this.bird.y, r, rect)) {
          this.crash();
          return;
        }
      }
    }
  }

  private crash(): void {
    this.dyingTimer = CONFIG.dying.duration;
    this.setPhase('dying');
    this.events.onCrash?.();
  }

  private finishGameOver(): void {
    const isRecord = this.score > this.best;
    if (isRecord) this.best = this.score;
    this.setPhase('gameover');
    this.events.onGameOver?.(this.score, isRecord);
  }

  /** Fração para interpolar entre o último passo fixo e o atual. */
  getRenderAlpha(): number {
    if (this.phase !== 'playing') return 1;
    return this.accumulator / CONFIG.physics.fixedStep;
  }

  /** Posição interpolada do pássaro para o render. */
  getBirdRenderY(): number {
    const alpha = this.getRenderAlpha();
    return this.bird.prevY + (this.bird.y - this.bird.prevY) * alpha;
  }

  getState(): GameSnapshot {
    return {
      phase: this.phase,
      score: this.score,
      best: this.best,
      seed: this.seed,
      speed: speedForScore(this.score),
      bird: { x: CONFIG.physics.birdX, y: this.bird.y, vy: this.bird.vy },
      obstacles: this.obstacles.pool
        .filter((o: Obstacle) => o.active)
        .map((o) => ({ x: o.x, gapCenter: o.gapCenter, gap: o.gap, scored: o.scored })),
    };
  }
}