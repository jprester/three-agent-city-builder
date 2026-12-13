import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AssetLoader, hasAnyAssets, layoutUrl } from './assets/registry';
import { createDebugGui } from './debug/gui';
import { runInspect } from './debug/inspect';
import { applyViewpoint } from './debug/viewpoints';
import { createFacadeMaterial, createFacadeUniforms } from './materials/facade';
import { loadFacadeTextures, loadGroundTextures } from './materials/textures';
import { createGroundUniforms, GROUND_LAYERS } from './materials/ground';
import { FOG_DENSITY, createRenderer, createScene } from './scene/environment';
import { captureCityEnvironment, captureGlassEnvironment } from './scene/environment-map';
import { createLampMap, createSignLightMap } from './scene/lampmap';
import { CityHazeEffect } from './scene/haze';
import { DynamicResolution } from './systems/dynamic-resolution';
import { DEFAULT_FPS, FrameCap, parseFps } from './systems/frame-cap';
import { createPost, isGradeName } from './scene/post';
import { PlanarReflection } from './scene/reflection';
import { createStreets } from './scene/streets';
import { createRain } from './scene/rain';
import { createBridges } from './scene/bridges';
import { loadSignArt } from './scene/signs/art';
import { createSigns, signUniforms } from './scene/signs/signs';
import { CameraRig, isCameraMode, obstaclesFrom } from './systems/cameras';
import { Clock, parseFrozenTime } from './systems/clock';
import { FlythroughPath } from './systems/flythrough';
import type { FacadeLod } from './systems/buildings';
import { buildInstances } from './systems/instancing';
import type { VehicleMotion } from './systems/vehicles';
import { nightAt } from './scene/night';
import { applyDaylight, isLightName } from './scene/daylight';
import { createCityAudio } from './systems/audio';
import { fetchLayout, generateLayout, type Layout } from './systems/layout';
import { isQualityName, QUALITY_PRESETS } from './systems/quality';
import { createWalkSurface } from './systems/walk';
import { createHud } from './ui/hud';
import { setStatus } from './ui/status';

export interface SceneStats {
  calls: number;
  triangles: number;
  programs: number;
  /** Shader program names (material type or name), to see what the program budget is spent on. */
  programNames: string[];
  textures: number;
  geometries: number;
  /** Share of calls and triangles spent in the planar reflection pass. */
  reflection: { calls: number; triangles: number };
}

declare global {
  interface Window {
    /** Set once the scene is fully loaded and rendered; Playwright waits on it. */
    __READY?: boolean;
    /** renderer.info for the ready frame (all passes); read by tests/visual/shots.spec.ts. */
    __STATS?: SceneStats;
    /** Test hook: hold the completed frame during slow software screenshot capture. */
    __PAUSE_RENDER?: () => void;
    /** Dev-only Playwright sweep. Each draw advances the shared clock by a fixed step. */
    __FLYTHROUGH_SCAN?: {
      step: number;
      samples: (Pick<SceneStats, 'calls' | 'triangles' | 'programs'> & { time: number })[];
      done: boolean;
    };
  }
}

/** Frames rendered before the scene counts as ready (lets async shader compiles settle). */
const READY_FRAME = 3;
/** Range of small props and vehicles in the reflection, relative to the main view. */
const REFLECTION_LOD_BIAS = 0.25;

