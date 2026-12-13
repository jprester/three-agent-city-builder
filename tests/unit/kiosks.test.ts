import { expect, it } from 'vitest';
import { Matrix4, Ray, Vector3 } from 'three';
import facade from '../../art/style/facade.json';
import { assetOutPath, listDefs } from '../../tools/lib/common.mjs';
import { getIO } from '../../tools/optimize.mjs';

it('keeps kiosk interiors behind the serving counter and inside the shell', async () => {
  const io = await getIO();
  const kiosks = listDefs().filter(({ def }) => def.generator === 'props/kiosk');
  expect(kiosks.length).toBeGreaterThan(0);
  for (const { id, def } of kiosks) {
    const doc = await io.read(assetOutPath(id));
    const halfDepth = def.params.depth / 2;
    // Look in from the road at knee and eye level. Measure depth from the front wall.
    const probes = [0.7, 1.65].map((y) => ({
      ray: new Ray(new Vector3(0, y, halfDepth + 0.2), new Vector3(0, 0, -1)), depth: Infinity,
    }));
    for (const node of doc.getRoot().listNodes()) {
      const matrix = new Matrix4().fromArray(node.getWorldMatrix());
      for (const prim of node.getMesh()?.listPrimitives() ?? []) {
        const pos = prim.getAttribute('POSITION')!, color = prim.getAttribute('COLOR_0')!;
        const idx = prim.getIndices();
        const vertex = (i: number) => new Vector3().fromArray(pos.getElement(idx?.getScalar(i) ?? i, [])).applyMatrix4(matrix);
        for (let i = 0; i < color.getCount(); i++) {
          // A podium face projects an entire 4 m shop through even a tiny opening.
          expect(Math.floor(color.getElement(i, [])[0] * 16), id).not.toBe(facade.types.podium);
        }
        for (let i = 0; i < (idx?.getCount() ?? pos.getCount()); i += 3) {
          const a = vertex(i), b = vertex(i + 1), c = vertex(i + 2);
          for (const p of probes) {
            const hit = p.ray.intersectTriangle(a, b, c, true, new Vector3());
            if (hit) p.depth = Math.min(p.depth, halfDepth - hit.z);
          }
        }
      }
    }
    expect(probes[0].depth, id).toBeCloseTo(0, 2);
    expect(probes[1].depth, id).toBeGreaterThan(0.3);
    expect(probes[1].depth, id).toBeLessThan(def.params.depth);
  }
});
