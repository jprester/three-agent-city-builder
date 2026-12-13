import { expect, it } from 'vitest';
import { SIDEWALK_HEIGHT } from '../../src/systems/walk';
import { assetOutPath, listDefs } from '../../tools/lib/common.mjs';
import { getIO } from '../../tools/optimize.mjs';

it('keeps exported shop thresholds clear of the runtime sidewalk', async () => {
  // The coplanar scan sees only the GLB. The pavement is added later by streets.ts.
  const io = await getIO();
  const slabs = listDefs().filter(({ def, overrides }) =>
    def.generator === 'buildings/slab' && !overrides && !def.params.lod &&
    def.params.shop_detail !== false && def.params.shop_recess !== 0);
  expect(slabs.length).toBeGreaterThan(0);
  for (const { id } of slabs) {
    const doc = await io.read(assetOutPath(id));
    let sill = Infinity;
    for (const node of doc.getRoot().listNodes()) {
      // Upward faces below the canopy. Include the node's position dequantization.
      const m = node.getWorldMatrix();
      for (const prim of node.getMesh()?.listPrimitives() ?? []) {
        const pos = prim.getAttribute('POSITION')!, normal = prim.getAttribute('NORMAL')!;
        for (let i = 0; i < pos.getCount(); i++) {
          if (normal.getElement(i, [])[1] < 0.99) continue;
          const [x, y, z] = pos.getElement(i, []);
          sill = Math.min(sill, m[1] * x + m[5] * y + m[9] * z + m[13]);
        }
      }
    }
    expect(sill, id).toBeLessThan(0.3);
    expect(sill - SIDEWALK_HEIGHT, id).toBeGreaterThan(0.01);
  }
});