async function main() {
  const params = new URLSearchParams(location.search);
  // ?inspect=<asset>: one asset under controlled light and cameras (src/debug/inspect.ts).
  if (params.has('inspect')) return runInspect(params);
  const layoutId = params.get('layout') ?? 'city';
  // ?camera=walk without a viewpoint starts at the hero storefront, not the aerial anchor.
  const cameraParam = params.get('camera') ?? 'orbit';
  const viewpoint = params.get('viewpoint') ?? (cameraParam === 'walk' ? 'canyon' : 'aerial');
  const problems: string[] = [];

  const qualityParam = params.get('quality') ?? 'high';
  if (!isQualityName(qualityParam)) problems.push(`?quality= must be low, med or high, got "${qualityParam}"; using high.`);
  const quality = QUALITY_PRESETS[isQualityName(qualityParam) ? qualityParam : 'high'];

  // ?light=night|day. Day exists to read surfaces honestly (and as a look of its own).
  const lightParam = params.get('light') ?? 'night';
  if (!isLightName(lightParam)) problems.push(`?light= must be night or day, got "${lightParam}"; using night.`);
  const day = lightParam === 'day';

  const gradeParam = params.get('grade') ?? (day ? 'day' : 'filmic');
  if (!isGradeName(gradeParam)) problems.push(`?grade= must be default, filmic or day, got "${gradeParam}"; using filmic.`);
  const grade = isGradeName(gradeParam) ? gradeParam : 'filmic';

  const FPS_KEY = 'city.fps';
  const fpsParam = params.get('fps');
  const storedFps = (() => { try { return navigator.webdriver ? null : localStorage.getItem(FPS_KEY); } catch { return null; } })();
  const fpsSource = fpsParam ?? storedFps;
  const parsedFps = fpsSource === null ? DEFAULT_FPS : parseFps(fpsSource);
  if (parsedFps === null) {
    problems.push(fpsParam === null
      ? `Remembered frame cap is invalid; using ${DEFAULT_FPS}.`
      : `?fps= must be a number of frames per second (0 = uncapped), got "${fpsParam}"; using ${DEFAULT_FPS}.`);
  }
  let fps = parsedFps ?? DEFAULT_FPS;

  let frozenAt = parseFrozenTime(params.get('t'));
  if (Number.isNaN(frozenAt)) {
    problems.push(`?t= must be a number of seconds, got "${params.get('t')}"; clock is running.`);
    frozenAt = null;
  }
  const clock = new Clock(frozenAt);

  const renderer = createRenderer(quality.pixelRatio);
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 4000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !params.has('viewpoint');

  // Objects left out of the ground reflection: the ground itself, rain, and (on presets
  // without building reflections) everything but the signs and sky.
  const unreflected: THREE.Object3D[] = [];
  let layout: Layout | null = null;
  let facadeLod: FacadeLod | null = null;
  let vehicles: VehicleMotion | null = null;
  const url = layoutUrl(layoutId);
  const seedParam = params.get('seed');
  const seed = seedParam === null ? null : seedParam.trim() === '' ? Number.NaN : Number(seedParam);
  if (!hasAnyAssets()) {
    problems.push('No assets built yet. Run `npm run assets`, then reload.');
  } else if (seed !== null && !Number.isSafeInteger(seed)) {
    problems.push(`?seed= must be an integer, got "${seedParam}".`);
  } else if (seed === null && !url) {
    problems.push(`Layout "${layoutId}" not found. Check public/layouts/ or run \`npm run assets\`.`);
  } else {
    // ?seed= regenerates the layout in the browser; otherwise load the prebuilt JSON.
    layout = seed !== null ? await generateLayout(layoutId, seed) : await fetchLayout(url!);
  }

  // Shared inputs of the city's shaders: one clock, one seed, one street-light map.
  const scene = createScene(clock.uniform, layout);
  if (day) applyDaylight(scene);
  const lamps = layout ? createLampMap(layout) : null;
  const facadeTextures = await loadFacadeTextures(renderer, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const facadeUniforms = createFacadeUniforms(clock.uniform, layout?.seed ?? 0, facadeTextures);
  const groundUniforms = createGroundUniforms(facadeUniforms.uLampRect);
  const groundTextures = await loadGroundTextures(renderer, GROUND_LAYERS, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  groundUniforms.uGroundAlbedo.value = groundTextures.albedo;
  groundUniforms.uGroundNormal.value = groundTextures.normal;
  facadeUniforms.uDay.value = day ? 1 : 0;
  groundUniforms.uDay.value = day ? 1 : 0;
  groundUniforms.uTime = clock.uniform;
  const reflection = new PlanarReflection(quality.reflectionScale);
  groundUniforms.uReflection.value = reflection.target.texture;
  groundUniforms.uReflMatrix.value = reflection.matrix;
  if (lamps) {
    facadeUniforms.uLampMap.value = lamps.texture;
    facadeUniforms.uLampRect.value.copy(lamps.rect);
    groundUniforms.uLampMap.value = lamps.texture;
  }
  if (layout) {
    const facadeMaterial = createFacadeMaterial(facadeUniforms);
    const { group, missing, lod, vehicles: motion } = await buildInstances(layout, new AssetLoader(), facadeMaterial, quality.vehicleDensity);
    facadeLod = lod;
    vehicles = motion;
    vehicles?.update(clock.time);
    scene.add(group);
    const bridges = createBridges(layout, facadeMaterial);
    if (bridges) scene.add(bridges);
    if (!quality.reflectBuildings) unreflected.push(group, ...(bridges ? [bridges] : []));
    if (missing.length) problems.push(`Layout references unbuilt assets: ${missing.join(', ')}`);
  }
  let signMap: THREE.Texture | null = null;
  const signArt = await loadSignArt(renderer, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  facadeUniforms.uScreens.value = signArt.screens;
  const signUni = signUniforms(signArt, clock.uniform);
  signUni.uShopTime.value = day ? -1 : nightAt(clock.time).night * 100;
  facadeUniforms.uNight.value = day ? 0 : nightAt(clock.time).night;
  // Signs stay lit by day, dimmer against it.
  if (day) signUni.uSignGain.value = 0.6;
  const signs = layout && createSigns(layout, signUni);
  if (layout && signs) {
    scene.add(signs.mesh);
    if (signs.brackets) {
      scene.add(signs.brackets);
      // The wet surface resolves the luminous faces, not their narrow metal frames.
      unreflected.push(signs.brackets);
    }
    if (signs.floods) scene.add(signs.floods);
    if (signs.lanterns) scene.add(signs.lanterns);
    if (signs.holo) scene.add(signs.holo);
    signMap = createSignLightMap(layout, signs.lights);
    facadeUniforms.uSignMap.value = signMap;
    groundUniforms.uSignMap.value = signMap;
  }
  const streets = createStreets(layout, groundUniforms);
  scene.add(streets);
  const rain = lamps && params.get('rain') !== '0' && !day
    ? createRain({ count: quality.rainCount, time: clock.uniform, lampMap: lamps.texture, signMap, lampRect: lamps.rect })
    : null;
  if (rain) scene.add(rain);
  unreflected.push(streets, ...(rain ? [rain] : []));
  const path = FlythroughPath.from(layout);
  if (!applyViewpoint(viewpoint, camera, controls, layout, path)) problems.push(`Unknown viewpoint "${viewpoint}".`);
  // ?camera=orbit|fly|flythrough|walk picks the starting mode (keys 1–4 switch). Shots stay in orbit.
  if (!isCameraMode(cameraParam)) problems.push(`?camera= must be orbit, fly, flythrough or walk, got "${cameraParam}".`);
  // Hidden on load for captures (fixed viewpoints, frozen time); shown on any mode change.
  const hud = createHud(!params.has('viewpoint') && frozenAt === null);
  const rig = new CameraRig(clock, camera, renderer.domElement, controls, path, (mode) => hud.show(mode, !!path));
  if (layout) rig.obstacles = obstaclesFrom([...layout.instances, ...(layout.fringe ?? []), ...(layout.parked ?? [])]);
  rig.walkSurface = createWalkSurface(layout);
  if (isCameraMode(cameraParam)) rig.setMode(cameraParam, true);
  setStatus(problems.join(' '));

  // Capture before adding the reflective ground, whose target is not rendered yet. The
  // captures see every building at full detail (the render loop culls per camera later).
  facadeLod?.showAll();
  streets.visible = false;
  captureCityEnvironment(renderer, scene, layout);
  streets.visible = true;
  // Tower glass reflects this capture; the facades must not sample it while it is drawn.
  facadeUniforms.uGlassEnv.value = captureGlassEnvironment(renderer, scene, layout, [streets, ...(rain ? [rain] : [])]);
  facadeUniforms.uGlassOn.value = 1;

  const haze = lamps && !day ? new CityHazeEffect(camera, lamps.texture, signMap, lamps.rect, clock.uniform, quality.hazeSteps, params.get('haze') !== 'full') : undefined;
  const post = createPost(renderer, scene, camera, quality, haze, grade);
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  reflection.setSize(size.x, size.y);
  if (day) post.bloom.intensity = 0.35;
  await post.ready;
  const debug = params.get('debug') === '1' ? await createDebugGui(renderer, scene, clock, { post, facade: facadeUniforms, ground: groundUniforms }) : null;

  const resize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    post.composer.setSize(window.innerWidth, window.innerHeight);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    reflection.setSize(size.x, size.y);
  };
  window.addEventListener('resize', resize);
  // Captures (fixed time) keep a fixed resolution so screenshots stay comparable.
  const maxRatio = renderer.getPixelRatio();
  const dynres = frozenAt === null && params.get('dynres') !== '0'
    ? new DynamicResolution({ max: maxRatio, min: Math.min(maxRatio, quality.minPixelRatio) }, (ratio) => {
      renderer.setPixelRatio(ratio);
      resize();
    })
    : null;

  // City sound (src/systems/audio.ts, recorded layers driven by the scene): starts muted, the button or M turns it on (browsers
  // need a gesture). Hidden in automated runs so screenshots stay clean.
  const audio = createCityAudio(layout, { music: params.get('music') !== '0' });
  if (!navigator.webdriver) {
    const button = document.createElement('button');
    button.id = 'sound';
    button.textContent = 'Sound: off';
    const toggle = () => { const on = audio.toggle(); button.textContent = on ? 'Sound: on' : 'Sound: off'; button.classList.toggle('on', on); };
    button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); button.blur(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) toggle(); });
    document.body.appendChild(button);
  }
  // Frame cap (?fps=, F toggles 60/30, remembered per browser): the GPU otherwise draws every
  // display refresh, 120 a second on a ProMotion screen, and runs hot. 0 = uncapped.
  const frameCap = new FrameCap(fps);
  const applyFps = () => {
    frameCap.setFps(fps);
    dynres?.setTarget(fps > 0 ? Math.min(fps, 60) : 60);
  };
  applyFps();
  if (!navigator.webdriver) {
    const button = document.createElement('button');
    button.id = 'fps';
    const label = () => { button.textContent = fps > 0 ? `${fps} fps` : 'fps: uncapped'; };
    const toggle = () => {
      fps = fps === 30 ? 60 : 30;
      try { localStorage.setItem(FPS_KEY, String(fps)); } catch { /* private window */ }
      applyFps();
      label();
    };
    label();
    button.title = 'Frame cap (F): 30 fps is quieter';
    button.addEventListener('click', (e) => { e.stopPropagation(); toggle(); button.blur(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat) toggle(); });
    document.body.appendChild(button);
  }
  window.__PAUSE_RENDER = () => renderer.setAnimationLoop(null);
  const scan = import.meta.env.DEV && navigator.webdriver && cameraParam === 'flythrough' && path
    ? window.__FLYTHROUGH_SCAN : undefined;
  let frames = 0;
  let last = clock.time;
  let lastReal = performance.now();
  renderer.setAnimationLoop(() => {
    // Skip refreshes until the cap's next frame is due; the schedule is time-based, so the
    // same cap holds on 60, 75, 90, 120 and 144 Hz displays instead of quantising to them.
    const t = performance.now();
    if (!frameCap.shouldDraw(t)) return;
    const now = clock.tick(scan ? frames * scan.step : undefined);
    const delta = now - last;
    last = now;
    const real = performance.now();
    rig.update((real - lastReal) / 1000);
    dynres?.update(real / 1000, real - lastReal);
    lastReal = real;
    vehicles?.update(now);
    vehicles?.nearest(camera.position, groundUniforms.uCars.value);
    scene.userData.update?.(now);
    if (rain) (rain.material as THREE.ShaderMaterial).uniforms.uViewportH.value = renderer.domElement.height;
    // Slow changes over the night: windows and shops switch off, rain comes in waves, fog breathes.
    const n = nightAt(now);
    signUni.uShopTime.value = day ? -1 : n.night * 100;
    if (!day) {
      facadeUniforms.uNight.value = n.night;
      groundUniforms.uRain.value = n.rain;
      if (rain) (rain.material as THREE.ShaderMaterial).uniforms.uAmount.value = n.rain;
      (scene.fog as THREE.FogExp2).density = FOG_DENSITY * n.fog;
    } else {
      groundUniforms.uRain.value = 0;
    }
    audio.update({ time: now, camera, day, shopTime: signUni.uShopTime.value, rain: day ? 0 : n.rain, cars: groundUniforms.uCars.value, flyers: vehicles?.flyers });
    renderer.info.reset();
    signs?.updateDetail(camera.position, quality.lodDistanceScale);
    if (quality.reflectBuildings) facadeLod?.update(camera, REFLECTION_LOD_BIAS * quality.lodDistanceScale, true);
    reflection.update(renderer, scene, camera, unreflected);
    const reflCalls = renderer.info.render.calls, reflTris = renderer.info.render.triangles;
    facadeLod?.update(camera, quality.lodDistanceScale);
    post.composer.render(delta);
    debug?.update();
    if (scan && path) {
      const { render, programs } = renderer.info;
      scan.samples.push({ time: now, calls: render.calls, triangles: render.triangles, programs: programs?.length ?? 0 });
      if (now >= path.duration) {
        scan.done = true;
        renderer.setAnimationLoop(null);
      }
    }
    if (++frames === READY_FRAME) {
      const { info } = renderer;
      window.__STATS = {
        calls: info.render.calls,
        triangles: info.render.triangles,
        programs: info.programs?.length ?? 0,
        programNames: (info.programs ?? []).map((p) => p.name || "unnamed").sort(),
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        reflection: { calls: reflCalls, triangles: reflTris },
      };
      window.__READY = true;
    }
  });
}

main().catch((err) => {
  console.error(err);
  setStatus(`Failed to start: ${err instanceof Error ? err.message : String(err)}`);
  window.__READY = true;
});
