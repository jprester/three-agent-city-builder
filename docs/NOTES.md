# Notes

Per-phase visual critiques (see docs/PLAN.md, section 1). Newest phase at the bottom.

## Phase 0 — Verify and adapt the template

Shots: `build/shots/district_a/` at `t=12`, 1280×720, SwiftShader. Layout is still the
template's `district_a` (5×5 grid, 3 tower variants); `city` arrives in phase 1.
Viewpoints are framed for `district_a`; the `fly-*` shots use fallback cameras
because no layout has a flythrough spline yet.

### Round 1 critique

- **Every emissive clips to near-white.** Windows are `tungsten`, `sign_amber`,
  `sign_cyan` and `sign_red` at emission strength 4, storefront strips at 6. After ACES
  they all land on the same cream white, so the new palette cannot be judged at all:
  tungsten, amber and cyan windows are indistinguishable in `canyon` and `rooftops`.
  The storefront strips read as fluorescent tubes rather than signs. Fix now: lower the
  strengths in the sample defs so hue survives tone mapping (bloom comes in phase 3).
- **The ground plane's edge is visible.** In `aerial` and `fly-75` the 3×-layout-sized plane
  shows as a lit diamond floating in the sky: fog (`haze`) is brighter than `sky`, so
  distant ground turns lighter than the background and its edge draws a hard line.
  It reads as a tech demo. Fix now: make the plane extend past the camera's far plane.
- **Facades are silhouettes.** Concrete is never visible; buildings are black cut-outs
  with lit rectangles. The hemisphere and moon lights are tinted blue-grey (`0x3a4a66`,
  `0x8fa6d8` literals), which contradicts the sodium/tungsten palette and does nothing at
  this exposure anyway. No depth layering from near to far except for fog on the ground.
  Phase 3 (sky, fog, post) and phase 2 (facade material).
- **Perfect grid, three buildings.** `aerial`, `fly-50`, `fly-75` and `horizon` show the same three
  towers repeated on a 5×5 grid with identical street widths. Windows align perfectly on
  every floor. Nothing about this is Mong Kok. Phase 1 (irregular layout) and phase 2
  (families and variants).
- **The bottom half of every street shot is void.** `canyon`, `storefront` and `fly-0`: the
  road is `road_wet` with no light on it, the sidewalk slabs are invisible, nothing
  reflects. The hero shot is currently the weakest in the set. Phase 4 (wet streets,
  lamp pools) and phase 5 (signs).
- **Legacy neon windows.** `sign_red` (remapped from `neon_magenta`) now shows up as salmon
  *window* light in `fly-25` and `rooftops`. Sign colors should never be interior light.
  Moot once phase 2 retires the sample towers; not worth a def change now.
- **No culling.** Triangles are ~348k in every shot, including `storefront`, which sees a
  fraction of the city. InstancedMesh bounds cover the whole layout, so nothing is ever culled.
  Budgets hold (≤46 calls, 2 programs), but this is the input to the phase 2
  BatchedMesh vs chunked-InstancedMesh decision.
- **Shimmer**: not judgeable yet; windows are modeled quads, and aerial is too dim to show
  moiré. Recheck once the shaded facade lands.

### Round 2 (after fixes)

- Emission 1.5 (windows) / 2.5 (signs) in the three sample defs: hues now separate:
  tungsten cream, amber, cyan and red are distinguishable in `canyon`, `rooftops` and `fly-75`.
  Tungsten still reads pale cream rather than warm; exposure and tone mapping are phase 3's
  job, not a def tweak.
- Ground plane is now 5 km, past the far plane: no diamond edge in `aerial`/`fly-75`;
  the horizon reads as a haze line in `horizon` and `rooftops`.
- `aerial` is now a small, murky city in a field of brown haze: the city is only 232 m across
  and the fog-lit ground fills the frame. The framing is right for the phase 1 city; the
  haze/ground brightness relationship is for phase 3.
- Remaining for later phases (unchanged): silhouette facades, blue-tinted template lights,
  grid regularity, empty street level, no culling. `canyon` is still the weakest shot and
  should become the strongest by phase 5.

## Phase 1 — Layout

Plan view: `node tools/debug/plan.mjs` → `build/debug/city-plan.png` (roads, districts,
footprints shaded by height, fronts, lamps, flythrough). Placeholder buildings are still
the template towers.

### Round 1 critique (plan view)
- Road net looked like shattered glass: every cut took a random angle, so blocks were
  triangles and long diagonals. Irregular, but not a city anyone lives in. Fixed: cuts follow
  a per-district grid angle (core 8°, towers 30°, industrial −6°) with a few degrees of jitter,
  and only the first arterial may run diagonally.
- Too many arterials (26 m roads everywhere). Fixed: arterial superblocks 90k → 150k m².
- The hero street ran along the port edge, half in the industrial district. Fixed: the hero
  superblock is weighted by the fraction of its area that is old core.

### Round 2 critique (shots)
- `canyon` already has the right bones: a ~600 m straight street, walls on both sides, the
  tower cluster closing the far end of the view. It is still black-on-black with the
  placeholders' red sign strips as the only accent.
- `aerial` was drowned in fog (density 0.0022 was tuned for the 232 m template grid); halved
  to 0.0011 until phase 2's height fog. Now the tower cluster, core grid, arterials and the
  sparse industrial edge all read. Still: a hard horizon band where fog-lit ground meets the
  darker sky, and the core looks like dotted boxes with courtyards — blocks are only
  perimeter-built, because the placeholders are 10–14 m deep. Phase 2 slabs should be
  deeper and the interior fill denser.
- `fly-25`/`fly-50` looked away from the city along the path tangent. Fixed: the flythrough
  carries a look-at track (one target per control point).
- The flythrough climbs almost vertically at the canyon's end, because the hero street ends
  at the tower cluster (the clearance rule lifts it to ~420 m). Phase 5 should thread it
  between the towers instead of over them.
- **Budget miss:** ~4.1M triangles in every view (budget 3M), all from 1,500 placeholder
  towers with modeled windows and no culling. Phase 2 replaces them (shaded windows) and
  adds BatchedMesh culling; re-check there.

## Phase 2 — Canyon slice

Families (`node tools/debug/sheet.mjs 'buildings/*'`): 8 old slabs, 4 mid-rise/industrial,
4 setback towers, plus a street lamp. All facade-shaded, 130–1,330 triangles each.

### Round 1 — first facade-shader shots
- Walls glowed orange-brown: hemisphere light 0.9 plus lamp spill; the night was a dusk.
  Ambient cut to 0.3, spill reduced.
- Storefront interiors were blocky noise (JPEG-artifact look); canopy soffits were grey
  slabs with harsh tubes. Rewritten: racks, counter band, strip light, colored goods; tubes
  dimmer and broken into fittings.
- Towers read as beige zebra stripes: curtain walls borrowed the concrete base, and whole
  floors switched off together.

### Round 2
- Facades still glowed beige: my anti-aliasing faded windows to a per-cell average while a
  cell was still ~16 px wide, lighting whole cells as blocks. Thresholds now keep windows
  sharp down to ~2 px, then fade per cell, per floor (rows survive as bands on towers), then
  per facade.
- Towers now 30% of the residential lit ratio with floors on/off in runs: `fly-50` finally
  reads as office towers at 2 a.m.
- Far ground hazed out fully with a thin uniform fog floor; horizon still shows a darker
  ground/brighter sky band from above (realistic, keep).

### Round 3 — reflections and signs
- First reflection was a flooded canal: sideways noise wobble reads as water. Now mostly
  vertical jitter and smear, grainy dull film, clean only in puddles.
- Signs were pale pink/white (tube cores too hot for AgX) and timid (1–3 m blades). Now
  saturated cores, blades up to 3.2 m and "arms" up to 7.5 m over the street, 2–5 per hero
  building. Backlit boxes were blank white boards: now colored faces with light characters,
  or pale faces with saturated characters. Cyan halved.
- Bugs found and fixed: sky black from above (dome matrix lagged after the reflection pass
  moved it); mottled ground from sub-pixel puddle noise (now fades to its mean).

### Where it stands (checkpoint 1)
- `canyon` is the strongest shot: stacked signs from both sides, red neon, shopfronts,
  sodium lamps, streaks in the wet asphalt, towers closing the vista. `storefront` and
  `fly-0` share its read.
- Remaining weaknesses, harshly:
  - Walls are still one flat brown-grey plane between windows. No stains, no tiles, no
    per-floor variation beyond grime noise. Concrete reads as cardboard up close.
  - Windows are all the same size and position per cell; no mullions, no curtains' color, no
    visible interiors. The slab fronts look stamped.
  - Signs have no brackets or frames (boxes float a few cm off the wall), no light spill
    onto the facades or the street next to them, and the reflection of a sign is the only
    color on the ground.
  - Street level is empty: no props, no haze, no rain, no traffic. The road between the
    lamps is black.
  - Tower crowns (the lit fixture band) are too bright and too uniform: every tower wears
    the same white ring (`fly-25`).
  - `aerial`: towers still slightly beige when windows average out; the core reads well.
  - Shimmer cannot be judged from static SwiftShader stills; the facade shader fades
    detail by pixel footprint, but it needs a look in motion (`npm run dev`, orbit).
  - Flythrough climbs vertically at the canyon's end; masts pass close to the camera
    (`fly-25`). Phase 5.

## Human review — checkpoint 1 (given in chat, 2026-09-25)
- All looks great, especially ground level: wet roads and storefronts "look incredible".
- Biggest weakness: buildings. They lack proper materials, are totally flat, and windows
  don't read as emissive/real windows.
- Towers look uniform: every one has the same ring on top.
- Priority: better building materials/textures and more variety.

## Building pass (after checkpoint 1, before phase 3)

Addresses the checkpoint 1 review: flat buildings, windows not reading as lit windows,
identical towers.

### What changed
- Towers and mid-rise office bodies: photographic facades from the human's High-Rise Atlas v1
  bundles (21 facades), mapped at real floor height, offset per building by whole bays and
  floors, with emissive interiors, normals and sky reflection in the glass. Eight tower
  variants with six crown types; only two keep a lit band.
- Residential/office windows: interior-mapped rooms (tinted walls, furniture, ceiling lamp,
  parallax), frames with mullion and transom, recess shadow, blinds and curtains.
- Walls: image materials (mosaic tile, concretes, panels, ribbed metal, slate) with
  luminance relief, faded paint on ~45% of old slabs (new palette names), floor bands,
  pilasters, grime streaks.
- Sign light: a colored top-down sign map lights facades up to sign height and the wet
  ground below. This is what finally makes the wall materials visible at night.
- Slabs: floor ledges, bay-window runs, stepped tops; 12 slab variants (was 8).
- New viewpoint `facade`: close detail of a hero-street slab.

### Critique rounds
1. Materials were invisible: nothing lit the walls. Sign spill fixed it, then overdid it
   (walls near signs read like dusk); spill cut to ~40% and fades above ~14 m.
2. Photographic albedo is daylight-bright; walls scaled down so they only show where light
   reaches them.
3. Moiré from cage bars, blinds and curtain folds at mid distance; each now fades to its
   average coverage before aliasing.

### Remaining (harsh)
- Rooms behind lit windows are still a bit bright and similar; no people, no clutter.
- Paint and tile are chosen per building but uniform over the whole building; real slabs
  have patched, repainted, differently tiled floors.
- Towers repeat a facade texture on all four sides; corners don't wrap.
- `rooftops` is very dark: roofs get almost no light; rooftop clutter barely reads.
- The Osaka bundle uses its emissive B map (A is a truncated PNG in the source folder).

## City look pass (human references, 2026-09-25)

The human found the city still lacking in building variety and materials and supplied three
references (`art/style/references/`). Comparing them with our shots, the gap was mostly
composition, not texture: they are dense to the horizon, towers are slender and everywhere,
a few towers carry thin LED lines or big screens, every roof has red aviation lights, and a
cool blue/teal atmosphere sits against warm windows.

### Changes
- Towers in the old core too (37), slender (0.65–0.85 footprint scale, 90–230 m); tower
  district taller (180–420 m) and denser; four new slender tower variants (12 total).
- Far field: ~1,400 buildings on a jittered grid out to 2.6 km around the city, thinning
  with distance, with seven dense tower clusters. Depth to the horizon.
- Tower accents: LED corner strips / face stripes on a few variants (soft), video screens on
  three variants (procedural animated content), red aviation lights on every tower and every
  slab of 18+ floors. Named fixture colors (sodium, white, cyan, blue, red).
- Palette: `sky` #140F16 → #0A0E18, `haze` #2A1E24 → #1B2431. The sky's horizon now equals
  the fog color, so the fogged ground meets it without a line.

### Critique rounds
1. Every tower wore bright dashed LED lines; accents cut to four variants and made soft.
2. Screens blew out to beige; dimmed and squared for saturation, still too pale.
3. Brown/orange horizon band (sodium cloud glow) against blue fog; sky horizon now = fog.
4. White strips still burned like point lamps (color code shared); strips now flagged
   explicitly.

### Remaining (harsh)
- Screens are pale beige panels, not the vivid images of the references.
- Far field has no streets or ground light; from above it is towers on dark ground.
- Tower facades from the atlases are the only tower windows; up close some repeat per side.
- Budget: up to 1.83M triangles in `aerial` (limit 3M); fine, but phase 6 LODs for the far
  field would claw back a lot.

### Human review of the city look pass (chat, 2026-09-25)
- The far field and scattered core towers made the city spread out and lose cohesion. Keep
  the original structure; add variety among the mid-rise buildings instead.

### Response: mid-rise variety
- Removed the far field and the core towers. Kept: tower variants/crowns, LED accents,
  aviation lights, screens, cool atmosphere.
- New families: walk-up tenements (verandas open or enclosed per floor), multi-storey car
  parks (spandrel bands, lit decks), housing estates (podium + 2–3 residential towers);
  mid-rise gains vertical fins and wedding-cake setbacks. 11 new variants (42 assets).
- City mix now: 505 slabs, 412 walk-ups, 188 mid-rises, 64 towers, 23 car parks, 8 estates.
  From above the core has a varied height profile instead of uniform slab tops.
- Remaining: walk-up verandas read mostly as enclosed boxes from afar; estates are rare
  (big footprint, few blocks fit); car parks only show up in the industrial strip.

## Lighting and atmosphere pass (human request, 2026-09-25)

The human compared a screenshot with an AI-generated "high quality" version of the same
view. Main gaps: our buildings were black silhouettes (theirs are lit by windows, streets
and sky), our windows were small pale dots (theirs glow warm with halos), and our air was
one flat darkness (theirs has depth and glowing street canyons). Purple look explicitly not
wanted; we keep our palette. New viewpoint `skyline` matches the screenshot's framing.

### Step 1 — facade lighting (facade shader, no extra draw calls)
- Window spill: light from each lit window falls on the wall around it (0.22 m falloff);
  tower atlases spill via a blurred emissive sample.
- Windows warmer (62% tungsten, 18% sodium-warm, 14% fluorescent, 6% TV) and brighter.
- Canyon glow: blurred lamp and sign maps light facades from below, fading over ~20 m.
- Sky rim on grazing faces; cool city bounce fill so walls never go fully black.

### Step 2 — atmosphere
- `CityHazeEffect` (src/scene/haze.ts): per-pixel ray march (18 steps) through the height
  fog, scattering light read from the lamp and sign maps. Streets glow up into the haze,
  the city gets a glow dome, distance gets aerial perspective. One extra pass (31 calls).
- Cloud deck lit from below (cool fill, a little sodium low down).

### Critique rounds
1. Spill filled whole cells (glowing squares) and walls read like dusk; tightened.
2. Bounce fill too weak to register; raised. Then too warm (everything brown); made cool.
3. Haze tinted the whole sky brown and milked out the canyon; wide glow lowered and halved,
   street-level haze cut to a third.

### Remaining (harsh)
- Canyon walls are still evenly brown-lit end to end; real streets have pools and shadow.
- Rooflines are still clean boxes (step 3: tanks on stands, antennas, cranes, skybridges).
- Screens still pale; no mid-height vertical signs (step 4).

### Human review: window spill (chat, 2026-09-25)
- Window light spread "in a weird discrete way" around each window. Cause: the glow was cut
  at the cell border and its falloff followed the window rectangle, so each lit window wore
  a square frame of light. Fix: faint elliptical glow summed over the 3×3 neighboring
  windows (seamless), and most of the light moved to the lit reveal (recess) right around
  the opening, which is where real window light lands.

## Step 3 — rooftop silhouettes and bridges (2026-09-25)

- Rooftops: cylindrical water tanks on braced steel stands with conical lids, antenna
  clusters (2–4 masts, crossarms, dishes, red lights), pipe railings on parapets (80% of
  walk-ups, 50% elsewhere), denser clutter grid on small tenement roofs, tower cranes on
  three tower variants. `skyline`, `rooftops` and `horizon` now have busy rooflines against
  the sky like the reference.
- Bridges (layout): 7 skybridges between nearby towers (20–50% up the shorter one) and 16
  footbridges over core streets between facing shopfronts at 6.5–9 m, two on the hero
  street. Glazed office windows on the sides, fluorescent-lit undersides. The camera in
  `fly-0` passes right under one. Signs are now placed after bridges and avoid them.
- Bugs found: bridge code compared the hero road by `.road` (output field) instead of `.id`
  inside the generator, so the hero street was never prioritised; fixed. The flythrough
  clearance rejected every canyon footbridge; the camera may now pass under a bridge with
  2.5 m headroom (test enforces it).
- Cost: triangles rose to 2.12M in `aerial` (budget 3M; the reflection pass doubles
  everything). Phase 6 LODs for rooftop detail would recover most of it.
- Remaining: skybridges are thin and hard to spot from most views; cranes are stretched with
  their tower's vertical scale; lamp heads sit just below the hero footbridges in `fly-0`.

## Window realism — first pass (2026-09-25)

