// =========================================================================
// WOW: FOREVER — 720x720 EASTERN KINGDOMS 5-ZONE WORLD,
// MONUMENTAL 6-DISTRICT STORMWIND CITY, BIOME POCKETS & OBB COLLIDERS
// =========================================================================

export const WORLD_SIZE = 720;
export const HALF_WORLD = WORLD_SIZE * 0.5; // 360
export const WATER_Y = -0.35;

export function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash2(ix, iz) {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x, z) {
  let v = 0, a = 0.5, f = 1;
  for (let i = 0; i < 4; i++) {
    v += a * vnoise(x * f, z * f);
    f *= 2.04;
    a *= 0.5;
  }
  return v;
}

function buildSplineSegments(pts, width, stepsPerSeg = 8) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = Math.min(pts.length - 1, i + 2) ? pts[Math.min(pts.length - 1, i + 2)] : pts[pts.length - 1];
    let px = p1[0], pz = p1[1];
    for (let s = 1; s <= stepsPerSeg; s++) {
      const t = s / stepsPerSeg, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      segs.push([px, pz, x, z, width]);
      px = x; pz = z;
    }
  }
  return segs;
}

// =========================================================================
// MONUMENTAL NON-SQUARE OCTAGONAL 6-DISTRICT STORMWIND CITY (~170m x 142m)
// Districts: Trade, Cathedral Square, Mage Quarter, Dwarven, Old Town, The Park
// =========================================================================
export const SW_CX = -107;
export const SW_CZ = 47;

export const SW_WALL_POLY = [
  [-156, 118], // SW-south corner
  [ -46, 118], // SE-south corner
  [ -22,  86], // East-south corner
  [ -22,  12], // East-north corner
  [ -54, -24], // NE corner (behind Stormwind Keep)
  [-148, -24], // NW corner (behind Cathedral)
  [-192,  18], // West-north corner (Harbor side)
  [-192,  84], // West-south corner (Mage Quarter)
];

// Exact 2D signed distance to SW_WALL_POLY (negative = inside city, 0 = wall, positive = outside)
export function getStormwindPolygonSDF(x, z) {
  const n = SW_WALL_POLY.length;
  let minD2 = Infinity;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = SW_WALL_POLY[j][0], az = SW_WALL_POLY[j][1];
    const bx = SW_WALL_POLY[i][0], bz = SW_WALL_POLY[i][1];
    const ex = bx - ax, ez = bz - az;
    const len2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / len2));
    const dx = x - (ax + t * ex), dz = z - (az + t * ez);
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) minD2 = d2;
    if (((az > z) !== (bz > z)) && (x < (bx - ax) * (z - az) / (bz - az + 1e-12) + ax)) {
      inside = !inside;
    }
  }
  const d = Math.sqrt(minD2);
  return inside ? -d : d;
}

// Spacious WoW-scale Stormwind Boulevards (11m–14m wide!)
export const SW_AVENUES = [
  // N-S Boulevards
  [ -96,   8,  -96, 118, 14.0], // Grand Lion Gate -> Trade Plaza -> Cathedral/Keep Ave
  [-108,   8, -108,  70, 14.0], // Cathedral Square Grand Avenue
  [-158,  20, -158, 100, 12.0], // The Park <-> Mage Quarter Avenue
  [ -48,  16,  -48, 100, 12.0], // Dwarven District <-> Old Town Avenue
  // E-W Promenades
  [-172,  94,  -38,  94, 13.0], // Mage -> Trade -> Old Town South Promenade
  [-192,  48,  -22,  48, 13.0], // Harbor Gate -> Park -> Cathedral -> Dwarven Central Promenade
  [-162,  22,  -32,  22, 11.0], // North Promenade (Cathedral -> Keep ramp -> East Gate spur)
  [ -22,  34,  -48,  48, 10.0], // East Gate diagonal connector
];

// =========================================================================
// ORGANIC CURVED EASTERN KINGDOMS SPLINE ROADS (720x720 WORLD!)
// =========================================================================
export const ROAD_SEGMENTS = [
  // 1. Stormwind Main Gate (-96, 118) -> Valley of Heroes (-96, 130) -> Goldshire (-10, 192)
  ...buildSplineSegments([[-96,118],[-96,140],[-64,160],[-32,176],[-10,192]], 5.4, 8),
  // 2. Stormwind Harbor Dock Road (-192, 48 -> -226, 48)
  ...buildSplineSegments([[-190,48],[-208,48],[-226,48]], 4.8, 5),
  // 3. Northshire Valley Road branching North to Northshire Abbey (66, 98)
  ...buildSplineSegments([[-32,176],[10,152],[44,124],[66,98]], 4.2, 8),
  // 4. Goldshire (-10, 192) -> East past Crystal Lake -> Tower of Azora -> Eastvale Logging Camp (236, 186)
  ...buildSplineSegments([[-10,192],[24,208],[74,212],[134,206],[192,198],[236,186]], 4.4, 9),
  // 5. Goldshire (-10, 192) -> South to Fargodeep Mine (-10, 264)
  ...buildSplineSegments([[-10,192],[-12,228],[-10,264]], 3.8, 6),
  // 6. Goldshire (-10, 192) -> Westbrook Garrison (-78, 206) -> Westfall River Bridge (-102, 206) -> Westfall
  ...buildSplineSegments([[-10,192],[-44,202],[-78,206],[-102,206],[-128,204]], 4.8, 8),
  // 7. Westfall Roads: Furlbrow (-142, 168) -> Saldean (-152, 208) -> Sentinel Hill (-164, 248) -> Moonbrook (-204, 288) -> Lighthouse (-252, 304)
  ...buildSplineSegments([[-128,204],[-142,168],[-174,154],[-206,164],[-228,208],[-230,248],[-204,288]], 4.0, 8),
  ...buildSplineSegments([[-128,204],[-152,216],[-164,248],[-182,272],[-204,288],[-252,304]], 4.5, 8),
  // 8. Mountain Pass Road (Stormwind East Gate (-22, 34) -> Mountain Pass -> Kharanos (-28, -112) -> Ironforge Gate (-28, -190))
  ...buildSplineSegments([[-22,34],[-12,10],[-16,-48],[-28,-112],[-28,-154],[-28,-190]], 5.0, 9),
  // 9. Dun Morogh West Spur: Kharanos (-28, -112) -> Anvilmar (-112, -74)
  ...buildSplineSegments([[-28,-112],[-72,-96],[-112,-74]], 3.8, 6),
  // 10. Dun Morogh -> Loch Modan Pass: Kharanos (-28, -112) -> Thelsamar (146, -104) -> Stonewrought Dam (192, -194)
  ...buildSplineSegments([[-28,-112],[28,-112],[92,-110],[146,-104],[168,-148],[192,-190]], 4.6, 9),
  // 11. Loch Modan -> Dun Algaz Pass (94, -210) -> Wetlands Road -> Greenwarden (56, -270) -> Whelgar (-64, -268) -> Menethil Harbor (-182, -264)
  ...buildSplineSegments([[146,-104],[122,-158],[94,-210],[82,-248],[56,-266],[-14,-264],[-64,-268],[-126,-264],[-182,-264]], 4.6, 10),
  // 12. Ironforge North Trail -> Wetlands Bridge
  ...buildSplineSegments([[-28,-190],[-16,-228],[-14,-264]], 4.0, 6),
];

