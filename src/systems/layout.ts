import { ASSETS } from '../assets/manifest.gen';
import signCatalog from '../../art/textures/signs/catalog.json';

/** Sign facts the layout chooses and sizes signs by (same as tools/build-layouts.mjs signArt()). */
export const SIGN_ART = signCatalog.entries.map((e) => {
  const x = e as { floor?: number; script?: string; brand?: boolean; jp?: boolean; tall?: boolean; lantern?: string };
  return { owner: e.owner, format: e.format, aspect: e.aspect, floor: x.floor, script: x.script, brand: !!x.brand, jp: !!x.jp, tall: !!x.tall, ...(x.lantern ? { lantern: x.lantern } : {}) };
});

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export interface LayoutInstance {
  asset: string;
  position: Vec3;
  rotationY: number;
  /** Uniform or per-axis scale. */
  scale: number | Vec3;
  /** Per-instance seed for runtime variation. */
  seed?: number;
  district?: string;
  /** Roof height (m) after scaling. */
  h?: number;
  /** Footprint half-extents [along local x, along local z] after scaling. */
  fp?: Vec2;
  /** Ground-floor units from left to right on the street face. Null is an unlet unit. */
  shops?: (string | null)[];
}

export interface LayoutRoad {
  id: number;
  cls: 'arterial' | 'secondary' | 'alley' | 'hero';
  width: number;
  a: Vec2;
  b: Vec2;
}

export interface LayoutBlock {
  district: string;
  /** Convex CCW polygon in (x, z): the sidewalk outline. */
  points: Vec2[];
  /** Road id bordering each edge (points[i] -> points[i+1]), -1 for the city edge. */
  edges?: number[];
}

export interface LayoutSign {
  /** Index into instances of the building it hangs on. */
  building: number;
  /** blade: projecting; panel: flat on a wall or frame; stand: on the pavement; lantern: a row of
   *  `count` paper lanterns (the box is the row's extent). */
  kind: 'blade' | 'panel' | 'stand' | 'lantern';
  /** Lantern row: number of lanterns and paper colour. */
  count?: number;
  lantern?: 'red' | 'white';
  /** Center, meters. */
  position: Vec3;
  /** Rotation so the sign's +Z face points along its normal. */
  rotationY: number;
  /** [width, height, depth] */
  size: Vec3;
  seed: number;
  /** Panels on a set-back tower tier: distance of that wall behind the footprint face. */
  inset?: number;
  /** Sign index (art/textures/signs/catalog.json entries). */
  art: number;
  /** Business or brand the sign belongs to (art/signs/signs.def.json). */
  owner?: string;
  /** The tenant's floor (1 = street level). */
  floor?: number;
  /** One panel of a tenant column. */
  column?: boolean;
  /** Tenant column: floor height the column's frame spans at this panel. */
  span?: number;
  /** Rooftop board lit by a row of floodlights along its top edge. */
  flood?: boolean;
  /** Tower signs on a side face (±1: the building's ±x side) rather than the street front. */
  side?: number;
  /** Tower sign zone (street | billboard | shaft | crown). */
  zone?: 'street' | 'billboard' | 'shaft' | 'crown' | 'tall';
  /** Blade: distance from the wall to the sign's inner edge (the hanger arm spans it). */
  arm?: number;
  /** Rooftop board: leg length (m) from the roof to the board's bottom edge. */
  legs?: number;
  /** Mounted in a rooftop billboard frame rather than on a facade. */
  roof?: boolean;
}

/** Named frame on the ground: origin and forward axis (x, z). Viewpoints can be relative to it. */
export interface LayoutAnchor {
  origin: Vec3;
  x: Vec2;
}