- Procedural windows: 85% subtly varied warm white, 13% neutral white, 2% desaturated TV light. Removed the orange-sodium room category; sodium still belongs to street lights.
- Brightness now favours dim interiors, with occasional bright rooms. Darker furniture/floors, brighter ceiling illumination, offset lamps and neutral curtains help break up flat panes. Blinds now descend from the top. Room and wall-spill flicker share the same function. Distant emission averages were reduced to match.
- Comparison against roofs-bridges/facade.png: fewer blue/orange panels, stronger blind/furniture contrast, calmer residential facades. Skyline/rooftops retain warm windows against cool air. Canyon/storefront still have overly even brown wall lighting and flat storefronts.
- Existing speckled window artifacts are present in both the previous milestone and new facade shot; this pass does not resolve those. Distant aerial windows still become cell-shaped patches; filtering/geometry artifacts need a separate investigation. Towers retain their photographic emission maps.
- This is the proposed isolated colour/brightness/interior pass, not an occupancy, tower, postprocessing or lighting redesign. No Blender assets changed.
- Verification: npm run check passed; all 27 unit tests passed. All 11 current viewpoints rendered and were inspected; scene counts stay within budgets (33 calls, at most 2,123,128 triangles, 16 programs). Screenshot assertions fail solely because all 11 approved baselines are missing; none were created or approved. Key review shots saved in docs/progress/window-realism/. Still-image checks do not establish shimmer or GPU frame rate.

## Window artifact cleanup (2026-09-26)

- Diagnosis: the existing per-instance random seed was a smooth varying. Interpolation roundoff changed hashes inside a single window, producing speckled occupancy/colour/furniture. Flat seed and surface-data varyings removed the speckles in a targeted facade render; this was not a geometry rebuild or a depth-bias workaround.
- Distant square patches came from replacing each window with its cell-average colour while the cell was still several pixels wide. New filtering integrates the actual opening coverage from a 3x3 neighborhood across cell boundaries, including frame transmission. Interior detail fades before the aperture does; cells smaller than a pixel then converge to the facade mean.
- Visual critique: close facade windows now have clean rooms and blinds. Aerial windows read as fine light points rather than broad squares. The skyline composition and warm palette survive. Remaining: signage still has its own speckled/broken-tube appearance, storefronts are flat, and tower texture repetition remains; these are outside the requested window fix.
- Browser check: inspected the facade and aerial views, then two small orbit displacements in the aerial view. No return of cell patches or per-window speckles in sampled frames; this is a limited motion check, not proof of zero temporal aliasing or a 60-fps benchmark. No shader errors reported by the browser.
- Shader-only change: no generated geometry changed, so no Blender rebuild/previews needed.
- Verification: npm run check and 27 unit tests pass. All 11 viewpoint renders inspected; scene budgets pass (33 draw calls, 2,123,128 maximum triangles, 16 programs). Screenshot assertions fail only for the 11 missing approved baselines; no baselines approved. Key renders saved in docs/progress/window-cleanup/.

## Review of the Codex window passes (2026-09-26)
- Verified the two Codex passes (commit 5086319): flat varyings for seed/surface data remove
  per-pixel window speckle at the source; window LOD by analytic opening coverage removes the
  distant glowing squares; shared window color/intensity keeps rooms and spill consistent.
  check, 27 tests and all 11 shots pass; budgets unchanged. `facade`, `aerial`, `skyline`
  inspected: calmer warm-white windows, clean blinds, fine light points from above.
  Normalized the two free-form DECISIONS entries to the one-line format.

## Step 4 — color climbing the facades (2026-09-26)
- Tall signs in the layout: vertical panels on tower shafts (on the actual set-back tier wall;
  towers now publish `tiers` meta), tall blades 10–24 m on old slabs over 40 m, denser on
  the hero street. ~25 tower panels, ~150 tall blades; one sign draw call as before.
- Screens: an atlas of 32 invented posters drawn at startup (stylised silhouette, product,
  rings, giant pseudo-CJK character, stroke-glyph text; no real people or brands), cycled
  every ~7 s with a cross-fade and slow push-in. Replaces the pale procedural gradient.
- Tests: tall tower panels must sit on the tier wall they overlap (30 tests).
- Critique: screens now read as posters; amber schemes are still a bit washed. Tower
  panels are visible in `skyline`/`rooftops` but still sparse compared with the reference;
  kept deliberately as accents (style bible). Screens could use real artwork: the atlas
  slots are a fixed 8×4 grid, so human-made images can replace the drawn ones later.

## Reference-driven visual upgrade — 2026-09-26

- Benchmark review: slab_a's physical reveals and open rails are legible at the close architecture camera; tower_a's ribs and louvred belts break its flat silhouette. Extended to slabs b/d and towers c/g/i/k. Reviewed front34, back34 and top for all 24 rebuilt family variants (72 preview images, contact sheets saved). The blank Blender wall faces are runtime-shader carriers, not missing exported textures.
- Materials: cool directional fill and one shared city reflection capture reveal planes that were previously black. Reduced the blanket wall emission to keep the practical lights useful. Sill staining is now localized; glass has subtle pane roughness variation. The captured environment is only a shared approximation and cannot give accurate reflections at every building.
- Street review: storefronts now contain mapped room depth and mullions. Reduced watery reflection wobble. Most foreground walls still lack contact shadows, and the repeated AC boxes remain crude at eye level; the added detail helps but is not equivalent to the concept art's bespoke foreground assets.
- Signs: fixed flat per-instance data and decoded stroke IDs before filtering. Distant broken strokes average out rather than becoming noise. Existing poster atlas is preserved; its graphic designs still look less convincing than authored advertising artwork.
- Atmosphere: sky clouds use angular 3D noise rather than a horizon-projected deck; cool upper city scattering separates the warm streets. Low haze pockets and sparse opposing head/taillight streams move on the shared clock. Traffic is a distant light cue, not modeled vehicles or a junction simulation.
- Composition: existing comparison cameras remain fixed. Added skyline-wide, architecture and tower-detail. The compact city's exposed outer edge and abrupt tower-district boundary remain obvious from aerial; deliberately did not revive the previously rejected scattered far field. More detail alone cannot solve that composition constraint.
- Final regression investigation (2026-09-27): fly-0 initially rendered entirely black although its geometry counts passed. Reading the HDR scene buffer found exactly two NaN pixels; guarding parallel room-ray division reduced that to zero. Bloom had spread the invalid pixels across the frame. The visual harness now rejects blank images and pauses the completed frame during software screenshot capture to avoid capture stalls.
- Final validation: inspected all 14 scene views and saved the final contact sheet and full renders. Maximum 2,806,840 triangles / 37 calls / 20 programs; 32 unit tests, typecheck, asset budgets and production build pass. All 14 visual comparisons fail only for missing approved baselines. No baselines approved; hardware FPS not measured. The brighter surfaces reveal repeated wall textures and simple interiors, so this is an incremental realism pass rather than concept-art parity.

## Window opening patterns (human review, 2026-09-27)

- Problem: some residential sides had randomly scattered windows. Window faces carried a
  fill probability (slab sides 0.18, walk-up sides 0.08) and the shader hashed every cell,
  so openings appeared at arbitrary places.
- Fix: window faces now carry a deterministic opening pattern (lib/surface.py window_code):
  grid, blank (party wall), alternate columns, stair (one column), stair2 (two columns),
  ends (corner rooms). Openings are whole columns, identical on every floor. One shader
  function (openCol/openFrac) drives glass, neighboring spill and distant LOD, so removed
  windows neither glow nor reappear at distance. Randomness now only drives lighting,
  blinds and interiors.
- Assigned per variant in defs (side_pattern, side_pattern_left, back_pattern,
  front_pattern, mall_pattern): slabs mix stair/stair2/ends/blank/grid/alternate sides,
  walk-ups default to blank party walls (b/d have a stair column), estates grid or
  alternate, mid-rise mall floors grid front with blank sides, industrial blocks alternate.
- Verified: pattern codes decoded from every GLB (all valid); `rooftops`/`skyline` close-ups
  show blank party walls and continuous stair columns; `aerial`/`fly-75`/`horizon` show no
  stray distant glow. Budgets unchanged (37 calls, 2.81M max triangles).
- Remaining: wide office faces (>6 cells) can only use grid/alternate/blank; column masks
  address columns 0–5.

## LOD pass and darker night (2026-09-27)

- Pipeline: a def's `lods: [{ distance, ...params }]` builds extra assets `<id>.lod<n>` from
  the same generator with `lod: n`. Generators drop fine detail at lod ≥ 1 (recessed reveals,
  balcony rails, pipes, side AC units, antenna crossarms/dishes, tank bracing, roof railings,
  veranda laundry poles, estate AC units) but keep every random draw, so windows, balconies
  and clutter do not move when a building switches. Full-detail GLBs are byte-identical to
  before; the layout is identical and never places LOD assets (test).
- Runtime: the facade BatchedMesh holds both geometries and swaps per instance
  (`setGeometryIdAt`) at 160 m; the reflection pass switches at a quarter of that distance.
- Result (same 37 draw calls): aerial 2.81M → 1.60M triangles, canyon 2.12M → 1.25M,
  storefront 2.30M → 1.35M. LOD variants are ~23–60% of full triangles (slab_b 5,396 → 1,452).
- Night mood: sky directional light 0.38 → 0.27, hemisphere 0.16 → 0.11, city reflection
  capture 0.65 → 0.45 (~30% down). Facades still read in `skyline`; less moonlit-dusk.
- Remaining: towers have no LOD yet (ribs are cheap); switching can pop slightly at 160 m on
  the detailed slabs when flying (reveals are sub-pixel there, AC units are not).

## Phase 3 — Widen (completed 2026-09-27)

Most of phase 3 landed during the building/look passes after checkpoint 1 (rooftop clutter,
facade AC units, tall signs, sign light spill, street haze, tower crowns, facade detail,
bridges, LOD). This last stretch adds:
- Street props (props/kiosk, guardrail, street_box: cabinet/bin/vent/bollard): 1,176 placed
  on sidewalks by the layout (own random stream, so no existing sign/bridge moved; layout
  diff was insertions only). Guardrails on curbs near junctions, kiosks on wide sidewalks
  with ≥1.4 m to walk past, small items every ~16 m. All facade-shaded, in the one batch.
  Test: props on sidewalks, off roads, clear of buildings, lamps and each other (3 seeds).
- Sign brackets: every projecting blade gets a hanger arm from the wall along its top and a
  bottom stub (one instanced draw). Signs no longer float.
- Skyline ring: deliberately not built (see DECISIONS).

### Critique (harsh)
- `canyon` is the strongest shot, as phase 3 requires: stacked signs, wet reflections,
  footbridge, traffic lights, towers closing the vista. Still weak: canyon walls are
  evenly brown-lit end to end; no pools of shadow between lamps.
- Street level reads as furnished now, but props are small against 3.5–4.5 m sidewalks;
  no people (out of scope), no parked vehicles, no steam. Bins read as plain blocks up close
  (`storefront`).
- Guardrails only show near junctions, so the hero view barely has them.
- `horizon`/`skyline-wide`/`aerial`: clear depth layering (dark near slabs, lit mid core,
  tower cluster, cloud deck). The city's outer edge is still abrupt from `aerial`.
- Budgets: 39 draw calls, 1.80M max triangles, but **22 of 25 shader programs**. New
  material types are now the scarce resource; motion (rain, vehicles) should reuse
  materials where possible.

### Human review: car parks looked like dead black slabs (2026-09-27)
- Intended (car parks have no windows), but wrong: the recessed deck wall was dark metal
  and the lit ceiling tubes sat on the deck underside, visible only from below. From level
  or above a car park read as black stripes.
- Fix: new "deck" surface type for the recessed wall: fluorescent ceiling tubes, light
  falling down the wall, columns every 5.4 m, parked cars in 2.6 m bays (body + cabin,
  vans taller, varied paint, occasional taillight), averaged to a lit band at distance.
  `docs/progress/phase-3/carpark-deck.png`.

## Phase 4 — Motion (2026-09-27)

- Vehicles: Blender assets (vehicles/car, flyer; 4 car and 2 flyer variants) living in the
  facade BatchedMesh as dynamic instances moved each frame, so no extra draw calls or shader
  programs. 666 cars on 100 lanes (headway 24/30/34 m on arterial/hero/secondary, scaled by
  quality), 12 flyers on three loops at 95/150/230 m.
- Lanes are now layout data (`traffic`, `skyLanes`) instead of runtime-only; sky loops are
  pushed outward around towers (push widened over neighbors so the curve between samples
  stays clear). Test: flyers clear every building and skybridge (3 seeds).
- Rain: camera-relative box of 12k streaks (quality-scaled), lit by the lamp and sign maps
  (orange near lamps), faded near the lens and at the volume edge, excluded from the
  reflection pass; `?rain=0` disables it. Puddles get rain ripples (fade before aliasing).
- Flicker: TV windows, sign flicker and broken tubes already ran on the shared clock.
- Determinism: shot test renders `fly-0` twice at t=12 and requires identical pixels (passes).
- Budgets: 36 draw calls (down 3: old light-box traffic removed), 1.89M max triangles,
  22 programs.

### Critique rounds
1. Car bodies used the wall surface (tiled concrete cars) and the taxi used shopfronts;
   bodies are dark metal, taxis get a lit roof sign.
2. Flyers were dark silhouettes: thruster glow only faced down and side lights were soft
   strips. Now bright cabin strips, nose light, full-width tail bar; they read at 300+ m.
3. A raindrop right at the lens drew a long bright line in `aerial`; near fade 2–5 m.
4. Inner sky loop climbed to 390 m over the tower cluster; re-centred over the old core.

### Remaining (harsh)
- Cars are boxy and all move at walking-car speeds (5–9 m/s); no turning at junctions,
  they fade out at lane ends. From above the streams read well; up close they are simple.
- No steam at street level yet.
- Flyers do not bank; they yaw along the loop.

## Signs and ads from human artwork (2026-09-27)
- 15 vertical + 10 horizontal neon photos, 18 portrait and 14 landscape posters/ads packed
  into atlases. ~60% of street signs and ~85% of tower signs now use them; the rest stay
  stroke-drawn (they alone can have individual broken/flickering tubes).
- New placements: 36 tower brand signs (crown wordmark, sometimes a matching stacked logo),
  45 landscape billboards (tower tiers and 39 rooftop billboard frames that stood empty),
  pictorial neon icons (ramen bowl, torii, koi, martini, lucky cat, dice, pharmacy cross).
- Screens cycle the human's portrait posters instead of drawn placeholders.
- Tests: rooftop billboards sit on their roof inside the footprint (44 tests).
- Critique: `canyon`/`fly-0` gain real neon texture (housings, glow halos) next to the flat
  stroke boxes, which now look plain by comparison; the big salmon "SAUNA" boxed panels are
  the weakest element. `NOVA` repeated until picks were usage-balanced. Posters on towers
  read from `skyline`; crown wordmarks are small at that distance. More warm art would help
  (prompts in docs/SIGN-PROMPTS.md).

### Human review: cropped and stretched signs; want transparent holographic neon (2026-09-27)
- Cause: the layout fixed sign sizes before the runtime picked an image, which was then
  cover-cropped (cut signs) or, on tower screens, stretched (screens were wider than 2:3).
- Fix (aspect system): the importer records each image's exact aspect and packs it
  uncropped into the atlas whose slot shape fits (any aspect accepted; new drop folders
  signs-src/neon and signs-src/ads). The layout receives the art catalog, chooses artwork per
  placement from images whose aspect suits it, and sizes the sign to that aspect within the
  placement's limits; stroke designs are sized to their slot aspect too. Screens are built at
  exactly 2:3. Test: every sign's w/h matches its artwork within 2%.
- Holograms: neon (all) and dark-background ads render as additive planes: black is
  transparent, scan lines, slow shimmer, rare horizontal tear; fog fades rather than tints
  them. Bright photo posters stay opaque boards.
- Critique: canyon neon now reads as floating light, uncropped; tower posters and strips keep
  their proportions. Street signs are slimmer than before (true 1:4); color density in the
  canyon is a bit lower than the old stretched boxes. Shader programs 24/25: the hologram
  material costs one; the budget is now effectively full.

### New human artwork (2026-09-27)
- 21 of 22 new images used: 9 warm vertical neon, 4 warm horizontal neon, 3 cream backlit
  lightboxes (opaque: a pale face can't be additive), 3 pictorial neon (lucky cat, two noodle
  bowls; new square/pictorial placements on blades and shop panels), 2 portrait posters.
  Skipped: a photo of a whole neon street (reads as a picture of a city on a wall), listed
  with its reason in signs-src/exclude.txt.
- Neon holo vs opaque is now decided by the pale-face share (bright, unsaturated pixels):
  lightboxes 0.29–0.35, glowing neon ≤ 0.21; threshold 0.25.
- Warm neon: 30 of 44 neon images (was 7 of 25). Canyon now reads red/amber first.

### Human review: bad signs and tower sign logic (2026-09-27)
- Cut-off lightbox (the source image crops the sign): importer now skips neon whose content
  touches the image edge (edge share > 0.3; cut lightbox 0.57, complete neon ≤ 0.17; ads exempt,
  full-bleed posters touch edges by design).
- Beige "SAUNA" boxes and pale stroke signs: stroke-drawn shop signs retired; every street,
  slab and tower sign is the human's artwork. Stroke designs remain only as brand wordmarks.
- "RYUGEN" on a dark board under a harsh white band: brand wordmarks are holographic channel
  letters (no board) in the crown zone; the crown band is a thin soft LED strip.
