// =========================================================================
// WOW: FOREVER — EASTERN KINGDOMS 5-ZONE WORLD, SPLINE ROADS & A* NAVGRID
// Zones: Stormwind City, Elwynn Forest, Westfall, Dun Morogh (Ironforge),
//        Loch Modan (Stonewrought Dam) & Wetlands (Menethil Harbor)
// =========================================================================

export const WORLD_SIZE = 520;
export const HALF_WORLD = WORLD_SIZE * 0.5; // 260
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
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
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
// STORMWIND AVENUES (City Center: x = -82, z = +36; walls x:-118..-46, z:0..72)
// =========================================================================
export const SW_CX = -82;
export const SW_CZ = 36;

export const SW_AVENUES = [
  [-66,   4, -66,  72, 6.2], // Grand Lion Gate -> Trade -> Keep Ave
  [-98,   4, -98,  64, 5.4], // Cathedral Square -> Mage Quarter Ave
  [-82,   4, -82,  64, 5.4], // Central Canal Bridge Ave
  [-114, 62, -50,  62, 5.8], // Trade District South Boulevard
  [-114, 36, -50,  36, 5.6], // Upper City Boulevard
  [-114, 18, -50,  18, 5.0], // Cathedral Square & Keep Plaza Street
];

// =========================================================================
// ORGANIC CURVED EASTERN KINGDOMS SPLINE ROADS (5 ZONES SEAMLESSLY LINKED!)
// =========================================================================
export const ROAD_SEGMENTS = [
  // 1. Stormwind Main Gate (-66, 72) -> Valley of Heroes (-66, 81) -> Goldshire (-8, 132)
  ...buildSplineSegments([[-66,72],[-66,89],[-46,105],[-22,116],[-8,132]], 4.8, 8),
  // 2. Stormwind Harbor Dock Road (-118, 36 -> -144, 36)
  ...buildSplineSegments([[-116,36],[-132,36],[-144,36]], 4.2, 5),
  // 3. Northshire Valley Road branching North to Northshire Abbey (28, 58)
  ...buildSplineSegments([[-22,116],[4,104],[20,82],[28,58]], 3.8, 8),
  // 4. Goldshire (-8, 132) -> East past Crystal Lake -> Tower of Azora -> Eastvale Logging Camp (154, 128)
  ...buildSplineSegments([[-8,132],[16,144],[52,146],[92,142],[128,136],[154,128]], 4.0, 8),
  // 5. Goldshire (-8, 132) -> South to Fargodeep Mine (-8, 182)
  ...buildSplineSegments([[-8,132],[-10,158],[-8,182]], 3.5, 6),
  // 6. Goldshire (-8, 132) -> Westbrook Garrison (-52, 142) -> Westfall River Bridge (-68, 142) -> Westfall
  ...buildSplineSegments([[-8,132],[-32,140],[-52,142],[-68,142],[-88,140]], 4.4, 8),
  // 7. Westfall Roads: Furlbrow's (-96, 114) -> Saldean's (-104, 146) -> Sentinel Hill (-112, 176) -> Moonbrook (-138, 208) -> Lighthouse (-172, 224)
  ...buildSplineSegments([[-88,140],[-96,114],[-118,104],[-142,112],[-158,144],[-160,174],[-138,208]], 3.7, 8),
  ...buildSplineSegments([[-88,140],[-104,154],[-112,176],[-122,196],[-138,208],[-172,224]], 4.2, 8),
  // 8. Mountain Pass Road (Stormwind North / Deeprun Pass -> Kharanos (-26, -56) -> Ironforge Gate (-28, -110))
  ...buildSplineSegments([[-46,18],[-36,-2],[-30,-28],[-26,-56],[-28,-86],[-28,-112]], 4.6, 8),
  // 9. Dun Morogh West Spur: Kharanos (-26, -56) -> Anvilmar (-86, -28)
  ...buildSplineSegments([[-26,-56],[-54,-46],[-86,-28]], 3.6, 6),
  // 10. Dun Morogh -> Loch Modan Pass: Kharanos (-26, -56) -> South Gate Pass -> Thelsamar (104, -52) -> Stonewrought Dam (136, -120)
  ...buildSplineSegments([[-26,-56],[16,-56],[62,-56],[104,-52],[118,-86],[136,-116]], 4.2, 8),
  // 11. Loch Modan -> Dun Algaz Pass (66, -142) -> Wetlands Road -> Greenwarden (34, -190) -> Whelgar (-46, -186) -> Menethil Harbor (-132, -184)
  ...buildSplineSegments([[104,-52],[86,-96],[66,-142],[56,-170],[34,-186],[-10,-184],[-46,-186],[-90,-184],[-132,-184]], 4.2, 10),
  // 12. Ironforge North Trail -> Wetlands Bridge
  ...buildSplineSegments([[-28,-112],[-14,-142],[-10,-184]], 3.8, 6),
];

