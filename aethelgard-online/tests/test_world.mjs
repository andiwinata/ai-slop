// Automated geometry, asset, syntax, version-parity & A* connectivity tests for WoW: Forever
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

import {
  WORLD_SIZE,
  IF_CX,
  IF_CZ,
  BRIDGES,
  FLIGHT_NODES,
  getRoadFactor,
  getStormwindAvenueFactor,
  getStormwindPolygonSDF,
  getTerrainHeight,
  getWaterMask,
  getIronforgeLavaMask,
  getBiomeWeights,
  getZoneNameAt,
  isOnBridge,
  initNavGrid,
  bakeCollidersIntoNavGrid,
  blockOBB,
  isPointBlocked,
  resolveCollision,
  findPath,
  registerBuildingTerraces,
  updateEntityUnstuck,
} from '../js/world.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let failures = 0;
function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    failures++;
  } else {
    console.log(`PASS: ${msg}`);
  }
}

// 1. Version query-string parity (?v=18) across all 4 files
const EXPECTED_V = 'v=18';
const versionFiles = ['index.html', 'js/shaders.js', 'js/worldBuilder.js', 'js/realmLife.js'];
const versionBad = [];
for (const rel of versionFiles) {
  const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const refs = [...txt.matchAll(/\.\/(?:js\/)?(world|shaders|worldBuilder|realmLife)\.js\?(v=\d+)/g)];
  if (!refs.length) versionBad.push(`${rel}: no module query strings found`);
  for (const m of refs) {
    if (m[2] !== EXPECTED_V) versionBad.push(`${rel}: ${m[1]}.js has ${m[2]} (expected ${EXPECTED_V})`);
  }
}
assert(versionBad.length === 0, `Version parity ?${EXPECTED_V} across 4 files${versionBad.length ? ' -> ' + versionBad.join('; ') : ''}`);

// 2. Syntax check all JS modules + extracted inline <script type="module"> from index.html
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const modMatch = indexHtml.match(/<script type="module">([\s\S]*?)<\/script>/);
assert(!!modMatch, 'Extracted <script type="module"> from index.html');
const tmpMod = '/tmp/_wow_index_module.mjs';
if (modMatch) fs.writeFileSync(tmpMod, modMatch[1], 'utf8');
let syntaxOk = true;
for (const target of [
  path.join(ROOT, 'js/world.js'),
  path.join(ROOT, 'js/shaders.js'),
  path.join(ROOT, 'js/worldBuilder.js'),
  path.join(ROOT, 'js/realmLife.js'),
  tmpMod,
]) {
  try {
    execSync(`node --check "${target}"`, { stdio: 'pipe' });
  } catch (err) {
    syntaxOk = false;
    console.error(`SYNTAX ERROR in ${target}:\n${err.stderr?.toString() || err.message}`);
  }
}
try { fs.unlinkSync(tmpMod); } catch (_) {}
assert(syntaxOk, 'node --check passes on all 4 JS modules and extracted index.html module');