// =========================================================================
// WALKABLE STONE BRIDGES (8 Stormwind Canal Bridges + Valley of Heroes + Rivers!)
// All three bridge GLBs have their walkable deck at local y = 0 (measured via
// Blender raycasts), so the placed mesh Y == deck Y == walk height. No floating!
// w/d are WORLD-axis extents for axis-aligned bridges; lw/ld are LOCAL extents.
// =========================================================================
export const SW_STREET_Y = 2.4;
export const BRIDGES = [
  // 4 Stormwind Main E-W Canal Bridges (z = 70)
  { type: 'canal',  x: -158, z:   70, w: 7.4, d: 10.2, y: SW_STREET_Y + 0.02, rotY: 0 },
  { type: 'canal',  x: -108, z:   70, w: 7.4, d: 10.2, y: SW_STREET_Y + 0.02, rotY: 0 },
  { type: 'canal',  x:  -96, z:   70, w: 7.4, d: 10.2, y: SW_STREET_Y + 0.02, rotY: 0 },
  { type: 'canal',  x:  -48, z:   70, w: 7.4, d: 10.2, y: SW_STREET_Y + 0.02, rotY: 0 },
  // 2 Stormwind West Canal Bridges (x = -134, connecting Park/Mage <-> Cathedral/Trade)
  { type: 'canal',  x: -134, z:   48, w: 10.2, d: 7.4, y: SW_STREET_Y + 0.02, rotY: Math.PI * 0.5 },
  { type: 'canal',  x: -134, z:   94, w: 10.2, d: 7.4, y: SW_STREET_Y + 0.02, rotY: Math.PI * 0.5 },
  // 2 Stormwind East Canal Bridges (x = -70, connecting Cathedral/Trade <-> Dwarven/Old Town)
  { type: 'canal',  x:  -70, z:   48, w: 10.2, d: 7.4, y: SW_STREET_Y + 0.02, rotY: Math.PI * 0.5 },
  { type: 'canal',  x:  -70, z:   94, w: 10.2, d: 7.4, y: SW_STREET_Y + 0.02, rotY: Math.PI * 0.5 },
  // Valley of Heroes Grand Statue Causeway outside Stormwind Main Gate!
  { type: 'valley', x:  -96, z:  130, w: 11.0, d: 20.0, y: SW_STREET_Y + 0.02, rotY: 0 },
  // Westfall Border River Bridge (-102, 206)  (y auto-fitted to banks below)
  { type: 'river',  x: -102, z:  206, w: 14.2, d: 7.4, y: 1.55, rotY: 0, auto: true },
  // Wetlands Marsh Bridges
  { type: 'river',  x: -126, z: -264, w: 14.2, d: 7.4, y: 1.35, rotY: 0, auto: true },
  { type: 'river',  x:   -4, z: -264, w: 14.2, d: 7.4, y: 1.35, rotY: 0, auto: true },
  { type: 'river',  x:   82, z: -248, w: 14.2, d: 7.4, y: 1.45, rotY: 0.42, auto: true },
];
for (const b of BRIDGES) {
  const swap = Math.abs(Math.sin(b.rotY)) > 0.92;
  const diag = !swap && Math.abs(Math.cos(b.rotY)) < 0.92;
  b.lw = (swap ? b.d : b.w) * 0.5;      // local half-width  (local X)
  b.ld = (swap ? b.w : b.d) * 0.5;      // local half-depth  (local Z)
  if (diag) { b.lw = b.w * 0.5; b.ld = b.d * 0.5; }
  b.cos = Math.cos(b.rotY); b.sin = Math.sin(b.rotY);
  b.alongX = b.lw >= b.ld;              // span axis in local space
}

// -------------------------------------------------------------------------
// Road segment spatial hash (16m buckets) -> getRoadFactor is O(1) instead of
// looping ~440 spline segments for every height / splat / placement query.
// -------------------------------------------------------------------------
const ROAD_BUCKET = 16;
const roadBuckets = new Map();
function _roadKey(bx, bz) { return (bx + 512) * 1024 + (bz + 512); }

export function distToSeg(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / l2));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

export function getRoadFactor(x, z) {
  if (!roadBuckets.size) {
    for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
      const s = ROAD_SEGMENTS[i];
      const pad = s[4] * 0.52 + 3.2;
      const bx0 = Math.floor((Math.min(s[0], s[2]) - pad) / ROAD_BUCKET), bx1 = Math.floor((Math.max(s[0], s[2]) + pad) / ROAD_BUCKET);
      const bz0 = Math.floor((Math.min(s[1], s[3]) - pad) / ROAD_BUCKET), bz1 = Math.floor((Math.max(s[1], s[3]) + pad) / ROAD_BUCKET);
      for (let bz = bz0; bz <= bz1; bz++) for (let bx = bx0; bx <= bx1; bx++) {
        const k = _roadKey(bx, bz);
        let arr = roadBuckets.get(k);
        if (!arr) { arr = []; roadBuckets.set(k, arr); }
        arr.push(i);
      }
    }
  }
  const bucket = roadBuckets.get(_roadKey(Math.floor(x / ROAD_BUCKET), Math.floor(z / ROAD_BUCKET)));
  if (!bucket) return 0;
  let minD = 999;
  for (let i = 0; i < bucket.length; i++) {
    const s = ROAD_SEGMENTS[bucket[i]];
    const d = distToSeg(x, z, s[0], s[1], s[2], s[3]) - s[4] * 0.52;
    if (d < minD) minD = d;
  }
  return 1 - smoothstep(0.0, 2.8, minD);
}

export function getStormwindAvenueFactor(x, z) {
  let minD = 999;
  for (let i = 0; i < SW_AVENUES.length; i++) {
    const s = SW_AVENUES[i];
    const d = distToSeg(x, z, s[0], s[1], s[2], s[3]) - s[4] * 0.50;
    if (d < minD) minD = d;
  }
  // Enlarged Circular Grand Plazas (Trade Plaza -96,94 r=17.5 & Cathedral Square -108,28 r=20)
  const pTrade = Math.hypot(x + 96, z - 94) - 17.5;
  const pCath  = Math.hypot(x + 108, z - 28) - 20.0;
  minD = Math.min(minD, pTrade, pCath);
  return 1 - smoothstep(0.0, 1.8, minD);
}

// Curved lush green western Stormwind Park terrace inside the octagonal walls!
export function getStormwindParkMask(x, z) {
  const swIn = 1 - smoothstep(-3.0, 1.0, getStormwindPolygonSDF(x, z));
  if (swIn <= 0.01) return 0;
  const d = Math.hypot((x + 162) * 0.9, (z - 48) * 0.85);
  return swIn * (1 - smoothstep(18, 25, d));
}

// =========================================================================
// BIOME MASKS + EXPLICIT FOREST / MEADOW / BERRY POCKET MASKS!
// =========================================================================
export function getBiomeWeights(x, z) {
  const rx = -102 + Math.sin((z - 206) * 0.022) * 8.0;
  const westfall = smoothstep(rx + 10, rx - 14, x) * smoothstep(126, 158, z);
  const swSdf = getStormwindPolygonSDF(x, z);
  const inSW = 1 - smoothstep(-2.0, 3.0, swSdf);
  // Snow starts cleanly NORTH of the mountain barrier (z < -58) — never bleeding behind Stormwind!
  const snow = smoothstep(-48, -76, z) * smoothstep(-236, -198, z) * smoothstep(104, 68, x) * smoothstep(-182, -144, x);
  const ironforgePlaza = (1 - smoothstep(26, 36, Math.hypot(x + 28, z + 188)));
  const marsh = smoothstep(-198, -228, z);
  const loch = smoothstep(76, 110, x) * smoothstep(12, -26, z) * smoothstep(-222, -192, z);
  return { westfall, inSW, snow, ironforgePlaza, marsh, loch };
}

