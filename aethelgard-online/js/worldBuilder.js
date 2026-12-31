// =========================================================================
// WOW: FOREVER — 5-ZONE WORLD BUILDER, RICH SETTLEMENT DRESSING &
// FRUSTUM-CULLED SPATIAL PROP CHUNKS
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y, SW_CX, SW_CZ, BRIDGES, FLIGHT_NODES,
  getTerrainHeight, getWaterMask, getRoadFactor, getBiomeWeights, blockCircle, blockBox, blockOBB
} from './world.js?v=12';

const OBB_BUILDING_KEYS = new Set([
  'qHouseA','qHouseB','qHouseC','qHouseD',
  'qRtsH1','qRtsH2','qRtsH3',
  'qInn','qForge','qMarket','qStall1','qStall2',
  'qBarracks','qArchery','qTemple','qMill','qSawmill','qStable','qBellTower','qMine',
  'qTowerSq','qTowerPt','qWatchRoof','qWatchRTS','qGazebo',
  'bCathedral','bKeep','bIronforge','bDam','bLighthouse','bCaravan',
]);

export function registerBuildingOBB(tpl, x, z, scale = 1, rotY = 0, tightness = 0.85) {
  if (!tpl) return;
  if (!tpl.userData._obbBase) {
    tpl.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tpl);
    if (isFinite(box.min.x) && isFinite(box.max.x)) {
      tpl.userData._obbBase = {
        cx: (box.min.x + box.max.x) * 0.5,
        cz: (box.min.z + box.max.z) * 0.5,
        hx: Math.max(0.4, (box.max.x - box.min.x) * 0.5),
        hz: Math.max(0.4, (box.max.z - box.min.z) * 0.5),
      };
    } else {
      tpl.userData._obbBase = { cx: 0, cz: 0, hx: 1.5, hz: 1.5 };
    }
  }
  const b = tpl.userData._obbBase;
  const cos = Math.cos(rotY), sin = Math.sin(rotY);
  const lx = b.cx * scale, lz = b.cz * scale;
  const wx = x + lx * cos + lz * sin;
  const wz = z - lx * sin + lz * cos;
  const hx = Math.max(0.85, b.hx * scale * tightness);
  const hz = Math.max(0.85, b.hz * scale * tightness);
  blockOBB(wx, wz, hx, hz, rotY);
}

