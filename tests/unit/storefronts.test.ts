import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AssetLoader } from '../../src/assets/registry';
import { buildFacadeBatch } from '../../src/systems/buildings';
import rooms from '../../art/interiors/interiors.json';
import atlas from '../../art/textures/interiors/interiors.json';
import { SIGN_ART, type LayoutInstance } from '../../src/systems/layout';
import { shopAt, shopCodes, shopVenues } from '../../src/systems/storefronts';

function building(...shops: (string | null)[]): LayoutInstance {
  return { asset: 'buildings/test', position: [10, 0, 20], rotationY: Math.PI / 2, fp: [12, 4], scale: 1, seed: 777, shops };
}

describe('storefronts', () => {
  const cards = rooms.sets.shops.cards;
  it('covers the entire ground-floor catalogue with reproducible rooms and hours', () => {
    expect(atlas.sets.shops.tiles).toHaveLength(cards.length);
    const owners = new Set(SIGN_ART.filter((s) => s.floor === 1).map((s) => s.owner));
    for (const owner of owners) {
      const shop = shopAt(building(owner), 0)!;
      expect(shop?.owner, owner).toBe(owner);
      expect(cards[shop.card]).toBeDefined();
      expect(shop.closes).toBeGreaterThanOrEqual(0);
      expect(shop.closes).toBeLessThanOrEqual(101);
      expect(shopAt(building(owner), 0)).toEqual(shop);
    }
  });

  it('keeps lobby slots, dusk closures and all-night shops distinct when encoded', () => {
    const b = building('megane', null, 'kombini');
    const codes = shopCodes(b)!;
    expect(codes[0]).toBeGreaterThan(0);
    expect(codes[0] >> 4).toBe(0);
    expect(codes[1]).toBe(-1);
    expect(codes[2] >> 4).toBe(101);
    expect(cards[(codes[2] & 15) - 1].kind).toBe('convenience');
    expect(codes[3]).toBe(0);
    expect(shopCodes(building())).toBeNull();
    expect(() => shopCodes(building(null, null, null, null, null))).toThrow(/four/);
  });

  it('moves occupancy with culled instances in both passes and clears stale slots', async () => {
    const loader = new AssetLoader();
    const scene = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry()));
    vi.spyOn(loader, 'load').mockResolvedValue({ scene } as GLTF);
    const blocks = [building('game'), building('gyoza'), building()];
    blocks.forEach((b, i) => { b.asset = 'buildings/commercial_a'; b.position = [i * 100, 0, -10]; });
    const { batch, lod } = await buildFacadeBatch(blocks, loader, new THREE.MeshBasicMaterial());
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 50);
    const meshes = batch.children as THREE.InstancedMesh[];
    lod.showAll();
    expect(meshes[0].count).toBe(3);
    for (const b of blocks) {
      camera.position.x = b.position[0];
      for (const mirror of [true, false]) {
        lod.update(camera, 1, mirror);
        const visible = meshes.filter((m) => m.count);
        expect(visible).toHaveLength(1);
        const mesh = visible[0];
        expect(mesh.count).toBe(1);
        expect(mesh.name).toBe(b.asset + (mirror ? '.lod1' : ''));
        expect(mesh.geometry.getAttribute('aShops').getX(0)).toBe(shopCodes(b)?.[0] ?? 0);
      }
    }
  });

  it('locates venue loops on the rotated frontage with the same closing time as the windows', () => {
    const b = building('game', 'ramen', 'tachinomi', 'nightclub');
    const venues = shopVenues([b]);
    expect(venues.map((v) => v.kind)).toEqual(['arcade', 'bar', 'club']);
    expect(venues.map((v) => v.z)).toEqual([29, 17, 11]);
    for (const v of venues) expect(v.x).toBeCloseTo(14);
    expect(venues.map((v) => v.closes)).toEqual([0, 2, 3].map((i) => shopCodes(b)![i] >> 4));
    expect(venues[0].closes).toBeLessThan(100);
    expect(b.shops!.map((_, i) => cards[shopAt(b, i)!.card].kind)).toEqual(['arcade', 'noodle', 'bar', 'bar']);
  });
});
