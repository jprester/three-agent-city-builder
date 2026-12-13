import { mulberry32 } from '../../art/layouts/lib/rng.mjs';
import interiors from '../../art/interiors/interiors.json';
import type { LayoutInstance } from './layout';

type Room = 'convenience' | 'noodle' | 'repair' | 'arcade' | 'bar';
export type Venue = 'club' | 'bar' | 'arcade';
// Closing points on the existing night cycle, in hundredths. 0 closes at dusk,
// 101 stays open through the deepest night. Each branch has its own seeded time.
type Profile = { owners: string[]; room: Room; hours: [number, number]; sound?: Venue };
const profiles: Profile[] = [
  { owners: ['kombini'], room: 'convenience', hours: [101, 101] },
  { owners: ['kusuri', 'pharmacy_hk', 'tabako'], room: 'convenience', hours: [22, 86] },
  { owners: ['flower', 'megane', 'goldshop'], room: 'convenience', hours: [0, 0] },
  { owners: ['pawn'], room: 'repair', hours: [0, 0] },
  { owners: ['ramen', 'gyudon', 'chuka', 'chachaan'], room: 'noodle', hours: [70, 120] },
  { owners: ['gyoza', 'sushi', 'tendon', 'seafood', 'jinlong', 'herbaltea'], room: 'noodle', hours: [14, 64] },
  { owners: ['kissa', 'hotel_hk', 'sauna_hk'], room: 'bar', hours: [55, 110] },
  { owners: ['tachinomi', 'yakiniku'], room: 'bar', hours: [58, 105], sound: 'bar' },
  { owners: ['game', 'mahjong_hk'], room: 'arcade', hours: [45, 98], sound: 'arcade' },
  { owners: ['nightclub'], room: 'bar', hours: [80, 110], sound: 'club' },
];
const byOwner = new Map(profiles.flatMap((p) => p.owners.map((owner) => [owner, p] as const)));
const variants = new Map<string, number[]>();
interiors.sets.shops.cards.forEach(({ kind }, i) => {
  if (i >= 15) throw new Error('Shop codes reserve four bits for a one-based card index');
  const indices = variants.get(kind) ?? [];
  indices.push(i);
  variants.set(kind, indices);
});

/** Shared by the facade, every sign of the tenant, and positional sound. */
export function shopAt(inst: LayoutInstance, slot: number) {
  const owner = inst.shops?.[slot];
  const profile = owner && byOwner.get(owner);
  if (!profile) return null;
  const rng = mulberry32((inst.seed ?? 0) ^ Math.imul(slot + 1, 0x51a7e5));
  const [first, last] = profile.hours;
  const closes = Math.min(101, first + Math.floor(rng() * (last - first + 1)));
  const cards = variants.get(profile.room)!;
  const card = cards[Math.floor(rng() * cards.length)];
  return { owner, card, closes, sound: profile.sound };
}

/** One float per unit. Zero ends the list, -1 reserves a lobby. See surface-walls.ts. */
export function shopCodes(inst: LayoutInstance) {
  if (!inst.shops?.length) return null;
  if (inst.shops.length > 4) throw new Error('A street face supports at most four shop units');
  const codes = new Float32Array(4);
  inst.shops.forEach((_, i) => {
    const shop = shopAt(inst, i);
    codes[i] = shop ? 16 * shop.closes + shop.card + 1 : -1;
  });
  return codes;
}

/** Door centres in world space, including tenants whose signs were culled. */
export function shopVenues(buildings: LayoutInstance[]) {
  const venues: { x: number; z: number; kind: Venue; closes: number }[] = [];
  for (const b of buildings) {
    if (!b.fp || !b.shops?.length) continue;
    const [halfWidth, depth] = b.fp;
    const c = Math.cos(b.rotationY), s = Math.sin(b.rotationY);
    for (let i = 0; i < b.shops.length; i++) {
      const shop = shopAt(b, i);
      if (!shop?.sound) continue;
      const along = ((2 * i + 1) / b.shops.length - 1) * halfWidth;
      venues.push({
        x: b.position[0] + c * along + s * depth,
        z: b.position[2] - s * along + c * depth,
        kind: shop.sound, closes: shop.closes,
      });
    }
  }
  return venues;
}