export const STATIC_MANIFEST = {
  // Custom Sculpted & UV-Textured Blender 4.0.2 Hero Landmarks, Props & Realistic WoW Trees!
  bCathedral:  './assets/blender/sw_cathedral.glb',
  bKeep:       './assets/blender/sw_keep.glb',
  bGate:       './assets/blender/sw_gate_arch.glb',
  bValleyBr:   './assets/blender/valley_bridge.glb',
  bCanalBr:    './assets/blender/canal_bridge.glb',
  bRiverBr:    './assets/blender/river_bridge.glb',
  bLighthouse: './assets/blender/westfall_lighthouse.glb',
  bGryphon:    './assets/blender/gryphon.glb',          // Sculpted HD Armored Gryphon
  bIronforge:  './assets/blender/ironforge_gate.glb',   // Ironforge Mountain Gate & Lava Forge
  bDam:        './assets/blender/stonewrought_dam.glb', // Loch Modan Stonewrought Dam
  bGalleon:    './assets/blender/alliance_galleon.glb', // Stormwind / Menethil Galleon Ship
  bCaravan:    './assets/blender/covered_caravan.glb',  // Covered Merchant Caravan Wagon
  bQuestBang:  './assets/blender/quest_bang.glb',       // 3D Golden '!' Quest Marker
  bQuestQuery: './assets/blender/quest_query.glb',      // 3D Golden '?' Quest Marker
  bGolem:      './assets/blender/harvest_golem.glb',
  bLamp:       './assets/blender/sw_lamp.glb',

  // Custom Sculpted Blender 4.0.2 World of Warcraft Trees (Flared Roots + Furrowed Bark + Alpha-Cutout Leaf/Pine Fronds!)
  wOakA:       './assets/blender/trees/wow_oak_a.glb',
  wOakB:       './assets/blender/trees/wow_oak_b.glb',
  wAutumnOak:  './assets/blender/trees/wow_autumn_oak.glb',
  wOrchard:    './assets/blender/trees/wow_orchard_tree.glb',
  wPine:       './assets/blender/trees/wow_pine.glb',
  wSnowPine:   './assets/blender/trees/wow_snow_pine.glb',

  // Curated CC0 Quaternius City Walls, Towers, Ports, Farms & Medieval Houses
  qWall:       './assets/quaternius/city/TallWallBricks.glb',
  qTowerSq:    './assets/quaternius/city/LargeSquareTowerBricks.glb',
  qTowerPt:    './assets/quaternius/city/PointyTower.glb',
  qWatchRoof:  './assets/quaternius/city/WatchTowerWRoof.glb',
  qWatchRTS:   './assets/quaternius/city/WatchTower_SecondAge_Level3.glb',
  qHouseA:     './assets/quaternius/village/House_1.glb',
  qHouseB:     './assets/quaternius/village/House_2.glb',
  qHouseC:     './assets/quaternius/village/House_3.glb',
  qHouseD:     './assets/quaternius/village/House_4.glb',
  qRtsH1:      './assets/quaternius/city/Houses_SecondAge_1_Level3.glb',
  qRtsH2:      './assets/quaternius/city/Houses_SecondAge_2_Level3.glb',
  qRtsH3:      './assets/quaternius/city/Houses_SecondAge_3_Level3.glb',
  qInn:        './assets/quaternius/village/Inn.glb',
  qForge:      './assets/quaternius/village/Blacksmith.glb',
  qMarket:     './assets/quaternius/city/Market_SecondAge_Level3.glb',
  qStall1:     './assets/quaternius/village/MarketStand_1.glb',
  qStall2:     './assets/quaternius/village/MarketStand_2.glb',
  qBarracks:   './assets/quaternius/city/Barracks_SecondAge_Level3.glb',
  qArchery:    './assets/quaternius/city/Archery_SecondAge_Level3.glb',
  qTemple:     './assets/quaternius/city/Temple_SecondAge_Level3.glb',
  qMill:       './assets/quaternius/village/Mill.glb',
  qSawmill:    './assets/quaternius/village/Sawmill.glb',
  qStable:     './assets/quaternius/village/Stable.glb',
  qBellTower:  './assets/quaternius/village/Bell_Tower.glb',
  qMine:       './assets/quaternius/city/Mine.glb',
  qWheat:      './assets/quaternius/city/Farm_SecondAge_Level3_Wheat.glb',
  qFarmDirt:   './assets/quaternius/city/Farm_Dirt_Level3.glb',
  qPort:       './assets/quaternius/city/Port_SecondAge_Level3.glb',
  qDock:       './assets/quaternius/city/Dock_FirstAge.glb',
  qDummy:      './assets/quaternius/city/Dummy.glb',
  qTarget:     './assets/quaternius/city/TargetWithArrows.glb',
  qWell:       './assets/quaternius/city/Well.glb',
  qBanner:     './assets/quaternius/city/Banner.glb',
  qBonfire:    './assets/quaternius/village/Bonfire_Lit.glb',
  qCart:       './assets/quaternius/village/Cart.glb',
  qCrate:      './assets/quaternius/village/Crate.glb',
  qBarrel:     './assets/quaternius/village/Barrel.glb',
  qBags:       './assets/quaternius/village/Bags.glb',
  qPkg:        './assets/quaternius/village/Package_1.glb',
  qCauldron:   './assets/quaternius/village/Cauldron.glb',
  qGazebo:     './assets/quaternius/village/Gazebo.glb',
  qFence:      './assets/quaternius/village/Fence.glb',
  qBench:      './assets/quaternius/village/Bench_1.glb',
  qHay:        './assets/quaternius/village/Hay.glb',

  // Nature Clutter, Crops & Wildlife
  tDead:       './assets/quaternius/nature/CommonTree_Dead_1.glb',
  tBush:       './assets/quaternius/nature/Bush_1.glb',
  tBushB:      './assets/quaternius/nature/BushBerries_1.glb',
  tBushSnow:   './assets/quaternius/nature/Bush_Snow_1.glb',
  qCorn:       './assets/quaternius/nature/Corn_1.glb',
  tRock1:      './assets/quaternius/nature/Rock_1.glb',
  tRock2:      './assets/quaternius/nature/Rock_2.glb',
  tFlower:     './assets/quaternius/nature/Flowers.glb',
  aWolf:       './assets/quaternius/animals/Wolf.glb',
  aHorse:      './assets/quaternius/animals/Horse.glb',
  aHorseW:     './assets/quaternius/animals/Horse_White.glb',
  aDeer:       './assets/quaternius/animals/Deer.glb',
  aCow:        './assets/quaternius/animals/Cow.glb',
  aStag:       './assets/quaternius/animals/Stag.glb',
  aFox:        './assets/quaternius/animals/Fox.glb',
  cloud:       './assets/nature/cloud_big.gltf',
};

export function createGryphonInstance(MODELS, scale = 1.0) {
  const wrap = new THREE.Group();
  const model = MODELS.bGryphon.clone();
  model.rotation.y = Math.PI;
  model.scale.setScalar(scale);
  wrap.add(model);
  wrap.userData = {
    wingL: model.getObjectByName('WingL'),
    wingR: model.getObjectByName('WingR'),
  };
  return wrap;
}