- Tower sign zones (human's rules): street (4–12 m, shop neon), billboard (15–65 m, ads),
  shaft (above 65 m, very tall ≤ 0.45 aspect holographic art), crown (top tier, brand).
  Generator screens removed from towers (vertical scaling stretched them). Test: every tower
  sign stays in its zone; no stroke shop signs (50 tests).
- Critique: canyon reads entirely as artwork. From `skyline` the billboard band sits behind
  the slab roofs (correct: it is for street and road). Shaft zone is thin (18 signs): the only
  tall art is shop neon; waiting on 1:4 tower ads from the human. Crown wordmarks are small
  from afar (Sony-building proportion).

### Tall tower ads (human artwork, 2026-09-27)
- 7 of 9 new 1:4 holographic ads used; excluded: a near-duplicate misspelt "INVENTED"
  variant, and one mostly-empty frame whose thin text vanishes at tower distance.
- Shaft zone now prefers tall ads (shop neon only as a fallback), picks near-maximal height
  (they run with the shaft), and 50% of towers also carry one on a side face: 38 shaft ads
  (was 18), all ads, mean 50 m tall, brighter (3.0) since they are seen from far.
- Critique: from `skyline` they read as colorful vertical strips; at 1:4 their height is
  capped by the face width (~50 m on 20–30 m faces). Midjourney wrote "INVENTED" into four
  of them (the prompt said "invented brand"); prompt fixed in docs/SIGN-PROMPTS.md.

## Advertising pilot — 2026-09-27

Reviewed all 30 composed variants in the contact sheet, with street-level renders to
check lettering, emission, cropping and housing. Original illustration sources retain
clean detail; generated text is no longer part of the image-generation dependency.
Vertical long-vowel marks are rotated correctly, and laundry/bath icons are distinct.

First scene review exposed narrow shaft slots falling back to giant HOTEL/PHARMACY
signs. Widened the screen allowance and removed that fallback. The second review shows
recognizable portrait campaigns on towers and readable shop names in the canyon.
Alpha-zero backing RGB is preserved through WebP, so non-emissive panels retain material
color instead of disappearing into the emission mask.

Critique: shop signs still share very similar borders and typography, and some repeats
are obvious down the canyon. Hardware is clean and understated; convincing battered
sheet metal and localized dirt would help close views. Tall campaign variants have too
much quiet space compared with the references. The skyline is intentionally much less
advertisement-heavy than the concept: this pilot establishes controllable, editable
assets, but does not reproduce its composition or huge light spill. Next art iteration
should add a few distinct layout families and curate focal placements before expanding
with dozens of interchangeable campaigns. Do not solve those issues by adding bloom.

Validation: 54 unit tests pass, type/asset budget checks pass, and production Vite build
passes (existing large-chunk warning). Reviewed all 14 scene viewpoints and all 30 design
previews. Frozen-time renders are identical. The 14 screenshot comparisons fail because
no approved baselines exist; no baselines were created or approved. All scene views remain
within budget: at most 40 draw calls, 1,988,124 triangles and 24 shader programs. Source
and milestone images are saved in `docs/progress/advertising-pilot/`.

## ChatGPT sign atlases replace the typeset pilot (2026-09-27)
- Human review of the Codex typeset pilot: technically sound (editable copy, reflowed
  formats) but visually a step back — flat wayfinding boards, 12 signs + 6 campaigns
  repeated over ~900 placements, tall formats mostly empty. Human agreed to switch.
- 4 human ChatGPT atlases sliced automatically (28 + 22 + 41 + 44 panels; two gutterless
  pairs split; excluded: a real-brand beer can, a sparkle-only strip). 221 designs total
  with the curated Midjourney art; 199+ in use across 936 signs.
- Rooftop frames: ads now 1.8–2.7:1 (the human's 2:1 Midjourney ads plus wide atlas cells),
  filling the frames. Mirrored hologram text fixed. Excluded two Midjourney signs with
  misspelt/gibberish text (HOTTEL, PAIWHPON).
- Critique: canyon reads as a real neon street with correct Japanese. The atlases lean
  cyan/magenta; warm weighting keeps red/amber leading at street level. Tower shaft ads now
  mostly come from the tall atlas cells (薬, 鮨, anime posters) and read from `skyline`.

### Human review: tower ads and billboards (2026-09-27)
- Food and pharmacy ads on skyscrapers looked cheap in the prominent spot. Atlas sidecars
  now tag shop/food cells (`shop`); tower billboard and shaft zones skip them (0 of 113
  tower ads), street blades may use them.
- Rooftop billboards still showed dark bars: the Blender frame was a fixed 12×5 m plate.
  The generator now only reserves the slot; the runtime builds panel, frame, legs and brace
  at the ad's exact size, so any landscape ad (1.3–3.5:1) covers its board completely.
- Warm-palette ChatGPT atlas prompts added to docs/SIGN-PROMPTS.md (shop neon, tower
  campaigns, wide billboards).

### Warm atlases and low tower campaigns (2026-09-27)
- Imported the human's three warm sheets: 29 worn shop neon/lightboxes (焼肉, 質屋, 麻雀,
  理髪 …), 12 luxury tower campaigns (KAZEYA, RENTO, HINOTORI … gold/red), 8 wide rooftop
  billboards (EMBER X, AKATSUKI, GOLD POP …), plus one Midjourney poster. 271 designs.
- Luxury sheet has near-black panel tops: sidecar `thresh: 0.03` slices it cleanly; sidecar
  `weight: 3` makes it lead tower campaigns (34 of 67).
- Tower zones (human review): tall campaigns now start just above the street zone
  (14–22 m) and rise up to 70 m, on the front, or on a side face when the front carries a
  billboard; billboards 15–50 m. From `skyline` the towers are quieter; from the street
  (docs/progress/atlas-signs/tower-street.png) the campaigns fill the view.
- neon_v atlas grew to 6912 px; reshaped to 4000×3840 and the importer now refuses any
  atlas over 4096 px (the safe WebGL texture limit).
- Follow-up (human): not all the way down. Campaign bases now vary from just above the
  shops to a quarter of the tower height; 85% end by mid-height, 15% may reach 75%. Test
  requires > 70% below mid. From `skyline` the campaigns sit in the lower towers (SHIRAYUKI,
  龍, NEXORA), visible above the slab rooftops.

## Sign alignment pass (2026-09-27)
- Before: blades on walkups and slabs cut into balconies and AC boxes. Holographic signs had dark frames hanging a few cm off the wall. Neighbouring shop signs overlapped. Crown logos were flat on the top tier's facade.
- After: `facade`, the new temporary crown view, plus canyon and storefront. Blade arms reach the wall and clear the AC units. Above-canopy panels stand on the canopy edge. There are no frames on holograms. The clash pass removes overlaps (903 signs remain). Crown letters (40) stand on the roof on posts and read as rooftop signs from the street.
- Still weak: at skyline distance the crown posts are sub-pixel, so the letters look like they hover. That is acceptable at that range.
- Baseline diffs across all 14 viewpoints are expected and not approved.

## Phase 5 — cameras (2026-09-27)
- **Before:** the loop spent under 10 % of its length in the canyon. It rocketed from 22 m to 438 m at the canyon end (fly-25 looked straight down), dipped 4 m below the street before the canyon, and dove 430 m → 45 m on the way back.
- **After** (`docs/progress/phase-5/`):
  - The canyon glide under the blades is the strongest part.
  - The crane-up along the arterial, looking back at the towers (t≈84), is a real reveal.
  - The tower orbit passes the campaigns and crowns at close range.
  - The glide home shows the lit hero street as a slot in the dark city wall.
- **Weak:**
  - At t≈124 the view still tips steeply down onto the core. It reads as a deliberate overhead but is the least composed frame.
  - The wide shot is framed by empty black ground and sky, and the city looks like an island. A skyline ring or distant lights would help (Phase 6).
  - The glide home crosses about 300 m of featureless ground.
  - Free-fly has no collision; the camera can enter buildings. *(Fixed in phase 6.)*

## Phase 6 — performance and polish (2026-09-28)
- **Where the triangles were:** slabs 946k, walk-ups 231k, mid-rises 118k, towers 45k, props 94k. The reflection pass re-renders all of it: about half of every frame.
- **Budgets at `high`:** 40 calls, 0.86M max triangles (was 1.95M), 24 programs.
- **`low`:** 24 calls and 0.32–0.39M triangles, about 45 % of `high`. Both hold 60 fps on an M5.
- **LOD2 critique** (`rooftops`, `skyline`, `canyon` compared with the phase 5 renders): no visible change. The canyon's far end is past 380 m but is fog and sign light there. Risk: a slab switching at 380 m in the flythrough's glide can lose its roof tanks in one frame. Low contrast at that range; not seen in the sampled frames.
- **`low` critique:** the canyon keeps its neon smears. It loses the building-window reflections on the road, a third of the traffic and most of the rain. Clearly lower quality, still the same place.
- **Distant lights** (wide shot t≈138, `aerial`, `skyline-wide`): the city now reads as a harbour city with a far shore, not a model on a black table. The first version was a solid orange line; the density is now halved and the brightness varied. Still weak: from `aerial` the square city edge on the dark plain is abrupt (question in QUESTIONS.md).
- **Final pass, all 14 views:**
  - `canyon`, `fly-0` and `storefront` remain the strongest shots.
  - `architecture` and `facade` hold up close.
  - `tower-detail` is the weakest: 139k triangles and a narrow band of detail against a big dark sky.
  - Steam at street level (style bible) is still missing. The shader-program budget (24 of 25) is the constraint; haze stands in.

## Polish from human review: sprawl, glass, tower ads (2026-09-28)
- **Sprawl carpet** (`aerial`, `fly-75`, `skyline-wide`):
  - The city now sits in a lit metropolis that runs to the horizon, and the square edge is gone.
  - It went through three iterations. The first averaged into a brown haze. The second read as a regular "Tron grid" with a dark moat. The third varies each street segment's brightness (arterials), warps the grids, has a sparse fringe instead of a moat, and gives window dots a one-pixel minimum.
  - Up close it was flat discs on the ground (`horizon`); it now fades in beyond 60–220 m from the camera.
  - Weak: the bright arterials sometimes line up into a lattice near the bottom of `aerial`; the far carpet averages to an even orange glow.
- **Glass:**
  - The first capture, over the old core, showed only dark sky to glass seen from below: no visible change.
  - From inside the tower district, glass picks up the neighbours' LED strips and lit floors. `tower-detail` shows blue streaks and grey sheen on the dark panes, and the orbit (t≈100) shows bluish city reflections.
  - It is a single static capture, so reflections do not move with traffic or flicker. That is fine at tower scale.
- **Tower ads** are 1.8× brighter and now hold their own against the LED accent strips.
- Budgets are unchanged: 40 calls, 0.86M triangles, 24 programs. The glass cube is rendered once at startup.

## Low-rise fringe around the city (human request, 2026-09-28)
- **What it is:** 2,736 shell buildings (five fringe defs, 68–168 triangles each) in a 900 m ring. Blocks sit on a 70 m grid, split into lots, with each building facing its street. They are taller near the city and lower toward the rim, where the light carpet takes over.
- **First pass** (650 m ring, 78 m pitch, sparse): from `aerial` it read as scattered islands with big gaps. The glide home crossed a needlessly wide empty corridor, because clearance was tested against a square around each building, and the carpet's lamp dots looked like orange fireflies there.
- **Now:** a dense ring. Flythrough clearance is tested against the real footprint (15 m), and the lamp dots are smaller.
  - `aerial` and the wide shot (t≈138) show a continuous metropolis running into the carpet and the horizon lights.
  - The glide home (t≈160) now comes down a boulevard between fringe blocks into the canyon mouth, the best new frame.
  - `horizon` is unchanged: the port camera stays clear.
- **Cost:** high max 1.07M triangles (was 0.86M), 40 calls, 24 programs. The ring is in the one building batch, so no new draw calls.
- **Weak:**
  - The fringe is one axis-aligned grid, which reads as regular in `aerial`.
  - Every fringe building is a plain shell: no rooftop clutter, no signs. That's fine at its distance, but free-fly can get close.
  - The shot suite's frozen-time test needed longer ready timeouts, because the heavier scene loads slower in software rendering.

## Cyberpunk atmosphere review — 2026-09-29

Reviewed all 14 existing `build/shots/city/` images, the blue skyline and teal-fog
references, and the current canyon in the in-app browser at `t=12`. Read the layout,
facade, ground, rain and haze implementations. Suggestions only; no scene changes.

The canyon's neon artwork and wet reflections already establish its identity. The
remaining weakness is that the city feels systematically assembled: empty shop rooms,
continuous bright canopy strips, identical-looking service boxes and unbroken wall
materials. Wide views compress the towers into one bright mass, and the fringe grid
is obvious. More uniformly distributed signs or bloom would amplify those problems.

Priorities, in order:

1. **Localized steam and light contrast.** Put a few slowly rising, irregular steam
   plumes at actual vent placements beside the hero street, catching amber or red
   practical light. Break canopy strips into operating, dim and dead sections; keep
   dark intervals between shops. Extend the existing haze effect for a first plume
   experiment, measuring its added ray-march cost; a particle alternative needs
   transparency/overdraw checks. Current recorded counts are 24/25 programs, so one
   extra program is possible but leaves no margin. Do not increase global fog blindly.
2. **A few believable shopfronts.** The current interior mapping exists but mostly
   reveals empty boxes. Give selected shops shelves, counters, hanging fixtures,
   entrance clutter, vending machines and uneven awnings. Put exposed cables and
   conduits on walls or above the camera path. Concentrate detail at `storefront`,
   `canyon` and the opening glide; keep the flythrough and free-fly clearance valid.
3. **Evidence of repairs.** Add seeded floor/bay patches of repainted concrete,
   replacement tile, shutter wear and rust below specific service fixtures. Grime,
   sill staining and faded whole-building paint already exist in the facade shader;
   improve their spatial specificity rather than applying another uniform dirt layer.
4. **Rain integrated with architecture.** Current additive streaks are conspicuous
   orange lines and camera-relative rain has no canopy/roof shelter test. Make most
   rain quieter, with brighter streaks near practical lights; add sparse runoff from
   awnings. The ground already has puddle masks and expanding ripples. Improve curb
   pooling and reflection breakup instead of claiming those effects are missing.
5. **Separate skyline depth layers.** Tune localized cool haze between tower groups
   while retaining dark foreground roofs and warm street slots. Preserve the human's
   low campaign placement and roof lettering. The references separate silhouettes
   more clearly; the current skyline is a single concentrated window-light cluster.
6. **Give the fringe district structure.** Vary grid orientation and block size by
   coherent patches, with occasional mid-rise clusters, roof beacons and darker
   service yards. Place buildings and ground street lights from compatible structure;
   individually random building rotations would lose frontage logic.

Validation: `npm run check` passes and all 69 unit tests pass. Existing scene stats
record at most 40 calls, 1,066,136 triangles and 24 shader programs; these are recorded
shot results, not a fresh all-view measurement. No assets rebuilt or baselines approved.
The live canyon renders, but the browser repeatedly warns that texture allocation
tries to use 17–18 units on a GPU supporting 16. Investigate sampler allocation and
consolidate tower maps or remove unnecessary active samplers before adding textures.
Passing triangle and program budgets does not cover that compatibility constraint.

## Look pass — reference grade, rain and wet surfaces (2026-10-24)

Compared the attached 4:3 reference with the same `?viewpoint=skyline` framing at HEAD
and after the pass. It is a mood reference, not a pixel target: its camera, rain phase and
compression differ, so I matched tonal hierarchy rather than exact values.
The pass changes no geometry and rebuilds no assets.

### What changed
- **Grade.** Final grade after AgX in the existing tone-map pass: exposure 1.10,
  saturation 0.90, contrast 1.00, 14 % highlight desaturation, 1 % black lift, cool
  shadows and warm highlights. Grades in display space; a first linear-space version with
  a 0.18 contrast pivot crushed 37–50 % of the frame to black. Exposed in `?debug=1`.
- **Highlights.** Bloom threshold 1.0, intensity 0.85, radius 0.62. Tower windows:
  1.95× emissive, 67 % of floors lit (was 82 %), per-bay variation. Fixture strips:
  0.75, mixed 35 % toward white. Glass gain 1.15. The reference leaves window detail in
  the image; the previous version bloomed every pane into a soft blob and let cyan strips
  carry the skyline.
- **Rain and wet surfaces.** Rain has an 8 mm half-width instead of 11 mm, 20k/9k/4k streaks instead
  of 12k/6k/3k, fades from 3.5–8 m, and is cooler with sodium only near lamps. Residential,
  office, cage, trim, metal and roof surfaces get a wet film: darker albedo, a 0.45
  roughness floor and vertical runoff. No new sampler or shader program.
- **Atmosphere and sky.** Haze keeps a small (4 %) transmittance term and cooler air light;
  the cloud deck is slightly more visible. Directional sky light is 0.26 (was 0.27), a
  small change.

### Measurements (same 4:3 skyline framing, directional)
| | mean | p10 | p50 | p99 | black | saturation |
|---|---|---|---|---|---|---|
| reference | 0.133 | 0.054 | 0.107 | 0.569 | 0.1 % | 0.338 |
| before | 0.121 | 0.040 | 0.096 | 0.603 | 1.0 % | 0.383 |
| after | 0.128 | 0.057 | 0.106 | 0.592 | 0.0 % | 0.364 |

The pass removes the crushed base and lands close to the reference: p10 is 0.003 above and
p50 0.001 below. The skyline still carries slightly more saturation than the reference
(0.364 vs 0.338), which is the remaining colour gap.

### Critique
- **Strongest:** `canyon` and `fly-0` keep the sign colour but lose the flat teal wash;
  `storefront` reads wetter, and `tower-detail` now shows facade structure instead of
  bloom. `rooftops` and `horizon` are the most convincing night views.
- **Worst regression:** `aerial` is darker and flatter than before. It still has the lit
  city and fringe, but the warm streets have lost sparkle; this is the price of the window
  and haze cuts. It needs a street-light/traffic-trail pass, not more exposure.
- **Skyline composition:** the reference still has a denser, warmer window mass and a
  darker foreground. Mine has a flat blue-grey low-rise foreground; the lift that saved the
  blacks also reduced wall contrast there. The bright water tank/billboard back at the
  bottom of `skyline` is still the one object that reads untextured.
- **Rain:** thinner and more numerous, but still a uniform camera-relative overlay. It is
  not sheltered by canopies or roofs, and close-up streaks are still straight lines rather
  than irregular drops.
- **Still missing:** steam at street level; occupied shopfronts; tower silhouette variety;
  and the 17-sampler facade program still has no margin on 16-texture-unit GPUs. These are
  the next content and engineering passes, not grade tweaks.
- **Grade risk:** the display-space conversion is a local tone curve, not a LUT. It is
  intentionally mild; pushing contrast or lift further flattens the foreground.

### Validation
- `npm run check`, `npm test` (69) and `npm run build` pass.
- `npm run shots`: 14 views render non-black and within budget; the 14 comparisons fail
  only because `tests/visual/baselines/` is still empty. The frozen-time reproducibility
  test passes. Counts: 40 calls, max 1,082,136 triangles, 24 programs (rain accounts for
  the +16k triangles over the previous 1,066,136); `low` is 24 calls, 21 programs, max
  493,833 triangles. No baselines were approved.
- 60 fps at 1280×720 on the M5 is unchanged for both presets (`build/perf.txt`).
- Inspected all 14 shots, the 4:3 comparison, `?quality=low` and `?debug=1`.
- Shots: `docs/progress/look-pass/` (`reference-vs-look.png`, `before-after-skyline.png`,
  plus the key views).

## Landmark towers and light hierarchy (2026-10-24)

The human supplied three real Hong Kong night photos for reference. I added them to
`art/style/references/` and the style bible, then used them for the tower district only:
the old-core canyon keeps its neon and grime.

### What changed
- **Landmarks.** Added three fixed-height, non-scalable tower defs:
  `tower_m` (lantern crown, 406 m), `tower_n` (pale exoskeleton with an X lattice crown,
  367 m) and `tower_o` (stepped spire with a lit crown band, 418 m). Each is placed once on
  a reserved tower-district block and excluded from the weighted tower catalogue. Ordinary
  towers are now 155–269 m, so the three supertalls have a real height hierarchy.
- **Crowns and ads.** Landmarks have no tower billboards, shaft campaigns or crown
  lettering (`meta.crownSigns = false`); they read as architecture, not as sign blades.
  Their crowns are lit with the existing fixture surface (white) and the top edges carry
  red aviation lights.
- **Light hierarchy.** Tower facade windows now light in tenant bands: groups of 4–9
  floors switch together, with ~22% of groups nearly dark. The per-floor and per-bay
  variation remain, and both fade to their mean before they alias at distance. Ordinary
  fixture strips drop again from 0.75 to 0.65; the landmark crowns carry the accent.
- **Viewpoint.** Added `?viewpoint=landmarks` (all three supertalls against the lower city).
- **References.** `ref-hk-ifc-night.jpg`, `ref-hk-waterfront-night.jpg` and
  `ref-hk-harbour-panorama.jpg` are in `art/style/references/` with one-line notes in the
  style bible.
- **Test harness.** The frozen-time test now waits 800 ms after `__READY` and pauses the
  loop before capture. The heavier scene could otherwise compare two frames while one was
  still settling; the 31-pixel, 1-level rain difference was a capture race, not animation.
  Timeouts are raised to 180 s ready / 360 s test.

### Critique
- **Strongest:** `landmarks` has a clear hierarchy: spire left, lattice centre, lantern
  right, all above a lower tower carpet. `skyline-wide` now reads as a few distinctive
  towers rather than a wall of equal boxes. `tower-detail` and `fly-50` gain believable
  dark floor bands.
- **Lantern crown:** at skyline distance the IFC-like crown reads mostly as a white collar
  with a dark cap; the vertical ribs are too fine to survive. It needs either thicker lit
  ribs or a brighter inner lantern before it carries the comparison.
- **Lattice body:** the crown X is legible, but the pale exoskeleton on the 367 m shaft
  almost disappears against the dark glass. The BOC-like expression is only half sold.
- **Spire:** the stepped silhouette and lit band read; the 55 m spire is thin enough to
  vanish at 1280 px. This is acceptable at skyline distance, weaker in `landmarks`.
- **Normal towers:** many are now low and dark; the tower district has lost some bulk. The
  three landmarks gain, but the mid-ground between them and the low-rise fringe is quieter
  than before. This is the intended trade, not an accident.
- **Still missing from the photos:** water/harbour negative space, a warm underlit cloud
  deck, and the residential foreground towers. Those are the next pass, not this one.
- **No new content on landmarks' street faces:** they use the same atlas glass and street
  podium as ordinary towers. A dedicated base treatment would help close views.

### Validation
- Blender previews inspected for all three assets (`front34`, `back34`, `top`):
  `tower_m` 1358 tris / 31.5 KB, `tower_n` 456 / 12.1 KB, `tower_o` 1198 / 27.9 KB; all
  within the 12k / 512 KB building budget.
- `npm run check` and `npm run build` pass; `npm test` is 72 tests, including a new
  landmark test: exactly three landmark instances, one of each asset, all at least 20 m
  above every ordinary tower on three seeds.
- `npm run shots`: 15 views render non-black and within budget — 40 calls, about 1.084M
  triangles, 24 programs. The 15 visual comparisons fail only because
  `tests/visual/baselines/` is empty. The frozen-time test now passes.
- 60 fps at 1280×720 on the M5 for high and low in `build/perf.txt`. No baseline was
  approved.
- Shots: `docs/progress/landmarks/` (`landmarks.png`, `skyline-wide.png`, `skyline-43.png`,
  `tower-detail.png`, `aerial.png`, `fly-50.png`, `previews.png`).

### Landmark roof fix (2026-10-25)

Human review: one landmark crown had no roof and looked transparent. The cause was the
shared `flat_roof` helper: it builds a single upward-facing quad, so when a free-fly camera
looked up through the open lattice/lantern cage it saw the culled underside and straight
through to the city behind. Street-level and skyline views never exposed it.

Added a closed `_cap` slab (top, underside and side faces, 0.45–0.6 m thick) at the shaft top
and above the lattice/lantern crown. The three landmark assets were rebuilt. `tower_m` is now
1340 tris / 31.2 KB, `tower_n` 438 / 12.0 KB, `tower_o` unchanged at 1198 / 27.9 KB.

Verified from directly under (`roof-fixed.png`) and above (`roof-fixed-above.png`) the
`tower_n` crown: the roof is now a solid dark slab from both sides; no city shows through.
The caps also make the lantern crown's top closed from below. `npm run check` and `npm test`
(72) pass. No baselines were approved.

## Walking mode (2026-10-26)

Human request: add a first-person walking mode to the city.

### What changed
- `walk` is the fourth camera mode (key `4`, `?camera=walk`). It uses the same pointer-lock
  mouse look as free-fly but moves on the ground at 4.4 m/s, 9.2 m/s while Shift is held.
- Eye height is 1.7 m. The camera samples the layout's block polygons (the sidewalk meshes in
  `src/scene/streets.ts`) and follows the 0.15 m curb step smoothly instead of snapping.