// Explicit organic Forest vs. Sunlit Wildflower Meadow vs. Berry Thicket pockets!
export function getFloraZones(x, z) {
  const n1 = fbm(x * 0.0085 + 3.1, z * 0.0085 + 7.4);
  const n2 = fbm(x * 0.015 + 19.2, z * 0.015 - 4.8);
  // Hand-placed iconic sunlit wildflower meadows (South of SW Gate, Crystal Lake West, Eastvale approach)
  const mGate   = 1 - smoothstep(26, 48, Math.hypot(x + 52, z - 160));
  const mLake   = 1 - smoothstep(24, 44, Math.hypot(x - 30, z - 170));
  const mEast   = 1 - smoothstep(28, 52, Math.hypot(x - 166, z - 196));
  const meadow  = Math.min(1, Math.max(smoothstep(0.56, 0.72, n1), mGate, mLake, mEast));
  // Dense canopy ancient woods (deep Elwynn woods, Stone Cairn forest, Northshire perimeter)
  const fDeep   = 1 - smoothstep(32, 60, Math.hypot(x - 78, z - 246));
  const fCairn  = 1 - smoothstep(36, 66, Math.hypot(x - 176, z - 74));
  const denseForest = Math.min(1, Math.max(smoothstep(0.46, 0.30, n1), fDeep, fCairn) * (1 - meadow * 0.85));
  const berryPatch = smoothstep(0.54, 0.72, n2) * (1 - denseForest * 0.5);
  return { denseForest, meadow, berryPatch };
}

export function getZoneNameAt(x, z) {
  const b = getBiomeWeights(x, z);
  if (b.inSW > 0.4) {
    if (getStormwindParkMask(x, z) > 0.4) return 'Stormwind · The Park';
    if (z > 70 && x < -134) return 'Stormwind · Mage Quarter';
    if (z > 70 && x > -70) return 'Stormwind · Old Town';
    if (z > 70) return 'Stormwind · Trade District';
    if (x > -70) return 'Stormwind · Dwarven District';
    return 'Stormwind · Cathedral Square';
  }
  if (b.ironforgePlaza > 0.4) return 'Ironforge';
  if (b.marsh > 0.45) return 'Wetlands';
  if (b.snow > 0.45) return 'Dun Morogh';
  if (b.loch > 0.45) return 'Loch Modan';
  if (b.westfall > 0.45) return 'Westfall';
  return 'Elwynn Forest';
}

// =========================================================================
// WATER MASK (Stormwind Grand Canals, Moat, Rivers, Lakes & Western Great Sea)
// =========================================================================
export function getWaterMask(x, z) {
  let m = 0;
  // 1. Stormwind Grand Interior Canal Network (E-W at z=70, West at x=-134, East at x=-70)
  if (x > -182 && x < -28) {
    m = Math.max(m, 1 - smoothstep(2.6, 4.0, Math.abs(z - 70)));
  }
  if (z > 12 && z < 110) {
    m = Math.max(m, 1 - smoothstep(2.4, 3.8, Math.abs(x + 134)));
    m = Math.max(m, 1 - smoothstep(2.4, 3.8, Math.abs(x + 70)));
  }
  // 2. Stormwind South Moat under Valley of Heroes Bridge (z = +130)
  if (x > -152 && x < -44) {
    m = Math.max(m, 1 - smoothstep(3.2, 5.6, Math.abs(z - 130)));
  }
  // 3. Westfall Border River (runs N-S at x ≈ -102, under bridge (-102, 206))
  if (z > 144 && z < 348) {
    const rx = -102 + Math.sin((z - 206) * 0.022) * 8.0;
    m = Math.max(m, 1 - smoothstep(3.4, 6.2, Math.abs(x - rx)));
  }
  // 4. Crystal Lake (East of Goldshire at (62, 192))
  m = Math.max(m, 1 - smoothstep(13.0, 18.0, Math.hypot((x - 62) * 0.85, z - 192)));
  // 5. Stone Cairn Lake (NE Elwynn at (184, 124) — WITH CENTRAL GREEN ISLAND!)
  const scDist = Math.hypot(x - 184, z - 124);
  m = Math.max(m, (1 - smoothstep(21.0, 26.0, scDist)) * smoothstep(8.5, 11.5, scDist));
  // 6. Iceflow Lake (Dun Morogh frozen alpine lake at (-104, -124))
  m = Math.max(m, 1 - smoothstep(15.0, 21.0, Math.hypot((x + 104) * 0.85, z + 124)));
  // 7. The Loch (Loch Modan alpine lake at (214, -124), dammed at z = -198!)
  if (z > -198 && z < -42) {
    const lochD = Math.hypot((x - 214) * 0.72, (z + 124) * 0.65);
    m = Math.max(m, 1 - smoothstep(26.0, 34.0, lochD));
  }
  // 8. Wetlands Marsh Rivers & Channels (z < -204)
  if (z < -202 && z > -348) {
    const wr1 = -126 + Math.sin((z + 264) * 0.035) * 7.5;
    m = Math.max(m, 1 - smoothstep(3.8, 6.8, Math.abs(x - wr1)));
    const wr2 = -14 + Math.cos((z + 264) * 0.032) * 10.0;
    m = Math.max(m, 1 - smoothstep(4.0, 7.2, Math.abs(x - wr2)));
    const wr3 = 82 + (z + 248) * 0.45;
    if (z < -208 && z > -302) m = Math.max(m, 1 - smoothstep(3.5, 6.5, Math.abs(x - wr3)));
    m = Math.max(m, 1 - smoothstep(11.0, 16.5, Math.hypot(x + 158, z + 224)));
    m = Math.max(m, 1 - smoothstep(12.5, 18.0, Math.hypot(x - 144, z + 284)));
  }
  // 9. Western Great Sea & Harbor Coastlines!
  const coastBase = -256 + Math.sin(z * 0.018) * 14.0 + smoothstep(110, 0, z) * 32.0 + smoothstep(-215, -265, z) * 16.0;
  let sea = smoothstep(coastBase + 8, coastBase - 16, x);
  if (Math.hypot(x + 182, z + 264) < 28) sea *= smoothstep(22, 30, Math.hypot(x + 182, z + 264));
  if (Math.abs(z - 48) < 28 && x > -234) sea = 0;
  m = Math.max(m, sea);
  // Far North Wetlands Sea Horizon
  m = Math.max(m, smoothstep(-322, -346, z));
  return m;
}

export function isOnBridge(x, z) {
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    const dx = x - b.x, dz = z - b.z;
    if (dx > 16 || dx < -16 || dz > 16 || dz < -16) continue;
    const lx = dx * b.cos - dz * b.sin;
    const lz = dx * b.sin + dz * b.cos;
    if (Math.abs(lx) <= b.lw * 1.08 && Math.abs(lz) <= b.ld * 1.08) return b;
  }
  return null;
}

// Bank / abutment levelling weight so both ends of every bridge meet the deck flush.
const _abut = { w: 0, y: 0 };
function bridgeAbutment(x, z) {
  _abut.w = 0; _abut.y = 0;
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    const dx = x - b.x, dz = z - b.z;
    if (dx > 26 || dx < -26 || dz > 26 || dz < -26) continue;
    const lx = dx * b.cos - dz * b.sin;
    const lz = dx * b.sin + dz * b.cos;
    const along = b.alongX ? Math.abs(lx) : Math.abs(lz);
    const across = b.alongX ? Math.abs(lz) : Math.abs(lx);
    const half = b.alongX ? b.lw : b.ld, halfA = b.alongX ? b.ld : b.lw;
    // Raised stone abutments under both deck ends (keeps open water under the span centre)
    const w = smoothstep(half - 1.9, half - 0.4, along) * (1 - smoothstep(half + 3.0, half + 10.0, along))
            * (1 - smoothstep(halfA + 1.0, halfA + 4.5, across));
    if (w > _abut.w) { _abut.w = w; _abut.y = b.y; }
  }
  return _abut;
}