export function buildEasternKingdomsWorld(scene, MODELS) {
  // Spatial Chunk Buckets (8x8 grid) for Frustum + Distance Culling!
  const CHUNK_N = 8;
  const CHUNK_SZ = WORLD_SIZE / CHUNK_N;
  const propChunks = [];
  const clutterChunks = [];

  for (let cz = 0; cz < CHUNK_N; cz++) {
    for (let cx = 0; cx < CHUNK_N; cx++) {
      const centerX = -HALF_WORLD + (cx + 0.5) * CHUNK_SZ;
      const centerZ = -HALF_WORLD + (cz + 0.5) * CHUNK_SZ;
      const gMain = new THREE.Group();
      gMain.userData = { cx: centerX, cz: centerZ, radius: CHUNK_SZ * 0.85, isClutter: false };
      scene.add(gMain);
      propChunks.push(gMain);

      const gClut = new THREE.Group();
      gClut.userData = { cx: centerX, cz: centerZ, radius: CHUNK_SZ * 0.85, isClutter: true };
      scene.add(gClut);
      clutterChunks.push(gClut);
    }
  }

  function getChunk(x, z, isClutter = false) {
    const cx = Math.max(0, Math.min(CHUNK_N - 1, Math.floor((x + HALF_WORLD) / CHUNK_SZ)));
    const cz = Math.max(0, Math.min(CHUNK_N - 1, Math.floor((z + HALF_WORLD) / CHUNK_SZ)));
    return (isClutter ? clutterChunks : propChunks)[cz * CHUNK_N + cx];
  }

  function place(key, x, z, scale = 1, rotY = 0, blockR = 0, yOverride = null, isClutter = false) {
    const tpl = MODELS[key];
    if (!tpl) return null;
    const m = tpl.clone();
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    m.rotation.y = rotY;
    getChunk(x, z, isClutter).add(m);
    if (OBB_BUILDING_KEYS.has(key)) {
      const tight = (key === 'bIronforge' || key === 'bDam') ? 0.72 : (key === 'bCathedral' || key === 'bKeep') ? 0.88 : 0.84;
      registerBuildingOBB(tpl, x, z, scale, rotY, tight);
    } else if (blockR > 0) {
      blockCircle(x, z, blockR);
    }
    return m;
  }

  // Rich Environmental Dressing Helper (Boxes, Barrels, Bushes, Fruit Trees, Caravans, Gardens!)
  let dSeed = 5150;
  const dr = () => { dSeed = (dSeed * 16807) % 2147483647; return (dSeed - 1) / 2147483646; };

  function dressHouse(x, z, biome = 'elwynn', style = 'cottage') {
    const bushKey = biome === 'snow' ? 'tBushSnow' : (dr() > 0.45 ? 'tBushB' : 'tBush');
    // Crates, barrels, sacks, firewood right next to house walls
    const props = ['qCrate', 'qBarrel', 'qBags', 'qPkg'];
    for (let i = 0; i < 3; i++) {
      const a = dr() * Math.PI * 2;
      const dist = 3.2 + dr() * 2.2;
      const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
      if (getRoadFactor(px, pz) > 0.25 || getWaterMask(px, pz) > 0.1) continue;
      place(props[(i + Math.floor(dr() * 4)) % props.length], px, pz, 2.0 + dr() * 0.45, dr() * 6.28, 0, null, true);
    }
    // Bushes & flowers hugging corners
    for (let i = 0; i < 3; i++) {
      const a = dr() * Math.PI * 2;
      const dist = 3.6 + dr() * 2.8;
      const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
      if (getRoadFactor(px, pz) > 0.20 || getWaterMask(px, pz) > 0.1) continue;
      place(bushKey, px, pz, 1.8 + dr() * 0.8, dr() * 6.28, 0, null, true);
    }
    if (biome !== 'snow') {
      const fa = dr() * Math.PI * 2;
      place('tFlower', x + Math.cos(fa) * 4.5, z + Math.sin(fa) * 4.5, 2.0, dr() * 6.28, 0, null, true);
    }
    // Contextual extras: Fruit Tree, Wooden Fence, Hay, Bench, Cauldron, Caravan, or Crop Plot!
    if (style === 'farm' || style === 'village') {
      const a1 = dr() * Math.PI * 2;
      const fx = x + Math.cos(a1) * 6.4, fz = z + Math.sin(a1) * 6.4;
      if (getRoadFactor(fx, fz) < 0.18 && getWaterMask(fx, fz) < 0.1) {
        if (biome !== 'snow') place('wOrchard', fx, fz, 0.78 + dr() * 0.22, dr() * 6.28, 1.1, null, false);
        else place('wSnowPine', fx, fz, 0.85 + dr() * 0.25, dr() * 6.28, 1.1, null, false);
      }
      const a2 = a1 + 2.1;
      place('qFence', x + Math.cos(a2) * 5.0, z + Math.sin(a2) * 5.0, 2.3, a2 + Math.PI * 0.5, 0, null, true);
      place('qHay', x + Math.cos(a2 + 0.5) * 4.8, z + Math.sin(a2 + 0.5) * 4.8, 2.2, dr() * 6.28, 0, null, true);
    }
    if (style === 'inn') {
      place('qBench', x + 4.4, z + 3.2, 2.2, 0.3, 0, null, true);
      place('qCauldron', x - 4.4, z + 2.6, 2.4, 0, 0, null, true);
      place('bLamp', x + 4.8, z + 4.8, 1.0, 0, 0, null, true);
      place('bLamp', x - 4.8, z + 4.8, 1.0, Math.PI, 0, null, true);
    }
  }

  // =========================================================================
  // 1. BRIDGES & STORMWIND FORTIFIED WALLS (SW_CX = -82, SW_CZ = +36)
  // =========================================================================
  for (const br of BRIDGES) {
    if (br.type === 'valley') place('bValleyBr', br.x, br.z, 1.0, Math.PI, 0, 0.0);
    else if (br.type === 'canal') place('bCanalBr', br.x, br.z, 1.0, 0, 0, 0.0);
    else place('bRiverBr', br.x, br.z, 1.05, br.rotY, 0, br.y - 1.55);
  }

  const swY = 2.2;
  const W_SCALE = 3.2, W_STEP = 4.8;
  // South Wall (z = +72) with Gate Gap around x = -66 (-74..-58)
  for (let wx = -114; wx <= -50; wx += W_STEP) {
    if (wx > -75 && wx < -57) continue;
    place('qWall', wx, 72, W_SCALE, 0, 0, swY);
  }
  blockBox(-96, 72, 22, 2.0);
  blockBox(-52, 72, 6, 2.0);
  // North Wall (z = 0) with Northern Deeprun / Ironforge Pass Gate Gap (-52..-46 -> East Gate!)
  for (let wx = -114; wx <= -50; wx += W_STEP) place('qWall', wx, 0, W_SCALE, 0, 0, swY);
  blockBox(-82, 0, 36, 2.0);
  // West Wall (x = -118) with Harbor Gate Gap around z = +36 (30..42)
  for (let wz = 4; wz <= 68; wz += W_STEP) {
    if (wz > 30 && wz < 42) continue;
    place('qWall', -118, wz, W_SCALE, Math.PI / 2, 0, swY);
  }
  blockBox(-118, 15, 2.0, 15);
  blockBox(-118, 57, 2.0, 15);
  // East Wall (x = -46) with Ironforge Road Gate Gap around z = +18 (12..24)
  for (let wz = 4; wz <= 68; wz += W_STEP) {
    if (wz > 12 && wz < 24) continue;
    place('qWall', -46, wz, W_SCALE, Math.PI / 2, 0, swY);
  }
  blockBox(-46, 6, 2.0, 6);
  blockBox(-46, 48, 2.0, 24);

  // Corner Bastions & Perimeter Watchtowers
  for (const [tx, tz, k, sc] of [
    [-118, 72, 'qTowerSq', 2.6], [-46, 72, 'qTowerSq', 2.6], [-118, 0, 'qTowerSq', 2.6], [-46, 0, 'qTowerSq', 2.6],
    [-92, 72, 'qTowerPt', 2.9], [-98, 0, 'qTowerPt', 2.9], [-66, 0, 'qTowerPt', 2.9],
    [-118, 28, 'qTowerPt', 2.8], [-118, 44, 'qTowerPt', 2.8], [-46, 26, 'qTowerPt', 2.8], [-46, 48, 'qTowerPt', 2.8],
  ]) place(k, tx, tz, sc, 0, 2.6, swY);

  // =========================================================================
  // 2. STORMWIND CITY HERO LANDMARKS & DENSE WALL-TO-WALL STREETS
  // =========================================================================
  place('bGate',      -66, 72, 1.0, Math.PI, 0, swY);
  place('bCathedral', -84, 10, 1.05, Math.PI, 6.2, swY);
  place('bKeep',      -56, 12, 1.02, Math.PI, 6.2, swY);

  const swBuildings = [
    // TRADE DISTRICT (z = 56..69)
    ['qHouseA',  -110, 66, 2.1, Math.PI, 2.5], ['qHouseB',  -104, 66, 2.1, Math.PI, 2.5],
    ['qRtsH1',   -111, 58, 4.8, 0, 2.5],       ['qHouseC',   -92, 66, 2.1, Math.PI, 2.5],
    ['qRtsH2',    -90, 58, 4.9, 0, 2.5],       ['qHouseD',   -75, 66, 2.1, Math.PI, 2.5],
    ['qStall1',   -86, 65, 2.2, Math.PI, 1.5], ['qStall2',   -78, 65, 2.2, Math.PI, 1.5],
    ['qWell',     -82, 62, 2.4, 0, 1.6],       ['qBellTower',-52, 57, 2.2, 0, 2.4],
    ['qHouseA',   -51, 66, 2.0, -Math.PI/2, 2.4], ['bCaravan',-73, 57, 1.05, 0.3, 2.2],
    // MAGE QUARTER (x = -114..-86, z = 20..44)
    ['qTowerPt', -111, 30, 2.6, 0.3, 2.7],     ['qWatchRoof',-111, 42, 2.4, 0.5, 2.5],
    ['qHouseB',  -105, 43, 2.1, Math.PI, 2.5], ['qRtsH1',   -105, 30, 4.9, 0, 2.5],
    ['qHouseC',  -111, 22, 2.1, Math.PI/2,2.5],['qHouseA',  -111, 14, 2.1, Math.PI/2,2.5],
    ['qHouseD',  -111,  6, 2.1, Math.PI/2,2.5],['qHouseA',   -91, 43, 2.1, Math.PI, 2.5],
    ['qRtsH2',    -91, 30, 4.9, 0, 2.5],       ['qHouseB',   -90, 23, 2.1, 0, 2.5],
    ['qHouseC',  -104, 23, 2.1, 0, 2.5],       ['qStall1',   -95, 32, 2.1, 0, 1.4],
    // CATHEDRAL SQUARE ROWHOUSES & ORCHARD TREES
    ['qHouseD',   -75, 43, 2.1, Math.PI, 2.5], ['qRtsH3',    -75, 30, 4.9, 0, 2.5],
    ['qHouseA',   -75, 23, 2.1, 0, 2.5],       ['qHouseB',   -75, 12, 2.1, 0, 2.5],
    ['qHouseC',   -82,  6, 2.1, 0, 2.5],       ['wOrchard',  -88, 22, 0.82, 0.4, 1.1],
    ['wOrchard',  -78, 22, 0.82, 1.5, 1.1],     ['qGazebo',   -82, 29, 1.8, 0, 2.0],
    // OLD TOWN & BARRACKS QUARTER + TRAINING GROUNDS
    ['qBarracks', -54, 31, 4.6, -Math.PI/2,3.4],['qArchery', -54, 42, 4.4, -Math.PI/2,3.0],
    ['qHouseD',   -60, 43, 2.1, Math.PI, 2.5], ['qRtsH1',    -60, 30, 4.8, 0, 2.5],
    ['qDummy',    -59, 36, 2.2, 0.4, 0],       ['qTarget',   -59, 40, 2.2, -0.5, 0],
  ];
  for (const [k, x, z, sc, r, br] of swBuildings) place(k, x, z, sc, r, br, swY);

  // Stormwind Street Clutter (Lamps, Benches, Crates, Barrels, Banners, Flowerboxes!)
  for (const [k, x, z, sc, r] of [
    ['bLamp',-70,64,1.0,0], ['bLamp',-62,64,1.0,Math.PI], ['bLamp',-86,64,1.0,0], ['bLamp',-98,64,1.0,0],
    ['bLamp',-70,36,1.0,0], ['bLamp',-86,36,1.0,0], ['bLamp',-98,36,1.0,0], ['bLamp',-82,22,1.0,0],
    ['qBench',-85,26,2.2,0.4], ['qBench',-79,26,2.2,-0.4], ['qCart',-72,60,2.2,0.5],
    ['qCrate',-62,60,2.2,0.2], ['qBarrel',-61,59,2.2,0], ['qBags',-74,60,2.2,0.6],
    ['qBanner',-71,76,2.6,0], ['qBanner',-61,76,2.6,0], ['qBanner',-44,16,2.5,Math.PI/2],
  ]) place(k, x, z, sc, r, 0, swY, true);

  // STORMWIND HARBOR (West Coast: -144, +36) — Real Quaternius Port + Sculpted Alliance Galleon!
  place('qPort', -144, 36, 5.2, Math.PI * 0.5, 4.5, 0.25);
  place('bGalleon', -164, 32, 1.35, 0.35, 0, WATER_Y - 0.15);
  place('bCaravan', -132, 42, 1.1, 0.5, 2.2);
  place('qCrate', -138, 32, 2.4, 0.3, 0, null, true);
  place('qBarrel', -136, 30, 2.4, 0, 0, null, true);
  place('qBags', -139, 41, 2.3, 0.8, 0, null, true);

  // =========================================================================
  // 3. ELWYNN FOREST LANDMARKS + RICH HOUSE/FARM DRESSING
  // =========================================================================
  const elwynnHubs = [
    // Goldshire (-8, 132) — Blacksmith, Stable, Horses, Cottages, Gazebo, Caravan, Orchards, Crops!
    ['qForge',    4, 128, 2.1, -1.1, 3.4, 'village'],
    ['qStable', -22, 136, 2.1,  0.6, 3.2, 'farm'],
    ['qHouseA',   2, 142, 2.1, -0.8, 2.6, 'village'],
    ['qHouseC', -20, 122, 2.1,  0.4, 2.6, 'farm'],
    ['qGazebo',  -2, 136, 1.8,  0.2, 2.0, null],
    ['qWell',   -13, 133, 2.4,  0,   1.8, null],
    ['bCaravan', -2, 121, 1.12, -0.45, 2.4, null],
    ['qFarmDirt',10, 140, 4.2,  0.2, 0, null],
    ['qWheat',   12, 120, 5.4,  0.3, 0, null],
    ['wOrchard',  -16,116, 0.90, 0.5, 1.1, null],
    ['wOrchard',    8,148, 0.88, 1.8, 1.1, null],
    ['aHorse',  -19, 142, 0.30, 0.8, 0, null],
    ['aHorseW', -15, 144, 0.30, 0.2, 0, null],
    ['aCow',     15, 135, 0.32, 1.1, 0, null],

    // Northshire Valley (28, 58) — Abbey, Bell Tower, Cottages, Orchards, Vineyards!
    ['qTemple',   28,  52, 4.8, 0, 4.2, 'village'],
    ['qBellTower',36,  54, 2.3, -0.3, 2.6, null],
    ['qHouseB',   18,  60, 2.1, 0.7, 2.6, 'farm'],
    ['qHouseD',   38,  64, 2.1, -0.9, 2.6, 'farm'],
    ['qWheat',    42,  76, 5.8, 0.2, 0, null],
    ['qCorn',     34,  74, 2.2, 0.4, 0, null],
    ['qFarmDirt', 22,  72, 4.2, 0.1, 0, null],
    ['wOrchard',   20, 50, 0.90, 0.8, 1.1, null],
    ['wOrchard',   36, 46, 0.88, 2.1, 1.1, null],
    ['bCaravan',  24,  68, 1.05, 0.7, 2.2, null],

    // Crystal Lake Dock (28, 128)
    ['qDock',     26, 128, 3.2, 0.4, 0, null, 0.05],
    // Fargodeep Mine (-8, 182)
    ['qMine',     -8, 186, 4.6, Math.PI, 3.6, 'village'],
    ['qCart',     -2, 180, 2.2, -0.5, 0, null],
    // Tower of Azora (78, 146)
    ['qTowerPt',  78, 152, 2.9, 0.2, 2.8, null],
    ['qHouseA',   71, 156, 2.0, 0.8, 2.5, 'village'],
    // Stone Cairn Lake Central Island Ruins (118, 86)
    ['qWatchRoof',118, 86, 2.5, 0.5, 2.5, null],
    ['wOakA',     122, 88, 0.95, 0.4, 1.0, null],
    // Eastvale Logging Camp (154, 128)
    ['qSawmill', 158, 126, 2.3, -0.7, 3.4, 'village'],
    ['qHouseB',  148, 136, 2.1,  0.5, 2.6, 'farm'],
    ['qHouseC',  160, 136, 2.1, -1.1, 2.6, 'village'],
    ['bCaravan', 142, 122, 1.1,  0.3, 2.2, null],
    ['aHorse',   144, 134, 0.30, -0.6, 0, null],
    ['aCow',     152, 144, 0.32,  0.4, 0, null],
    // Westbrook Garrison (-52, 142) guarding Westfall Bridge!
    ['qWatchRTS', -52, 134, 4.4,  0.4, 2.8, null],
    ['qBarracks', -48, 150, 4.0, -0.6, 3.2, 'village'],
    ['qDummy',    -56, 147, 2.2,  0.6, 0, null],
    ['qTarget',   -56, 139, 2.2, -0.4, 0, null],
    ['qBonfire',  -52, 146, 3.0,  0,   1.0, null],
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of elwynnHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }
  for (const [lx, lz] of [[-12,130],[-3,130],[-32,108],[-52,96],[24,146],[-40,141]]) {
    place('bLamp', lx, lz, 1.0, 0, 0, null, true);
  }

  // =========================================================================
  // 4. WESTFALL LANDMARKS — WINDMILLS, WHEAT/CORN FARMS, CARAVANS, LIGHTHOUSE
  // =========================================================================
  const westfallHubs = [
    // Furlbrow's Farm (-96, 114) & Saldean's Farm (-104, 146)
    ['qMill',    -98, 108, 2.4,  0.4, 3.2, 'farm'],
    ['qHouseB',  -88, 114, 2.1, -0.7, 2.6, 'farm'],
    ['qWheat',  -108, 118, 6.6,  0.2, 0, null],
    ['qWheat',   -90, 102, 6.2, -0.1, 0, null],
    ['qFarmDirt',-100,122, 4.6,  0.1, 0, null],
    ['qCorn',    -94, 120, 2.4,  0.5, 0, null],
    ['aCow',    -102, 115, 0.34, 0.7, 0, null],
    ['aCow',     -96, 124, 0.34,-0.5, 0, null],
    ['bCaravan', -86, 122, 1.12, 0.6, 2.2, null],

    ['qMill',   -110, 142, 2.4, -0.3, 3.2, 'farm'],
    ['qHouseD',  -98, 150, 2.1,  0.6, 2.6, 'farm'],
    ['qWheat',  -120, 150, 6.8,  0.1, 0, null],
    ['qWheat',  -116, 134, 6.4, -0.2, 0, null],
    ['qCorn',   -108, 154, 2.4, -0.3, 0, null],
    ['qFarmDirt',-102,138, 4.5,  0.3, 0, null],
    ['aCow',    -114, 146, 0.34, 1.2, 0, null],

    // Jangolode Mine (-142, 106) & Gold Coast Quarry (-162, 156)
    ['qMine',   -144, 102, 4.6, 0.3, 3.6, 'village'],
    ['qMine',   -166, 156, 4.5, 1.4, 3.6, 'village'],
    ['qWheat',  -140, 174, 6.6, 0.4, 0, null],

    // Sentinel Hill (-112, 176)
    ['qWatchRTS',-112,176, 5.2, 0.3, 3.4, null],
    ['qWatchRoof',-120,180,2.6, 0.6, 2.6, 'village'],
    ['qHouseA',  -118,170, 2.1, 0.8, 2.6, 'farm'],
    ['bCaravan', -106,184, 1.12,-0.5, 2.2, null],
    ['qDummy',   -108,172, 2.2, 0.4, 0, null],
    ['qBonfire', -107,180, 3.2, 0, 1.2, null],

    // Moonbrook / Deadmines (-138, 208) & Coastal Lighthouse (-172, 224)
    ['qMine',   -146, 212, 4.8, 0.5, 3.6, null],
    ['qHouseC', -130, 204, 2.1, -0.9, 2.6, 'village'],
    ['qHouseD', -138, 200, 2.1,  0.2, 2.6, 'village'],
    ['qHouseA', -130, 214, 2.1, -1.4, 2.6, 'village'],
    ['bLighthouse',-172,224,1.3, 0, 3.4, null],
  ];
  for (const [k, x, z, sc, r, br, dress] of westfallHubs) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'westfall', dress);
  }

  // =========================================================================
  // 5. DUN MOROGH & IRONFORGE (SNOWY ALPINE PEAKS, GREAT GATE & KHARANOS!)
  // =========================================================================
  place('bIronforge', -28, -118, 1.25, Math.PI, 8.5, getTerrainHeight(-28, -118));
  const ironforgeHubs = [
    // Ironforge Outer Fortress Plaza (-28, -104)
    ['qWatchRTS', -44, -104, 4.8,  0.3, 3.2, null],
    ['qWatchRTS', -12, -104, 4.8, -0.3, 3.2, null],
    ['qForge',    -42,  -94, 2.2,  0.8, 3.2, 'village'],
    ['qBarracks', -10,  -90, 4.2, -0.9, 3.4, 'village'],
    ['qHouseB',   -46,  -86, 2.1,  0.5, 2.6, 'village'],
    ['bCaravan',  -18,  -88, 1.12, 0.4, 2.2, null],
    ['qBonfire',  -36, -100, 3.2,  0,   1.2, null],
    ['qBonfire',  -20, -100, 3.2,  0,   1.2, null],
    ['qDummy',    -16,  -94, 2.2,  0.3, 0, null],
    ['qBanner',   -35, -108, 2.8,  0,   0, null],
    ['qBanner',   -21, -108, 2.8,  0,   0, null],

    // Kharanos Snowy Village (-26, -56) — Thunderbrew Distillery, Forge, Cottages, Campfires!
    ['qForge',    -14,  -56, 2.1, -0.9, 3.2, 'village'],
    ['qHouseA',   -38,  -50, 2.1,  0.7, 2.6, 'village'],
    ['qHouseC',   -36,  -64, 2.1,  0.3, 2.6, 'village'],
    ['qHouseD',   -16,  -66, 2.1, -0.6, 2.6, 'village'],
    ['bCaravan',  -20,  -46, 1.1, -0.3, 2.2, null],
    ['qBonfire',  -26,  -52, 3.2,  0,   1.2, null],
    ['aHorseW',   -32,  -46, 0.30, 0.6, 0, null],

    // Anvilmar Dwarven Outpost (-86, -28)
    ['qHouseB',   -86,  -24, 2.1,  0.4, 2.6, 'village'],
    ['qHouseD',   -94,  -32, 2.1,  0.9, 2.6, 'village'],
    ['qWatchRoof',-80,  -34, 2.5, -0.4, 2.6, null],
    ['qBonfire',  -86,  -30, 3.0,  0,   1.1, null],
  ];
  for (const [k, x, z, sc, r, br, dress] of ironforgeHubs) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'snow', dress);
  }
  // Glowing Dwarven Warm Lamps lining the snowy Ironforge Road!
  for (const [lx, lz] of [[-32,-70],[-22,-70],[-32,-88],[-22,-88],[-32,-42],[-22,-42]]) {
    place('bLamp', lx, lz, 1.05, 0, 0, null, true);
  }

  // =========================================================================
  // 6. LOCH MODAN — THELSAMAR VILLAGE, THE LOCH & STONEWROUGHT DAM!
  // =========================================================================
  place('bDam', 136, -124, 1.25, Math.PI, 6.0, getTerrainHeight(136, -124) - 4.2);
  const lochHubs = [
    ['qForge',     96, -58, 2.1,  0.5, 3.2, 'village'],
    ['qHouseA',   112, -46, 2.1, -0.7, 2.6, 'farm'],
    ['qHouseB',   112, -60, 2.1, -0.4, 2.6, 'village'],
    ['qHouseC',    96, -42, 2.1,  0.8, 2.6, 'farm'],
    ['qWatchRoof',122, -52, 2.5, -0.2, 2.6, null],
    ['qDock',     130, -64, 3.2, -0.4, 0, null, 0.05],
    ['bCaravan',  102, -40, 1.1,  0.2, 2.2, null],
    ['qWheat',     88, -46, 5.4,  0.3, 0, null],
    ['wOrchard',  100,-66, 0.88,  0.4, 1.1, null],
    ['aCow',       90, -56, 0.32, 0.5, 0, null],
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of lochHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }

  // =========================================================================
  // 7. WETLANDS — MENETHIL HARBOR PORT + GALLEON, WHELGAR'S & MARSH CAMPS!
  // =========================================================================
  const wetlandsHubs = [
    // Menethil Harbor (-132, -184) — Port Pier, Alliance Galleon, Keep Tower, Houses, Caravans!
    ['qPort',    -150, -184, 5.2, Math.PI * 0.5, 4.5, null, 0.25],
    ['bGalleon', -172, -186, 1.38, -0.25, 0, null, WATER_Y - 0.15],
    ['qTowerSq', -120, -174, 2.5, 0, 2.8, null],
    ['qTowerSq', -120, -194, 2.5, 0, 2.8, null],
    ['qWall',    -120, -180, 2.8, Math.PI/2, 0, null],
    ['qWall',    -120, -188, 2.8, Math.PI/2, 0, null],
    ['qForge',   -138, -176, 2.1, 0.6, 3.2, 'village'],
    ['qHouseA',  -138, -194, 2.1, 0.4, 2.6, 'village'],
    ['qHouseC',  -128, -194, 2.1,-0.5, 2.6, 'village'],
    ['qMarket',  -126, -174, 3.4, 0.2, 3.0, null],
    ['bCaravan', -112, -182, 1.1, 0.2, 2.2, null],
    ['qDummy',   -116, -178, 2.2, 0.4, 0, null],
    ['bLamp',    -134, -184, 1.0, 0, 0, null],
    ['bLamp',    -124, -184, 1.0, Math.PI, 0, null],

    // Whelgar's Excavation Site (-46, -188) & Greenwarden's Marsh (34, -190)
    ['qMine',     -48, -196, 4.6, 0.2, 3.6, 'village'],
    ['qHouseD',   -38, -184, 2.1,-0.6, 2.6, 'village'],
    ['qBonfire',  -44, -188, 3.2, 0, 1.1, null],
    ['qWatchRoof', 34, -194, 2.5, 0.3, 2.6, 'village'],
    ['qHouseB',    42, -186, 2.1,-0.8, 2.6, 'village'],
    ['qBonfire',   34, -186, 3.0, 0, 1.1, null],
    ['qWatchRTS',  64, -142, 4.4, 0.5, 2.8, null], // Dun Algaz Pass Watchtower!
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of wetlandsHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'wetlands', dress);
  }

  // =========================================================================
  // 8. FLIGHT MASTER PERCHED HD SCULPTED GRYPHONS + AMBIENT WILDLIFE
  // =========================================================================
  const perchedGryphons = [];
  for (const fn of Object.values(FLIGHT_NODES)) {
    const fy = getTerrainHeight(fn.x, fn.z);
    place('bLamp', fn.x + 2.4, fn.z - 1.5, 1.0, 0, 0, fy, true);
    const pg = createGryphonInstance(MODELS, 1.05);
    pg.position.set(fn.x, fy + 0.15, fn.z);
    pg.rotation.y = Math.atan2(-fn.x, -fn.z);
    scene.add(pg);
    perchedGryphons.push(pg);
  }

  // Ambient Wildlife across all 5 Zones (Deer, Stags, Foxes!)
  for (const [k, dx, dz] of [
    ['aDeer', 46, 108], ['aStag', 22, 162], ['aDeer', 84, 114], ['aFox', 58, 102],
    ['aDeer', -32, 118], ['aStag', 124, -22], ['aFox', 76, -34], ['aDeer', 16, -168],
  ]) {
    place(k, dx, dz, 0.32, dx, 0, null, true);
  }

  // =========================================================================
  // 9. LUSH CUSTOM BLENDER WOW FORESTS (FLARED TRUNKS + ALPHA-CUTOUT FOLIAGE!)
  // =========================================================================
  const elwynnTrees   = ['wOakA', 'wOakB', 'wOakA', 'wPine', 'wPine', 'wOrchard'];
  const westfallTrees = ['wAutumnOak', 'wAutumnOak', 'wOakB', 'tDead'];
  const snowTrees     = ['wSnowPine', 'wSnowPine', 'wSnowPine', 'wPine'];
  const marshTrees    = ['wOakB', 'wAutumnOak', 'wPine', 'tDead'];
  const lochTrees     = ['wPine', 'wPine', 'wOakA', 'wAutumnOak'];
  const safeHubs = [
    [-82, 36, 44], [-66, 81, 14], [-8, 132, 22], [28, 58, 22], [154, 128, 20],
    [-112, 176, 20], [-96, 114, 18], [-104, 146, 18], [-138, 208, 20], [-172, 224, 14],
    [-28, -110, 26], [-26, -56, 20], [-86, -28, 16], [104, -52, 20], [136, -124, 18],
    [-132, -184, 24], [-46, -188, 16], [34, -190, 15], [-144, 36, 16],
  ];

  let s = 424242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  let treesPlaced = 0;
  for (let i = 0; i < 1600 && treesPlaced < 520; i++) {
    const tx = (rnd() - 0.5) * (WORLD_SIZE - 26);
    const tz = (rnd() - 0.5) * (WORLD_SIZE - 26);
    if (getWaterMask(tx, tz) > 0.08) continue;
    if (getRoadFactor(tx, tz) > 0.08) continue;
    const h = getTerrainHeight(tx, tz);
    if (h < 1.15) continue;
    if (safeHubs.some(([hx, hz, hr]) => Math.hypot(tx - hx, tz - hz) < hr)) continue;

    const bw = getBiomeWeights(tx, tz);
    if (bw.westfall > 0.5 && rnd() < 0.64) continue;
    if (bw.marsh > 0.5 && rnd() < 0.35) continue;

    let pool = elwynnTrees;
    if (bw.snow > 0.45) pool = snowTrees;
    else if (bw.marsh > 0.45) pool = marshTrees;
    else if (bw.westfall > 0.45) pool = westfallTrees;
    else if (bw.loch > 0.45) pool = lochTrees;

    const key = pool[Math.floor(rnd() * pool.length)];
    const sc = key === 'tDead' ? (2.8 + rnd() * 1.1) : (0.82 + rnd() * 0.44);
    place(key, tx, tz, sc, rnd() * Math.PI * 2, 1.15, h - 0.08, false);
    if (rnd() < 0.40) {
      const bk = bw.snow > 0.45 ? 'tBushSnow' : (rnd() > 0.45 ? 'tBushB' : 'tBush');
      place(bk, tx + (rnd() - 0.5) * 4.2, tz + (rnd() - 0.5) * 4.2, 1.9 + rnd() * 0.9, rnd() * 6.28, 0, null, true);
    }
    treesPlaced++;
  }

  // Scattered Rocks, Wildflower Patches & Roadside Fruit Orchards
  for (let i = 0; i < 160; i++) {
    const rx = (rnd() - 0.5) * (WORLD_SIZE - 26), rz = (rnd() - 0.5) * (WORLD_SIZE - 26);
    if (getWaterMask(rx, rz) > 0.08 || getRoadFactor(rx, rz) > 0.12) continue;
    const bw = getBiomeWeights(rx, rz);
    if (bw.inSW > 0.05) continue;
    const k = i < 75 ? (i % 2 === 0 ? 'tRock1' : 'tRock2') : (bw.snow > 0.45 ? 'tBushSnow' : 'tFlower');
    place(k, rx, rz, i < 75 ? 1.8 + rnd() * 1.5 : 2.0 + rnd() * 0.8, rnd() * 6.28, i < 75 ? 1.1 : 0, null, true);
  }

  // Drifting High-Altitude Fluffy Clouds across Eastern Kingdoms
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const cm = MODELS.cloud.clone();
    cm.position.set((i / 16 - 0.5) * 540, 62 + (i % 4) * 8, (rnd() - 0.5) * 460);
    cm.scale.setScalar(6.5 + (i % 4) * 2.5);
    cm.rotation.y = rnd() * Math.PI * 2;
    scene.add(cm);
    clouds.push({ mesh: cm, speed: 0.7 + (i % 4) * 0.3 });
  }

  return { propChunks, clutterChunks, perchedGryphons, clouds, dressHouse };
}
