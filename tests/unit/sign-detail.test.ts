import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ART_ENTRIES } from '../../src/scene/signs/art';
import { createSigns, signUniforms } from '../../src/scene/signs/signs';
import type { LayoutSign } from '../../src/systems/layout';

function panel(x: number): LayoutSign {
  return {
    kind: 'panel', building: 0, position: [x, 3, 0], rotationY: 0, size: [4, 1, 0.2],
    seed: 1, art: ART_ENTRIES.findIndex((e) => e.format === 'fascia'),
  };
}

function scene(...signs: LayoutSign[]) {
  const layout = { name: 'test', version: 1, seed: 1, size: [1000, 800] as [number, number], instances: [], blocks: [], signs };
  return createSigns(layout, signUniforms({ atlases: [], screens: new THREE.Texture() }, { value: 0 }))!;
}

describe('sign detail', () => {
  it('compacts whole frames and restores their transforms when the camera returns', () => {
    const s = scene(panel(0), panel(600));
    const frames = s.brackets!;
    const original = frames.instanceMatrix.array.slice();
    const half = original.length / 2;
    const eye = new THREE.Vector3(600, 3, 0);
    s.updateDetail(eye, 1);
    expect(frames.count * 16).toBe(half);
    expect(frames.instanceMatrix.array.slice(0, half)).toEqual(original.slice(half));
    const version = frames.instanceMatrix.version;
    s.updateDetail(eye, 1);
    expect(frames.instanceMatrix.version).toBe(version);
    s.updateDetail(eye.setX(300), 1);
    expect(frames.visible).toBe(false);
    expect(s.mesh.count).toBe(2);
    expect(s.lights).toHaveLength(2);
    s.updateDetail(eye.setX(0), 1);
    expect(frames.visible).toBe(true);
    expect(frames.instanceMatrix.array.slice(0, half)).toEqual(original.slice(0, half));
  });

  it('keeps roof supports at distance and scales lanterns and their caps together', () => {
    const roof = { ...panel(900), legs: 2, roof: true };
    const s = scene(roof, { ...panel(0), kind: 'lantern', count: 3 });
    const eye = new THREE.Vector3(300, 3, 0);
    const full = s.brackets!.count;
    s.updateDetail(eye, 0.5);
    expect(s.lanterns!.visible).toBe(false);
    expect(s.brackets!.count).toBe(scene(roof).brackets!.count);
    s.updateDetail(eye, 1);
    expect(s.lanterns!.count).toBe(3);
    expect(s.brackets!.count).toBe(full);
  });
});