- Building footprints use the existing `pushOut` collision with a 0.35 m body radius and
  roof-landing disabled. The walker slides along walls and cannot enter buildings or stand
  on their roofs.
- `?camera=walk` without an explicit viewpoint starts in the hero canyon (`canyon`
  viewpoint), looking along the street.
- The HUD now lists `4 Walk`, and the README documents the mode and URL parameter.
- `SIDEWALK_HEIGHT` is exported from `src/systems/walk.ts` and shared with the street mesh, so
  the walking surface and the visible curbs cannot drift apart.
- `pushOut` gained optional `clearance` and `allowRoof` parameters. Fly behaviour is unchanged;
  walking never chooses the roof escape.

### Critique
- **No prop collision.** The walker passes through guardrails, kiosks, bins and lamp posts;
  only building footprints are obstacles. This is the biggest gap for a believable walk. Props
  have footprints but no stored height, and adding all of them as obstacles risks invisible
  snagging on small furniture; a curated obstacle set is the next step.
- **No jump, stairs or gravity.** Ground is followed rather than simulated. Curbs work; roof
  access and the elevated walkways do not. For a street-level walk that is acceptable, but it
  should be stated.
- **No head bob/footsteps.** The camera glides; it reads as a walking height but not yet as a
  body. A tiny deterministic bob and footstep timing would help, but adds motion the quality
  presets and shots would need to account for.
- **Default start.** The hero canyon is the strongest walking start, but the initial camera
  pitch comes from the fixed `canyon` viewpoint (looking up at signs); the player still has to
  look down to see the pavement. A dedicated `walk` spawn with a level target would be better
  once the props are collidable.
- **First-person FOV.** It stays at the scene's 55° rather than a wider player FOV; changing it
  would alter the camera during mode switches and needs a separate check.

### Validation
- `npm run check` and `npm run build` pass; `npm test` is 76 tests, including the no-roof
  walker push-out and the sidewalk/road sampler tests.
- Browser smoke test at `?camera=walk`: the HUD reports Walk and keyboard movement changes
  the camera position. The headless browser rejects synthetic pointer lock, so look feel
  was not exercised there; the software renderer is far below 60 fps, so speed and feel
  need a hardware check.
- A walking eye-level view is in `docs/progress/walk/canyon-walk.png`. No image baselines were
  added or approved.

## Bridges and window variety (2026-10-26)

Human review: enclosed bridges looked like they were missing parts, and residential and
commercial buildings repeated the same 1:1 rectangular window.

### Bridges
- **Cause:** each bridge face was built with a hand-ordered quad and a separately supplied
  outward normal. Several faces were wound inward, so back-face culling removed them from
  the side a player actually sees. The missing end caps and edge fascia made the remaining
  ribbon read as an unfinished box.
- **Fix:** `quad` now checks the geometric winding against the supplied normal and flips the
  corner/UV order when they disagree. End caps close both ends, and a slim steel fascia runs
  along the top and bottom of both long sides. The 23 bridges are still one merged mesh.
- **Verified:** a unit test builds one bridge and checks every triangle is wound outward and
  that the box has the expected extents; `docs/progress/bridges-and-windows/footbridge-compare.png`
  shows the before/after from the same street camera.
- **Still weak:** bridges have no visible supports, hangers or portal frames at the towers;
  they still read as a floating tube. Interior silhouettes are only the office-window
  shader. Those are structural-detail passes, not this fix.

### Windows
- **What changed:** each facade now picks one of four window families from its instance
  seed. Residential gets tall-narrow, original square, wide letterbox and small punched
  panes; office gets wide punched, tall narrow, square punch and ribbon windows; curtain
  wall gets full, narrower and deeper-spandrel variants. Frames follow the family: transoms
  on tall windows, two mullions on letterbox/ribbon windows, clean panes on punched ones.
- **Physical constraint:** the three detailed slabs (`slab_a/b/d`) have modelled recesses of
  0.8–2.4 × 0.9–2.45 m. Every residential variant sits inside that rectangle, so a shader
  style can never open beyond a modelled reveal. Office/curtain cells have no physical
  openings and vary more freely.
- **Scope:** the style is per building and stable across floors and faces, which is what
  real facades do; it is not per-window random noise. Shop podiums and the photographic
  tower atlases are untouched.
- **Still weak:** all styles remain rectangles; there are no arches, paired sashes, bay
  openings or shutter geometry. Style 0 is still the original 1:1 family, so a facade that
  happens to draw it looks unchanged. The style hash is per instance, not per district, so
  adjacent buildings can still share a language. The `facade` comparison happens to land on
  a style-0 building; `architecture` and `storefront` show the wider range better.

### Validation
- `npm run check` and `npm run build` pass; `npm test` is 78 tests, including the bridge
  winding/end-cap test.
- Re-shot `canyon`, `storefront`, `facade`, `architecture` and `fly-0`: all render within
  budget; the five comparisons fail only because baselines are absent. No baseline was
  approved.
- Shots and comparisons: `docs/progress/bridges-and-windows/`.

## Review against the HK/Tokyo travel photos (2026-10-28)
Fresh shots, no code changes. Compared with the nine new photos in `art/style/references/IMG_*`.

- **Residential towers are missing.** The night photos (IMG_5419/5422) are dominated by slender
  30–50-floor residential point towers with notched plans: deep vertical slots between the wings
  read as dark lines. Their colour varies (terracotta, cream tile, dark glass) and 50–60 % of the
  windows are lit. Our high-rises are all office towers, and the slabs are one uniform dark grey.
  `rooftops` and `skyline` read as a grey mass with about 25 % of windows lit.
- **The sky is the wrong colour.** The photos show a heavy low cloud deck lit brown/orange from below,
  with a dark mountain ridge behind the towers. Our sky is a uniform cool blue-grey over a flat sea horizon.
- **Office towers look like wireframes.** Every tower has white edge strips (`tower-detail`). In IMG_5507
  offices are almost fully lit in cool white, with the crown edge as the one lit line. Residential
  windows are warm and offices cool, which separates the two at a glance.
- **Old walk-up facades are flat.** IMG_5292 shows window hoods, horizontal grey bands, boxed bay
  windows, an AC unit under almost every window and a curved corner. Ours have flush windows and
  sparse AC units.
- **Aerial view:** the city is a disc with an even grid of gaps. The photos show continuous density
  broken by dark tree masses (parks). The three supertalls cluster at similar heights; the harbour
  photo has one clear hero.
- **Canyon:** the footbridge across the street is a blank black box over the vanishing point.
  Shopfronts are empty white light boxes. Near rain streaks still read as scratches.
- `frozen time is reproducible` failed by 1 pixel in this run.

### Residential towers (2026-10-28)
- **What changed:** 48 point towers now stand in the old core (`restower_a..d`, 34–48 floors,
  110–160 m). `skyline`, `rooftops` and `aerial` change the most: the core is no longer a flat
  mat under the office towers. There is a middle height band, and the terracotta towers with
  dense warm windows read close to `ref-hk-residential-night.jpg`.
- **Still weak:** at shot distance the slots barely read as dark vertical lines; they are 3.2 m
  wide and only show from oblique angles. Cream and charcoal cladding are hard to tell from plain
  tile at night. No shot frames a tower closely yet. Crowns are generic (plant box, tank, masts).
- **Side effect:** extra catalogue entries shift the layout RNG, so every shot changed. The
  canyon keeps its structure, but its sign set differs (e.g. the big red horizontal sign on the
  right is gone).
- Shots: `docs/progress/residential-towers/`. Baselines not approved.

## Glass commercial blocks and tower accents (2026-10-30)
- **What changed:** 56 glass mid-rises (`commercial_a..e`, 9–22 floors) in the old core. Skins are
  rounded glass with fins, ribbon bands, a glass box with a rooftop sign, a set-back top with
  a lattice crown, or a slim glass tower. Glass lights whole floors in office white against
  the warm residential windows, and unlit panes reflect the city capture. On towers, full-height
  corner LED strips are gone from the two tallest ordinary towers.
- **Checked:** the `glass` viewpoint (new) against `ref-tokyo-glass-corner-night.jpg`. In the first
  pass lit panes varied wildly per window and read as punched windows. Lighting is now per
  floor, and those floors read as office floors. `tower-detail` no longer shows the wireframe edges.
- **Still weak:** fins catch only warm street/bounce light and read copper, not pale. The reference's
  fins glow from the lit floors behind them. Unlit glass reflections barely show from street level
  looking up (they reflect dark sky). The tower-district attempt is reverted (orbit radius), so
  the office district still has no low glass blocks between towers. Banded `commercial_b` is the
  most common because it fits the most lots.
- **Flythrough:** the curve-based lift (`liftClear`) leaves canyon and crane-up keys unchanged. Orbit
  heights move by 3–27 m.

### Glass reflections (2026-10-30, human feedback)
- **Feedback:** the glass buildings' dark (unlit) panes should be more reflective up close.
- **Cause:** plain-glass Fresnel (18 % head-on), and the single cube capture at 140 m: from the
  street, upward reflections land on its sky.
- **Change:** coated reflectance, per-pane tilt, spandrel reflection and a street-canyon parallax
  approximation (glass skins only; the atlas towers keep their reflection). Up close, unlit panes
  now show warm reflected city light that varies pane to pane, with the far faces darker blue.
- **Still weak:** the reflection is the tower district seen from one point, not the actual street.
  Signs and lamps directly across the road never appear in the glass. A proper fix is a few local
  probes or screen-space reflections, both heavier.

## Performance (2026-10-30, human: "really slow in FPV mode")
- **Profile (M5, Metal, walk start, 2160×1350, uncapped):** 12–15 ms, GPU-bound, JS < 0.5 ms. About
  half is the facade shader at street level. Post is about a third, the ground reflection about
  15 %. Rain, glass reflections and signs each cost ≤ 1 ms.
- **Fixed:** the facade shader used 17–18 texture units on a 16-unit GPU; the tower bundles are
  now array textures, 11–12 units. Renders are identical (≤ 0.06 % RMSE, rain noise) and the
  per-frame three.js warning is gone.
- **Haze:** 12/10/8 steps by preset (was 18) and one read fewer per step. No visible change, and
  no measurable speed-up on the M5 either; its coarse-mip reads hit cache. Kept for slower GPUs.
- **Dynamic resolution:** this is the lever that works. On the same view, ratio 1.5 → 1.25 → 1.0
  is 12.2–13 → 11.2 → 9.6 ms. About 4–5 ms per frame does not scale with resolution (geometry,
  reflection pass, fixed post work). On a 2560×1600 window it dropped to 1.25 within a second
  and held 58 fps without flicker.
- **Not the app:** during profiling the machine was swapping heavily (8 GB compressed, about 300 MB
  free right after the reset, with ~5 GB in VS Code extension helpers). That matches the multi-second
  stalls, the 16–34-minute screenshot runs and the lock-up.
- **Next if needed:** the street-level facade shader (3×3 window light-spill loop, room
  interiors) and the resolution-independent ~4–5 ms (reflection pass draws the city a second time).

## Interior room cards (2026-10-30)
- **What changed:** lit windows show rendered rooms instead of a procedural box. Homes have 16
  cards (living rooms with a TV glow and altar lamp, bedrooms with clothes racks, kitchens,
  storage, studies). Offices have 12 (open plan, meeting, server racks, vacant floors, lobbies).
  `npm run interiors` re-renders them in about a minute when the machine is idle.
- **Best result:** glass offices from below. Each pane shows the ceiling-panel grid, and it
  continues across neighbouring panes because four windows share one room. Before, they were a
  flat glow.
- **Still weak:** homes seen head-on across a street read only as hints (a cabinet edge, a ceiling
  corner). A window shows a ~1.6 m slice of back wall at ~50 px, and the cards' walls are pale.
  Further steps: darker wall paints in the cards, people and silhouettes at window height, or
  bigger props at mid-room. Shops still use the old procedural room. The cards are untextured
  boxes (no fabric, wood grain or wallpaper).
- Shots: `docs/progress/interiors/` (includes `atlas-preview.png` and a street-level view).

### Aerial-view crawl (2026-10-30, human report: 11 fps orbiting out)
- **Not the interiors:** the commit before them was just as slow at `aerial` (~1000 ms vs ~600 ms
  per frame, uncapped).
- **Cause, memory paging:** with RAM free, `aerial` runs at 16–18 ms. With the Mac swapping
  (10.6–13.8 GB of swap in use, mostly VS Code helpers, browsers and my test runs), it takes
  600–1000 ms. Wide views touch nearly all of the app's ~0.7–1 GB of GPU data every frame (sign
  atlases ~260 MB, tower photos ~190 MB, city geometry), so the GPU pages. Street views touch less.
- **Fixed:** dynamic resolution ignored frames over 250 ms, so it never stepped down in exactly
  this case.
- **Options to shrink the footprint:** GPU-compressed textures (KTX2/Basis, roughly 4–6× smaller in
  GPU memory), smaller sign atlases on `med`/`low`, and dropping the decoded CPU copies of loaded
  images. The ground's 13 reflection taps per pixel are also a real GPU cost when a lot of ground
  is visible.

## Sky, ridges, parks and far-field glass (2026-10-30)
- **Sky:** the cloud deck now glows warm brown-orange underneath with dark gaps, and two hazy ridges
  stand behind the tower district (`landmarks`, `aerial`, `horizon`). This is the biggest change
  to every wide shot, and it reads close to `ref-hk-residential-night.jpg`. Street haze is unchanged.
- **Supertalls:** `tower_m` (lantern crown) is now the 486 m hero, clearly above the other two at 341
  and 361 m, and they stand 150 m apart instead of in one cluster.
