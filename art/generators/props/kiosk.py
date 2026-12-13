"""Street kiosk (newsstand / snack stall): a small box whose front (-Y, faces the road) is
a lit counter opening, a canopy with a lit soffit, stacked crates beside it and a sign
board on the roof. Facade-shaded, so kiosks join the buildings' batched draw."""
from lib.mesh import MeshBuilder
from lib.surface import facade_uv, fixture, plan_uv, surf
from lib.transforms import facade_xf
from vehicles.car import CAR_PAINTS


def _counter(mb, ctx, W, D, H, shell, steel):
    """One serving hatch. All depths measured inward from the street face."""
    xf = facade_xf(0, W, D)
    wall = ctx.p("wall", 0.12)
    z = ctx.p("counter_height", 1.16)
    head = H - 0.35
    w = W / 2 - wall
    back = D - wall
    ledge = ctx.p("counter_depth", 0.38)
    rows = ctx.p("shelf_rows", 3)
    count = ctx.p("stock_per_row", 7)
    if w < 0.4 or ledge < 0.21 or back <= ledge + 0.27 or head <= z + 0.23 or rows < 1 or count < 1:
        raise ValueError("Kiosk dimensions leave no room for the serving hatch")

    def box(x0, x1, y0, y1, z0, z1, surface, skip=(), **faces):
        mb.box(x0, x1, y0, y1, z0, z1, surface[0], xf, skip, surface[1], plan_uv, faces=faces)

    # The existing lit interior finish packs the palette slot and light level in tint.
    def lit(slot, level):
        return surf(ctx, "metal", 0.1, (slot + level) / 4)

    lining = lit(0, ctx.p("lining_glow", 0.1))
    paper = lit(0, ctx.p("label_glow", 0.38))
    wood = lit(3, ctx.p("counter_glow", 0.48))
    tube = fixture(ctx, ctx.p("tube", "white"), strip=True)
    # Back, side panels and header enclose the opening even at oblique angles.
    box(-W / 2, W / 2, back, D, 0, H, shell, ("bottom",), front=lining)
    for x0, x1, inner in [(-W / 2, -w, "right"), (w, W / 2, "left")]:
        box(x0, x1, 0, back, 0, H, shell, ("bottom", "back"), **{inner: wood})
    ends = ("left", "right", "back")
    box(-w, w, 0, back, head, H, shell, ends, bottom=lining)
    box(-w, w, 0, ledge, 0, z - 0.06, shell, ("left", "right", "top", "bottom"))
    box(-w, w, 0, ledge, z - 0.06, z, wood, ("left", "right", "bottom"), front=steel)
    # A small till with a customer-facing display leaves the centre open.
    x = -w * 0.83
    box(x, x + 0.32, 0.08, ledge, z, z + 0.13, steel, ("bottom",))
    box(x + 0.06, x + 0.26, 0.13, 0.21, z + 0.13, z + 0.23, steel, ("bottom",), front=tube)

    # Shallow racks at the back leave standing space between stock and counter.
    pitch = (head - z) / rows
    spacing = (2 * w - 0.08) / count
    paints = [surf(ctx, "metal", 0.3, (CAR_PAINTS.index(name) + 0.5) / len(CAR_PAINTS))
              for name in ctx.p("packs", ["car_red", "car_yellow", "paint_mint", "paint_blue"])]
    for row in range(rows):
        base = z + row * pitch
        box(-w, w, back - 0.24, back, base, base + 0.04, steel, ends, front=wood)
        for i in range(count):
            left = -w + 0.04 + spacing * i
            right = left + spacing * ctx.rng.uniform(0.7, 0.95)
            top = base + pitch * ctx.rng.uniform(0.62, 0.91)
            pack = ctx.rng.choice(paints + [wood])
            front = back - 0.19
            box(left, right, front, back, base + 0.04, top, pack, ("bottom", "back", "front"))
            # A paper band replaces part of the face so it cannot flicker over the carton.
            band = base + 0.04 + (top - base - 0.04) * ctx.rng.uniform(0.25, 0.6)
            end = band + (top - base - 0.04) * 0.24
            for lo, hi, (mat, surface) in ((base + 0.04, band, pack), (band, end, paper), (end, top, pack)):
                mb.quad([(left, front, lo), (right, front, lo), (right, front, hi), (left, front, hi)],
                        mat, xf, surface, plan_uv)
    box(-w, w, back - 0.27, back - 0.22, head - 0.035, head, tube, ("top", "left", "right"))


def generate(ctx):
    rng = ctx.rng
    W, D, H = ctx.p("width", 2.4), ctx.p("depth", 1.5), ctx.p("height", 2.6)
    tint = ctx.p("tint", 0.4)
    mb = MeshBuilder(ctx.name)
    bm, bs = surf(ctx, "trim", 0.0, tint)
    sm, ss = surf(ctx, "soffit", 0.0, 0.0)
    mm, ms = surf(ctx, "metal", 0.0, 0.3)
    # Canopy over the counter.
    xf = facade_xf(0, W, D)
    cd = ctx.p("canopy", 0.9)
    mb.box(-W / 2 - 0.1, W / 2 + 0.1, -cd, 0.0, H - 0.35, H - 0.2, mm, xf, ("back",), ms, facade_uv(W, 0.0),
           faces={"bottom": (sm, ss)})
    # Sign board on the roof and a few crates at one side.
    mb.box(-W / 2 + 0.1, W / 2 - 0.1, -D / 2 + 0.2, -D / 2 + 0.3, H, H + 0.6, bm, None, ("bottom",), bs, plan_uv)
    side = rng.choice((-1, 1))
    for k in range(rng.randint(1, 3)):
        cx = side * (W / 2 + 0.35)
        mb.box(cx - 0.3, cx + 0.3, -D / 2 + 0.1, -D / 2 + 0.6, k * 0.35, k * 0.35 + 0.33, mm, None, ("bottom",), ms, plan_uv)
    # Keep stock variation after crate placement so the existing street silhouette stays fixed.
    _counter(mb, ctx, W, D, H, (bm, bs), (mm, ms))
    mb.finish()
    ctx.meta.update(footprint=[W + 1.3, D], height=H + 0.6, shader="facade", family="prop")
