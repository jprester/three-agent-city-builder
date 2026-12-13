import { expect, it } from 'vitest';
import * as G from '../../art/layouts/lib/geom.mjs';
import { passKiosks } from '../../art/layouts/lib/street.mjs';

type Vec2 = [number, number];
// A CCW 40 m square block; the first edge runs along +x with the shops at +z.
const square: Vec2[] = [[0, 0], [40, 0], [40, 40], [0, 40]];
const kiosk = (s: number, offset = -0.6) => ({ position: [s, 0, offset], rotationY: Math.PI, fp: [1.5, 1] });
const box = (k: ReturnType<typeof kiosk>) =>
  G.obb([k.position[0], k.position[2]], [Math.cos(k.rotationY), -Math.sin(k.rotationY)], k.fp[0], k.fp[1]);

const crossings = (route: Vec2[], kiosks: ReturnType<typeof kiosk>[]) => {
  const hits: number[] = [];
  route.forEach((a, i) => {
    const b = route[(i + 1) % route.length];
    if (G.dist(a, b) < 1e-6) return;
    // Same corridor as the city test: walker radius plus the umbrella offset.
    const path = G.obb(G.lerp(a, b, 0.5), G.norm(G.sub(b, a)), G.dist(a, b) / 2, 0.7);
    kiosks.forEach((k) => { if (G.obbOverlap(box(k), path, 0)) hits.push(k.position[0]); });
  });
  return hits;
};

it.each([
  ['mid-edge', [20]],
  ['near the start corner', [1.2]],
  ['over the start corner', [0.4]],
  ['near the end corner', [38.6]],
  ['two close together', [15, 18.5]],
  ['three in a row', [10, 13.2, 16.4]],
  ['both ends of one edge', [1, 39]],
])('walks around kiosks %s', (_, at) => {
  const kiosks = (at as number[]).map((s) => kiosk(s));
  const route = passKiosks(square, kiosks, 0.72) as Vec2[];
  expect(crossings(route, kiosks)).toEqual([]);
  // The detour stays on the sidewalk: never more than a few metres off the loop.
  for (const p of route) expect(Math.min(p[1], 40 - p[0], 40 - p[1], p[0])).toBeGreaterThan(-0.01);
  for (const p of route) expect(Math.min(p[1], 40 - p[0], 40 - p[1], p[0])).toBeLessThan(3);
});

it('leaves a loop without kiosks untouched', () => {
  expect(passKiosks(square, [], 0.72)).toEqual(square);
});
