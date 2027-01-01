// Automated geometry, asset, syntax, version-parity & A* connectivity tests for WoW: Forever
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

import {
  BRIDGES,
  FLIGHT_NODES,
  getRoadFactor,
  getStormwindAvenueFactor,
  getStormwindPolygonSDF,
  getTerrainHeight,
  getWaterMask,
  isOnBridge,
  initNavGrid,
  findPath,
  registerBuildingTerraces,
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
  terraces.push({ x: +m[2], z: +m[3], r: 6.5, blend: 5.5 });
}
for (const m of campSec.matchAll(/\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),/g)) {
  terraces.push({ x: +m[1], z: +m[2], r: 6.5, blend: 5.5 });
}
terraces.push({ x: -28, z: -206, r: 9.0, blend: 7.0 });
for (const b of indexBuildings) terraces.push({ x: b.x, z: b.z, r: 6.5, blend: 5.5 });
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
  ['SW Trade -> Ironforge',      [-96, 94],  [-28, -182]],
  ['Ironforge -> Thelsamar',     [-28, -182],[146, -104]],
  ['Thelsamar -> Menethil',      [146, -104],[-180, -260]],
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

if (failures > 0) {
  console.error(`\nTEST SUITE FAILED: ${failures} assertion(s) failed.`);
  process.exit(1);
}
console.log('\nALL WORLD/GEOMETRY INVARIANT TESTS PASSED!');