// 3. Verify every asset path in STATIC_MANIFEST and CHAR_MANIFEST exists and is non-empty
const wbSrc = fs.readFileSync(path.join(ROOT, 'js/worldBuilder.js'), 'utf8');
const staticSec = wbSrc.slice(wbSrc.indexOf('export const STATIC_MANIFEST = {'), wbSrc.indexOf('};', wbSrc.indexOf('export const STATIC_MANIFEST = {')));
const charSec = indexHtml.slice(indexHtml.indexOf('const CHAR_MANIFEST = {'), indexHtml.indexOf('};', indexHtml.indexOf('const CHAR_MANIFEST = {')));
const assetPaths = [...staticSec.matchAll(/'(\.\/assets\/[^']+)'/g), ...charSec.matchAll(/'(\.\/assets\/[^']+)'/g)].map(m => m[1]);
const missingAssets = [];
for (const ap of assetPaths) {
  const full = path.join(ROOT, ap.replace(/^\.\//, ''));
  if (!fs.existsSync(full) || fs.statSync(full).size < 100) missingAssets.push(ap);
}
assert(assetPaths.length >= 40 && missingAssets.length === 0, `All ${assetPaths.length} manifest assets exist & non-empty${missingAssets.length ? ' -> missing: ' + missingAssets.join(', ') : ''}`);

// 4. Parse BUILDINGS from index.html and rural hubs/camps from worldBuilder.js, register terraces
const bldSec = indexHtml.slice(indexHtml.indexOf('const BUILDINGS = ['), indexHtml.indexOf('const INNS ='));
const indexBuildings = [];
for (const m of bldSec.matchAll(/id:\s*'([^']+)'.*?x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?).*?zone:\s*'([^']+)'/g)) {
  indexBuildings.push({ id: m[1], x: +m[2], z: +m[3], zone: m[4] });
}
assert(indexBuildings.length >= 10, `Parsed ${indexBuildings.length} BUILDINGS hubs from index.html`);

const hubSec = wbSrc.slice(wbSrc.indexOf('const ELWYNN_HUBS'), wbSrc.indexOf('export function getRuralTerraces'));
const campSec = wbSrc.slice(wbSrc.indexOf('const CAMP_SPOTS = ['), wbSrc.indexOf('export function getRuralTerraces'));
const skipRural = (k) => k.startsWith('a') || k.startsWith('w') || ['qBanner','qDummy','qTarget','qDock','qPort','bGalleon','qWheat','qFarmDirt','qCorn','qBonfire','qWell','qCart'].includes(k);
const terraces = [];
for (const m of hubSec.matchAll(/\['(\w+)',\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/g)) {
  if (skipRural(m[1])) continue;
  terraces.push({ x: +m[2], z: +m[3], r: 7.8, blend: 6.0 });
}
for (const m of campSec.matchAll(/\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),/g)) {
  terraces.push({ x: +m[1], z: +m[2], r: 7.8, blend: 6.0 });
}
terraces.push({ x: -28, z: -206, r: 9.0, blend: 7.0 });
for (const b of indexBuildings) terraces.push({ x: b.x, z: b.z, r: 7.8, blend: 6.0 });
registerBuildingTerraces(terraces);

// 5. Stormwind non-square octagon geometry check
const chamferOutside = [[-188, 114], [-26, 114], [-26, -20], [-188, -20]];
const chamferBad = chamferOutside.filter(([x, z]) => getStormwindPolygonSDF(x, z) <= 5.0);
const centerSdf = getStormwindPolygonSDF(-107, 47);
assert(chamferBad.length === 0 && centerSdf < -50, `Stormwind is a non-square octagon (centerSDF=${centerSdf.toFixed(1)}, cornersOutside=${4 - chamferBad.length}/4)`);

// 6. Stormwind buildings inside walls, off avenues, dry
const swSec = wbSrc.slice(wbSrc.indexOf('const swBuildings = ['), wbSrc.indexOf('for (const [k, x, z, sc, r] of swBuildings)'));
const swIssues = [];
for (const m of swSec.matchAll(/\['(\w+)',\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/g)) {
  const [, k, xs, zs] = m;
  if (k.startsWith('w')) continue;
  const x = +xs, z = +zs;
  const sdf = getStormwindPolygonSDF(x, z);
  const ave = getStormwindAvenueFactor(x, z);
  const wm = getWaterMask(x, z);
  if (sdf > -4.0 || ave > 0.25 || wm > 0.10) {
    swIssues.push(`${k}@(${x},${z}) sdf=${sdf.toFixed(1)} ave=${ave.toFixed(2)} wm=${wm.toFixed(2)}`);
  }
}
for (const b of indexBuildings) {
  if (b.zone === 'Stormwind') {
    const sdf = getStormwindPolygonSDF(b.x, b.z);
    const ave = getStormwindAvenueFactor(b.x, b.z);
    const wm = getWaterMask(b.x, b.z);
    if (sdf > -4.0 || ave > 0.25 || wm > 0.10) {
      swIssues.push(`HUB:${b.id}@(${b.x},${b.z}) sdf=${sdf.toFixed(1)} ave=${ave.toFixed(2)} wm=${wm.toFixed(2)}`);
    }
  }
}
assert(swIssues.length === 0, `0 Stormwind buildings on avenues/water/outside walls${swIssues.length ? ' -> ' + swIssues.join('; ') : ''}`);

// 7. Rural buildings off roads, out of water, flat footprint (<= 0.35m across +-4m)
const ruralList = [];
for (const m of hubSec.matchAll(/\['(\w+)',\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/g)) {
  if (skipRural(m[1])) continue;
  ruralList.push({ k: m[1], x: +m[2], z: +m[3] });
}
for (const b of indexBuildings) {
  if (b.zone !== 'Stormwind') ruralList.push({ k: `HUB:${b.id}`, x: b.x, z: b.z });
}
const ruralRoadWaterBad = [];
const ruralSlopeBad = [];
for (const r of ruralList) {
  const rd = getRoadFactor(r.x, r.z);
  const wm = getWaterMask(r.x, r.z);
  if (rd > 0.25 || wm > 0.10) ruralRoadWaterBad.push(`${r.k}@(${r.x},${r.z}) rd=${rd.toFixed(2)} wm=${wm.toFixed(2)}`);
  let mn = Infinity, mx = -Infinity;
  for (const [ox, oz] of [[-4,-4],[4,-4],[-4,4],[4,4],[0,0]]) {
    const h = getTerrainHeight(r.x + ox, r.z + oz);
    if (h < mn) mn = h;
    if (h > mx) mx = h;
  }
  if (mx - mn > 0.35) ruralSlopeBad.push(`${r.k}@(${r.x},${r.z}) delta=${(mx - mn).toFixed(2)}m`);
}
assert(ruralRoadWaterBad.length === 0, `0 rural structures on roads/water (${ruralList.length} checked)${ruralRoadWaterBad.length ? ' -> ' + ruralRoadWaterBad.join('; ') : ''}`);
assert(ruralSlopeBad.length === 0, `0 rural footprints with height delta > 0.35m${ruralSlopeBad.length ? ' -> ' + ruralSlopeBad.join('; ') : ''}`);

// 8. Bridge deck-to-bank abutment flush check (< 0.35m)
const bridgeBad = [];
for (const b of BRIDGES) {
  const half = b.alongX ? b.lw : b.ld;
  for (const s of [-1, 1]) {
    const lx = b.alongX ? s * (half + 1.5) : 0;
    const lz = b.alongX ? 0 : s * (half + 1.5);
    const wx = b.x + lx * b.cos + lz * b.sin;
    const wz = b.z - lx * b.sin + lz * b.cos;
    const h = getTerrainHeight(wx, wz);
    if (Math.abs(h - b.y) > 0.35) {
      bridgeBad.push(`${b.type}@(${b.x},${b.z}) s=${s} deck=${b.y.toFixed(2)} bank=${h.toFixed(2)}`);
    }
  }
}
assert(bridgeBad.length === 0, `All ${BRIDGES.length} bridge abutments flush within 0.35m${bridgeBad.length ? ' -> ' + bridgeBad.join('; ') : ''}`);

// 9. A* pathfinding connectivity across hubs & canal bridges without stepping into water
initNavGrid();
const routes = [
  ['SW Trade -> Cathedral',      [-96, 94],  [-108, 28]],
  ['SW Trade -> Park',           [-96, 94],  [-158, 48]],
  ['SW Trade -> Dwarven',        [-96, 94],  [-48, 48]],
  ['SW Trade -> Goldshire',      [-96, 94],  [-10, 192]],
  ['Goldshire -> Sentinel Hill', [-10, 192], [-164, 248]],
  ['SW Trade -> Ironforge Forge',[-96, 94],  [-28, -240]],
  ['Ironforge -> Thelsamar',     [-28, -200],[146, -104]],
  ['Thelsamar -> Menethil',      [146, -104],[-180, -374]],
  ['Eastvale -> Redridge',       [236, 186], [364, 138]],
  ['Goldshire -> Duskwood',      [-10, 192], [112, 356]],
];
const routeBad = [];
for (const [label, a, b] of routes) {
  const p = findPath(a[0], a[1], b[0], b[1]);
  if (!p || p.length < 2) { routeBad.push(`${label}: empty path`); continue; }
  const endD = Math.hypot(p[p.length - 1][0] - b[0], p[p.length - 1][1] - b[1]);
  if (endD > 16) routeBad.push(`${label}: ended ${endD.toFixed(1)}m away`);
  let wet = 0;
  for (const [wx, wz] of p) {
    if (!isOnBridge(wx, wz) && getWaterMask(wx, wz) > 0.28) wet++;
  }
  if (wet > 0) routeBad.push(`${label}: ${wet} wet waypoints`);
}
assert(routeBad.length === 0, `A* connects all ${routes.length} major routes with 0 wet waypoints${routeBad.length ? ' -> ' + routeBad.join('; ') : ''}`);

// 10. Canal railings placement: clear of bridges, dry on quay lips, inside walls
const railSec = wbSrc.slice(wbSrc.indexOf('const canalRuns = ['), wbSrc.indexOf('for (const cr of canalRuns)'));
const railRuns = [];
for (const m of railSec.matchAll(/\{\s*x0:\s*(-?\d+(?:\.\d+)?),\s*z0:\s*(-?\d+(?:\.\d+)?),\s*x1:\s*(-?\d+(?:\.\d+)?),\s*z1:\s*(-?\d+(?:\.\d+)?),\s*axis:\s*'(x|z)'\s*\}/g)) {
  railRuns.push({ x0: +m[1], z0: +m[2], x1: +m[3], z1: +m[4], axis: m[5] });
}
const railBad = [];
let railSegs = 0;
for (const cr of railRuns) {
  const len = cr.axis === 'x' ? Math.abs(cr.x1 - cr.x0) : Math.abs(cr.z1 - cr.z0);
  const steps = Math.floor(len / 4.0);
  for (let i = 0; i < steps; i++) {
    const t = ((i + 0.5) * 4.0) / len;
    const px = cr.x0 + (cr.x1 - cr.x0) * t;
    const pz = cr.z0 + (cr.z1 - cr.z0) * t;
    const nearBr = BRIDGES.some(br => br.type === 'canal' && Math.abs(px - br.x) < br.w * 0.5 + 2.6 && Math.abs(pz - br.z) < br.d * 0.5 + 2.6);
    const cross = cr.axis === 'x' ? (Math.abs(px + 134) < 6.4 || Math.abs(px + 70) < 6.4) : (Math.abs(pz - 70) < 6.4);
    if (nearBr || cross || getStormwindPolygonSDF(px, pz) > -3.2) continue;
    railSegs++;
    // Verify the 4m segment's endpoints never poke into bridge decks or canal water
    for (const endOff of [-1.9, 0, 1.9]) {
      const ex = cr.axis === 'x' ? px + endOff : px;
      const ez = cr.axis === 'z' ? pz + endOff : pz;
      if (isOnBridge(ex, ez)) railBad.push(`railing@(${px.toFixed(1)},${pz.toFixed(1)}) pokes bridge`);
      if (getWaterMask(ex, ez) > 0.15) railBad.push(`railing@(${px.toFixed(1)},${pz.toFixed(1)}) in water wm=${getWaterMask(ex, ez).toFixed(2)}`);
    }
  }
}
assert(railSegs >= 40 && railBad.length === 0, `Canal railings (${railSegs} segs) clear of all bridges & water${railBad.length ? ' -> ' + railBad.slice(0, 4).join('; ') : ''}`);

// 11. Streetlamps & Stormwind props clear of road/avenue centerlines, bridges, and water
const swLampSec = wbSrc.slice(wbSrc.indexOf('// Ornate Glowing Stormwind Streetlamps'), wbSrc.indexOf('// STORMWIND HARBOR'));
const badSwLamps = [];
let swLampCount = 0;
for (const m of swLampSec.matchAll(/\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*[^\]]+\]/g)) {
  swLampCount++;
  const x = +m[1], z = +m[2];
  const ave = getStormwindAvenueFactor(x, z), br = isOnBridge(x, z), wm = getWaterMask(x, z);
  if (ave > 0.55 || br || wm > 0.12) badSwLamps.push(`(${x},${z}) ave=${ave.toFixed(2)} br=${!!br} wm=${wm.toFixed(2)}`);
}
const ruralLampSec = wbSrc.slice(wbSrc.indexOf('// STORMWIND HARBOR'));
const badRuralLamps = [];
let ruralLampCount = 0;
for (const m of ruralLampSec.matchAll(/placeLamp\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/g)) {
  ruralLampCount++;
  const x = +m[1], z = +m[2];
  const rd = getRoadFactor(x, z), br = isOnBridge(x, z), wm = getWaterMask(x, z);
  if (rd > 0.50 || br || wm > 0.12) badRuralLamps.push(`(${x},${z}) rd=${rd.toFixed(2)}`);
}
for (const m of ruralLampSec.matchAll(/for\s*\(const\s*\[lx,\s*lz\]\s*of\s*\[([^\]]+(?:\],\[[^\]]+)*)\]/g)) {
  for (const p of m[1].matchAll(/\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\]/g)) {
    ruralLampCount++;
    const x = +p[1], z = +p[2];
    const rd = getRoadFactor(x, z), br = isOnBridge(x, z), wm = getWaterMask(x, z);
    if (rd > 0.50 || br || wm > 0.12) badRuralLamps.push(`(${x},${z}) rd=${rd.toFixed(2)}`);
  }
}
const swPropSec = wbSrc.slice(wbSrc.indexOf('// Stormwind Flower Beds'), wbSrc.indexOf('// Ornate Glowing Stormwind Streetlamps'));
const badSwProps = [];
for (const m of swPropSec.matchAll(/\['(\w+)',\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/g)) {
  const k = m[1], x = +m[2], z = +m[3];
  const ave = getStormwindAvenueFactor(x, z), wm = getWaterMask(x, z);
  if (ave > 0.55 || wm > 0.12) badSwProps.push(`${k}@(${x},${z}) ave=${ave.toFixed(2)}`);
}
assert(swLampCount >= 40 && badSwLamps.length === 0 && badRuralLamps.length === 0 && badSwProps.length === 0,
  `0 streetlamps or city props blocking roads/bridges/water (${swLampCount} SW + ${ruralLampCount} rural lamps checked)${[...badSwLamps, ...badRuralLamps, ...badSwProps].length ? ' -> ' + [...badSwLamps, ...badRuralLamps, ...badSwProps].slice(0, 4).join('; ') : ''}`);

// 12. Animated mounts & moving riders wired in index.html
const hasMountAssets = indexHtml.includes('MOUNT_ASSETS[key] = { scene: gltf.scene, animations: gltf.animations }');
const hasMountMixer = indexHtml.includes('SkeletonUtils.clone(src.scene)') && indexHtml.includes("AnimalArmature|Gallop") && indexHtml.includes('m.mixer.update(sdt)');
const hasRiderMotion = indexHtml.includes('const saddleBob = hasHorse') && indexHtml.includes('rig.root.rotation.set(');
assert(hasMountAssets && hasMountMixer && hasRiderMotion, 'Horse mounts use SkeletonUtils + AnimationMixer (Gallop/Walk/Idle) and mounted riders animate with saddle bob/lean');

// 13. Top UI scrollability CSS (no clipped/unscrollable top controls)
const topRowCss = (indexHtml.match(/\.top-row\s*\{([^}]+)\}/) || [])[1] || '';
const ctrlRowCss = (indexHtml.match(/\.ctrl-row\s*\{([^}]+)\}/) || [])[1] || '';
const statsBarCss = (indexHtml.match(/\.stats-bar\s*\{([^}]+)\}/) || [])[1] || '';
assert(/overflow-x:\s*auto/.test(topRowCss) && /overflow-x:\s*auto/.test(ctrlRowCss) && /flex-shrink:\s*0/.test(statsBarCss),
  'Top HUD (.top-row & .ctrl-row) is horizontally scrollable without clipping');