// Level Settlement Pads so EVERY town, inn, farm & fortress sits 100% flush!
export const PADS = [
  [-10,  192, 20, 1.65], // Goldshire
  [236,  186, 20, 1.85], // Eastvale Logging Camp
  [118,  214, 13, 2.75], // Tower of Azora
  [-10,  264, 14, 1.65], // Fargodeep Mine
  [-78,  206, 13, 1.60], // Westbrook Garrison
  [-142, 168, 18, 1.80], // Furlbrow's Farm
  [-152, 208, 18, 1.75], // Saldean's Farm
  [-204, 288, 18, 1.70], // Moonbrook / Deadmines
  [-252, 304, 13, 3.10], // Westfall Lighthouse cliff
  [-206, 158, 13, 1.95], // Jangolode Mine
  [-232, 224, 13, 1.95], // Gold Coast Quarry
  [-28, -190, 28, 6.20], // Ironforge Great Gate & Plaza!
  [-28, -112, 22, 5.20], // Kharanos Tavern Hub
  [-112, -74, 16, 4.80], // Anvilmar
  [146, -104, 22, 5.60], // Thelsamar (Loch Modan)
  [192, -194, 18, 5.20], // Stonewrought Dam Overlook
  [-182,-264, 24, 1.50], // Menethil Harbor
  [-64, -268, 16, 1.38], // Whelgar's Excavation
  [56,  -270, 16, 1.38], // Greenwarden's Marsh
  [-216,  46, 16, 1.25], // Stormwind Harbor Dock
];

// Rolling Elwynn hills, ridged spines, stepped Westfall mesas & craggy Dun Morogh.
// Added on top of the base heightfield, faded out around towns, water, roads-in-passes & bridges.
function hillField(x, z, bw) {
  const n1 = fbm(x * 0.0048 + 31.7, z * 0.0048 - 12.3);
  const rolling = smoothstep(0.26, 0.80, n1) * 12.5;
  const r = fbm(x * 0.0085 - 5.1, z * 0.0085 + 8.8);
  const ridged = Math.max(0, 1 - Math.abs(r * 2 - 0.94) * 1.6);
  const spines = ridged * ridged * ridged * 6.5;
  const knolls = Math.max(0, fbm(x * 0.021 + 2.2, z * 0.021 + 9.9) - 0.48) * 9.0;
  let hh = rolling + spines + knolls;
  if (bw.westfall > 0.01) {
    const m = fbm(x * 0.011 + 70.3, z * 0.011 - 40.6);
    const mesa = smoothstep(0.50, 0.545, m) * 6.0 + smoothstep(0.62, 0.655, m) * 4.5;
    hh = hh * (1 - bw.westfall * 0.65) + mesa * bw.westfall;
  }
  hh += bw.snow * (spines * 1.4 + knolls * 0.8);
  hh *= (1 - bw.marsh * 0.88) * (1 - bw.inSW);
  return hh;
}

// =========================================================================
// SCULPTED 720x720 EASTERN KINGDOMS HEIGHTFIELD (DRAMATIC CLIFFS & VALLEYS!)
// Base analytic field (no hills). Final heights are baked into a 2.5m grid that
// EXACTLY matches the rendered terrain mesh triangles -> nobody floats or sinks.
// =========================================================================
function computeBaseHeight(x, z, withAbut = true, out = null) {
  const water = getWaterMask(x, z);
  const bw = getBiomeWeights(x, z);
  let h = 2.0 + (fbm(x * 0.010 + 10, z * 0.010 + 10) - 0.45) * 6.2;

  // Monumental Non-Square Octagonal Stormwind Stone Terrace (y = 2.4)
  const swSdf = getStormwindPolygonSDF(x, z);
  const swFlat = 1 - smoothstep(-1.0, 10.0, swSdf);
  h = h * (1 - swFlat) + SW_STREET_Y * swFlat;
  // Elevated Stormwind Keep Promontory (-48, 2 -> y = 4.2) with smooth ramp down to (-60, 22)
  const keepDist = Math.hypot(x + 48, z - 2);
  const keepPlat = 1 - smoothstep(11, 22, keepDist);
  const keepRamp = (1 - smoothstep(4, 9, distToSeg(x, z, -52, 8, -62, 24))) * smoothstep(26, 8, z);
  h = Math.max(h, SW_STREET_Y + Math.max(keepPlat, keepRamp * 0.72) * 1.8);
  // Subtle lush terraced knoll inside Stormwind Park
  h += getStormwindParkMask(x, z) * 0.35;

  // Dun Morogh Snowy Alpine Elevation + Towering Ironforge Mountain Peak!
  h += bw.snow * 4.5;
  const ifMount = 1 - smoothstep(24, 68, Math.hypot(x + 28, z + 224));
  h += ifMount * 18.0;

  // Majestic Mountain Barrier & Stormwind North Foothills separating Stormwind/Elwynn from Snowy Dun Morogh (carved along pass x = -16!)
  const passGap = smoothstep(9, 24, Math.abs(x + 16));
  const swNorthWallClear = smoothstep(-25, -34, z);
  const midRidge = (1 - smoothstep(0, 26, Math.abs(z + 48))) * passGap * swNorthWallClear * smoothstep(-205, -155, x) * smoothstep(245, 145, x);
  const ridgeDetail = 0.72 + fbm(x * 0.032 + 4.1, z * 0.032 - 2.3) * 0.65;
  h += midRidge * 21.0 * ridgeDetail;
  // Scenic rocky bluffs directly behind Cathedral & Stormwind Keep (z = -28..-48) so city nestles against mountains!
  const swBackBluff = (1 - smoothstep(0, 14, Math.abs(z + 38))) * smoothstep(-178, -148, x) * smoothstep(-32, -52, x) * passGap;
  h += swBackBluff * (10.5 + fbm(x * 0.05, z * 0.05) * 8.0);

  // Loch Modan Highland Plateau (drops cleanly at Stonewrought Dam z = -198!)
  h += bw.loch * 4.6;

  // Wetlands Low Misty Marsh Basin
  h = h * (1 - bw.marsh) + (1.28 + (fbm(x * 0.025, z * 0.025) - 0.5) * 1.2) * bw.marsh;

  // Prominent Sentinel Hill in Westfall (-164, 248 -> y = 5.4)
  const sentHill = 1 - smoothstep(18, 42, Math.hypot(x + 164, z - 248));
  h = h * (1 - sentHill) + 5.4 * sentHill;

  // Ringed Foothills around Northshire Abbey Valley (66, 98)
  const nsDist = Math.hypot(x - 66, z - 98);
  const nsFlat = 1 - smoothstep(20, 32, nsDist);
  const nsRing = smoothstep(28, 42, nsDist) * (1 - smoothstep(46, 62, nsDist)) * smoothstep(138, 108, z) * 10.5;
  h += nsRing;
  h = h * (1 - nsFlat) + 2.1 * nsFlat;

  // Scenic Perimeter Foothills on East & South borders
  h += smoothstep(295, 355, z) * 15.0 * smoothstep(-210, -120, x);
  h += smoothstep(285, 355, x) * 14.0;

  let flat = Math.max(swFlat, nsFlat, sentHill);
  for (let i = 0; i < PADS.length; i++) {
    const [tx, tz, tr, th] = PADS[i];
    const dx = x - tx, dz = z - tz;
    if (dx * dx + dz * dz > (tr + 14) * (tr + 14)) continue;
    const f = 1 - smoothstep(tr, tr + 14, Math.hypot(dx, dz));
    h = h * (1 - f) + th * f;
    if (f > flat) flat = f;
  }

  // Smooth Mountain Pass corridor so heroes walk effortlessly from Stormwind East Gate -> Ironforge
  const rd = getRoadFactor(x, z);
  if (rd > 0.05 && Math.abs(x + 18) < 22 && z < 36 && z > -104) {
    const tPass = smoothstep(32, -100, z);
    const passH = 2.4 * (1 - tPass) + 5.2 * tPass;
    h = h * (1 - rd * 0.85) + passH * (rd * 0.85);
    flat = Math.max(flat, rd);
  }

  h = Math.max(0.95, h);
  if (water > 0.01) h = h * (1 - water) + (-2.6) * water;
  if (withAbut) {
    const ab = bridgeAbutment(x, z);
    if (ab.w > 0.001) { h = h * (1 - ab.w) + (ab.y - 0.03) * ab.w; flat = Math.max(flat, Math.min(1, ab.w * 1.6)); }
  }
  if (out) { out.flat = Math.max(flat, water); out.bw = bw; out.water = water; }
  return h;
}

