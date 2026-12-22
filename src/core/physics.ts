import { CONFIG } from '../config';

/** Estado do pássaro. `prevY` guarda a posição anterior ao último passo fixo (interpolação). */
export interface Bird {
  y: number;
  vy: number;
  prevY: number;
}

export function createBird(y: number): Bird {
  return { y, vy: 0, prevY: y };
}

export function resetBird(bird: Bird, y: number): void {
  bird.y = y;
  bird.vy = 0;
  bird.prevY = y;
}

/** Batida de asas: substitui a velocidade atual pela velocidade de subida. */
export function flap(bird: Bird): void {
  bird.vy = CONFIG.physics.flapVelocity;
}

/** Um passo de gravidade: integra velocidade e posição, respeitando a queda máxima. */
export function stepBird(bird: Bird, dt: number): void {
  bird.prevY = bird.y;
  bird.vy = Math.max(bird.vy + CONFIG.physics.gravity * dt, CONFIG.physics.maxFallSpeed);
  bird.y += bird.vy * dt;
}

/**
 * O teto só limita a posição: o pássaro não morre no teto.
 * Retorna true se encostou no teto neste passo.
 */
export function clampCeiling(bird: Bird): boolean {
  const limit = CONFIG.world.height - CONFIG.physics.birdRadius;
  if (bird.y > limit) {
    bird.y = limit;
    if (bird.vy > 0) bird.vy = 0;
    return true;
  }
  return false;
}

/** Tocar o chão encerra a partida. */
export function hitFloor(bird: Bird): boolean {
  return bird.y - CONFIG.physics.birdRadius <= CONFIG.world.floorY;
}