import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  gapForScore,
  ObstacleField,
  obstacleRects,
  speedForScore,
} from '../src/core/obstacles';

describe('rng / obstacles', () => {
  it('a mesma semente produz a mesma sequência de aberturas', () => {
    const a = new ObstacleField(1234);
    const b = new ObstacleField(1234);
    a.reset();
    b.reset();
    expect(a.pool.map((o) => o.gapCenter)).toEqual(b.pool.map((o) => o.gapCenter));
  });

  it('centros das aberturas ficam entre 2,6 e 8,2', () => {
    const field = new ObstacleField(7);
    for (let seed = 1; seed <= 20; seed++) {
      field.reset(0, seed);
      for (const o of field.pool) {
        expect(o.gapCenter).toBeGreaterThanOrEqual(CONFIG.obstacles.gapCenterMin);
        expect(o.gapCenter).toBeLessThanOrEqual(CONFIG.obstacles.gapCenterMax);
      }
    }
  });

  it('variação entre centros seguidos é de no máximo 2,6', () => {
    const field = new ObstacleField(99);
    for (let seed = 1; seed <= 20; seed++) {
      field.reset(0, seed);
      for (let i = 1; i < field.pool.length; i++) {
        const delta = Math.abs(
          field.pool[i].gapCenter - field.pool[i - 1].gapCenter,
        );
        expect(delta).toBeLessThanOrEqual(CONFIG.obstacles.maxCenterDelta + 1e-9);
      }
    }
  });

  it('dificuldade: velocidade 3,6 → 4,6 (+0,1 a cada 5 pontos)', () => {
    expect(speedForScore(0)).toBe(3.6);
    expect(speedForScore(4)).toBe(3.6);
    expect(speedForScore(5)).toBeCloseTo(3.7, 9);
    expect(speedForScore(50)).toBeCloseTo(4.6, 9);
    expect(speedForScore(500)).toBe(4.6);
  });

  it('dificuldade: abertura 3,0 → 2,4 (-0,05 a cada 5 pontos)', () => {
    expect(gapForScore(0)).toBe(3.0);
    expect(gapForScore(4)).toBe(3.0);
    expect(gapForScore(5)).toBeCloseTo(2.95, 9);
    expect(gapForScore(60)).toBeCloseTo(2.4, 9);
    expect(gapForScore(500)).toBe(2.4);
  });

  it('obstáculos são movidos e reciclados sem criar objetos', () => {
    const field = new ObstacleField(5);
    field.reset();
    const first = field.pool[0];
    const startX = first.x;
    field.update(3.6, 1, 0, () => {});
    expect(first.x).toBeCloseTo(startX - 3.6, 9);
    // Recycling: um obstáculo que sai pela esquerda volta para a direita.
    first.x = -CONFIG.obstacles.recycleMargin - 1;
    field.update(3.6, 0, 0, () => {});
    expect(first.x).toBeGreaterThan(0);
    expect(field.pool.every((o) => o.active)).toBe(true);
    expect(field.pool.length).toBe(CONFIG.obstacles.poolSize);
  });

  it('ponto conta uma única vez quando o pássaro passa o centro', () => {
    const field = new ObstacleField(3);
    field.reset();
    const o = field.pool[0];
    o.x = 0.05;
    let points = 0;
    // Passa pelo centro do obstáculo.
    field.update(3.6, 0.1, 0, () => {
      points += 1;
    });
    expect(points).toBe(1);
    expect(o.scored).toBe(true);
    // Mais tempo passando pelo mesmo obstáculo: conta de novo? Não.
    field.update(3.6, 0.5, 0, () => {
      points += 1;
    });
    expect(points).toBe(1);
  });

  it('retângulos de colisão acompanham a abertura', () => {
    const field = new ObstacleField(11);
    field.reset();
    const o = field.pool[0];
    o.x = 2;
    o.gapCenter = 5;
    o.gap = 3;
    const rects = obstacleRects(o);
    expect(rects).toHaveLength(2);
    // Torre de baixo: do chão até a borda inferior da abertura.
    expect(rects[0].y).toBe(0);
    expect(rects[0].h).toBeCloseTo(5 - 1.5, 9);
    // Torre de cima: da borda superior até o teto.
    expect(rects[1].y).toBeCloseTo(5 + 1.5, 9);
    expect(rects[1].h).toBeCloseTo(10 - 6.5, 9);
    expect(rects[0].w).toBe(CONFIG.obstacles.width);
    expect(rects[0].x).toBeCloseTo(2 - 0.6, 9);
  });
});