// -------------------------------------------------------------------------
// Baked heightfield (grid == terrain mesh vertices; triangle-exact sampling)
// + Auto-flattened rural building terraces so ZERO houses sink or tilt!
// -------------------------------------------------------------------------
export const TERRAIN_SEG = 220;
const T_N = TERRAIN_SEG + 1;
const T_STEP = WORLD_SIZE / TERRAIN_SEG;
let heightCache = null;
export const EXTRA_TERRACES = [];

export function registerBuildingTerraces(terraces) {
  EXTRA_TERRACES.length = 0;
  for (let i = 0; i < terraces.length; i++) EXTRA_TERRACES.push(terraces[i]);
  heightCache = null;
}

export function invalidateHeightCache() {
  heightCache = null;
}

function buildHeightCache() {
  // 1. Auto-fit river bridge decks to the average height of their two banks.
  for (const b of BRIDGES) {
    if (!b.auto) continue;
    const half = b.alongX ? b.lw : b.ld;
    let sum = 0;
    for (const s of [-1, 1]) {
      const lx = b.alongX ? s * (half + 6) : 0, lz = b.alongX ? 0 : s * (half + 6);
      sum += computeBaseHeight(b.x + lx * b.cos + lz * b.sin, b.z - lx * b.sin + lz * b.cos, false);
    }
    b.y = Math.max(1.25, sum * 0.5 + 0.05);
  }
  const base = new Float32Array(T_N * T_N);
  const hills = new Float32Array(T_N * T_N);
  let mask = new Float32Array(T_N * T_N);
  const o = { flat: 0, bw: null, water: 0 };
  for (let iz = 0; iz < T_N; iz++) {
    const z = -HALF_WORLD + iz * T_STEP;
    for (let ix = 0; ix < T_N; ix++) {
      const x = -HALF_WORLD + ix * T_STEP;
      const i = iz * T_N + ix;
      base[i] = computeBaseHeight(x, z, true, o);
      hills[i] = hillField(x, z, o.bw);
      mask[i] = o.flat;
    }
  }
  // 2. Separable box blur (r = 7 cells ≈ 17m, 2 passes) -> soft hill fade-out halo.
  const tmp = new Float32Array(T_N * T_N);
  const R = 7;
  for (let pass = 0; pass < 2; pass++) {
    for (let iz = 0; iz < T_N; iz++) {
      let acc = 0;
      for (let k = -R; k <= R; k++) acc += mask[iz * T_N + Math.max(0, Math.min(T_N - 1, k))];
      for (let ix = 0; ix < T_N; ix++) {
        tmp[iz * T_N + ix] = acc / (2 * R + 1);
        acc += mask[iz * T_N + Math.min(T_N - 1, ix + R + 1)] - mask[iz * T_N + Math.max(0, ix - R)];
      }
    }
    const out = new Float32Array(T_N * T_N);
    for (let ix = 0; ix < T_N; ix++) {
      let acc = 0;
      for (let k = -R; k <= R; k++) acc += tmp[Math.max(0, Math.min(T_N - 1, k)) * T_N + ix];
      for (let iz = 0; iz < T_N; iz++) {
        out[iz * T_N + ix] = acc / (2 * R + 1);
        acc += tmp[Math.min(T_N - 1, iz + R + 1) * T_N + ix] - tmp[Math.max(0, iz - R) * T_N + ix];
      }
    }
    if (pass === 0) {
      for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i], mask[i]);
    }
    mask = out;
  }
  heightCache = new Float32Array(T_N * T_N);
  for (let i = 0; i < heightCache.length; i++) {
    const supp = Math.min(1, mask[i] * 1.55);
    heightCache[i] = base[i] + hills[i] * (1 - supp);
  }
  // 3. Non-interfering core-priority Chebyshev rural terraces (merges clusters within 11.5m!)
  const nT = EXTRA_TERRACES.length;
  const targetY = new Float32Array(nT);
  const validT = new Uint8Array(nT);
  const uf = new Int32Array(nT);
  for (let ti = 0; ti < nT; ti++) {
    uf[ti] = ti;
    const t = EXTRA_TERRACES[ti];
    if (getStormwindPolygonSDF(t.x, t.z) < 0) continue;
    const cix = Math.max(0, Math.min(TERRAIN_SEG, Math.round((t.x + HALF_WORLD) / T_STEP)));
    const ciz = Math.max(0, Math.min(TERRAIN_SEG, Math.round((t.z + HALF_WORLD) / T_STEP)));
    targetY[ti] = (t.y !== undefined && t.y !== null) ? t.y : Math.max(1.25, heightCache[ciz * T_N + cix]);
    validT[ti] = 1;
  }
  const ufFind = (a) => { while (uf[a] !== a) { uf[a] = uf[uf[a]]; a = uf[a]; } return a; };
  for (let i = 0; i < nT; i++) {
    if (!validT[i]) continue;
    const a = EXTRA_TERRACES[i];
    for (let j = i + 1; j < nT; j++) {
      if (!validT[j]) continue;
      const b = EXTRA_TERRACES[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < 12.5) {
        const ra = ufFind(i), rb = ufFind(j);
        if (ra !== rb) uf[rb] = ra;
      }
    }
  }
  const sumY = new Float64Array(nT);
  const cntY = new Int32Array(nT);
  for (let i = 0; i < nT; i++) {
    if (!validT[i]) continue;
    const r = ufFind(i);
    sumY[r] += targetY[i];
    cntY[r]++;
  }
  for (let i = 0; i < nT; i++) {
    if (!validT[i]) continue;
    const r = ufFind(i);
    if (EXTRA_TERRACES[i].y === undefined || EXTRA_TERRACES[i].y === null) {
      targetY[i] = sumY[r] / cntY[r];
    }
  }
  const coreBestD = new Float32Array(T_N * T_N).fill(Infinity);
  const coreY = new Float32Array(T_N * T_N);
  const blendW = new Float32Array(T_N * T_N);
  const blendWY = new Float32Array(T_N * T_N);
  const blendMaxW = new Float32Array(T_N * T_N);
  for (let ti = 0; ti < EXTRA_TERRACES.length; ti++) {
    if (!validT[ti]) continue;
    const t = EXTRA_TERRACES[ti];
    const rad = t.r || 6.5;
    const blend = t.blend || 5.5;
    const outer = rad + blend;
    const ty = targetY[ti];
    const ix0 = Math.max(0, Math.floor((t.x - outer + HALF_WORLD) / T_STEP));
    const ix1 = Math.min(TERRAIN_SEG, Math.ceil((t.x + outer + HALF_WORLD) / T_STEP));
    const iz0 = Math.max(0, Math.floor((t.z - outer + HALF_WORLD) / T_STEP));
    const iz1 = Math.min(TERRAIN_SEG, Math.ceil((t.z + outer + HALF_WORLD) / T_STEP));
    for (let iz = iz0; iz <= iz1; iz++) {
      const wz = -HALF_WORLD + iz * T_STEP;
      const adz = Math.abs(wz - t.z);
      for (let ix = ix0; ix <= ix1; ix++) {
        const wx = -HALF_WORLD + ix * T_STEP;
        const cd = Math.max(Math.abs(wx - t.x), adz);
        if (cd >= outer) continue;
        if (getWaterMask(wx, wz) > 0.20) continue;
        const idx = iz * T_N + ix;
        if (cd <= rad) {
          if (cd < coreBestD[idx]) {
            coreBestD[idx] = cd;
            coreY[idx] = ty;
          }
        } else {
          const w = 1 - smoothstep(rad, outer, cd);
          blendW[idx] += w;
          blendWY[idx] += w * ty;
          if (w > blendMaxW[idx]) blendMaxW[idx] = w;
        }
      }
    }
  }
  for (let idx = 0; idx < heightCache.length; idx++) {
    if (coreBestD[idx] < Infinity) heightCache[idx] = coreY[idx];
    else if (blendW[idx] > 0) {
      heightCache[idx] = heightCache[idx] * (1 - blendMaxW[idx]) + (blendWY[idx] / blendW[idx]) * blendMaxW[idx];
    }
  }
}