export interface Layout {
  name: string;
  version: number;
  seed: number;
  size: Vec2;
  blocks: LayoutBlock[];
  instances: LayoutInstance[];
  /** Low-rise far field around the city (district 'fringe'); drawn with the buildings. */
  fringe?: LayoutInstance[];
  parked?: LayoutInstance[];
  /** Waterfront furniture (quay railing, benches, mooring posts), drawn like props. */
  quay?: LayoutInstance[];
  /** Boats moored at the quay and at anchor (art/layouts/lib/waterfront.mjs), at the water level. */
  boats?: LayoutInstance[];
  /** The island (art/layouts/lib/island.mjs): polar radius tables of the coast and far shore. */
  island?: {
    coast: number[]; shore: number[]; water: number; promenade: number;
    terrain: { plain: number; start: number; rise: number; height: number };
    /** minX, minZ, maxX, maxZ of the coast. */
    bounds: [number, number, number, number];
  };
  roads?: LayoutRoad[];
  hero?: { road: number; width: number; a: Vec2; b: Vec2 } | null;
  /** [x, z, arm angle, road id] */
  lamps?: [number, number, number, number][];
  /** Closed ground-traffic loops through the street network (art/layouts/lib/traffic.mjs). */
  /** stops: [arc position of a stop line, junction id, signal phase, road width] (lib/traffic.mjs). */
  traffic?: { roads: number[]; points: Vec2[]; length: number; stops: [number, number, number, number][]; count: number; speed: number; phase: number }[];
  /** Pedestrian loops along downtown sidewalks: closed polyline and walker count. */
  walkways?: { points: Vec2[]; count: number }[];
  /** Traffic-signal heads: [x, z, rotationY, junction cycle offset 0..1, phase 0|1]. */
  signals?: [number, number, number, number, number][];
  /** Closed flying-vehicle loops. */
  skyLanes?: { points: Vec3[]; closed: boolean; count: number; speed: number; direction: number }[];
  /** Street furniture (same shape as instances; always facade-shaded props). */
  props?: LayoutInstance[];
  /** Park trees (blocks left open in the old core), drawn like props but never culled. */
  trees?: LayoutInstance[];
  signs?: LayoutSign[];
  /** Enclosed bridges: centerline a→b on the ground plane, floor at y, `depth` tall. */
  bridges?: { kind: 'sky' | 'foot'; a: Vec2; b: Vec2; y: number; width: number; depth: number }[];
  anchors?: Record<string, LayoutAnchor>;
  /** Suspended monorail (art/layouts/lib/monorail.mjs): static pieces, lamp-map lights, timetable. */
  monorail?: Monorail | null;
  /** Camera path for the cinematic flythrough; `look` holds a look-at target per control point. */
  flythrough?: { points: Vec3[]; look?: Vec3[]; closed?: boolean };
}

/** The monorail as the layout writes it (art/layouts/lib/monorail.mjs buildMonorail). */
export interface Monorail {
  road: number;
  /** Route start (x, z), unit direction and the rotationY that turns +x along it. */
  origin: Vec2; dir: Vec2; angle: number; length: number;
  beamY: number; floorY: number; roofY: number; trackV: number;
  piers: number[];
  medians: [number, number][];
  /** The first station (anchor `monorail`, the monorail viewpoints). */
  station: { s: number; flip: number; length: number; legs: number[]; platform: [number, number]; deckY: number; deckV: [number, number]; legV: number };
  /** Every station along the line, in route order; trains stop at each. */
  stations?: { s: number; flip: number }[];
  /** Static pieces, drawn as one merged facade-shaded mesh. */
  parts: LayoutInstance[];
  /** Lamp-map contributions: [x, z, radius, strength]. */
  lights: [number, number, number, number][];
  envelope: { s: [number, number]; v: [number, number]; y: [number, number] }[];
  ground: { s: [number, number]; v: [number, number] }[];
  trains: {
    ends: [number, number];
    car: { length: number; gap: number; count: number; nose: number; halfWidth: number };
    cruise: number; accel: number; dwell: number; turn: number; frozenStop: number;
    /** Car assets of one train, first to last. */
    assets: string[];
  };
}

export async function fetchLayout(url: string): Promise<Layout> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Layout request failed (${res.status}): ${url}`);
  return (await res.json()) as Layout;
}

// In-browser regeneration for `?seed=`. Uses the same generator modules as
// tools/build-layouts.mjs, so they must stay browser-safe (enforced at build).
const layoutDefs = import.meta.glob('/art/layouts/defs/*.json', { import: 'default' });
const layoutGenerators = import.meta.glob('/art/layouts/*.mjs');

interface LayoutDef {
  generator: string;
  seed?: number;
  params?: Record<string, unknown>;
}

interface LayoutGeneratorModule {
  generate(input: { params: Record<string, unknown>; seed: number; assets: typeof ASSETS; art: typeof SIGN_ART }): Omit<Layout, 'name'>;
}

export async function generateLayout(id: string, seed: number): Promise<Layout> {
  const loadDef = layoutDefs[`/art/layouts/defs/${id}.json`];
  if (!loadDef) throw new Error(`No layout def "${id}" in art/layouts/defs/`);
  const def = (await loadDef()) as LayoutDef;
  const loadGen = layoutGenerators[`/art/layouts/${def.generator}.mjs`];
  if (!loadGen) throw new Error(`Layout generator "${def.generator}" not found in art/layouts/`);
  const mod = (await loadGen()) as LayoutGeneratorModule;
  return { name: id, ...mod.generate({ params: def.params ?? {}, seed, assets: ASSETS, art: SIGN_ART }) };
}
