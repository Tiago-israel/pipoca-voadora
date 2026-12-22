import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import {
  clampCeiling,
  createBird,
  flap,
  hitFloor,
  stepBird,
} from '../src/core/physics';

describe('physics', () => {
  it('gravidade puxa o pássaro para baixo', () => {
    const bird = createBird(5);
    stepBird(bird, 0.1);
    expect(bird.vy).toBeCloseTo(-2.8, 6);
    expect(bird.y).toBeLessThan(5);
    // Integração de Euler: y = 5 + (-2,8)(0,1).
    expect(bird.y).toBeCloseTo(4.72, 6);
  });

  it('batida de asas substitui a velocidade atual por +8,5', () => {
    const bird = createBird(5);
    bird.vy = -9;
    flap(bird);
    expect(bird.vy).toBe(CONFIG.physics.flapVelocity);
    expect(bird.vy).toBe(8.5);
  });

  it('queda máxima é limitada a -12 u/s', () => {
    const bird = createBird(9);
    for (let i = 0; i < 200; i++) stepBird(bird, 1 / 120);
    expect(bird.vy).toBe(CONFIG.physics.maxFallSpeed);
    expect(bird.vy).toBe(-12);
  });

  it('teto só limita a posição (não mata)', () => {
    const bird = createBird(9.9);
    bird.vy = 8.5;
    const touched = clampCeiling(bird);
    expect(touched).toBe(true);
    expect(bird.y).toBeCloseTo(CONFIG.world.height - CONFIG.physics.birdRadius, 6);
    expect(bird.vy).toBe(0);
  });

  it('longe do teto, clampCeiling não faz nada', () => {
    const bird = createBird(5);
    bird.vy = 2;
    expect(clampCeiling(bird)).toBe(false);
    expect(bird.y).toBe(5);
    expect(bird.vy).toBe(2);
  });

  it('chão é detectado quando o raio toca y = 0', () => {
    const bird = createBird(0.32);
    expect(hitFloor(bird)).toBe(true);
    bird.y = 0.33;
    expect(hitFloor(bird)).toBe(false);
  });

  it('prevY guarda a posição anterior ao passo', () => {
    const bird = createBird(5);
    stepBird(bird, 1 / 120);
    expect(bird.prevY).toBe(5);
    expect(bird.y).not.toBe(5);
  });
});