export function getTerrainHeight(x, z) {
  if (!heightCache) buildHeightCache();
  const fx = (x + HALF_WORLD) / T_STEP, fz = (z + HALF_WORLD) / T_STEP;
  if (fx < 0 || fz < 0 || fx > TERRAIN_SEG || fz > TERRAIN_SEG) return computeBaseHeight(x, z);
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix >= TERRAIN_SEG) ix = TERRAIN_SEG - 1;
  if (iz >= TERRAIN_SEG) iz = TERRAIN_SEG - 1;
  const u = fx - ix, v = fz - iz;
  const i = iz * T_N + ix;
  const ha = heightCache[i], hd = heightCache[i + 1], hb = heightCache[i + T_N], hc = heightCache[i + T_N + 1];
  // PlaneGeometry split: triangles (a,b,d) and (b,c,d) with diagonal b(0,1)-d(1,0)
  if (u + v <= 1) return ha + (hd - ha) * u + (hb - ha) * v;
  return hc + (hb - hc) * (1 - u) + (hd - hc) * (1 - v);
}

// Analytic slope helper (rise per metre) for placement / grass / nav decisions
export function getTerrainSlope(x, z) {
  const h = getTerrainHeight(x, z);
  return Math.max(Math.abs(getTerrainHeight(x + 1.25, z) - h), Math.abs(getTerrainHeight(x, z + 1.25) - h)) / 1.25;
}

export function getWalkHeight(x, z) {
  const br = isOnBridge(x, z);
  return br ? br.y : getTerrainHeight(x, z);
}

// =========================================================================
// CAMERA LOCATIONS & FLIGHT MASTER ROOSTS (720x720 EASTERN KINGDOMS!)
// =========================================================================
export const LOCATIONS = {
  stormwind:  { name: 'Stormwind Trade',    x:  -96, z:   94, dist: 62 },
  cathedral:  { name: 'Cathedral Square',   x: -108, z:   28, dist: 58 },
  gate:       { name: 'Valley of Heroes',   x:  -96, z:  130, dist: 46 },
  goldshire:  { name: 'Goldshire',          x:  -10, z:  192, dist: 42 },
  northshire: { name: 'Northshire Abbey',   x:   66, z:   98, dist: 40 },
  eastvale:   { name: 'Eastvale Woods',     x:  230, z:  186, dist: 46 },
  sentinel:   { name: 'Westfall',           x: -164, z:  248, dist: 48 },
  ironforge:  { name: 'Ironforge Gate',     x:  -28, z: -188, dist: 52 },
  kharanos:   { name: 'Kharanos',           x:  -28, z: -112, dist: 44 },
  lochmodan:  { name: 'Loch Modan',         x:  162, z: -128, dist: 58 },
  wetlands:   { name: 'Menethil Harbor',    x: -180, z: -264, dist: 52 },
  overview:   { name: 'Eastern Kingdoms',   x:  -20, z:    0, dist: 310 },
};

export const FLIGHT_NODES = {
  stormwind: { id: 'stormwind', name: 'Stormwind Roost', x:  -82, z:   34, reqLv: 1 },
  sentinel:  { id: 'sentinel',  name: 'Sentinel Perch',  x: -150, z:  242, reqLv: 1 },
  eastvale:  { id: 'eastvale',  name: 'Eastvale Perch',  x:  224, z:  188, reqLv: 1 },
  ironforge: { id: 'ironforge', name: 'Ironforge Roost', x:  -10, z: -178, reqLv: 1 },
  thelsamar: { id: 'thelsamar', name: 'Thelsamar Perch', x:  134, z:  -98, reqLv: 1 },
  menethil:  { id: 'menethil',  name: 'Menethil Perch',  x: -166, z: -256, reqLv: 1 },
};

// =========================================================================
// 260x260 A* PATHFINDING + CONTINUOUS SPATIAL-HASH OBB/CIRCLE COLLIDERS
// =========================================================================
export const GRID_N = 260;
const CELL_SIZE = WORLD_SIZE / GRID_N;
export const navGrid = new Uint8Array(GRID_N * GRID_N);

const COL_CELL = 16;
export const COLLIDERS = [];
const colliderBuckets = new Map();
const colVisitedStamp = [];
let colQueryStamp = 1;

function _addColliderToHash(idx, minX, maxX, minZ, maxZ) {
  const bx0 = Math.floor(minX / COL_CELL), bx1 = Math.floor(maxX / COL_CELL);
  const bz0 = Math.floor(minZ / COL_CELL), bz1 = Math.floor(maxZ / COL_CELL);
  for (let bz = bz0; bz <= bz1; bz++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      const key = (bx + 512) * 1024 + (bz + 512);
      let arr = colliderBuckets.get(key);
      if (!arr) { arr = []; colliderBuckets.set(key, arr); }
      arr.push(idx);
    }
  }
}

export function worldToGrid(x, z) {
  return [
    Math.max(0, Math.min(GRID_N - 1, Math.floor((x + HALF_WORLD) / CELL_SIZE))),
    Math.max(0, Math.min(GRID_N - 1, Math.floor((z + HALF_WORLD) / CELL_SIZE))),
  ];
}

export function gridToWorld(gx, gz) {
  return [
    -HALF_WORLD + (gx + 0.5) * CELL_SIZE,
    -HALF_WORLD + (gz + 0.5) * CELL_SIZE,
  ];
}

export function navGet(gx, gz) {
  return (gx < 0 || gz < 0 || gx >= GRID_N || gz >= GRID_N) ? 0 : navGrid[gz * GRID_N + gx];
}

export function blockCircle(wx, wz, rad) {
  if (rad <= 0) return;
  const idx = COLLIDERS.length;
  COLLIDERS.push({ type: 'circle', cx: wx, cz: wz, r: rad });
  colVisitedStamp.push(0);
  _addColliderToHash(idx, wx - rad - 1.5, wx + rad + 1.5, wz - rad - 1.5, wz + rad + 1.5);

  const navRad = rad + 0.45;
  const [cx, cz] = worldToGrid(wx, wz);
  const gr = Math.ceil(navRad / CELL_SIZE);
  for (let dz = -gr; dz <= gr; dz++) {
    for (let dx = -gr; dx <= gr; dx++) {
      const gx = cx + dx, gz = cz + dz;
      if (gx < 0 || gz < 0 || gx >= GRID_N || gz >= GRID_N) continue;
      const [px, pz] = gridToWorld(gx, gz);
      if (Math.hypot(px - wx, pz - wz) <= navRad && !isOnBridge(px, pz)) {
        navGrid[gz * GRID_N + gx] = 0;
      }
    }
  }
}

