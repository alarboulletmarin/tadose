import { describe, expect, it } from 'vitest';
import { diagramAt, diagramStill, phaseBars } from './diagram';

describe('learning diagram', () => {
  it('is deterministic and quantized to 110 ms frames', () => {
    expect(diagramAt(220)).toEqual(diagramAt(329));
    expect(diagramAt(220)).not.toEqual(diagramAt(330));
    expect(diagramAt(2600)).toEqual(diagramAt(2600));
  });

  it('keeps full-cell grains inside the 96 × 30 viewBox', () => {
    for (let t = 0; t < 12800; t += 110) {
      const image = diagramAt(t);
      expect(image.cup).toEqual(diagramAt(0).cup);
      const grains = [...(image.blood + image.fade).matchAll(/M(\d+) (\d+)h1v1h-1z/g)];
      expect(grains.length).toBeGreaterThan(0);
      expect(grains.length).toBeLessThanOrEqual(120);
      for (const [, x, y] of grains) {
        expect(Number(x)).toBeGreaterThanOrEqual(0);
        expect(Number(x)).toBeLessThan(96);
        expect(Number(y)).toBeGreaterThanOrEqual(0);
        expect(Number(y)).toBeLessThan(30);
      }
      for (const [, x] of image.fade.matchAll(/M(\d+)/g)) expect(Number(x)).toBeGreaterThanOrEqual(58);
    }
  });

  it('composes a still image: dense cluster mid-way, few grains either side', () => {
    const still = diagramStill();
    expect(still).toEqual(diagramStill());
    const xs = [...still.blood.matchAll(/M(\d+) (\d+)h1v1h-1z/g)].map((m) => Number(m[1]));
    const inMiddle = xs.filter((x) => x >= 38 && x < 58).length;
    expect(inMiddle).toBeGreaterThan(xs.length * 0.7);
    expect(xs.filter((x) => x < 38).length).toBeGreaterThan(5);
    expect(xs.every((x) => x >= 13 && x < 58)).toBe(true);
    const fade = [...still.fade.matchAll(/M(\d+) (\d+)/g)];
    expect(fade.length).toBeLessThanOrEqual(4);
    for (const [, x, y] of fade) { expect(Number(x)).toBeGreaterThanOrEqual(58); expect(Number(y)).toBeLessThan(30); }
    for (const [, , y] of still.blood.matchAll(/M(\d+) (\d+)/g)) { expect(Number(y)).toBeGreaterThanOrEqual(0); expect(Number(y)).toBeLessThan(30); }
  });

  it('draws twelve bars per phase, rising then peaking and decaying', () => {
    const widths = [0, 1, 2].map((i) => [...phaseBars(i).matchAll(/h(\d+)v\.55/g)].map((m) => Number(m[1])));
    for (const phase of widths) {
      expect(phase).toHaveLength(12);
      expect(phase.every((w) => w >= 1 && w <= 6)).toBe(true);
    }
    expect(widths[0]).toEqual([...widths[0]!].sort((a, b) => a - b));
    expect(widths[2]).toEqual([...widths[2]!].sort((a, b) => b - a));
    expect(widths[1]![0]).toBe(6);
  });
});
