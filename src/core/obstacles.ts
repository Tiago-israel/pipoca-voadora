import { CONFIG } from '../config';
import { type Rect } from './collision';
import { createRng, type Rng } from './rng';

export interface Obstacle {
  active: boolean;
  /** O ponto já foi contado para este obstáculo? */
  scored: boolean;
  /** Centro do obstáculo em x. */
  x: number;
  /** Posição anterior ao último passo fixo (interpolação no render). */
  prevX: number;
  gapCenter: number;
  gap: number;
}

/** Velocidade horizontal: 3,6 subindo 0,1 a cada 5 pontos, até 4,6. */
export function speedForScore(score: number): number {
  const steps = Math.floor(score / CONFIG.obstacles.difficultyStep);
  return Math.min(
    CONFIG.obstacles.baseSpeed + CONFIG.obstacles.speedPerStep * steps,
    CONFIG.obstacles.maxSpeed,
  );
}

/** Abertura: 3,0 caindo 0,05 a cada 5 pontos, até 2,4. */
export function gapForScore(score: number): number {
  const steps = Math.floor(score / CONFIG.obstacles.difficultyStep);
  return Math.max(
    CONFIG.obstacles.baseGap - CONFIG.obstacles.gapPerStep * steps,
    CONFIG.obstacles.minGap,
  );
}

/** Os dois retângulos de colisão de um obstáculo (torre de baixo e de cima). */
export function obstacleRects(o: Obstacle): Rect[] {
  const w = CONFIG.obstacles.width;
  const halfGap = o.gap / 2;
  const gapBottom = o.gapCenter - halfGap;
  const gapTop = o.gapCenter + halfGap;
  return [
    {
      x: o.x - w / 2,
      y: CONFIG.world.floorY,
      w,
      h: gapBottom - CONFIG.world.floorY,
    },
    {
      x: o.x - w / 2,
      y: gapTop,
      w,
      h: CONFIG.world.height - gapTop,
    },
  ];
}

/**
 * Campo de obstáculos com reciclagem: um pool fixo de objetos, nunca
 * criado ou destruído durante a partida.
 */
export class ObstacleField {
  readonly pool: Obstacle[] = [];
  private rng: Rng;
  private lastCenter: number;
  private seed: number;

  constructor(seed = 1) {
    this.seed = seed;
    this.rng = createRng(seed);
    this.lastCenter =
      (CONFIG.obstacles.gapCenterMin + CONFIG.obstacles.gapCenterMax) / 2;
    for (let i = 0; i < CONFIG.obstacles.poolSize; i++) {
      this.pool.push({
        active: false,
        scored: false,
        x: 0,
        prevX: 0,
        gapCenter: 0,
        gap: 0,
      });
    }
  }

  /** Reinicia a sequência de obstáculos (opcionalmente com nova semente). */
  reset(score = 0, seed?: number): void {
    if (seed !== undefined) this.seed = seed;
    this.rng = createRng(this.seed);
    this.lastCenter = this.rng.range(
      CONFIG.obstacles.gapCenterMin,
      CONFIG.obstacles.gapCenterMax,
    );
    let x = CONFIG.obstacles.firstObstacleX;
    for (const o of this.pool) {
      o.active = true;
      o.scored = false;
      o.x = x;
      o.prevX = x;
      o.gapCenter = this.nextCenter();
      o.gap = gapForScore(score);
      x += CONFIG.obstacles.spacing;
    }
  }

  /** Centro do próximo obstáculo: dentro dos limites e com variação ≤ 2,6. */
  private nextCenter(): number {
    const { gapCenterMin, gapCenterMax, maxCenterDelta } = CONFIG.obstacles;
    const lo = Math.max(gapCenterMin, this.lastCenter - maxCenterDelta);
    const hi = Math.min(gapCenterMax, this.lastCenter + maxCenterDelta);
    const center = this.rng.range(lo, hi);
    this.lastCenter = center;
    return center;
  }

  /** Move os obstáculos, conta pontos e recicla os que saíram pela esquerda. */
  update(
    speed: number,
    dt: number,
    score: number,
    onScore: (o: Obstacle) => void,
  ): void {
    const dx = speed * dt;
    const birdX = CONFIG.physics.birdX;
    let maxX = -Infinity;
    for (const o of this.pool) {
      if (!o.active) continue;
      o.prevX = o.x;
      o.x -= dx;
      if (o.x > maxX) maxX = o.x;
      // O ponto conta uma única vez, quando o centro do pássaro (x = 0)
      // passa o centro do obstáculo.
      if (!o.scored && o.x < birdX) {
        o.scored = true;
        onScore(o);
      }
    }
    const recycleAt = -CONFIG.obstacles.recycleMargin;
    for (const o of this.pool) {
      if (o.active && o.x < recycleAt) {
        o.x = maxX + CONFIG.obstacles.spacing;
        maxX = o.x;
        o.prevX = o.x;
        o.scored = false;
        o.gapCenter = this.nextCenter();
        o.gap = gapForScore(score);
      }
    }
  }

  /**
   * Obstáculo mais próximo que ainda não foi totalmente ultrapassado
   * (considera a largura do obstáculo e o raio do pássaro).
   * Usado pelo piloto automático de teste.
   */
  nextRelevant(): Obstacle | null {
    const margin = CONFIG.obstacles.width / 2 + CONFIG.physics.birdRadius;
    let best: Obstacle | null = null;
    for (const o of this.pool) {
      if (!o.active) continue;
      if (o.x + margin <= CONFIG.physics.birdX) continue;
      if (best === null || o.x < best.x) best = o;
    }
    return best;
  }
}