export function blockOBB(cx, cz, hx, hz, rotY = 0) {
  if (hx <= 0 || hz <= 0) return;
  const cos = Math.cos(rotY), sin = Math.sin(rotY);
  const idx = COLLIDERS.length;
  COLLIDERS.push({ type: 'obb', cx, cz, hx, hz, cos, sin });
  colVisitedStamp.push(0);

  const ex = Math.abs(cos) * hx + Math.abs(sin) * hz;
  const ez = Math.abs(sin) * hx + Math.abs(cos) * hz;
  _addColliderToHash(idx, cx - ex - 1.5, cx + ex + 1.5, cz - ez - 1.5, cz + ez + 1.5);

  const pad = 0.55;
  const [gx0, gz0] = worldToGrid(cx - ex - pad, cz - ez - pad);
  const [gx1, gz1] = worldToGrid(cx + ex + pad, cz + ez + pad);
  for (let gz = gz0; gz <= gz1; gz++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const [px, pz] = gridToWorld(gx, gz);
      if (isOnBridge(px, pz)) continue;
      const dx = px - cx, dz = pz - cz;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= hx + pad && Math.abs(lz) <= hz + pad) {
        navGrid[gz * GRID_N + gx] = 0;
      }
    }
  }
}

export function blockBox(wx, wz, hw, hd) {
  blockOBB(wx, wz, hw, hd, 0);
}

export function isPointBlocked(x, z, pad = 0.55) {
  if (Math.abs(x) > HALF_WORLD - 10 || Math.abs(z) > HALF_WORLD - 10) return true;
  const bx0 = Math.floor((x - pad - 1) / COL_CELL), bx1 = Math.floor((x + pad + 1) / COL_CELL);
  const bz0 = Math.floor((z - pad - 1) / COL_CELL), bz1 = Math.floor((z + pad + 1) / COL_CELL);
  colQueryStamp++;
  const stamp = colQueryStamp;
  for (let bz = bz0; bz <= bz1; bz++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      const bucket = colliderBuckets.get((bx + 512) * 1024 + (bz + 512));
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const idx = bucket[i];
        if (colVisitedStamp[idx] === stamp) continue;
        colVisitedStamp[idx] = stamp;
        const c = COLLIDERS[idx];
        if (c.type === 'obb') {
          const dx = x - c.cx, dz = z - c.cz;
          const lx = dx * c.cos - dz * c.sin;
          const lz = dx * c.sin + dz * c.cos;
          if (Math.abs(lx) < c.hx + pad && Math.abs(lz) < c.hz + pad) return true;
        } else {
          const dx = x - c.cx, dz = z - c.cz;
          const rr = c.r + pad;
          if (dx * dx + dz * dz < rr * rr) return true;
        }
      }
    }
  }
  return false;
}

const _colOut = { x: 0, z: 0, hit: false };
export function resolveCollision(x, z, charR = 0.56) {
  let cx = Math.max(-HALF_WORLD + 10, Math.min(HALF_WORLD - 10, x));
  let cz = Math.max(-HALF_WORLD + 10, Math.min(HALF_WORLD - 10, z));
  let hit = false;

  for (let pass = 0; pass < 4; pass++) {
    let passHit = false;
    const bx0 = Math.floor((cx - charR - 1.2) / COL_CELL), bx1 = Math.floor((cx + charR + 1.2) / COL_CELL);
    const bz0 = Math.floor((cz - charR - 1.2) / COL_CELL), bz1 = Math.floor((cz + charR + 1.2) / COL_CELL);
    colQueryStamp++;
    const stamp = colQueryStamp;
    for (let bz = bz0; bz <= bz1; bz++) {
      for (let bx = bx0; bx <= bx1; bx++) {
        const bucket = colliderBuckets.get((bx + 512) * 1024 + (bz + 512));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (colVisitedStamp[idx] === stamp) continue;
          colVisitedStamp[idx] = stamp;
          const c = COLLIDERS[idx];
          if (c.type === 'obb') {
            const dx = cx - c.cx, dz = cz - c.cz;
            const lx = dx * c.cos - dz * c.sin;
            const lz = dx * c.sin + dz * c.cos;
            const ehx = c.hx + charR, ehz = c.hz + charR;
            if (Math.abs(lx) < ehx && Math.abs(lz) < ehz) {
              const px = ehx - Math.abs(lx);
              const pz = ehz - Math.abs(lz);
              let nlx = lx, nlz = lz;
              if (px < pz) nlx = lx >= 0 ? ehx + 0.02 : -(ehx + 0.02);
              else nlz = lz >= 0 ? ehz + 0.02 : -(ehz + 0.02);
              cx = c.cx + nlx * c.cos + nlz * c.sin;
              cz = c.cz - nlx * c.sin + nlz * c.cos;
              hit = true; passHit = true;
            }
          } else {
            const dx = cx - c.cx, dz = cz - c.cz;
            const rr = c.r + charR;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr) {
              const d = Math.sqrt(d2);
              if (d > 0.0001) {
                const push = (rr + 0.02) / d;
                cx = c.cx + dx * push;
                cz = c.cz + dz * push;
              } else {
                cx = c.cx + rr + 0.05;
              }
              hit = true; passHit = true;
            }
          }
        }
      }
    }
    if (!passHit) break;
  }

  _colOut.x = Math.max(-HALF_WORLD + 10, Math.min(HALF_WORLD - 10, cx));
  _colOut.z = Math.max(-HALF_WORLD + 10, Math.min(HALF_WORLD - 10, cz));
  _colOut.hit = hit;
  return _colOut;
}

export function clampWalkablePos(x, z, charR = 0.65) {
  let wx = x, wz = z;
  const r = resolveCollision(wx, wz, charR);
  wx = r.x; wz = r.z;
  const [gx, gz] = worldToGrid(wx, wz);
  if (navGet(gx, gz) > 0 && !isPointBlocked(wx, wz, charR * 0.9)) return [wx, wz];
  const [fgx, fgz] = findNearestWalkableCell(gx, gz);
  const [fx, fz] = gridToWorld(fgx, fgz);
  const r2 = resolveCollision(fx, fz, charR);
  return [r2.x, r2.z];
}

export function initNavGrid() {
  COLLIDERS.length = 0;
  colliderBuckets.clear();
  colVisitedStamp.length = 0;
  for (let gz = 0; gz < GRID_N; gz++) {
    for (let gx = 0; gx < GRID_N; gx++) {
      const [wx, wz] = gridToWorld(gx, gz);
      if (gx < 4 || gz < 4 || gx >= GRID_N - 4 || gz >= GRID_N - 4) { navGrid[gz * GRID_N + gx] = 0; continue; }
      if (isOnBridge(wx, wz)) { navGrid[gz * GRID_N + gx] = 2; continue; }
      const wm = getWaterMask(wx, wz);
      if (wm > 0.25) { navGrid[gz * GRID_N + gx] = 0; continue; }
      // 1.4m safety buffer along canal/river edges so A* never grazes the water lip
      if (getWaterMask(wx + 1.4, wz) > 0.25 || getWaterMask(wx - 1.4, wz) > 0.25 ||
          getWaterMask(wx, wz + 1.4) > 0.25 || getWaterMask(wx, wz - 1.4) > 0.25) {
        navGrid[gz * GRID_N + gx] = 0;
        continue;
      }
      const h = getTerrainHeight(wx, wz);
      const sx = Math.abs(getTerrainHeight(wx + 2.4, wz) - h);
      const sz = Math.abs(getTerrainHeight(wx, wz + 2.4) - h);
      if (sx > 2.6 || sz > 2.6) { navGrid[gz * GRID_N + gx] = 0; continue; }
      const isRd = getRoadFactor(wx, wz) > 0.20 || getStormwindAvenueFactor(wx, wz) > 0.20;
      navGrid[gz * GRID_N + gx] = isRd ? 2 : 1;
    }
  }
}

