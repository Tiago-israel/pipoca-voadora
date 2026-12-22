import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';

describe('rng', () => {
  it('mesma semente → mesma sequência', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 50; i++) {
      expect(a.next()).toBe(b.next());
    }
  });

  it('sementes diferentes → sequências diferentes', () => {
    const a = createRng(1);
    const b = createRng(2);
    let same = 0;
    for (let i = 0; i < 20; i++) {
      if (a.next() === b.next()) same += 1;
    }
    expect(same).toBeLessThan(20);
  });

  it('next fica em [0, 1) e range respeita os limites', () => {
    const rng = createRng(2024);
    for (let i = 0; i < 1000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      const r = rng.range(2.6, 8.2);
      expect(r).toBeGreaterThanOrEqual(2.6);
      expect(r).toBeLessThan(8.2);
    }
  });

  it('semente 0 não quebra', () => {
    const rng = createRng(0);
    const v = rng.next();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  });
});