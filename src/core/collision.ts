/** Retângulo axis-aligned: origem (x, y) é o canto inferior esquerdo. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Colisão círculo contra retângulo: testa a distância do centro do círculo
 * até o ponto mais próximo do retângulo.
 */
export function circleIntersectsRect(
  cx: number,
  cy: number,
  r: number,
  rect: Rect,
): boolean {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= r * r;
}