export function findNearestWalkableCell(gx, gz) {
  const ok = (x, z) => {
    if (navGet(x, z) <= 0) return false;
    const [wx, wz] = gridToWorld(x, z);
    return !isPointBlocked(wx, wz, 0.52);
  };
  if (ok(gx, gz)) return [gx, gz];
  for (let r = 1; r <= 20; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        if (ok(gx + dx, gz + dz)) return [gx + dx, gz + dz];
      }
    }
  }
  return worldToGrid(-96, 94);
}

const gScoreBuf = new Float32Array(GRID_N * GRID_N);
const cameFromBuf = new Int32Array(GRID_N * GRID_N);
const closedStamp = new Int32Array(GRID_N * GRID_N);
let astarStamp = 1;
const DIRS = [[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[-1,1,1.414],[1,-1,1.414],[-1,-1,1.414]];

export function findPath(sx, sz, tx, tz) {
  const [sgx, sgz] = findNearestWalkableCell(...worldToGrid(sx, sz));
  const [tgx, tgz] = findNearestWalkableCell(...worldToGrid(tx, tz));
  const startIdx = sgz * GRID_N + sgx, goalIdx = tgz * GRID_N + tgx;
  if (startIdx === goalIdx) {
    const [cx, cz] = gridToWorld(tgx, tgz);
    return [[cx, cz]];
  }
  astarStamp++;
  const stamp = astarStamp;
  const openIdx = [], openF = [];
  const push = (idx, f) => {
    let i = openIdx.length; openIdx.push(idx); openF.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (openF[p] <= f) break;
      openIdx[i] = openIdx[p]; openF[i] = openF[p]; i = p;
    }
    openIdx[i] = idx; openF[i] = f;
  };
  const pop = () => {
    const top = openIdx[0];
    const li = openIdx.pop(), lf = openF.pop();
    if (openIdx.length) {
      let i = 0;
      while (true) {
        let l = (i << 1) + 1, r = l + 1, sm = i;
        if (l < openIdx.length && openF[l] < lf) sm = l;
        if (r < openIdx.length && openF[r] < (sm === i ? lf : openF[sm])) sm = r;
        if (sm === i) break;
        openIdx[i] = openIdx[sm]; openF[i] = openF[sm]; i = sm;
      }
      openIdx[i] = li; openF[i] = lf;
    }
    return top;
  };

  gScoreBuf[startIdx] = 0; cameFromBuf[startIdx] = -1; closedStamp[startIdx] = stamp;
  push(startIdx, Math.hypot(tgx - sgx, tgz - sgz));
  let bestIdx = startIdx, bestH = Math.hypot(tgx - sgx, tgz - sgz), steps = 0;

  while (openIdx.length && steps++ < 12000) {
    const cur = pop();
    if (cur === goalIdx) { bestIdx = cur; break; }
    const cx = cur % GRID_N, cz = (cur / GRID_N) | 0, cg = gScoreBuf[cur];
    const ch = Math.hypot(tgx - cx, tgz - cz);
    if (ch < bestH) { bestH = ch; bestIdx = cur; }
    for (let d = 0; d < 8; d++) {
      const nx = cx + DIRS[d][0], nz = cz + DIRS[d][1];
      const cell = navGet(nx, nz);
      if (!cell) continue;
      if (d >= 4 && (!navGet(cx + DIRS[d][0], cz) || !navGet(cx, cz + DIRS[d][1]))) continue;
      const nIdx = nz * GRID_N + nx;
      const ng = cg + DIRS[d][2] * (cell === 2 ? 0.65 : 1.0);
      if (closedStamp[nIdx] !== stamp || ng < gScoreBuf[nIdx]) {
        closedStamp[nIdx] = stamp; gScoreBuf[nIdx] = ng; cameFromBuf[nIdx] = cur;
        push(nIdx, ng + Math.hypot(tgx - nx, tgz - nz) * 1.12);
      }
    }
  }
  const pts = [];
  let cur = bestIdx;
  while (cur !== -1 && cur !== startIdx) {
    pts.push(gridToWorld(cur % GRID_N, (cur / GRID_N) | 0));
    cur = cameFromBuf[cur];
  }
  pts.reverse();
  if (pts.length > 2) {
    const simp = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = simp[simp.length - 1], b = pts[i], c = pts[i + 1];
      if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 0.04) simp.push(b);
    }
    simp.push(pts[pts.length - 1]);
    return simp;
  }
  if (pts.length) return pts;
  const [fx, fz] = gridToWorld(tgx, tgz);
  return [[fx, fz]];
}

// =========================================================================
// AUTOMATIC STUCK-CHARACTER DETECTION & UNSTUCK RECOVERY (UNIT-TESTABLE!)
// =========================================================================
export function updateEntityUnstuck(ent, dt, isMoving, opts = {}) {
  const timeout = opts.timeout ?? 2.2;
  const minDisp = opts.minDisp ?? 1.35;
  if (!isMoving) {
    ent._stuckAnchorX = ent.x;
    ent._stuckAnchorZ = ent.z;
    ent._stuckWatchT = 0;
    return false;
  }
  if (ent._stuckAnchorX === undefined || ent._stuckAnchorZ === undefined) {
    ent._stuckAnchorX = ent.x;
    ent._stuckAnchorZ = ent.z;
    ent._stuckWatchT = 0;
    return false;
  }
  const disp = Math.hypot(ent.x - ent._stuckAnchorX, ent.z - ent._stuckAnchorZ);
  if (disp >= minDisp) {
    ent._stuckAnchorX = ent.x;
    ent._stuckAnchorZ = ent.z;
    ent._stuckWatchT = 0;
    if (ent._unstuckCount > 0) ent._unstuckCount = Math.max(0, ent._unstuckCount - 1);
    return false;
  }
  ent._stuckWatchT = (ent._stuckWatchT || 0) + dt;
  if (ent._stuckWatchT < timeout) return false;

  // Trigger automatic unstuck recovery!
  ent._unstuckCount = (ent._unstuckCount || 0) + 1;
  ent._stuckWatchT = 0;
  const clampFn = opts.clampWalkable || ((x, z) => clampWalkablePos(x, z, 0.72));
  const [sx, sz] = clampFn(ent.x, ent.z);
  let rx = sx, rz = sz;
  // If snapping in place barely moved (or repeated stuck), probe radial directions to find a truly open cell
  if (Math.hypot(rx - ent.x, rz - ent.z) < 1.2 || ent._unstuckCount >= 2) {
    const baseAngle = ((ent.id || 0) * 1.618 + ent._unstuckCount * 1.9) % (Math.PI * 2);
    const stepR = ent._unstuckCount >= 2 ? 6.0 : 3.5;
    let bestD = Math.hypot(rx - ent.x, rz - ent.z);
    for (let k = 0; k < 6; k++) {
      const ang = baseAngle + k * (Math.PI / 3);
      const [wx, wz] = clampFn(ent.x + Math.cos(ang) * stepR, ent.z + Math.sin(ang) * stepR);
      const d = Math.hypot(wx - ent.x, wz - ent.z);
      if (d > bestD) { bestD = d; rx = wx; rz = wz; }
      if (bestD >= 2.2) break;
    }
  }
  ent.x = rx;
  ent.z = rz;
  ent.path = [];
  ent.pathIdx = 0;
  ent.stuckT = 0;
  ent._stuckAnchorX = rx;
  ent._stuckAnchorZ = rz;
  if (opts.onUnstuck) opts.onUnstuck(ent, ent._unstuckCount);
  return true;
}