- **Parks:** four planted blocks with a lamp-ringed plaza. From the air they read as dark gaps with warm
  path light. Up close the trees are low-poly octagonal lobes: fine at night and from above, crude at
  street level.
- **Glass far-field:** distant glass blocks no longer read as white rectangles. A few office tops still
  stand out, but as lit floors.
- **Bug found and fixed on the way:** a NaN in the new ridge code blacked out every wide view on
  both Metal and SwiftShader, through bloom. That kind of failure needs a check: worth adding a test
  that fails on an all-black frame.
- **Still weak:** the ridges are smooth noise silhouettes with no lights on them (Hong Kong hills
  have lit roads and towers at their feet). The parks are one tree type per lobe pattern. The cloud
  glow does not follow where the city actually is (it is uniform around the horizon).

### Wide-view crawl, real cause (2026-10-31)
- **Repro:** loading straight into a wide view (`aerial`) gave 650–1000 ms frames on some loads, and
  the page stayed slow even after moving away. Loading at street level and then flying out was fine.
  Today's sky and glass changes cost under 1 ms; `main` had the same problem.
- **Cause:** the app's GPU process held 8–16 GB of graphics memory, about 2 MB per BatchedMesh
  sub-draw (ANGLE/Metal), set by how many instances the first frames drew. Turning per-object
  culling off made every view 18 GB and slow, which confirmed it.
- **Fix:** instanced draws per geometry with CPU culling and LOD. 1.1 GB wired, 166–218 draw calls
  for both passes, aerial 13.8 ms.
- **Lesson:** check `footprint <gpu pid>` before blaming the machine. The earlier memory-pressure
  diagnosis was only partly right.

## City refinement — first pass (2026-11-01)

Branch: `codex/city-visual-refinement`. Milestones: `docs/progress/city-refinement/`.
Start with `skyline-hero.png`, then `storefront.png` and `canyon.png`.

- **Presentation:** the new camera preserves the full lantern, spire and lattice crowns. The
  existing comparison cameras and building layout are unchanged. The three landmarks now
  read as separate silhouettes in this view, though the foreground residential towers remain
  visually busy and the cyan flying vehicle still catches too much attention at frozen t=12.
- **Sky/horizon:** softer cloud transitions and lower warm gain keep more attention on the
  buildings. Cloud illumination follows the three district anchors, with the port quieter.
  Settlements sit at different foothill elevations and the nearer ridge occludes the far
  layer. Round one still exposed a sharp mountain/fog seam; round two blends their bases into
  the horizon air. The distant blue band and repeated fringe grid are still conspicuous in
  `aerial` and `fly-75`; terrain/ground continuity and neighborhood layout need a dedicated pass.
- **Rain:** shorter, thinner, varied streaks are much less distracting in skyline views, while
  sodium/sign-lit rain remains readable in the canyon. Practical-light textures no longer
  clamp their edge lighting onto rain outside the city. No particle-count or draw-call increase.
- **Shops:** full-detail slabs have real 0.45 m recesses, with visible jambs and lintels in
  `storefront`. UVs stay aligned with the procedural shops. Closed bays have different finishes,
  small repairs and handles; entrance frames, interior brightness and canopy tube colour/on-off
  state vary by tenant. This improves depth and rhythm, but the shop interiors still look empty,
  the canopy slabs remain long/straight, sidewalks are too empty, and the cars remain boxes.
  These are deliberate remaining work, not solved by this pass's shader variation.
- **Asset QA:** rebuilt 38 slab/LOD/fringe assets using Blender 5.2.0, inspected all 114
  front/back/top previews in contact sheets and inspected the street-level runtime captures.
  Only the 12 base slab GLBs changed; the LOD/fringe outputs are identical. Recesses add
  34–106 triangles per base asset. Roof silhouettes, footprint extents and existing clutter
  remain intact. The workbench previews are dark and do not show runtime shop lighting, so
  they serve geometry review; `storefront` is the useful material/depth check.
- **Scene QA:** inspected all 17 viewpoint captures. Peak counts are 221 draw calls,
  1,117,796 triangles and 24 shader programs, within 250 / 3M / 25. The new `skyline-hero`
  uses 173 calls / 864,230 triangles / 24 programs. Counts include reflections. No hardware
  FPS claim is made from software rendering.
- **Verification:** typecheck, asset budgets, all 87 unit tests and production build pass.
  The first full visual run had 10 health passes and eight timeouts at varied capture/startup
  stages; all eight passed on retry (2.6 minutes total), including pixel-identical frozen-time
  captures. All 17 viewpoints therefore pass render health. The build retains its pre-existing
  large-JS-chunk warning. Baselines remain unapproved. The new `shots:health` command isolates actual rendering
  checks from image approval, while full `shots` still requires approved comparison images.
- **Next:** furnish one curated canyon block and improve close vehicles, then vary the fringe
  and reduce texture memory by quality. Texture compression, hardware benchmarking and broad
  facade/layout module extraction are not included in this first pass.

## Street-life refinement — 2026-11-02

### Shop interiors

- Added six Blender-rendered cards: convenience shelves/checkout, noodle counter/stools/kitchen/menu panels, repair bench/tools/equipment. The runtime ray-casts the existing room box, with tenant-dependent late-night opening shares.
- Inspected all 34 regenerated room cards, including the original residential and office sets, and the storefront/canyon captures. Furniture is distinguishable; the shelves give a better depth cue than the former empty box.
- Remaining weakness: white side walls dominate at grazing angles, and the two noodle variants are very similar. These are deliberately small window assets, not fully furnished walkthrough spaces. A later art pass should add wall wear and asymmetric hanging stock rather than merely brighten the shops.

### Vehicle assets

- Inspected all three Blender previews for each of the six vehicle assets (four rebuilt road variants; flying hulls unchanged), then moving cars in canyon/storefront and the new close delivery capture.
- The previous floating boxes now have readable tires, wheel openings, body/glass separation and sloped cabins. The taxi and van paint indices were corrected to match their preview palette; the van's side glazing was restricted to the cab.
- Remaining weakness: the van body is still angular and its glazing has no modeled cabin behind it. Paint has restrained lower-panel dirt, but close-up mirror housings, wheel-arch lips and cargo-door hardware would be the next useful geometry, rather than a full-body photographic texture.
- Each car/van is 362 triangles and about 11 KB; the taxi is 372 triangles. No export settings or asset budgets were relaxed.

### Layout and surroundings

- Ten static deliveries now occupy clear industrial verges. Their footprints avoid roads, buildings, lamps and furniture on all three tested seeds; the camera treats them as obstacles. `delivery` is a new close comparison view.
- Fringe neighborhoods share gently varying rotations and offsets, with lower/sparser buildings toward the edge. Arterial endpoints continue into curved approach roads, and buildings leave those corridors clear. The default layout keeps its 1,132 core buildings and places 1,812 fringe buildings.
- The first terrain captures were unacceptable: the ground-light shader covered the hills in orange sparkle. The second pass suppressed lights on slopes; the third also faded the flat distant light carpet and reduced terrain tessellation. The result gives the city a quieter transition into layered hills.
- Remaining weaknesses: the fringe still uses five simple shell families; some parallel rows remain visible, and the distant road/light pattern is scenic rather than a complete connected street simulation. The new hills and the sky's existing distant ridges have different detail scales. Further detail should target a specific outskirts viewpoint rather than add geometry everywhere.
- Walking and free-flight now respect terrain elevation. The cinematic path stays clear of the ground, including 4,000 sampled positions. No claim of hardware FPS is made from software-rendered captures.

### Verification

- Rebuilt the room atlas and all four road-vehicle variants through their generators, inspected every room card and vehicle preview, and inspected all 18 final scene captures. Milestone images and stats are in `docs/progress/street-life/`; `shops.jpg`, `storefront.png`, `delivery.png`, and `aerial.png` are the most useful entry points.
- Typecheck, asset budgets, production build and all 94 unit tests pass. All 18 viewpoints pass browser-error, nonblank-frame and scene-budget checks. Maximum counts are 222 draw calls, 1,486,212 triangles and 24 programs against limits of 250 / 3M / 25. The existing production bundle-size warning remains.
- Final full `npm run shots`: all 19 health tests pass (18 viewpoints plus pixel-identical frozen-time reloads). The 18 baseline comparisons fail because approved images are absent; no baseline was created or approved. The final run completed in 5.9 minutes without retries.

### Review fixes (traffic loops)

- Cars shrank to nothing at every T-junction: 152 of 200 lane ends were inside the city. Now 737 cars on 6 loops keep full size through junctions and turn smoothly (chord-based heading through rounded corners). Checked in a temporary view over a T-junction at three frozen times.
- Remaining weakness: one loop is 16.5 km and all its cars share one speed, so traffic moves in lockstep; crossing streams can briefly overlap in a junction.
- Parked deliveries now alternate van / car per vehicle, not per street edge.

### Road vehicles, lofted bodies

- Sedan, hatchback, upright Tokyo-style taxi and one-box van now read as distinct types at street level: raked windscreens, crowned bonnet and roof, pillars, wheel arches with dark liners and sills, door seams, handles, mirrors, bumpers, plates and wide lamp clusters. Checked all previews plus `canyon` and `delivery` on the real GPU.
- Still faceted (flat shading over 13-point sections), and glass reads near black with little reflection; wheels are 10-sided.

### More car models and paint

- Ten road models now: sedan, hatch, wagon, coupe, SUV, kei, yellow and black taxis, van, box truck. The box truck's cargo box and the kei's tall box read clearly; the coupe is the weakest (its fastback is short at street distance).
- Paint varies per car (white, black, grey, silver, navy, red, green, beige, blue, mint). Under sodium light the pale colours converge on cream and navy reads near black; reds and greens survive. Checked `canyon` at t=15 and t=60 and `storefront` on the real GPU.
- Door handles on the box truck land on the cargo box (handles follow the B-pillar seam).

### Island

- From the air (`aerial`, `fly-75`) the city now ends at a rounded coast with a lit waterfront, dark water, and a warm band of mainland lights under dark foothills across the strait. `harbor` (from the sea) is the best new shot: skyline over long vertical reflections.
- The island band reads as dense mid-rise on a regular grid; it is plainer than downtown (fringe shells only, no signs or props), so it should stay a frame, not a destination.
- Weak: the mainland is only painted light, flattened by fog past ~2 km; its shoreline is stepped from straight above (100 m ground cells, only seen from the debug top view). The promenade is bare apart from lamps: no railings, piers or boats yet. The `horizon` view (port anchor) now looks along the southern ring road rather than at a port.

### Car lights

- Head and tail lights now bloom; red streaks trail behind cars on the wet road and oncoming headlights throw white streaks toward the viewer (`canyon` at t=40 shows both). Headlight pools ahead of cars are subtle at street-camera distances; only the nearest 24 cars light the road, so distant traffic has lamp glow but no pools.

### Performance baseline (2026-11-02, M5, 1440×900 @2x, high = 1.5× pixel ratio)

- GPU median / p95 per frame: canyon 9.3 / 15.7 ms, storefront 8.6 / 14.3, aerial 10.5 / 19–22, harbor 7.8 / 13.4, fly-75 9.8 / 17.3. CPU ~1–2 ms. JS heap ~70 MB, GPU process ~1.17 GB.
- So ~40–55 % GPU headroom at 60 fps; aerial's p95 spikes are the closest to the budget. Room for pedestrians or signs on the island band, but each should be checked with `npm run perf`.

### Office mid-rise glass

- midrise_a's office body is now the commercial glass skin (crisp at street level, interiors behind lit panes) instead of the photo facade, which blurred and shimmered close up. Towers stay photographic by human call: a procedural tower trial (curtain/glass skins) read worse on the skyline and was reverted.

### Island band life

- Quiet band streets are lit now and the ring road and avenues carry shop signs over lit canopies; still much calmer than downtown, as intended. Blank side walls show along the ring where lots face cross streets.
- Perf could not be confirmed on this change: the machine was in a slow state (every view ~32–40 ms, the previous commit equally slow back to back), so the number is environmental. Re-run `npm run perf` on an idle machine.

### Junction signals

- Queues form at junctions and brake lights glow red on the wet road behind waiting cars (`canyon` t=30). About a quarter of cars wait at a light at any moment; mean speed ~3 m/s.
- No visible traffic-light heads yet: cars stop at invisible signals. Turning streams within one phase (left turn vs oncoming) can still cross in a junction.
- Perf not confirmed: the machine's GPU was busy with the user's Chrome (GPU helper ~23 % CPU, WindowServer ~43 %), reading ~35 ms for every commit; CPU per frame unchanged at ~1 ms.

### Z-fighting sweep