// =========================================================================
// WALKABLE STONE BRIDGES (Strictly at exact canal/river crossings!)
// =========================================================================
export const BRIDGES = [
  // 3 Stormwind Inner Canal Bridges (z = +50)
  { type: 'canal',  x: -98, z:   50, w: 5.4, d: 8.4, y: 2.25, rotY: 0 },
  { type: 'canal',  x: -82, z:   50, w: 5.4, d: 8.4, y: 2.25, rotY: 0 },
  { type: 'canal',  x: -66, z:   50, w: 5.4, d: 8.4, y: 2.25, rotY: 0 },
  // Valley of Heroes Statue Causeway right outside Stormwind Main Gate!
  { type: 'valley', x: -66, z:   81, w: 8.6, d: 18.6, y: 2.15, rotY: 0 },
  // Westfall Border River Bridge (-68, 142)
  { type: 'river',  x: -68, z:  142, w: 13.4, d: 7.0, y: 1.55, rotY: 0 },
  // Wetlands Marsh Bridges (Menethil Causeway + Central Marsh + East Marsh)
  { type: 'river',  x: -90, z: -184, w: 13.4, d: 7.0, y: 1.35, rotY: 0 },
  { type: 'river',  x: -10, z: -184, w: 13.4, d: 7.0, y: 1.35, rotY: 0 },
  { type: 'river',  x:  56, z: -170, w: 13.4, d: 7.0, y: 1.45, rotY: Math.PI * 0.25 },
];

export function distToSeg(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / l2));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}

export function getRoadFactor(x, z) {
  let minD = 999;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    const d = distToSeg(x, z, s[0], s[1], s[2], s[3]) - s[4] * 0.52;
    if (d < minD) minD = d;
  }
  return 1 - smoothstep(0.0, 2.5, minD);
}

export function getStormwindAvenueFactor(x, z) {
  let minD = 999;
  for (let i = 0; i < SW_AVENUES.length; i++) {
    const s = SW_AVENUES[i];
    const d = distToSeg(x, z, s[0], s[1], s[2], s[3]) - s[4] * 0.50;
    if (d < minD) minD = d;
  }
  return 1 - smoothstep(0.0, 1.4, minD);
}

// =========================================================================
// BIOME MASKS (5 Distinct Eastern Kingdoms Regions)
// =========================================================================
export function getBiomeWeights(x, z) {
  const rx = -68 + Math.sin((z - 142) * 0.028) * 6.5;
  const westfall = smoothstep(rx + 8, rx - 10, x) * smoothstep(74, 102, z);
  const inSW = 1 - smoothstep(35, 38, Math.max(Math.abs(x - SW_CX), Math.abs(z - SW_CZ)));
  const snow = smoothstep(-2, -26, z) * smoothstep(-152, -124, z) * smoothstep(76, 46, x) * smoothstep(-132, -104, x);
  const ironforgePlaza = (1 - smoothstep(20, 28, Math.hypot(x + 28, z + 106)));
  const marsh = smoothstep(-126, -152, z);
  const loch = smoothstep(50, 78, x) * smoothstep(24, -4, z) * smoothstep(-144, -120, z);
  return { westfall, inSW, snow, ironforgePlaza, marsh, loch };
}

export function getZoneNameAt(x, z) {
  const b = getBiomeWeights(x, z);
  if (b.inSW > 0.4) return 'Stormwind City';
  if (b.ironforgePlaza > 0.4) return 'Ironforge';
  if (b.marsh > 0.45) return 'Wetlands';
  if (b.snow > 0.45) return 'Dun Morogh';
  if (b.loch > 0.45) return 'Loch Modan';
  if (b.westfall > 0.45) return 'Westfall';
  return 'Elwynn Forest';
}

