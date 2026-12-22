/**
 * Todas as constantes do jogo (seção 4 do plano).
 * Unidades de mundo. Este módulo é puro: não importa Three.js nem DOM.
 */
export const CONFIG = {
  world: {
    /** Altura jogável: chão em y = 0, teto em y = 10. */
    height: 10,
    floorY: 0,
    ceilingY: 10,
  },
  physics: {
    gravity: -28,
    /** Velocidade ao bater asas (substitui a velocidade atual). */
    flapVelocity: 8.5,
    maxFallSpeed: -12,
    birdRadius: 0.32,
    /** O pássaro fica fixo em x = 0; os obstáculos é que se movem. */
    birdX: 0,
    fixedStep: 1 / 120,
    maxDelta: 0.1,
  },
  obstacles: {
    width: 1.2,
    spacing: 4.6,
    baseSpeed: 3.6,
    speedPerStep: 0.1,
    difficultyStep: 5,
    maxSpeed: 4.6,
    baseGap: 3.0,
    gapPerStep: 0.05,
    minGap: 2.4,
    gapCenterMin: 2.6,
    gapCenterMax: 8.2,
    maxCenterDelta: 2.6,
    /** Posição do primeiro obstáculo ao reiniciar uma partida. */
    firstObstacleX: 7,
    /** Recicla o obstáculo quando x < -recycleMargin. */
    recycleMargin: 10,
    poolSize: 12,
  },
  dying: {
    /** Duração do estado dying, sem aceitar toque. */
    duration: 0.7,
  },
  readyFloat: {
    baseY: 4.6,
    amplitude: 0.18,
    speed: 2.4,
  },
  camera: {
    fov: 28,
    distance: 25,
    /** Fração da largura da tela onde o pássaro aparece. */
    birdScreenX: 0.3,
    sideOffset: 2.5,
    heightOffset: 1.65,
    lookY: 4.55,
  },
} as const;

export interface Medal {
  name: string;
  min: number;
  color: string;
}

/** Medalhas: bronze 10, prata 25, ouro 50, platina 100. */
export const MEDALS: Medal[] = [
  { name: 'Platina', min: 100, color: '#DCE6EE' },
  { name: 'Ouro', min: 50, color: '#FFD24A' },
  { name: 'Prata', min: 25, color: '#C9D1D9' },
  { name: 'Bronze', min: 10, color: '#D98E4A' },
];

export function medalForScore(score: number): Medal | null {
  for (const medal of MEDALS) {
    if (score >= medal.min) return medal;
  }
  return null;
}