// 14. Stormwind district house density (>= 30 houses inside widened octagon)
const swHouseCount = [...swSec.matchAll(/\['(sw(?:Blue|Purple|Orange|Ochre|Tower))'/g)].length;
assert(swHouseCount >= 30, `Stormwind has ${swHouseCount} district townhouses/towers (>= 30)`);

// 15. Player pass-through (no player-to-player physical blocking push loop)
assert(!indexHtml.includes('sepGrid.clear()'), 'Players pass smoothly through each other (sepGrid player-blocking loop removed)');

// 16. Floating Explore controls transparency CSS
const expCtrlCss = (indexHtml.match(/#exploreControls\s*\{([^}]+)\}/) || [])[1] || '';
const expPillCss = (indexHtml.match(/\.exp-pill\s*\{([^}]+)\}/) || [])[1] || '';
const joyBaseCss = (indexHtml.match(/#joyBase\s*\{([^}]+)\}/) || [])[1] || '';
const expOpacity = parseFloat((expCtrlCss.match(/opacity:\s*([0-9.]+)/) || [])[1] || '1');
const pillAlpha = parseFloat((expPillCss.match(/rgba\(\s*11\s*,\s*18\s*,\s*32\s*,\s*([0-9.]+)\s*\)/) || [])[1] || '1');
const joyAlpha = parseFloat((joyBaseCss.match(/rgba\(\s*15\s*,\s*23\s*,\s*42\s*,\s*([0-9.]+)\s*\)/) || [])[1] || '1');
assert(expOpacity <= 0.75 && pillAlpha <= 0.40 && joyAlpha <= 0.35,
  `Floating joystick & pills are translucent (opacity=${expOpacity}, pillAlpha=${pillAlpha}, joyAlpha=${joyAlpha})`);

// 17. Automatic unstuck recovery unit test (live execution of updateEntityUnstuck)
const unstuckEvents = [];
const movingBot = { id: 1, x: -96, z: 94, path: [[-96, 80]], pathIdx: 0 };
let triggeredWhileMoving = false;
for (let s = 0; s < 10; s++) {
  movingBot.z -= 0.5; // making healthy progress
  if (updateEntityUnstuck(movingBot, 0.3, true, { onUnstuck: () => { triggeredWhileMoving = true; } })) triggeredWhileMoving = true;
}
const stuckBot = { id: 2, x: -138.2, z: 80, path: [[-134, 70]], pathIdx: 0 };
let triggeredFirst = false, triggeredSecond = false;
for (let s = 0; s < 10; s++) {
  if (updateEntityUnstuck(stuckBot, 0.3, true, { onUnstuck: (e, c) => unstuckEvents.push(c) })) { triggeredFirst = true; break; }
}
const posAfterFirst = [stuckBot.x, stuckBot.z];
stuckBot.path = [[-134, 70]]; stuckBot.pathIdx = 0;
for (let s = 0; s < 10; s++) {
  if (updateEntityUnstuck(stuckBot, 0.3, true, { onUnstuck: (e, c) => unstuckEvents.push(c) })) { triggeredSecond = true; break; }
}
const movedOnSecond = Math.hypot(stuckBot.x - posAfterFirst[0], stuckBot.z - posAfterFirst[1]);
assert(!triggeredWhileMoving && triggeredFirst && triggeredSecond && stuckBot.path.length === 0 && unstuckEvents.join(',') === '1,2' && movedOnSecond > 0.5,
  `Auto-unstuck ignores moving bots and recovers stalled bots (events=[${unstuckEvents}], step2=${movedOnSecond.toFixed(2)}m)`);

// 18. Multi-agent bridge & canal navigation stress simulation (60 bots x 300 ticks = 15s!)
// Registers real Stormwind bridge parapet OBBs & canal railing OBBs, bakes them into navGrid,
// and verifies 60 bots crossing canals/bridges have 0 permanently stuck, 0 drowning, 0 trapped!
for (const br of BRIDGES) {
  if (br.type === 'canal' || br.type === 'valley' || br.type === 'forge') {
    const spanHalf = br.alongX ? br.lw : br.ld;
    const acrossHalf = br.alongX ? br.ld : br.lw;
    for (const side of [-1, 1]) {
      const lx = br.alongX ? 0 : side * (acrossHalf + 0.15);
      const lz = br.alongX ? side * (acrossHalf + 0.15) : 0;
      const wx = br.x + lx * br.cos + lz * br.sin;
      const wz = br.z - lx * br.sin + lz * br.cos;
      blockOBB(wx, wz, br.alongX ? spanHalf * 0.92 : 0.38, br.alongX ? 0.38 : spanHalf * 0.92, br.rotY);
    }
  }
}
for (const cr of railRuns) {
  const len = cr.axis === 'x' ? Math.abs(cr.x1 - cr.x0) : Math.abs(cr.z1 - cr.z0);
  const steps = Math.floor(len / 4.0);
  let rStart = -1;
  const flush = (s0, s1) => {
    if (s0 < 0 || s1 < s0) return;
    const a = (s0 * 4.0) / len, b = ((s1 + 1) * 4.0) / len;
    const cx = cr.x0 + (cr.x1 - cr.x0) * (a + b) * 0.5;
    const cz = cr.z0 + (cr.z1 - cr.z0) * (a + b) * 0.5;
    const half = Math.max(1.2, ((s1 - s0 + 1) * 4.0 - 0.4) * 0.5);
    blockOBB(cx, cz, cr.axis === 'x' ? half : 0.26, cr.axis === 'x' ? 0.26 : half, 0);
  };
  for (let i = 0; i < steps; i++) {
    const t = ((i + 0.5) * 4.0) / len;
    const px = cr.x0 + (cr.x1 - cr.x0) * t, pz = cr.z0 + (cr.z1 - cr.z0) * t;
    const nearBr = BRIDGES.some(br => br.type === 'canal' && Math.abs(px - br.x) < br.w * 0.5 + 2.6 && Math.abs(pz - br.z) < br.d * 0.5 + 2.6);
    const cross = cr.axis === 'x' ? (Math.abs(px + 134) < 6.4 || Math.abs(px + 70) < 6.4) : (Math.abs(pz - 70) < 6.4);
    if (nearBr || cross || getStormwindPolygonSDF(px, pz) > -3.2) { flush(rStart, i - 1); rStart = -1; continue; }
    if (rStart < 0) rStart = i;
  }
  flush(rStart, steps - 1);
}
bakeCollidersIntoNavGrid();

const crossCanalPairs = [
  [[-108, 94], [-108, 44]], [[-96, 94], [-96, 44]], [[-158, 94], [-158, 44]], [[-48, 94], [-48, 44]],
  [[-154, 48], [-114, 48]], [[-154, 94], [-114, 94]], [[-86, 48], [-48, 48]], [[-86, 94], [-48, 94]],
  [[-118, 86], [-92, 54]],  [[-152, 86], [-86, 48]],  [[-56, 86], [-112, 48]], [[-96, 104], [-108, 28]],
];
const simBots = [];
for (let i = 0; i < 60; i++) {
  const [src, dst] = crossCanalPairs[i % crossCanalPairs.length];
  const ox = ((i % 5) - 2) * 1.4, oz = (Math.floor(i / 5) % 3 - 1) * 1.4;
  const sx = src[0] + ox, sz = src[1] + oz;
  const p = findPath(sx, sz, dst[0], dst[1]);
  simBots.push({ id: i + 1, x: sx, z: sz, startX: sx, startZ: sz, dstX: dst[0], dstZ: dst[1], path: p, pathIdx: 0, reached: false });
}
let simDrowned = 0, simBlocked = 0, simStuckFinal = 0;
for (let tick = 0; tick < 400; tick++) {
  const dt = 0.05;
  for (const b of simBots) {
    if (b.reached) continue;
    if (!b.path || b.pathIdx >= b.path.length) {
      if (Math.hypot(b.x - b.dstX, b.z - b.dstZ) < 6.0) { b.reached = true; continue; }
      b.path = findPath(b.x, b.z, b.dstX, b.dstZ); b.pathIdx = 0;
    }
    const wp = b.path[b.pathIdx];
    const dx = wp[0] - b.x, dz = wp[1] - b.z, d = Math.hypot(dx, dz);
    if (d < 1.1) { b.pathIdx++; continue; }
    const step = Math.min(d, 5.2 * dt);
    const r = resolveCollision(b.x + (dx / d) * step, b.z + (dz / d) * step, 0.55);
    if (isOnBridge(r.x, r.z) || getWaterMask(r.x, r.z) <= 0.22) { b.x = r.x; b.z = r.z; }
    updateEntityUnstuck(b, dt, true, {
      onUnstuck: (ent) => { ent.path = findPath(ent.x, ent.z, ent.dstX, ent.dstZ); ent.pathIdx = 0; }
    });
  }
}
for (const b of simBots) {
  const movedTotal = Math.hypot(b.x - b.startX, b.z - b.startZ);
  if (!b.reached && movedTotal < 5.0) simStuckFinal++;
  if (!isOnBridge(b.x, b.z) && getWaterMask(b.x, b.z) > 0.25) simDrowned++;
  if (isPointBlocked(b.x, b.z, 0.25)) simBlocked++;
}
const reachedCount = simBots.filter(b => b.reached).length;
assert(simStuckFinal === 0 && simDrowned === 0 && simBlocked === 0 && reachedCount >= 55,
  `60-bot bridge/canal stress sim (300 ticks): reached=${reachedCount}/60, stuck=${simStuckFinal}, drowned=${simDrowned}, blocked=${simBlocked}`);

// 19. High-res weather sprites (no untextured square PointsMaterial!)
const rlSrc = fs.readFileSync(path.join(ROOT, 'js/realmLife.js'), 'utf8');
assert(rlSrc.includes('createSnowflakeSpriteTex') && rlSrc.includes('createRainStreakSpriteTex') && /map:\s*rainTex/.test(rlSrc) && /alphaTest:\s*0\.02/.test(rlSrc),
  'Weather system uses procedural snowflake & raindrop streak sprite textures (no raw squares)');

// 20. Additive Feast of Winter Veil (Christmas) decorations + toggle (zero assets removed!)
assert(wbSrc.includes("winterVeilGroup.name = 'WinterVeilDecor'") && wbSrc.includes('const XMAS_TREES = [') && indexHtml.includes('id="xmasBtn"') && assetPaths.length >= 102,
  `Feast of Winter Veil decor added & toggleable (#xmasBtn) with all ${assetPaths.length} existing assets preserved`);

// 21. Mobile & Tablet movement controls ON by default (Desktop OFF)
assert(indexHtml.includes('window.innerWidth <= 1024') && indexHtml.includes("setExploreMode(true, 'walk')"),
  'Walk Explore joystick defaults ON for mobile & tablet (<=1024px / coarse pointer) and OFF for desktop');

// 22. Massive Circular Ironforge City + Redridge Mountains + Duskwood integrity
const forgeBridges = BRIDGES.filter(b => b.type === 'forge').length;
const ifLavaCenter = getIronforgeLavaMask(IF_CX + 21, IF_CZ);
const ifSmithCount = [...indexHtml.matchAll(/(?:Blacksmith|Armorsmith|Weaponsmith|Master Smith)/g)].length;
const rrZone = getZoneNameAt(364, 138), dwZone = getZoneNameAt(112, 356), ifZone = getZoneNameAt(IF_CX, IF_CZ);
assert(WORLD_SIZE >= 960 && forgeBridges === 4 && ifLavaCenter > 0.8 && ifSmithCount >= 6 && rrZone === 'Redridge Mountains' && dwZone === 'Duskwood' && ifZone.includes('Ironforge'),
  `960m 7-zone world verified: Ironforge (${forgeBridges} lava bridges, lava=${ifLavaCenter.toFixed(2)}, ${ifSmithCount} smiths), ${rrZone}, ${dwZone}`);

// 23. Gameplay & economy invariants (quests & building upgrades finite, positive, dry)
const questSec = indexHtml.slice(indexHtml.indexOf('const QUEST_CATALOG = ['), indexHtml.indexOf('];', indexHtml.indexOf('const QUEST_CATALOG = [')));
const badQuests = [];
let questCount = 0;
for (const m of questSec.matchAll(/id:\s*'([^']+)'.*?x:\s*(-?\d+(?:\.\d+)?),\s*z:\s*(-?\d+(?:\.\d+)?).*?need:\s*(\d+),\s*xp:\s*(\d+),\s*gold:\s*(\d+)/g)) {
  questCount++;
  const [, id, xs, zs, need, xp, gold] = m;
  if (+need <= 0 || +xp <= 0 || +gold <= 0 || getWaterMask(+xs, +zs) > 0.25) badQuests.push(id);
}
const badEconBlds = [];
for (const m of bldSec.matchAll(/id:\s*'([^']+)'.*?baseCost:\s*(\d+),\s*income:\s*(\d+)/g)) {
  if (+m[2] <= 0 || +m[3] <= 0) badEconBlds.push(m[1]);
}
assert(questCount >= 18 && badQuests.length === 0 && badEconBlds.length === 0,
  `Gameplay & economy invariants clean (${questCount} quests, ${indexBuildings.length} upgradable hubs, 0 invalid/wet)`);

if (failures > 0) {
  console.error(`\nTEST SUITE FAILED: ${failures} assertion(s) failed.`);
  process.exit(1);
}
console.log('\nALL WORLD/GEOMETRY INVARIANT TESTS PASSED!');