// =========================================================================
// WATER MASK (Canals, Rivers, Crystal Lake, Stone Cairn, Iceflow, The Loch,
//             Wetlands Channels & Western Great Sea)
// =========================================================================
export function getWaterMask(x, z) {
  let m = 0;
  // 1. Stormwind Interior Canal (z = +50, x = -117..-47)
  if (x > -118 && x < -46) {
    m = Math.max(m, 1 - smoothstep(2.6, 4.2, Math.abs(z - 50)));
  }
  // 2. Stormwind Moat under Valley of Heroes Bridge (z = +81)
  if (x > -116 && x < -42) {
    m = Math.max(m, 1 - smoothstep(2.6, 4.8, Math.abs(z - 81)));
  }
  // 3. Westfall Border River (runs cleanly N-S at x = -68, passing under bridge (-68, 142))
  if (z > 98 && z < 252) {
    const rx = -68 + Math.sin((z - 142) * 0.028) * 6.5;
    m = Math.max(m, 1 - smoothstep(3.2, 5.8, Math.abs(x - rx)));
  }
  // 4. Crystal Lake (East of Goldshire at (36, 128))
  m = Math.max(m, 1 - smoothstep(9.0, 13.0, Math.hypot((x - 36) * 0.85, z - 128)));
  // 5. Stone Cairn Lake (NE Elwynn at (118, 86) — WITH CENTRAL GREEN ISLAND!)
  const scDist = Math.hypot(x - 118, z - 86);
  m = Math.max(m, (1 - smoothstep(15.5, 19.5, scDist)) * smoothstep(6.5, 9.2, scDist));
  // 6. Iceflow Lake (Dun Morogh frozen lake at (-76, -66))
  m = Math.max(m, 1 - smoothstep(11.5, 16.0, Math.hypot((x + 76) * 0.85, z + 66)));
  // 7. The Loch (Loch Modan alpine lake at (154, -66), dammed at z = -124!)
  if (z > -124 && z < -8) {
    const lochD = Math.hypot((x - 154) * 0.72, (z + 66) * 0.65);
    m = Math.max(m, 1 - smoothstep(19.0, 25.0, lochD));
  }
  // 8. Wetlands Marsh Rivers & Channels (criss-crossing z < -134 cleanly under marsh bridges!)
  if (z < -132 && z > -245) {
    const wr1 = -90 + Math.sin((z + 184) * 0.045) * 6.0;
    m = Math.max(m, 1 - smoothstep(3.4, 6.2, Math.abs(x - wr1)));
    const wr2 = -10 + Math.cos((z + 184) * 0.04) * 8.0;
    m = Math.max(m, 1 - smoothstep(3.6, 6.8, Math.abs(x - wr2)));
    const wr3 = 56 + (z + 170) * 0.45;
    if (z < -138 && z > -212) m = Math.max(m, 1 - smoothstep(3.2, 6.0, Math.abs(x - wr3)));
    // Bluegill Marsh pools
    m = Math.max(m, 1 - smoothstep(8.5, 13.0, Math.hypot(x + 114, z + 150)));
    m = Math.max(m, 1 - smoothstep(10.0, 14.5, Math.hypot(x - 102, z + 198)));
  }
  // 9. Western Great Sea & Menethil/Stormwind/Westfall Coastline!
  const coastBase = -176 + Math.sin(z * 0.022) * 10.0 + smoothstep(60, 0, z) * 24.0 + smoothstep(-145, -185, z) * 14.0;
  // Keep Menethil Harbor peninsular dry around (-132, -184) and Stormwind Harbor dry up to x = -146
  let sea = smoothstep(coastBase + 6, coastBase - 12, x);
  if (Math.hypot(x + 132, z + 184) < 22) sea *= smoothstep(16, 24, Math.hypot(x + 132, z + 184));
  if (Math.abs(z - 36) < 20 && x > -148) sea = 0;
  m = Math.max(m, sea);
  // Far North Wetlands Sea Horizon
  m = Math.max(m, smoothstep(-230, -248, z));
  return m;
}

export function isOnBridge(x, z) {
  for (let i = 0; i < BRIDGES.length; i++) {
    const b = BRIDGES[i];
    if (Math.abs(x - b.x) <= b.w * 0.52 && Math.abs(z - b.z) <= b.d * 0.52) return b;
  }
  return null;
}