- The flicker along the base of the mid-rise glass bodies (and earlier on the photo facade) was the podium parapet's outer face sharing a plane with the body wall at the back. The same flush-parapet pattern was in most generators; also walk-up veranda posts, car-park deck corners and landmark caps. Not reproducible in stills (it depends on the camera's sub-pixel position), so the fix is verified by the geometry scan rather than screenshots.
- Left: ~44 assets with small overlaps (parapet boxes overlapping each other's tops at corners, LED-strip ends, soffit slivers), all under 25 m² and mostly on roofs.

### Traffic signals and pedestrians

- Signal heads read clearly at junctions and switch red/amber/green in step with the queues; amber blooms nearly white.
- Walkers under black and clear umbrellas fill the downtown sidewalks; blocky up close (box bodies, no walk cycle beyond a bob) but right at the distances the cameras see them. They pass through bins, kiosks and each other.
- Perf (idle machine, 1440×900 @2x high): canyon 9.8 ms GPU (was 9.3), storefront 11.3 ms (was 8.6); CPU ~1.5 ms.

### Over the night

- Ten minutes in, the skyline is visibly sparser (whole floors dark on the photo towers, fewer residential windows), small shops have their shutters down while convenience stores glow; rain thins and returns in waves. Windows switch off individually (a light going out), not as a fade.

## Typeset signs — 2026-11-13

- Checked `build/previews/signs/designs.png` (all 144 designs) and `facade`, `fly-25`, `storefront` and `tower-detail` on the real GPU.
- The typeset signs sit beside the artwork without standing out as a second system: real words (薬局, パン, 映画, カプセル) in five faces, as neon, thin tube, lightbox and plate.
- Weak: lightbox faces are one flat tone (no hot spots from the tubes behind, no dirt); every design has the same two or three layouts per board shape; icons are thin line drawings next to heavy type; outline lettering in the heavy faces fills in at small sizes. Captions in Latin are all Barlow Condensed.
- Weak: dead parts now kill a whole character, which is right for lightbox letters but too tidy for bent-glass tubes.
- Tower wordmarks are cleaner than the stroke letters but small on the widest crowns (400 px across up to 34 m).

## Fresh slice — 2026-11-13

- Checked `corner`, `under`, `platform`, `deck`, `above`, `skyline` frozen and with the clock running (docs/progress/fresh-slice/, build/shots/next/).
- Works: the viaduct, deck and stairs give the street a second level at once; lamps, signs and shop glass light the wet road without a single light object; the skyline holds from the air with distinct windows near and an even glow far; trains and queues at the signal make it feel inhabited.
- Weak: too dark between the shopfronts. Sidewalks and the viaduct's underside go to black and the frame leans on the shops.
- Weak: everything is a box. Cars, trains, stairs and the station read as blockout, not design. The platform at eye level has almost nothing on it.
- Weak: glass towers light in a regular tenant pattern, a barcode from above. Shop interiors are one procedural room with noise for goods.
- Weak: `corner` has a wall across its left third.

### Fresh slice continuation — lighting and corner composition, 2026-11-13

- Inspected all six frozen and running screenshots after the final pass. Saved the frozen images and measurement report in docs/progress/fresh-slice-lighting/; original blockout images retained.
- The crossing and wet-road foreground now lead into corner. The building on the left has a readable base instead of a wall cropped against the lens. It still occupies a large part of the shot; this is improved staging, not final composition.
- The underside of the viaduct, covered sidewalk, station platform and deck now read around the existing fluorescent fixtures. First pass was too green and broad; reduced spill gain from 1.8 to 1.15. Sodium and shopfronts still provide the warm contrast, without raising exposure or flattening the sky.
- Harsh remaining issues: smooth, untextured platforms look like brown plastic; the big blank viaduct planes need joints and beams; station vending machines are luminous slabs, stairs lack convincing supports/rails, cars remain toy boxes. The raised lighting makes these deficiencies more obvious. Next work should be the station kit before expanding the city.
- The spill map is an approximation with no occlusion; light can bleed through elevated slabs. Above/skyline retain their previous lighting hierarchy, including the unresolved barcode glass facades.
- Baseline measured this session: 32 calls, 259,355 tris, 7.1–8.7 ms median, 555–561 MB GPU process. Final: same calls/tris, 6.7–8.2 ms median (p95 8.0–10.2), 566–578 MB. Timing differences are run noise, not a claimed speedup.
- Verification: next:shots 6/6 pass, check passes, 97 unit tests pass, production next:build passes. No Blender previews required because no generated assets changed. Shader compiler failure in the first run was fixed before visual acceptance.

### Fresh slice — fixture light reworked, 2026-11-14

- Checked `under`, `deck`, `platform`, `corner` before and after, then all six through the gate (docs/progress/fresh-slice-spill/).
- Better: the underside of the viaduct and the canopies are dark again and the light sits where it lands, on the covered sidewalk, the platform floor and the lower walls. The top of the pedestrian deck is no longer lit by the tubes under it. The noir contrast the first spill pass flattened is back.
- Weak: the pools are soft discs with no shadow of columns, railings or people; on the platform the train's side stays dark because the tubes are over the platform, not the track. The deck's walking surface is now lit only by the street lamps and reads dim.
- Weak: still no occlusion between layers, so a faint canopy glow reaches the road.
- Cost: median frame 6.7–10.4 ms over three gate runs, 6.0–7.3 ms for the previous version in one run. Run-to-run spread is about 1.5 ms, so the extra two samples cost between nothing and 1 ms. The figure of 6.6–8.2 ms in commit 79d91b0's message was written before the run and is wrong.

### Fresh slice — suspended monorail, 2026-11-14

- Checked `line`, `platform`, `deck`, `under`, `corner`, `above`, `skyline` (docs/progress/fresh-slice-monorail/).
- Works: the twin girders with their light lines are the strongest shape in the street now and read at once as a suspended line; `line` with cars queued under it is the best frame the slice has. Hanging cars with a lit window band and a skirt line look like a vehicle of this city rather than a commuter train on a bridge.
- Weak: everything is still a box. Girders and piers have no joints, brackets or cable trays; the cars have no doors, no visible interior, and the taper is three steps. The platform is a slab with dark glass and one vending machine every 16 m.
- Weak: the south stair is a 13 m solid ramp of blocks on the sidewalk, and the portal legs pass through the pedestrian deck.
- Weak: on the platform the train's side is unlit; the window panes are flat white cards.
- Frame time not judged this session (GPU shared with another Chrome; the previous commit read the same 12–16 ms).

### Fresh slice — monorail detail, 2026-11-14

- Checked all eight gate views plus close-ups of the car side at the platform, the nose, the south stair, the deck notch and a pier (docs/progress/fresh-slice-monorail-detail/).
- Works: a train standing in the station now reads as a vehicle. The lit interior through real openings (ceiling strips, seat backs, silhouettes) does most of it; the recessed doors with lit thresholds line up with the screen gaps and floor markings, so the platform says where to stand. The edge tube line makes the side facing the platform the brightest white surface in the frame instead of a dark slab.
- Works: the stairs are open steel stairs now, with a landing on columns; from under the platform and in `line` they read as walkable, not as ramps of blocks.
- Weak: the nose is better, but from the side it still shows its slices as a staircase under the raked glass, and the glass floats a few centimetres above the steps.
- Weak: the station name board is meaningless stroke glyphs that read as "MOF" or "33エ" in pseudo-Latin. It needs a real typeset name (the sign atlas lives in `art/`, which this task could not touch).
- Weak: the platform screens are flat dark-teal walls that fill the lower third of `platform`. They need to read as glass (lighter, with a frame and a reflection hint).
- Weak: the girders and piers are near-black under the night fill, so the ribs, joints, plates and braces that were added barely register from the street. The rail on top is the only new detail that reads at distance. The geometry is there, but it needs light (a grazing wash from the lamps, or a lighter hull colour).
- Weak: the doors stay shut through the 12 s dwell, and the passengers are two boxes each. They hold up through a window and not closer.

### Fresh slice — road vehicles, 2026-11-14

- Checked all eight gate views plus three close-ups of a queue at the -50 junction (front, rear, side) (docs/progress/fresh-slice-vehicles/).
- Works: a queue now reads as different vehicles. The taxis' roof signs are the first thing you see in `line`; the van in `under` has a recognisable cab-and-box silhouette; kei cars are visibly shorter and taller than sedans. From the side the sloped glasshouse, the wheels in dark arches and the taxi stripe make the sedan read as a car, not a box with a box on it.
- Works: plates, grilles and the paired lamps give each front and rear a face. The vacancy lamp catches the eye when a taxi faces the camera.
- Weak: everything is planar facets. Up close the cars look like low-poly game props from 2000; there is no rounding at the bonnet, roof or wheel arches.
- Weak: the glass is an opaque dark block. The warm interior hint is too faint to register except on dome-light cars, and there are no heads. At night a real queue shows lit dashboards and silhouettes.
- Weak: the wheels do not turn, and the hubs are lighter than the bodies of dark cars, so on a black sedan the wheels read as two beige octagons.
- Weak: the simulation spaces every car as 4.4 m long, so kei cars leave large gaps in queues and vans sit a little closer than they should.

### Fresh slice — signs, 2026-11-14

- Checked all eight gate views and four facade close-ups along the main street (docs/progress/fresh-slice-signs/).
- Works: text fills its board now. 書店, 美容室 and 茶 in `line` read at a glance, and the street finally looks like the human's Nanjing Road reference: tall lit blades stacked down the canyon, each a different size.
- Works: blades sit on the piers between window bays with arms up their height, and balconies no longer pass through them. Over the deck they clear the walkway.
- Works: the signboard bands make each shopfront one unit, so a short word no longer leaves a bare wall.
- Weak: broken characters on pale lightboxes read as dark ink, which looks like a typo, not a dead tube.
- Weak: the LED towers do not animate. In the reference, the bulb borders chase and the faces cycle.
- Weak: signs are still flat 22 cm cards; lightboxes need a visible box depth and channel letters need returns.
- Weak: the rooftop channel letters are small against tall buildings; real crown signs are a floor or two high.

### Fresh slice — full size, 2026-11-14

- Checked all eight gate views (docs/progress/fresh-slice-full-size/).
- Works: the street views gained a lot. Taller housing walls the main street in `line` and `flyover`, so the monorail runs in a canyon like the concept's, and the towers at the east end close the view.
- Works: the far ring now meets the city's edge, so from `skyline` the city reads as continuous to the hills.
- Weak: from `skyline` the city is a grid of separate boxes with dark ground between them. The concept is one continuous mass of slabs with rooftop clutter, and ours has flat dark roofs.
- Weak: a dark fogged band between the far ring and the hills; the concept's horizon glows.
- Weak: the far facades are a pale grey-and-amber mosaic, cooler and busier than the concept's warm windows on dark walls.
- Weak: away from the main street, housing has no AC units, balconies or rooftop tanks, the things that make the concept read as Hong Kong.

### Fresh slice — towers and massing, 2026-11-14

- Checked all eight gate views plus close-ups of the business district (docs/progress/fresh-slice-towers/).
- Works: the business district now reads like the old version: photographic curtain walls, lit floors in tenant runs, setbacks, antennas, logo crowns and LED edge lines. From the street, the towers at the end of the main street finally look like a skyline, not a mosaic.
- Works: housing walls are dark with scattered warm windows; the pale barcode is gone everywhere.
- Weak: most housing is still a box or a box with a step. The old version's slabs, walk-ups and estates had balconies, cores and wings in their geometry.
- Weak: from `skyline` the far ring is scattered boxes with dark ground between them; the old version's crowd of towers was denser and taller.
- Weak: cranes are unlit black bars; one crosses the `above` frame.
- Weak: no triangle headroom left (599k of 600k in `above`).

### Fresh slice — station housing pilot

- Reviewed all eight standard shots and two elevated angles of the deck-side block. The
  tiled corner, paired slab balconies and recessed core, and offset taller wings read
  together best in `docs/progress/fresh-slice-housing/housing-block.jpg`. At street level
  the station roof and deck obscure most of the upper forms. In the elevated view the
  recesses give the facades depth, but the balcony faces are still flat strips and the
  tiled upper walls are too dark to read clearly from across the street.
- The eight-view gate passed at 38–53 calls, 6.0–10.2 ms median and 779–812 MB.
  `above` reached 599,811 triangles out of 600,000. The optional east-side orbit still
  submits 609,795 triangles, so there is little margin beyond the fixed views. The
  west-side review camera submits 593,583. No budget changes.
- `npm run check`, all 97 unit tests and `npm run next:build` passed. The pilot uses
  runtime geometry, so there are no generated assets or Blender previews to rebuild.

### Fresh slice — tower facades and manual cameras

- Compared the street, aerial, and manual exploration shots. Textured upper offices have
  more visible depth and surface variation. Reduced rooftop glow leaves the windows and
  crowns easier to distinguish. The far skirt still has dark gaps and office textures
  repeat on some neighboring towers.
- Both manual modes loaded directly. Chromium exercised drag-to-look, street movement,
  boosted ascent with the city clock frozen, and switching to a fixed view and the flyover.
  Automated Chromium did not engage pointer lock, so drag-to-look is available on the
  focused canvas. Walking is street-level, with static collision and no stair traversal.
- The final eight-view gate passed with 38–53 draws, 351,567–578,535 triangles, 6.7–8.6 ms
  median and 778–801 MB. The highest standard view dropped by 21,276 triangles from the
  station housing pass. Typecheck, asset checks, all 97 unit tests and the production build passed.

### Main app performance — A0: where the GPU memory goes, 2026-11-14

Baseline, `npm run perf` ×3 (1440×900 @2x, high, idle GPU): median GPU 7.7–10.7 ms, p95
13.5–25.9 ms, GPU process 1,736–2,037 MB. `shots:all`: 70–230 draw calls. Shots at frozen
time are pixel-identical between runs, so before/after pairs can be diffed exactly
(`build/shots/before-A/`).

Method: GPU process `footprint -v` at storefront, split by region size, plus a WebGL hook
that tallies every texture, render buffer and vertex buffer the page allocates, plus groups
switched off one at a time with a temporary `?memoff=` switch (not committed).

| Share | MB | Notes |
|---|---|---|
| Chrome GPU process, empty WebGL page | ~370 | Fixed; not ours |
| Sign art atlases (`art/external/textures/signs`) | ~270 | Five RGB images up to 4000×3840, uploaded as RGBA8 with mips |
| Tower texture arrays (diffuse, emissive, normal) | ~195 | 3 × 2048²×3 layers, RGBA8 with mips |
| Walls + interiors | ~45 | |
| Everything else deterministic | ~250 | Render targets ~135 (3 half-float + 3 RGBA8 + 3 depth at 2160×1350), sign designs 43, lamp/sign light maps 32, glass cube 8, buffers 23 |
| **1.3 MB driver buffers** | **600–860** | Varies run to run; see below |

**The largest single share is not textures.** The GPU process holds 450–860 separate 1.3 MB
allocations (`IOAccelerator (graphics)`) that exist only when facade-material instanced meshes
are drawn. Facts established:
- Switching the facade instances off, or drawing them with `MeshBasicMaterial` or a plain
  `MeshStandardMaterial`, removes them all. Their vertex, index and instance buffers total only
  ~21 MB.
- They scale with the number of facade meshes drawn (49 full-detail building meshes ≈ 390
  regions; lamps and signals ≈ 15), not with resolution (same size and count at 1x), not with
  the startup cube captures (389 remain without them), and not with any one texture input
  (glass cube, lamp map, sign map). Freezing the per-frame instance-buffer rewrites saved only
  ~100 MB.
- They are all allocated by the time the scene is ready and do not grow afterwards.
- **Not reproduced in isolation**: a test page drawing 100 instanced meshes with the real
  facade material, its textures, the height fog, a half-float target, varied surface codes and
  per-frame instance rewrites allocates none. The trigger is something else about the app's
  draws. The root cause is open.

Textures are still the largest share that can be cut with a known technique, so the step
order stays A1 → A4. The 1.3 MB buffers are logged as an open question; at 600–860 MB they
decide whether the 1.2 GB target is reachable.

### Main app performance — A2, A3, A4, 2026-11-14

- **A2, road reflection: no change.** `src/scene/reflection.ts` already renders at quarter
  resolution on every preset, and main passes the reflection a 0.25 LOD bias, so street
  furniture leaves the reflection at 55 m (the slice's limit is 90 m), vehicles and building
  LODs scale the same way, and lamps and signals stay because they emit light. The one part
  never culled is the merged street-prop and park-tree mesh (~120k triangles, one draw).
  Leaving it out of the reflection made no measurable difference (canyon, storefront, aerial;
  two A/B rounds; deltas within ±0.4 ms run noise), so it stays.
- **A3, distance cut-offs: no change.** Facade instances are already culled per instance on
  the CPU against the frustum, with per-asset distance limits (street furniture 220 m ×
  quality LOD scale, vehicles at ~250 × their radius, buildings through their LOD ladders).
  Lamps, signals and park trees are kept at any distance on purpose. That matches the slice's
  idea and is finer-grained than its 250 m chunks. Triangles do not limit GPU time here (see A2).
- **A4, gate:** `scene.maxGpuProcessMB` = 2100 in `pipeline.config.json`, enforced by
  `npm run perf` on macOS at 2x/high. It is set above today's 1,736–2,037 MB so the gate
  starts green; lower it to ~15 % above the measured result once A1 lands.
- The p95 spikes (13.5–25.9 ms against a 7.7–10.7 ms median) are not explained by geometry.
  They are the next thing to profile after A1.

### Main app performance — A1 and A5: compressed textures, flat varyings, 2026-11-14

Result, `npm run perf` ×3 (1440×900 @2x, high): GPU process **784–797 MB** (was 1,736–2,037),
no late frames in any view. Draw calls and triangles are unchanged (max 230 of 250).

- **A1, KTX2.** The nine tower maps, walls, interiors and the five sign art atlases are UASTC
  KTX2 (`npm run textures`, `src/materials/ktx2.ts`): 8 bits per pixel on the GPU instead of 32.
  Texture share ~510 MB → ~140 MB. Files: 51 MB, not committed. Encode: ~4 min once.
- **Look.** All 20 viewpoints against `build/shots/before-A/`: mean difference 0.04–0.52 of 255,
  0.00–0.08 % of pixels off by more than 24. Checked by eye at 2x on the worst blocks of
  `fly-50`, `tower-detail`, `landmarks` and `storefront`: lit windows keep their edges, no
  blocks, sign text unchanged. The difference is mostly the mip filter (encoder vs. the GPU's),
  visible only when flipping between frames. Pairs in `docs/progress/perf-A/`.
  Harsh view: far facades are a hair softer in `fly-50`; nobody would see it without the pair.
- **A5, the 1.3 MB driver buffers: cause found.** They are index buffers. GL takes `flat`
  varyings from a triangle's last vertex, Metal from its first, so Chrome's Metal backend keeps
  a rewritten index buffer for each draw of a shader that has `flat` varyings (the facade and
  sign shaders do; plain MeshStandardMaterial does not, which is why swapping the material
  removed them). The same mechanism explains the 8–16 GB BatchedMesh incident: one rewritten
  buffer per sub-draw. Evidence: making the varyings smooth took the 1.2–1.5 MB regions from
  643 to 1 (1,657 → 795 MB); pooling all vertex data into shared buffers changed nothing (644);
  a tenth of the triangles still left 407.
- **Fix:** `WEBGL_provoking_vertex`, first-vertex convention, set in `createRenderer`. Same
  795 MB, shader untouched. With and without it: 0 differing pixels in `canyon`, `glass` and
  `aerial`, 1 in `fly-50`, 17 in `tower-detail`, each by 1/255.
- **Not covered:** browsers without the extension keep the old memory use (nothing breaks).
  Only Chrome on Apple silicon was measured.
- **Frame time.** The old perf numbers were skewed: Playwright polled in animation frames, so
  every second sample was an empty frame. Fixed. Real frames are bimodal for a static picture
  (aerial 10 or 17 ms, harbor 8 or 12 ms) and none arrive late, which fits the GPU clocking
  down when it has slack. So the brief's "p95 under 14 ms" cannot be judged with a timer query;
  the test now reports the full-clock cost (`fast`: 8.0–13.7 ms) and late frames (0 %).

## Monorail, Part B (2026-11-15)

Brief: `docs/PERF-MONORAIL-PLAN.md` Part B. Images: `docs/progress/monorail/`.

What exists: a 534 m line of 18 T-piers on a raised median down road 1, twin box girders with
ribs, cable tray, walkway rail and a cyan light line underneath; a station at s = 129 m with
side platforms, platform screen doors aligned to the car doors, a roof on five portal frames,
a deck over the north sidewalk, open stairs to both platforms; two three-car trains that
shuttle between the end piers and stop at the station (train 0 stands there at t = 12).

Harsh critique:
- **Nose.** Better than the slice's block, still the weakest part. The glazed mask is one flat
  black: no cab, no reflection, no wiper or frame line. From the platform it reads as a hole.
- **Car hull** reads warm beige, not white: the scene's light is sodium. Correct for the light,
  but the cars lose the "clean white machine" contrast with the grimy street.
- **Girders** are near-black from the street except their light line; ribs and joints barely show.
- **Station from the street** (`monorail-line`) reads well: portal, roof soffit tubes, stairs.
  From above (aerial) the line is close to invisible: no roof-level light marks it.
- **No station name.** Boards are lit blanks; the sign system could put real text on them.
- **Deck** butts against shop fronts with nothing on it; it needs people and a sign or two.
- **Rain falls through the station roof**: the rain is a camera-relative box with no occluders
  (`src/scene/rain.ts`). Left as the brief says.
- **Walkers** pass close to stair stringers (0.3 m) but do not intersect them; nobody uses the stairs.
- **`glass` viewpoint** now has the girder across its upper left: it stands under the line's
  east end. Every other pre-existing view is pixel-identical (mean diff ≤ 0.02/255).

Budgets (shots, 1280×720): +2 to +6 draw calls per view (limit 8), worst 234 of 250 on
`monorail-platform`; +35k to +42k triangles (limit 80k); programs 25 (unchanged). GPU process
733–828 MB (gate 920). Frame time: canyon 9.3 ms, storefront 9.1 ms (inside A's ranges); an
A/B against the pre-monorail commit on aerial and fly-75 showed no difference (CHECKPOINT.md).

## Monorail surfaces (2026-11-15)

Brief: `docs/3d-tooling-research-2026-11.md`, task 1. Images: `docs/progress/monorail-surfaces/`
(`<view>-before.jpg`, `<view>-after.jpg`).

Before, in the main app (not the slice): the platform floor was the dark weathered concrete the
plinths use, smooth and brown from the platform view. Girders, pier shafts and arms, portals and
deck beams were plain car paint, with no atlas and no relief, so each was one flat dark plane;
from the street only the girders' light lines read. The pier plinths and footings already had
the concrete atlas and were fine.

Change: no new texture. The girders, pier shaft, cap, arm and brace, the portals, the roof edge and
the deck beams use a new painted-steel surface (light grey paint over the atlas's bolted slate
plates, with rain streaks and relief). The stair stringers, landing columns, bearing plates and
ribs use the same surface in silver. Platform, deck and landing tops are a 30 cm tiled floor, and
slab sides are concrete.

Critique:
- Works: from `monorail-line` the girder flanks, ribs, T-arms and portal beams now separate
  from the night instead of merging into it; the pier shaft shows plate seams and streaks
  in `monorail-under`; hangers on the platform show bolt rows up close.
- Works: the platform floor reads as a tiled station floor, with its grid foreshortening
  toward the train, where before it was a brown slab.
- Weak: the girder webs are still dark from the street. Paint alone cannot fix that: nothing
  lights them at 12 m. A grazing wash from the girder's own light line, or uplight from the
  street, is the next step, and that is lighting, not surface.
- Weak: the floor tile is warm brown under the sodium-tinted fill and the tubes overhead do not
  make it any cleaner; a real station floor would read lighter and greyer.
- Weak: the frosted balustrade and screen-door panels are still luminous beige slabs, the most
  "plastic" thing on the platform now. Out of scope here (lit-interior surface).
- Weak: plate seams repeat every 1.5 m by mirroring, regardless of where the ribs are, so up
  close the seams and the rib geometry do not line up.

Budgets (shots, 1280×720): draw calls, triangles and programs unchanged on every view (worst
234 on `monorail-platform`, 25 programs). `npm run check` passes; coplanar overlaps are
identical to before. `npm run perf`: the first after-run (canyon 9.9, storefront 9.7, aerial 11.0,
harbor 7.8 ms `fast`, 0 % late, GPU process 788–818 MB) sits inside checkpoint A's idle ranges.
Then the machine went busy (another Chrome tab rendering): fly-75 and every view of the
before-run read 35–42 ms. Rerun on an idle GPU (the parent commit's shader and GLBs against
this one; all pass, 0 % late everywhere), GPU `fast` / p50 ms and GPU process MB:

| View | Before | After (two runs) | GPU MB before / after |
|---|---|---|---|
| canyon | 13.0 / 17.8 | 14.8 / 15.0, 13.3 / 18.2 | 789 / 734–789 |
| storefront | 10.5 / 16.7 | 9.3 / 14.2, 9.9 / 15.6 | 799 / 741–798 |
| aerial | 12.9 / 18.6 | 13.2 / 18.5, 11.6 / 19.1 | 795 / 787–794 |
| harbor | 9.2 / 14.0 | 9.9 / 13.0, 8.5 / 13.3 | 795 / 768–795 |
| fly-75 | 12.5 / 19.4 | 10.9 / 16.9, 10.5 / 17.1 | 795 / 782–795 |

No measurable cost: the differences are within run-to-run noise and go both ways. Memory is
unchanged, as expected with no new texture, mesh or program.

## sand3d trial (2026-11-15)

Brief: `docs/3d-tooling-research-2026-11.md`, task 2. Images: `docs/progress/sand3d-trial/`
(rows: current `car_a`, then sand3d at default resolution, then 24, 16 and 12 sides per section).
Trial code lived in the session scratchpad, so nothing in `public/` changed.

Setup: sand3d 1.6.3 (PyPI wheel, sha256 `ea9f7199…aa58aa8`, pure Python, needs only `bpy`,
`bmesh` and `mathutils`). Its metadata pins `bpy >=5.2,<5.3`. I unpacked it into a scratchpad
directory on `sys.path` without the dependency, and it runs in Blender 5.3.0 (bundled Python
3.13.13, `--background --factory-startup`). At exit Blender logs `ERROR incorrect subclassing
of SRNA 'Object'` from sand3d's `atexit` cleanup of the methods it adds to `bpy.types.Object`,
but the exit code is still 0. No network, subprocess or telemetry code in the package.

Asset: `vehicles/car_a` (sedan, 4.6 × 1.8 m, 914 tris, 24.0 KB). Lower body and greenhouse are
two `s3d.body` solids built from car.py's own sedan keyframes (plan width, beltline, roof,
sill), joined; the wheel arches are cylinders cut out, then filleted. The mesh then goes through
the repo's `MeshBuilder` for surface codes and plan UVs, and car.py's own wheels and lamps are
added. The repo's `GenContext`, `export_glb`, `previews` and `optimize` are used unchanged.

Step 3 answers:
- **Triangles: fails.** sand3d tessellates for CAD in millimetres: a fixed 0.05 mm chord
  tolerance, at least 24 segments per circle, 96 sides per superellipse section, 48 extra
  sections along a curved body. None of these are parameters. At default the car is 13,978
  tris (body 11,768 faces), 167 KB, 9× the 1,500 budget. It only fits after patching the
  private module constants (`profile.SUPERELLIPSE_SIDES`, `solids.BODY_SECTIONS`,
  `_core.TURN_MIN/MAX`): 24 sides is 1,602 tris (over budget), 16 sides 1,170 tris and 24.2 KB,
  12 sides 888.
- **Look at budget: fails.** At 16 and 12 sides, smooth normals over such coarse superellipse
  sections shade as lumps and dents on the bonnet and flanks, worse than the current flat
  facets. Only from about 32 sides up (2,405 tris) is the surface clean. Even at default the
  shape is a soap bar: superellipse sections round everything, so there is no crisp shoulder
  line, flat bonnet or boot edge, and those are what make a car read as a car. A sharp-shouldered
  car needs more solids and booleans, so more triangles.
- **Shader data: passes, but only via MeshBuilder.** The optimized GLB has `COLOR_0`,
  metre-scale `TEXCOORD_0` and `NORMAL`, with the same 6 surface codes as car_a; car_a has no
  `_NAME` attributes. sand3d's own `export` writes glTF materials, not these codes, so every
  sand3d asset would need this conversion step. Classifying glass per face gave a jagged border
  in this trial; splitting at the beltline would fix that.
- **Determinism: passes.** Two runs give byte-identical GLBs, raw and optimized, at default and
  at 16 sides.
- **Coplanar: passes.** The repo's scan (run on a scratchpad copy) finds no overlaps over
  0.05 m² in any trial version.
- **Normals after export: pass as built.** Smooth faces with sharp edges where the surface code
  changes or faces meet above 50°, and they export as such. The problem is the coarse
  tessellation under them, not the export.

Not tested: the monorail nose; it would hit the same density limit.

Verdict: reject. The repo needs low-poly surfaces with designed rounding, and sand3d's
smoothness comes from CAD density it does not let you set. build123d (OCCT) tessellates the
same way and adds a second runtime, so it is no better a fallback. Cheaper next step: make
car.py's loft itself rounder. Add two or three points at the shoulder and roof edges of
`_ring`, and give paint faces smooth normals with sharp edges only at glass, rubber and the
shoulder. That rounds the corners for roughly +200 tris and needs no dependency.

## Facade rows and ribs (2026-11-15)

Reported: tower facade photos cut by other models and materials (a half window row at the base,
ribs crossing windows). Images: `docs/progress/facade-grid/` (left before, right after), new
viewpoints `tower-base`, `tower-corner`, `tower-ribs` on the ribbed tower_c by the hero street.

Causes, all confirmed:
- **Tier base and wrap seams.** The atlas started every tier at its photo rect's bottom edge,
  which cuts through a window row on every facade (osaka mid-window, real_glass mid-pane). The
  importer measured floor periods but never where the floor lines fall, and several periods were
  wrong (osaka 0, glass_sky 1, real_glass 1, 3), so rows also drifted off the wrap.
- **Layout scale.** Towers are the only scaled assets (0.59-1.35 vertically, 0.70-1.0 across) and
  every facade shader cancelled the scale to keep cells at real meters, so a tier built as whole
  floors ended mid-row under its band, and an office base or podium mid-cell.
- **Ribs.** `tower_structure` ribs were `trim` (per building that can be the ceramic tile, a light
  ladder on a 16 cm fin) on a 6-8 m pitch with no relation to the bays: they crossed windows.
- Checked, not a cause: UVs. A new scan of every window and atlas face in all 142 assets found no
  stretched or sideways mapping. The "giant blurred window" in the second report is most likely
  the glass reflecting a neighbouring tower (uGlassEnv); not changed.

Fix: the photo grids (`tools/textures/facade_grid.py`, overlays verified on all 21 facades),
facade modules on every window and atlas face with a whole-cell fit in the shader, ribs as metal
on bay lines, the slant crown's glass on face-local UVs. `npm run facades` enforces it.

Critique:
- Works: `tower-base` now shows a full window row sitting on a half spandrel above the office base,
  where it showed half a row; ribs read as dark fins standing on the piers between bays.
- Works: corners end on a bay line on both faces (`tower-corner`).
- Weak: the scaled towers' podiums are squashed (4.8 m storey to 2.8 m at 0.59): the fit keeps it
  whole, so the shopfront is a squat single storey. That is the layout's vertical scale acting on
  the base; scaling only the shaft would fix it.
- Weak: 8 warnings remain where a narrow face is drawn with stretched cells (walkup_b's 6.4 m
  podium as one 6.4 m shop, walkup_d's 4.8 m side as two 2.4 m windows, commercial_e's 4.8 m glass
  lobby as one tall floor). Honest, visible on close look; fix in those generators if it matters.
- Not touched: exoskeleton braces are still `trim` (tile possible on a diagonal brace).

Budgets: draw calls, triangles and programs unchanged in all 26 shots views. `npm run perf`
(idle): canyon 9.7, storefront 9.5, aerial 10.4, harbor 8.0, fly-75 10.0 ms `fast`, 0 % late,
GPU process 803-811 MB (789-799 MB before: +~12 MB for the module attribute; gate 920).

## Facade rows and ribs, round 2 (2026-11-15)

Reported after round 1: rows still cut where tower tiers meet their base (five screenshots), and
photo windows much bigger than the procedural windows below them. Images:
`docs/progress/facade-grid-2/` (left the report, right now), `photo-grid-edges.jpg` (every
facade's grid top and base edge). New views `tower-flush` (tower_e) and `tower-setback` (tower_f).

Causes:
- **Grid edges on sills and frames.** Round 1 found floor lines from roughness and luminance;
  the strip sheet showed about half the facades put a window row right on a tier's base
  (os0, os3, re0, re2, re4, gl2). Now from the source window mask, both edges snapped to a real
  band, period derived between them. All 21 checked on the strip sheet.
- **Two window scales.** The photos are at true scale (3.8 m floors, 1.6-9 m bays, panes 1.5-2.5 m),
  but the office band under every tower used procedural punched windows of 1.0-1.5 m at 3.6 m
  floors. Not a scale bug; two systems meeting at a line. The photo now runs down to the podium.
- **Set-back tiers.** The ledge's edge and parapet hide the foot of a set-back wall from the street,
  whatever the UVs do; the dark band now sits there instead of a window row.
- Stripe accents crossed windows; now on bay lines.

Critique:
- Works: `tower-flush` is one facade from the podium to the first setback, no junction; the sign
  that hung on the office band now hangs on the photo, which reads right.
- Works: `tower-setback` shows parapet, dark band, slab line, then whole rows.
- Weak: a short base band (2 floors) on a strongly stretched tower rounds coarsely: tower_f at
  1.28 gets 2 base floors of 4.6 m under 3.8 m tier floors. Reads as a lobby level; a layout
  that scaled only the shaft would avoid it.
- Weak: the podium storey is still procedural shopfronts at 4.8 m, a different scale again, but
  that is a different use at street level and reads as one.

Budgets (shots): draw calls and programs unchanged in all 30 views; triangles ~650 fewer per view
(no separate office band). `npm run perf` not measured cleanly: another Chrome tab was rendering
the scene (every view ~39 ms); GPU process 752 MB under that load.

## Facade rows, round 3 (2026-11-15)

Reported: five more cut rows (ribbed tower over its podium, set-back tiers seen from above,
the photo meeting the podium). Images: `docs/progress/facade-grid-3/`.

Cause: wrong periods. Round 2 snapped the grid's two edges to real bands, but the lines between
them used auto-detected periods that were wrong on many facades (osaka 0: 27 px for 33; real
glass 0: 73 for 55; bays 3-5 px short). The shader offsets each building by whole floors and fits
whole floors per tier, so bases and tops land on intermediate lines, and those had drifted into
the windows. Per-floor lighting switched on the same wrong lines (the "torn" lit windows) and ribs
stood on wrong bay lines.

Tried and dropped: per-floor line tables, a greedy band walk, a dynamic-programming band chain, a
run-length split, a per-column gap signal. Each misread transoms or half/double floors on some
photos. The photos turned out to be evenly spaced; only the periods were wrong.

Fix: floor periods curated per facade (autocorrelation fundamentals, confirmed by eye), periods
for floors and bays read from autocorrelation peaks at sub-pixel, the grid anchored on a measured
band at its bottom with its top whole floors above. Verified on the overlays (every floor and bay
line, full height) and the seam sheet (every base and wrap seam). `tower-base` now has its ribs in
the piers' middles.

Weak: the bundles' ribbon facades (no column rhythm) still wrap at the grid's full width, so a
corner can land mid-pane on those; ribbons hide it. glass_sky 6 includes a louvre panel at its
right edge in that width.

## Daylight and the inspect view (2026-11-15)

Images: `docs/progress/daylight/` (every view by day), `docs/progress/inspect/` (sheets).

Daylight (`?light=day`): works as a technical light and is a fair first look. Streets, the
monorail platform and tower close-ups read cleanly; glass reflects the day sky (the startup
captures run under day light); the harbor reflects the skyline; signs and screens stay lit,
dimmer; street lamps are off; the road dries but keeps a faint sheen.
Weak, if day becomes a look and not just a tool:
- No shadows: form reads from the sun's direction only. Buildings look matte and a little flat.
- The mainland hills and the water are flat grey-blue; hills need vegetation colour, water a
  sky-reflecting surface.
- Interiors behind photo windows are still the night's lit offices at 6 %; by day offices are
  lit too, and the dimming reads as smoked glass on some towers.
- Clouds are the night noise recoloured; a day sky wants higher, more structured cloud.

Inspect: `npm run inspect -- buildings/tower_c --overlay --scale=0.75,1.3,0.75` renders all 21
facade photos at the podium top, each tier's foot and top: red floor lines sit on spandrels, yellow
band edges start each band, the podium's shop bays show as cyan cells. One command, ~3 s.

Night: pixel-identical to before on canyon, aerial, tower-base, storefront. `npm run perf` not
measured cleanly (another tab rendering: ~42 ms everywhere).

## Facade bays (2026-11-15)

Reported: horizontal misalignment on brick (osaka 5) and curtain-wall towers: windows cut at the
corners, ribs over glass. Cause: seven facades had no measured column rhythm (the importer's hint
said ribbon glazing), so they wrapped at the photo's full width. Their bays were confirmed by eye
and measured like the others. Found and verified with `npm run inspect -- buildings/tower_c
--overlay --views=edge` (new close corner view): every facade's bay lines now meet both faces at
the corner (`docs/progress/facade-grid-4/`).

## Facade emissive (2026-11-15)

Reported: lit rooms misaligned with windows, light below sills, ghost outlines on spandrels.
Measured before fixing: emissive vs window mask aligned (95-100 % of lit texels on mask glass),
but emissive vs the diffuse photo not: for osaka the mask and emissive are another building (lit
rooms on piers and spandrels, os3's mask unrelated to its photo); real_glass matches; glass_sky
matches but lights its white piers. Three faults, each confirmed in the inspect view (`close`
view added): the osaka maps, the spill's anisotropic taps, and the normal / roughness maps' interior
blobs lighting and reflecting on walls.
Fix: tools/textures/fix_emissive.py (osaka emissive + roughness from the photo's own windows on
its grid; glass_sky piers masked), one isotropic spill lookup, normal maps at 35 %.
Weak: rebuilt osaka rooms are clean but generic (ceiling glow, desk band, warm/cool) next to
real_glass's photographed interiors; glass_sky rooms keep their ragged generated edges.

## Baked facades, trial (2026-11-15)

Seven styles (brick red / brown / wide, white tile punched / grid, concrete grid / ribbon) baked
in ~83 s, packed in ~5 s; deterministic (pixels identical across bakes; packed files byte-identical).
Images: `docs/progress/baked-facades/` (rows: os5 brick photo, bk0, bk4, re5, bk1).
- Works: alignment is exact by construction: lit rooms sit in the windows, glass is glossy only on
  glass, grids tile on pier and spandrel centres. At night the lit windows are the best in the city:
  real rendered offices (ceiling lights, desks, depth) from the interiors atlas. By day the brick is
  crisper than the brick photo at every distance.
- Weak: clean, CG-like walls next to the photos: little weathering beyond grime and streaks, no
  stains, patches or repairs; glass is three flat tints (the shader's reflections do most of the
  work); pale tile and concrete styles read flat in overcast day light; no balconies, AC units or
  setbacks in the modules yet. Some room cards are bright and still bloom at night.
- Not done: the city does not use the bundle (TOWER_CITY_BUNDLES = 3); `npm run perf` not run
  (one more 2048² layer per kind, ~5 MB compressed, ~16 MB GPU with mips).

## Baked facades, round 2 and in the city (2026-11-15)

Realism pass, then the bundle joined the city's rotation (TOWER_CITY_BUNDLES = 4: a quarter of the
towers wear a baked facade). Images: `docs/progress/baked-facades-2/`.
- Modelling: air-conditioning units on sills, balconies (slab and bar railing), six glass tints,
  venetian blinds in two colours and side curtains in two; a curtain-wall style (reflective
  spandrel glass between aluminium caps) and a tiled residential style with balconies replace the
  two weakest styles. Packing: faint rooms behind unlit glass by day, repaired patches on the walls
  (wrapping on the grid), room cards capped so white rooms do not bloom, residential cards for the
  residential styles.
- Works: at night the balconies' railings silhouette against lit rooms, blinds glow in slats,
  the curtain wall reads as an office tower. In the city the baked towers sit among the photo ones
  without standing out as CG; by day a brick and two tiled towers add colour the photo bundles lack.
- Weak: the white tile styles are still a little pale by overcast day; the glass is reflective
  everywhere (no clear-glass windows showing their rooms by day beyond the faint card); all seven
  styles are mid-rise façades scaled up, no tower-specific details (setback terraces, crowns).
Budgets: `npm run perf` (idle): canyon 9.8, storefront 9.4, aerial 10.5, harbor 8.1, fly-75 9.9 ms
`fast`, 0 % late, GPU process 815-823 MB (was 803-811: +~12 MB for the fourth texture layer of each
kind; gate 920). Draw calls and programs unchanged.

## Osaka set replaced by baked facades (2026-11-15)

Reported: lit windows on osaka towers covered only the top part of each window. The emissive
rebuilt from the photo picked each floor's window band from edge density, which on several facades
caught the top lights only. Rather than refine that, the set was replaced: seven baked styles after
the osaka photos (small punched windows in white tile, beige concrete ribbon, light aluminium grid,
charcoal concrete with top lights, tiled balconies, grouped brick, blue banded glass). Every lit
room now fills its window (`docs/progress/baked-osaka/`). Two of four tower bundles are baked.
Note: the bake of this bundle took 18 min once because the machine paused mid-render (one 10 s
render took 15 min); normally both bundles bake in ~3 min.
`npm run perf` not measured cleanly (another tab rendering, ~44 ms everywhere); the change swaps one
texture layer for another of the same size and adds no geometry or shader work.

## Round landmark (2026-11-16)
Rounded-square shaft, four tiers growing rounder to a cylinder, a glass lantern crown,
60 m spire; ~490 m, 2,129 tris, its own baked pearl curtain wall with pier fins. Reads as the
skyline's centrepiece (docs/progress/landmark-round-*.png). Critique: from the street the dense
tower district hides it entirely (the `landmark-round` viewpoint had to go above the roofs, 275 m);
the podium is plain. The radial crown blades were removed (human review): their thin lit edge strips
flickered when walking toward the tower; the crown is now collar, lit lantern band, cap and spire. A faint coloured vertical streak in the night reflection on tier 1 is the
env capture, not the facade. Inspect: `?inspect=buildings/landmark_round&facade=28`.

### tower_n prism crown (2026-11-16)
The lit lattice cage (box outline, one X per face) read as scaffolding on top of a finished tower.
Now a glass prism: the shaft's facade continues up four 71° slopes to a lit band and twin masts;
the exoskeleton's pale members become the hips and an X on each slope. By day it reads as one
building to the tip. Weak: at night the hips and braces are unlit and nearly vanish, so the crown is
only the lit rooms plus the top band; the dark mechanical band at its foot cuts it from the shaft.
Shots: `landmark-prism` (docs/progress/landmark-prism-{day,night}.png).

## Whole-city review (2026-11-17)
Phase-end pass after the facade, landmark and night work of 11-15/16: `npm run check` (passes;
8 module warnings, 48 small coplanar overlaps, unchanged), `npm test`, `shots:all` by night and by
day, `perf`. Contact sheets: `docs/progress/review-2026-11-17/` (`night-*`, `day-*`; the canyon
in `*-0` is before the fix, `canyon-t8.png` after).

Regressions found and fixed:
- `npm test` failed: the round landmark made four landmarks, the test still expected three. Worse,
  seed 777 placed only three: at 130 m spacing no tower block was left, and the fourth was dropped
  silently. Placement now relaxes the spacing (x0.75, x0.5) before giving up; the default seed's
  layout is byte-identical. The test reads the count from the layout def.
- The hero `canyon` shot: since the monorail changed traffic, a box truck passes the camera at
  the shots' frozen t = 12 and filled half the frame. Viewpoints can now pin their own shot time;
  canyon uses t = 8 (one car mid-distance, the street open).

Weak, worst first:
- Photo-bundle towers at night are an even grid of lit dots (fly-50, skyline, rooftops), next to
  baked towers whose rooms group and fall off. The two methods now read as two cities. Next step.
- tower_n's prism crown at night is a lit band and two masts floating over a dark facade; the hips
  and braces vanish (landmark-prism). By day it is good.
- The round landmark is invisible from every street view; only `landmark-*` viewpoints above the
  roofs show it.
- Monorail car noses are flat black slabs by day and night (monorail-platform): the cab glass has
  no reflection or interior, so it reads as a hole in the train.
- Day aerial is one grey: hills are paper cut-outs in the same value as the water, the city has
  no sun-side/shade-side contrast. Day is a surface-reading mode, but the aerial is the weakest
  frame of the set.
- Waterfront by night is mostly black: an empty quay, a sea with no reflection of the city beside
  it. Harbor shows two soft red blobs in the water with no visible source.
- Shop signs pinned to tower curtain walls two floors up (tower-base, tower-corner) look stuck on
  the glass, not mounted; they belong on the podium.
- Day `delivery`: a dark smudge on the pavement left of the van (reflection or puddle), reads as dirt
  on the lens.
Perf (2026-11-17, `fast` GPU ms): canyon 10.1, storefront 11.1, aerial 16.0, harbor 12.2, fly-75
10.6; 0 % late; GPU process 740-806 MB (gate 920). Aerial and harbor looked like a regression
against 11-15 (10.5 / 8.1), so I ran the facade shader before and after the two night commits back
to back: aerial 11.0 / 12.6, harbor 8.8 / 8.4, canyon 11.1 / 11.3, p50 equal. Noise, not the night
changes.

## Photo bundles retired: baked_glass and baked_sky (2026-11-17)
The last two photo sets (real_glass, glass_sky) are replaced by two baked bundles in their texture
layers: fourteen glass office styles after them (slate, bronze, pale blue, green and blue-grey grids;
white and grey stone piers over glass spandrels; teal with white fins; deep blue ribbons; gold
piers; charcoal frames; teal with white piers). Every tower in the city is now baked, so lit rooms
group and fall off the same way on every tower (no more even grid of dots next to grouped rooms).
Images: `docs/progress/baked-glass/` (atlases, inspect sheets, city by night and day).
- First pass by day failed: with the reflection untinted, all fourteen styles became the same grey
  sky mirror and teal, green and deep blue could not be told apart (`inspect-day-untinted.jpg`).
  Coated glass reflects in its own hue, so each glass style now packs a reflection tint (glass
  colour normalised, at half strength) that the shader multiplies in (`inspect-day-tinted.jpg`).
  Neutral for the older bundles, which are byte-identical (rebuilt one style to confirm).
- Works: by night the glass towers carry rooms like the brick and tile ones; by day the deep blue
  ribbon tower, the bronze grid and the teal styles stand out among the stone and brick (fly-50,
  tower-corner).
- Weak: slate_grid and slate_wide are close cousins; the gold piers read as thin lines rather than
  cladding; stone styles' spandrels are flat panel colour, no stone texture. Glass styles have no
  tower-specific details yet (mechanical floors, sky lobbies), like the other bundles.
Budgets: four layers as before, GPU process 800-805 MB (gate 920). `npm run perf` `fast` GPU ms:
canyon 11.0, storefront 13.7, aerial 12.4, harbor 11.5, fly-75 10.7 on a warm machine, in the
range of this session's earlier runs; the shader change is one vec3 multiply per tower pixel.
`npm run textures` now prunes retired KTX2 outputs: it removed the osaka set's three files
(left behind on 11-15) and the two photo sets' six.

## Review fixes: glass styles, prism crown at night, landmark from the street (2026-11-17)
Images: `docs/progress/review-fixes-2026-11-17/`.
- Glass styles. `slate_wide` (a near twin of `slate_grid`, dark on dark) is now `steel_wide`: light
  steel panels and aluminium caps over the same slate glass, the one light curtain wall in the
  bundle. `gold_piers` had 0.35 m piers that read as gold pinstripes; piers are now 0.9 m and the
  spandrels gold stone too, so it reads as a gold-clad frame with punched windows (inspect sheet).
  The stone styles' spandrel panels alternate between two close tints (panel_*_alt) instead of
  one flat colour. Weak still: the spandrel variation is barely visible past 200 m; the gold is
  loud by day next to the greys. No mechanical floors or sky lobbies yet in any bundle (a
  generator change, not a style one).
- tower_n prism crown by night: the hips and the X on each slope carry a 0.4 m white LED strip
  (the real building's outline lights), and the dark mechanical band under the crown is gone, so
  the shaft's rooms run up into the slopes. At night the crown now reads as a lit triangle
  diagram over the shaft instead of a band floating on black (prism-night). By day the strips sit
  on the pale members and read as part of them (prism-day).
- Round landmark from the street. It is 490 m tall, but every street viewpoint looked along
  streets that do not aim at it. Secondary road 128 runs 300 m almost straight at it (21 m off
  axis): from there it closes the end of the avenue, a pearl spire with its lit rings between the
  canyon walls (new viewpoint `landmark-avenue`). The hero street also aims at it (48 m off axis)
  but its shopfront awnings and street wall hide it from the pavement. Weak: from the avenue only
  its upper half shows and nearer 260 m towers frame it at the same apparent height; making it a
  true vista end (placing it on a long axis on purpose) would reshuffle the layout.
Gates: check (8 module warnings, coplanar unchanged; tower_n 21.7 m² vs 22.1 before), 116 tests,
shots:all night and day (32 each), perf `fast` GPU ms canyon 10.8, storefront 14.3, aerial 13.3,
harbor 9.9, fly-75 12.3, 0 % late, GPU process 740-803 MB (gate 920).

## Review fixes, round 2 (2026-11-18)
The rest of the 11-17 review list. Images: `docs/progress/review-fixes-2026-11-18/`.
- Monorail cab: the metal glass subtype (cars, monorail cab and cars, platform screens) had no
  reflection, so the wraparound cab was a black hole. It now reflects the street (the shopfront
  glass lookup with the street-canyon correction) at half strength, f0 0.12. At full Fresnel the
  faceted cab and the platform screens read as chrome. By day the cab is tinted glass with its
  own shape; by night it is dark, with the city faint in it. Weak: the loft's facets show as
  flat-shaded panels in the reflection; no cab interior or driver.
- Day aerial: the hills across the water had the night ridge colour (#090B10) as albedo, and the
  ground's wet-asphalt roughness and puddle mask made them mirror the haze, so they came out the
  same grey as the sea. Now matte, wooded green with drier patches, crests lighter than valleys.
  The day grade adds contrast 1.08, saturation 1.12 and a 1.15 shadow curve against AgX's milky
  blacks (night grade untouched). Weak: the hills are still smooth 100 m cells; the far ridges
  in the sky dome are a flat blue-grey.
- Harbour red blobs: not cars and not signs. The sea, nearly a mirror, took specular light from
  the city environment cube (scene.environment, captured inside the city by the hero street's
  red signs, looked up at infinite distance). The sea now takes no specular light from that cube; its real
  reflection is the planar one. Found by hiding scene objects one at a time; setting
  material.envMapIntensity does nothing when the env map comes from scene.environment.
- Waterfront: promenade lamps every 18 m instead of 30 m, so the near promenade has its own light
  pools. Weak: still an empty quay (no railing, benches, people); the sea beside it reflects
  only the far shore.
- Tower shop signs: the "street" zone ran 4.8-12 m, which on every tower is curtain wall (the
  podium is 4.8 m). Shop neon now sits on the podium fascia, between 69 % of the podium height
  (above the shop windows) and its top, at most 1.3 m tall. The tower glass above is clean.
- Day delivery smudge: a puddle kept its mirror roughness by day and showed the city cube as a
  pale lobe with a dark core on dry paving. Puddles dry by day now (roughness only).
Gates: check (0 errors, 8 module warnings, coplanar unchanged), 116 tests, shots:all night and
day (32 each), perf `fast` GPU ms canyon 11.1, storefront 10.2, aerial 10.8, harbor 9.4, fly-75
12.1, 0 % late, GPU process 803-825 MB (gate 920).

## Monorail: a second station (2026-11-18)
The human asked for another stop. The line stays straight (as agreed 2026-11-14); trains now stop
at two stations both ways. Images: `docs/progress/monorail-second-station/`.
- Placement: the first station is unchanged (s = 128.6 m, same search). Further stations go in
  the middle of the longest stretch between stops, at least 180 m apart, in the core or the
  tower district, with the same rules (every leg and stair on a sidewalk, no arterial or hero
  street under it). On the default city the second stands at s = 472.9 m, 344 m on, near the
  tower end of the line (viewpoints `monorail2-platform`, `monorail2-street`).
- Side streets cross the arterial every 40-50 m, so the windows where all the legs and stairs land
  on sidewalks are a metre or two wide: further stations search in 0.25 m steps (the first keeps
  its 1 m steps, so it does not move). Seed 777 has no such window and keeps one station.
- Its clearance removed 6 lamps, 6 props, 4 signs and 2 traffic signals under it; buildings and
  the rest of the layout are unchanged.
- Timetable: out through every station to the far end and back, a 12 s dwell at each. Train 0
  still stands at the first station at the shots' frozen time; with the longer cycle the other
  train happens to stand at the second.
- Works: from the street (monorail2-street) the station spans the road overhead with a train in
  it, the line running on toward the canyon.
- Weak: both stations are the same building (same roof, stairs and colour); no station name or
  signs.
Perf: unchanged within noise (canyon 10.0-10.4 ms `fast` GPU on repeat runs; one run read 15.9).

## Waterfront: quay railing, benches, berths and boats (2026-11-18)
From the state-of-the-project review: waterfront was the weakest frame (an empty quay beside a
flat black sea). Images: `docs/progress/waterfront-2026-11-18/` (new viewpoint `quay`).
- New: `props/quay_rail` (the guardrail generator with 3 rails and no slats) along the whole quay
  edge, 849 segments; `props/bench` (street_box) every 27 m facing the water, clear of lamps;
  four berths near the port where the railing breaks for `props/mooring` posts and a boat lies
  alongside; seven more boats at anchor off the port. Boats: `vehicles/boat` generator (lofted
  hull with a pale strake at the sheer, lit cabins from the lit-interior surface, white masthead
  and stern lights, red and cyan sidelights): `boat_ferry` (30 m, green hull, two lit decks) and
  two work boats (navy, red). Layout: `art/layouts/lib/waterfront.mjs`, its own random stream and
  its own layout lists (`quay`, `boats`), so nothing else in the city moves.
- Works: `quay` by night is a real promenade now: the railing leads the eye to the ferry tied up
  under the lamps, a bench, an anchored boat's mast light out on the water. From `harbor` the
  anchored work boat reads at 400 m (strake, warm wheelhouse, mast light).
- Weak: boats are static (no bobbing, no ferry crossing) and throw no light on the water, so
  they do not add the long reflected streaks a real harbour has; the sea itself is unchanged.
  The ferry's windows by day are brown panels, not glass. No people on the promenade. The
  starboard light is cyan, not green (no green fixture colour).
- Found on the way: car tail lamps blinked at 0.9 Hz like aviation beacons (fixed, see
  DECISIONS). The first program-budget fix (a placeholder environment) cost 500-700 MB of GPU
  process memory; `npm run perf` caught it and it was replaced the same day.
Gates: check (0 errors, 8 module warnings; coplanar 50 assets, quay_rail 0.11 m² at the
post-rail joints like the guardrail), 144 tests, shots:all night and day (35 each; max 242 calls,
1.86M triangles, 21 programs by night, 19 by day), perf `fast` GPU ms canyon 10.2, storefront
14.6, aerial 12.6, harbor 9.9, fly-75 10.6, 0 % late, GPU process 810-821 MB (gate 920).

## Pedestrians: shader walk cycle (2026-11-18, branch exp/walker-gait)
- Better: walkers stride. Legs swing from the hip, the knee folds on the forward swing, the shoe
  lifts and lands under the body, the free arm counter-swings. Read at storefront distance it is
  the first thing that makes them look alive rather than sliding mannequins. walker_b now wears a
  short jacket (hem 0.82 m) so its thighs show; walker_a keeps the long coat over a flared skirt.
- Weak: bodies are still boxes; the thigh can poke through the long coat's skirt at full stride;
  no torso sway or shoulder counter-rotation; the umbrella arm is rigid (right, but the whole
  upper body is too still); everyone has the same cadence curve and amplitude.
- Cost: A/B perf (5 views, back to back) within noise on GPU; draw calls and programs unchanged;
  JS heap ~+8 MB because every facade geometry carries the new attribute (to trim: only
  allocate it on walker geometry).

## Sign hardware and wet reflections (2026-12-13)

Compared canyon, storefront, fly-0, rooftops, aerial, skyline-hero and monorail-platform
with the prior night shots at 1280×720. The canyon keeps its vertical sign streaks, nearby
lantern fittings and dark board edges. The biggest change is in storefront, where the left
lane's pale reflection spreads farther across the wet pavement. The closed shutters, bright
blank shop windows and repeated umbrellas still weaken the foreground. Roof signs keep their
supports. Distant lamps can disappear together at the lantern row cutoff.

- Canyon fell from 246 to 232 draws and 2,511,095 to 1,847,799 triangles. The reflection
  alone fell from 93 to 80 draws and 990,325 to 613,129 triangles. All seven shots averaged 16.7 ms.
- The 751-sample flythrough peaks fell from 250 to 234 draws, 2,528,405 to 1,865,317 triangles
  and 24 to 23 programs on high. Low peaked at 135 draws, 822,743 triangles and 20 programs.
- Five-view perf reported 12.38–13.13 ms fast GPU, 0% late and up to 844 MB GPU process.
  Timing changes were small and mixed, including storefront moving from 12.10 to 12.54 ms.

## Storefronts, 2026-12-13

At `shops` the cool cabinets sit beneath the blue game sign. The restaurant has warm
counters under its red fascia. At `shops-late` the arcade and pharmacy have shutters down
and the restaurant is still lit. From `storefront` the menu panels now break up the blank
walls, though their spacing repeats too evenly and adjacent bays can duplicate a counter.
The daytime rooms read dark under the canopy. The passing car obscures the bottoms of the
windows in the early shot. Checked canyon, fly-0, aerial and skyline-hero as well as the
slab_a night and tower_c daytime inspection sheets. The skyline silhouette is unchanged.

- Night shots averaged 16.7 ms. Shops used 199 calls, shops-late 198, canyon and storefront
  232 each, fly-0 230, aerial 185 and skyline-hero 190. Daytime shops and storefront used
  195 and 228 calls respectively, both at 16.7 ms.
- The high and low flythroughs retained their previous peaks of 234 and 135 calls and
  1,865,317 and 822,743 triangles. Lantern instance colours raised programs to 24 and 21.
- Five-view perf measured 12.46–12.94 ms fast GPU, 0% late and a peak GPU process of 849 MB.
  Venue placement and closing times were checked in code. The sound mix has not been auditioned.

## Storefront thresholds, 2026-12-13

The original slab_a sill cleared the sidewalk by just 0.01 mm, and two other variants
sank into it. The fixed cameras missed the exact reported pattern. After rebuilding all 12
slabs, clearance ranges from 27.7 to 32.2 mm. The new `?viewpoint=threshold&t=2` view
shows a continuous narrow riser in daylight and rain. The pedestrian blocks the next
shop, but the nearest threshold is clear. The slab_a inspection and all 36 Blender
previews show the existing bay spacing and canopy profiles.

Threshold took 219 draws at night and 215 by day. Canyon and storefront used 232 each,
shops 199 and shops-late 198. All averaged 16.7 ms per frame.

## Kiosk scale, 2026-12-13

Reproduced the reported half-room beside a shutter at `?viewpoint=kiosk&t=12`. The two
kiosk sizes now show a single counter, a till and two or three shallow shelves. The side
view (`?viewpoint=kiosk-side&t=12`) shows the return wall hiding the ends of the racks.
The first revision exposed umbrellas cutting through the shelf stock. The new routes
clear the back wall. The cartons remain boxy, the labels are plain bands and the small
stall is quite dark in the daytime shade. Checked both sets of Blender previews, front
and corner inspection sheets, day and night close-ups, threshold, storefront and canyon.

- Kiosk and side view used 201 and 153 draws at night, 197 and 149 by day. Threshold
  used 219, storefront and canyon 232 each. All averaged 16.7 ms. The two night kiosk
  shots each gained 29,240 triangles across both passes with no extra draws or programs.
- Five-view perf reported 12.27–12.77 ms fast GPU, 0% late frames and up to 847 MB GPU
  process. Flythrough peaks were 234 draws and 1,894,941 triangles on high and 135
  draws and 837,363 triangles on low.
