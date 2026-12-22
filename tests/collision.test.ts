import { describe, expect, it } from 'vitest';
import { circleIntersectsRect, type Rect } from '../src/core/collision';

describe('circleIntersectsRect', () => {
  const rect: Rect = { x: 0, y: 0, w: 2, h: 4 };

  it('centro dentro do retângulo colide', () => {
    expect(circleIntersectsRect(1, 2, 0.32, rect)).toBe(true);
  });

  it('círculo encostando na borda colide (contato conta)', () => {
    // Centro a exatamente r à esquerda da borda x = 0.
    expect(circleIntersectsRect(-0.32, 2, 0.32, rect)).toBe(true);
    // Encostando na borda de baixo, y = 0.
    expect(circleIntersectsRect(1, -0.32, 0.32, rect)).toBe(true);
  });

  it('círculo logo além da borda não colide', () => {
    expect(circleIntersectsRect(-0.33, 2, 0.32, rect)).toBe(false);
    expect(circleIntersectsRect(1, -0.33, 0.32, rect)).toBe(false);
  });

  it('colisão no canto', () => {
    // Perto do canto (0, 0): distância 0.283 < 0.32.
    expect(circleIntersectsRect(-0.2, -0.2, 0.32, rect)).toBe(true);
    // Longe o bastante do canto.
    expect(circleIntersectsRect(-0.5, -0.5, 0.32, rect)).toBe(false);
  });

  it('círculo distante não colide', () => {
    expect(circleIntersectsRect(10, 10, 0.32, rect)).toBe(false);
  });
});