// =========================================================================
// SCULPTED 520x520 EASTERN KINGDOMS HEIGHTFIELD
// =========================================================================
export function getTerrainHeight(x, z) {
  const water = getWaterMask(x, z);
  const bw = getBiomeWeights(x, z);
  let h = 1.9 + (fbm(x * 0.013 + 10, z * 0.013 + 10) - 0.45) * 4.8;

  // Stormwind City Elevated Stone Terrace (-82, +36, y = 2.2)
  const swFlat = 1 - smoothstep(36, 46, Math.max(Math.abs(x - SW_CX), Math.abs(z - SW_CZ)));
  h = h * (1 - swFlat) + 2.2 * swFlat;

  // Dun Morogh Snowy Alpine Elevation + Towering Ironforge Mountain Range!
  h += bw.snow * 3.2;
  const ifMount = 1 - smoothstep(18, 48, Math.hypot(x + 28, z + 134));
  h += ifMount * 12.5;
  // Scenic ridge separating Elwynn/Northshire from Dun Morogh (carved smoothly along the pass x = -32!)
  const passGap = smoothstep(8, 22, Math.abs(x + 32));
  const midRidge = (1 - smoothstep(0, 20, Math.abs(z + 8))) * passGap * (1 - swFlat) * smoothstep(-130, -90, x) * smoothstep(180, 110, x);
  h += midRidge * 9.0;

  // Loch Modan Highland Plateau (elevated above Wetlands -> drops cleanly at Stonewrought Dam z = -124!)
  h += bw.loch * 3.6;

  // Wetlands Low Misty Marsh Basin (dry islands cleanly above water at ~1.25)
  h = h * (1 - bw.marsh) + (1.25 + (fbm(x * 0.03, z * 0.03) - 0.5) * 1.1) * bw.marsh;

  // Prominent Sentinel Hill in Westfall (-112, +176 -> y = 4.2)
  const sentHill = 1 - smoothstep(15, 32, Math.hypot(x + 112, z - 176));
  h = h * (1 - sentHill) + 4.2 * sentHill;

  // Ringed Foothills around Northshire Valley (+28, +58)
  const nsDist = Math.hypot(x - 28, z - 58);
  const nsFlat = 1 - smoothstep(16, 26, nsDist);
  const nsRing = smoothstep(22, 32, nsDist) * (1 - smoothstep(36, 48, nsDist)) * smoothstep(88, 66, z) * 7.5;
  h += nsRing;
  h = h * (1 - nsFlat) + 2.0 * nsFlat;

  // Southern Rim Mountains framing Elwynn & Westfall
  h += smoothstep(218, 255, z) * 11.5 * smoothstep(-150, -90, x);

  // Level Settlement Pads so EVERY town, inn, farm & fortress sits 100% flush!
  const pads = [
    [-8,   132, 16, 1.60], // Goldshire
    [154,  128, 16, 1.80], // Eastvale Logging Camp
    [78,   146, 11, 2.55], // Tower of Azora
    [-8,   182, 12, 1.60], // Fargodeep Mine
    [-52,  142, 11, 1.55], // Westbrook Garrison
    [-96,  114, 15, 1.75], // Furlbrow's Farm
    [-104, 146, 15, 1.70], // Saldean's Farm
    [-138, 208, 16, 1.65], // Moonbrook / Deadmines
    [-172, 224, 11, 2.75], // Westfall Lighthouse cliff
    [-142, 106, 11, 1.90], // Jangolode Mine
    [-162, 156, 11, 1.90], // Gold Coast Quarry
    [-28, -108, 22, 5.20], // Ironforge Great Gate & Plaza!
    [-26,  -56, 18, 4.40], // Kharanos Tavern Hub
    [-86,  -28, 14, 4.20], // Anvilmar
    [104,  -52, 17, 4.60], // Thelsamar (Loch Modan)
    [136, -120, 14, 4.20], // Stonewrought Dam Overlook
    [-132,-184, 19, 1.45], // Menethil Harbor
    [-46, -188, 14, 1.35], // Whelgar's Excavation
    [34,  -190, 13, 1.35], // Greenwarden's Marsh
    [-140,  36, 12, 1.20], // Stormwind Harbor Dock
  ];
  for (let i = 0; i < pads.length; i++) {
    const [tx, tz, tr, th] = pads[i];
    const f = 1 - smoothstep(tr, tr + 11, Math.hypot(x - tx, z - tz));
    h = h * (1 - f) + th * f;
  }

  // Smooth road corridors so no steep cliff blocks walking paths
  const rd = getRoadFactor(x, z);
  if (rd > 0.05 && Math.abs(x + 32) < 16 && z < 16 && z > -42) {
    const tPass = smoothstep(14, -40, z);
    const passH = 2.1 * (1 - tPass) + 4.35 * tPass;
    h = h * (1 - rd * 0.75) + passH * (rd * 0.75);
  }

  // Guarantee dry land stays cleanly above water (-0.35) before carving waterways!
  h = Math.max(0.95, h);
  if (water > 0.01) h = h * (1 - water) + (-2.4) * water;
  return h;
}

export function getWalkHeight(x, z) {
  const br = isOnBridge(x, z);
  return br ? br.y : getTerrainHeight(x, z);
}

// =========================================================================
// CAMERA LOCATIONS & FLIGHT MASTER ROOSTS (5 ZONES!)
// =========================================================================
export const LOCATIONS = {
  stormwind:  { name: 'Stormwind City',     x:  -82, z:   36, dist: 58 },
  gate:       { name: 'Valley of Heroes',   x:  -66, z:   81, dist: 36 },
  goldshire:  { name: 'Goldshire',          x:   -8, z:  132, dist: 38 },
  northshire: { name: 'Northshire Abbey',   x:   28, z:   58, dist: 36 },
  eastvale:   { name: 'Eastvale Camp',      x:  150, z:  128, dist: 42 },
  sentinel:   { name: 'Sentinel Hill',      x: -112, z:  176, dist: 44 },
  ironforge:  { name: 'Ironforge Gate',     x:  -28, z: -108, dist: 48 },
  kharanos:   { name: 'Kharanos',           x:  -26, z:  -56, dist: 40 },
  lochmodan:  { name: 'Loch Modan',         x:  116, z:  -72, dist: 54 },
  wetlands:   { name: 'Menethil Harbor',    x: -130, z: -184, dist: 48 },
  overview:   { name: 'Eastern Kingdoms',   x:  -10, z:  -12, dist: 245 },
};

export const FLIGHT_NODES = {
  stormwind: { id: 'stormwind', name: 'Stormwind Roost', x:  -54, z:   62, reqLv: 1 },
  sentinel:  { id: 'sentinel',  name: 'Sentinel Perch',  x: -102, z:  170, reqLv: 1 },
  eastvale:  { id: 'eastvale',  name: 'Eastvale Perch',  x:  144, z:  130, reqLv: 1 },
  ironforge: { id: 'ironforge', name: 'Ironforge Roost', x:  -14, z:  -98, reqLv: 1 },
  thelsamar: { id: 'thelsamar', name: 'Thelsamar Perch', x:   94, z:  -48, reqLv: 1 },
  menethil:  { id: 'menethil',  name: 'Menethil Perch',  x: -120, z: -178, reqLv: 1 },
};

// =========================================================================
// 220x220 A* PATHFINDING + CONTINUOUS SPATIAL-HASH OBB/CIRCLE COLLIDERS
// =========================================================================
export const GRID_N = 220;
const CELL_SIZE = WORLD_SIZE / GRID_N;
export const navGrid = new Uint8Array(GRID_N * GRID_N);

// Continuous 2D Collision Shapes indexed in a 16m Spatial Hash Grid (O(1) per character!)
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

  // Conservative world-space AABB for spatial hash & navGrid rasterization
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
  if (Math.abs(x) > HALF_WORLD - 7 || Math.abs(z) > HALF_WORLD - 7) return true;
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

// Fast continuous 2-pass push-out solver: guarantees ZERO characters ever clip into houses, walls or trees!
const _colOut = { x: 0, z: 0, hit: false };
export function resolveCollision(x, z, charR = 0.56) {
  let cx = Math.max(-HALF_WORLD + 8, Math.min(HALF_WORLD - 8, x));
  let cz = Math.max(-HALF_WORLD + 8, Math.min(HALF_WORLD - 8, z));
  let hit = false;

  for (let pass = 0; pass < 2; pass++) {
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

  _colOut.x = Math.max(-HALF_WORLD + 8, Math.min(HALF_WORLD - 8, cx));
  _colOut.z = Math.max(-HALF_WORLD + 8, Math.min(HALF_WORLD - 8, cz));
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
      if (wm > 0.28) { navGrid[gz * GRID_N + gx] = 0; continue; }
      const h = getTerrainHeight(wx, wz);
      const sx = Math.abs(getTerrainHeight(wx + 2.2, wz) - h);
      const sz = Math.abs(getTerrainHeight(wx, wz + 2.2) - h);
      if (sx > 2.3 || sz > 2.3) { navGrid[gz * GRID_N + gx] = 0; continue; }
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
  for (let r = 1; r <= 18; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
        if (ok(gx + dx, gz + dz)) return [gx + dx, gz + dz];
      }
    }
  }
  return worldToGrid(-66, 62);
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

  while (openIdx.length && steps++ < 3200) {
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
      const ng = cg + DIRS[d][2] * (cell === 2 ? 0.68 : 1.0);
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
      // Only collapse collinear waypoints so corners around buildings stay crisp & unclipped!
      if (Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 0.04) simp.push(b);
    }
    simp.push(pts[pts.length - 1]);
    return simp;
  }
  if (pts.length) return pts;
  const [fx, fz] = gridToWorld(tgx, tgz);
  return [[fx, fz]];
}
