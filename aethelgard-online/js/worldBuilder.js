// =========================================================================
// WOW: FOREVER — MONUMENTAL 6-DISTRICT STORMWIND, 720m 5-ZONE WORLD,
// 140+ GLOWING STREETLAMPS & POOLED POINTLIGHTS, 3,500+ INSTANCED FLORA!
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y, SW_CX, SW_CZ, BRIDGES, FLIGHT_NODES,
  getTerrainHeight, getTerrainSlope, getWaterMask, getRoadFactor, getBiomeWeights,
  getStormwindParkMask, getFloraZones, blockCircle, blockBox, blockOBB
} from './world.js?v=17';

export const BUILDING_FOOTPRINTS = [];

const OBB_BUILDING_KEYS = new Set([
  'swBlue','swPurple','swOrange','swOchre','swTower','swFountain',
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
  const isCity = Math.abs(wx - SW_CX) < 76 && Math.abs(wz - SW_CZ) < 69;
  BUILDING_FOOTPRINTS.push({ cx: wx, cz: wz, hx, hz, cos, sin, isCity });
}

export const STATIC_MANIFEST = {
  // Custom Blender 4.0.2 Stormwind District Architecture, Walls, Towers, Fountain & Glowing Lamp!
  swWall:      './assets/blender/city/sw_wall_stone.glb',
  swTower:     './assets/blender/city/sw_tower_stone.glb',
  swBlue:      './assets/blender/city/sw_rowhouse_blue.glb',
  swPurple:    './assets/blender/city/sw_rowhouse_purple.glb',
  swOrange:    './assets/blender/city/sw_rowhouse_orange.glb',
  swOchre:     './assets/blender/city/sw_rowhouse_ochre.glb',
  swFountain:  './assets/blender/city/sw_fountain.glb',
  swLamp:      './assets/blender/city/sw_streetlamp.glb',

  // Custom Blender 4.0.2 Hero Landmarks & Sculpted Creatures
  bCathedral:  './assets/blender/sw_cathedral.glb',
  bKeep:       './assets/blender/sw_keep.glb',
  bGate:       './assets/blender/sw_gate_arch.glb',
  bValleyBr:   './assets/blender/valley_bridge.glb',
  bCanalBr:    './assets/blender/canal_bridge.glb',
  bRiverBr:    './assets/blender/river_bridge.glb',
  bLighthouse: './assets/blender/westfall_lighthouse.glb',
  bGryphon:    './assets/blender/gryphon.glb',
  bIronforge:  './assets/blender/ironforge_gate.glb',
  bDam:        './assets/blender/stonewrought_dam.glb',
  bGalleon:    './assets/blender/alliance_galleon.glb',
  bCaravan:    './assets/blender/covered_caravan.glb',
  bQuestBang:  './assets/blender/quest_bang.glb',
  bQuestQuery: './assets/blender/quest_query.glb',
  bGolem:      './assets/blender/harvest_golem.glb',

  // Custom Blender 4.0.2 Realistic WoW Trees & Alpha-Cutout Botanical Flora!
  wOakA:       './assets/blender/trees/wow_oak_a.glb',
  wOakB:       './assets/blender/trees/wow_oak_b.glb',
  wAutumnOak:  './assets/blender/trees/wow_autumn_oak.glb',
  wOrchard:    './assets/blender/trees/wow_orchard_tree.glb',
  wCherry:     './assets/blender/trees/wow_cherry_tree.glb',
  wPine:       './assets/blender/trees/wow_pine.glb',
  wSnowPine:   './assets/blender/trees/wow_snow_pine.glb',
  fBerry:      './assets/blender/flora/wow_berry_bush.glb',
  fFlower:     './assets/blender/flora/wow_flower_bush.glb',
  fFern:       './assets/blender/flora/wow_fern.glb',
  fLog:        './assets/blender/flora/wow_fallen_log.glb',
  fSign:       './assets/blender/flora/wow_signpost.glb',

  // Custom Blender 4.0.2 Professions, Crafting Stations, Critters, Duels & Camps!
  pPeacebloom: './assets/blender/life/herb_peacebloom.glb',
  pSilverleaf: './assets/blender/life/herb_silverleaf.glb',
  pCopperOre:  './assets/blender/life/ore_copper.glb',
  pAnvil:      './assets/blender/life/anvil.glb',
  pAlchemy:    './assets/blender/life/alchemy_table.glb',
  pRod:        './assets/blender/life/fishing_rod.glb',
  pDuelFlag:   './assets/blender/life/duel_flag.glb',
  pRabbit:     './assets/blender/life/rabbit.glb',
  pTent:       './assets/blender/life/tent_alliance.glb',

  // Curated CC0 Quaternius Village Buildings, Farms, Docks & Market Props
  qWatchRoof:  './assets/quaternius/city/WatchTowerWRoof.glb',
  qWatchRTS:   './assets/quaternius/city/WatchTower_SecondAge_Level3.glb',
  qHouseA:     './assets/quaternius/village/House_1.glb',
  qHouseB:     './assets/quaternius/village/House_2.glb',
  qHouseC:     './assets/quaternius/village/House_3.glb',
  qHouseD:     './assets/quaternius/village/House_4.glb',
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
  tBushSnow:   './assets/quaternius/nature/Bush_Snow_1.glb',
  qCorn:       './assets/quaternius/nature/Corn_1.glb',
  tRock1:      './assets/quaternius/nature/Rock_1.glb',
  tRock2:      './assets/quaternius/nature/Rock_2.glb',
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

function createLampGlowTex() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, 'rgba(255, 244, 196, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 192, 86, 0.72)');
  g.addColorStop(0.62, 'rgba(255, 138, 38, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildEasternKingdomsWorld(scene, MODELS) {
  // Spatial Chunk Buckets (10x10 grid across 720m!) for crisp Frustum + Distance Culling
  const CHUNK_N = 10;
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

  // Streetlamp Glow Halo + Warm Cobblestone Light Pool Materials (1 GPU InstancedMesh each!)
  const lampGlowTex = createLampGlowTex();
  const glowStarMat = new THREE.MeshBasicMaterial({
    map: lampGlowTex,
    color: 0xffd27a,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: lampGlowTex,
    color: 0xffa942,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const INSTANCED_BATCH_KEYS = new Set([
    'swWall','swTower','swBlue','swPurple','swOrange','swOchre','swLamp',
    'wOakA','wOakB','wPine','wAutumnOak','wOrchard','wSnowPine','wCherry','tDead',
  ]);
  const instBatches = {};
  const addBatch = (k, x, y, z, rot, sc) => {
    if (!instBatches[k]) instBatches[k] = [];
    instBatches[k].push({ x, y, z, rot, sc });
  };

  const lightSources = [];
  const lampHaloPts = [];
  const lampPoolPts = [];

  function placeLamp(x, z, rotY = 0, yOverride = null) {
    if (!MODELS.swLamp) return;
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);
    addBatch('swLamp', x, y, z, rotY, 1.0);

    // Warm radial lantern halo right around the glass bulb + warm light pool on pavement below!
    const lx = x + Math.cos(rotY) * 0.78;
    const lz = z - Math.sin(rotY) * 0.78;
    const ly = y + 3.85;
    lampHaloPts.push({ x: lx, y: ly, z: lz, sc: 2.5 });
    lampPoolPts.push({ x: lx, y: y + 0.08, z: lz, sc: 7.4 });
    lightSources.push({ x: lx, y: ly, z: lz, color: 0xffb347, baseInt: 7.2, isFire: false });
  }

  function place(key, x, z, scale = 1, rotY = 0, blockR = 0, yOverride = null, isClutter = false) {
    const tpl = MODELS[key];
    if (!tpl) return null;
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);

    if (INSTANCED_BATCH_KEYS.has(key)) {
      addBatch(key, x, y, z, rotY, scale);
    } else {
      const m = tpl.clone();
      m.position.set(x, y, z);
      m.scale.setScalar(scale);
      m.rotation.y = rotY;
      getChunk(x, z, isClutter).add(m);
    }

    if (key === 'qBonfire') {
      lampHaloPts.push({ x, y: y + 1.4, z, sc: 3.4 });
      lampPoolPts.push({ x, y: y + 0.09, z, sc: 8.6 });
      lightSources.push({ x, y: y + 1.8, z, color: 0xff7b29, baseInt: 9.5, isFire: true });
    }

    if (OBB_BUILDING_KEYS.has(key)) {
      const tight = (key === 'bIronforge' || key === 'bDam') ? 0.72
                  : (key === 'bCathedral' || key === 'bKeep') ? 0.88
                  : (key === 'swFountain') ? 0.88 : 0.84;
      registerBuildingOBB(tpl, x, z, scale, rotY, tight);
    } else if (blockR > 0) {
      blockCircle(x, z, blockR);
    }
    return null;
  }

  // Rich Village House Dressing Helper (Custom Alpha-Cutout Berry/Flower Bushes, Crates, Cherry/Apple Trees, Lamps!)
  let dSeed = 5150;
  const dr = () => { dSeed = (dSeed * 16807) % 2147483647; return (dSeed - 1) / 2147483646; };

  function dressHouse(x, z, biome = 'elwynn', style = 'cottage') {
    const props = ['qCrate', 'qBarrel', 'qBags', 'qPkg'];
    for (let i = 0; i < 3; i++) {
      const a = dr() * Math.PI * 2;
      const dist = 3.8 + dr() * 2.4;
      const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
      if (getRoadFactor(px, pz) > 0.25 || getWaterMask(px, pz) > 0.1) continue;
      place(props[(i + Math.floor(dr() * 4)) % props.length], px, pz, 2.0 + dr() * 0.45, dr() * 6.28, 0, null, true);
    }
    for (let i = 0; i < 3; i++) {
      const a = dr() * Math.PI * 2;
      const dist = 4.2 + dr() * 2.8;
      const px = x + Math.cos(a) * dist, pz = z + Math.sin(a) * dist;
      if (getRoadFactor(px, pz) > 0.20 || getWaterMask(px, pz) > 0.1) continue;
      const bk = biome === 'snow' ? 'tBushSnow' : (i % 2 === 0 ? 'fBerry' : 'fFlower');
      place(bk, px, pz, biome === 'snow' ? 1.8 : (1.15 + dr() * 0.45), dr() * 6.28, 0, null, true);
    }
    if (style === 'farm' || style === 'village') {
      const a1 = dr() * Math.PI * 2;
      const fx = x + Math.cos(a1) * 7.4, fz = z + Math.sin(a1) * 7.4;
      if (getRoadFactor(fx, fz) < 0.18 && getWaterMask(fx, fz) < 0.1) {
        if (biome !== 'snow') place(dr() > 0.45 ? 'wOrchard' : 'wCherry', fx, fz, 0.85 + dr() * 0.22, dr() * 6.28, 1.1, null, false);
        else place('wSnowPine', fx, fz, 0.88 + dr() * 0.25, dr() * 6.28, 1.1, null, false);
      }
      const a2 = a1 + 2.1;
      place('qFence', x + Math.cos(a2) * 5.6, z + Math.sin(a2) * 5.6, 2.3, a2 + Math.PI * 0.5, 0, null, true);
      place('qHay', x + Math.cos(a2 + 0.5) * 5.4, z + Math.sin(a2 + 0.5) * 5.4, 2.2, dr() * 6.28, 0, null, true);
    }
    if (style === 'inn') {
      place('qBench', x + 5.2, z + 3.6, 2.2, 0.3, 0, null, true);
      place('qCauldron', x - 5.2, z + 3.0, 2.4, 0, 0, null, true);
      placeLamp(x + 5.8, z + 5.8, 0);
      placeLamp(x - 5.8, z + 5.8, Math.PI);
    }
    // Tight base-skirt rocks/foliage so cottages nestle organically into sloped ground
    for (let i = 0; i < 2; i++) {
      const a = dr() * Math.PI * 2;
      const sx = x + Math.cos(a) * (3.1 + dr() * 1.4), sz = z + Math.sin(a) * (3.1 + dr() * 1.4);
      if (getRoadFactor(sx, sz) > 0.22 || getWaterMask(sx, sz) > 0.1) continue;
      place(i === 0 ? 'tRock1' : (biome === 'snow' ? 'tBushSnow' : 'fFern'), sx, sz, i === 0 ? (0.85 + dr() * 0.45) : (0.95 + dr() * 0.35), dr() * 6.28, 0, null, true);
    }
  }

  // =========================================================================
  // 1. BRIDGES & MONUMENTAL 6-DISTRICT STORMWIND WALLS (148m x 134m!)
  // =========================================================================
  for (const br of BRIDGES) {
    if (br.type === 'valley') place('bValleyBr', br.x, br.z, 1.12, Math.PI, 0, br.y);
    else if (br.type === 'canal') place('bCanalBr', br.x, br.z, 1.08, br.rotY, 0, br.y);
    else place('bRiverBr', br.x, br.z, 1.10, br.rotY, 0, br.y);
  }

  const swY = 2.4;
  const W_STEP = 8.0;
  // South Fortified Limestone Wall (z = +114) with Grand Lion Gate Gap at x = -90 (-99..-81)
  for (let wx = -178; wx <= -38; wx += W_STEP) {
    if (wx > -100 && wx < -80) continue;
    place('swWall', wx, 114, 1.0, 0, 0, swY);
  }
  blockBox(-141, 114, 41, 2.0);
  blockBox(-57, 114, 23, 2.0);

  // North Fortified Limestone Wall (z = -20)
  for (let wx = -178; wx <= -38; wx += W_STEP) place('swWall', wx, -20, 1.0, Math.PI, 0, swY);
  blockBox(-108, -20, 74, 2.0);

  // West Wall (x = -182) with Harbor Gate Gap around z = +46 (39..53)
  for (let wz = -16; wz <= 110; wz += W_STEP) {
    if (wz > 38 && wz < 54) continue;
    place('swWall', -182, wz, 1.0, -Math.PI / 2, 0, swY);
  }
  blockBox(-182, 9, 2.0, 30);
  blockBox(-182, 84, 2.0, 30);

  // East Wall (x = -34) with Mountain Pass Gate Gap around z = +20 (13..27)
  for (let wz = -16; wz <= 110; wz += W_STEP) {
    if (wz > 12 && wz < 28) continue;
    place('swWall', -34, wz, 1.0, Math.PI / 2, 0, swY);
  }
  blockBox(-34, -4, 2.0, 16);
  blockBox(-34, 71, 2.0, 43);

  // 16 Monumental Limestone Bastion Towers with Iconic Royal Blue Spires!
  for (const [tx, tz, sc] of [
    [-182, 114, 1.15], [-34, 114, 1.15], [-182, -20, 1.15], [-34, -20, 1.15],
    [-156, 114, 1.0],  [-124, 114, 1.0], [-62, 114, 1.0],
    [-146, -20, 1.0],  [-108, -20, 1.05],[-70, -20, 1.0],
    [-182, 36, 1.05],  [-182, 56, 1.05], [-182, 84, 0.95],
    [-34,  10, 1.05],  [-34,  30, 1.05], [-34,  74, 0.95],
  ]) place('swTower', tx, tz, sc, 0, 0, swY);

  // =========================================================================
  // 2. MONUMENTAL 6-DISTRICT STORMWIND CITY (ZERO BLANK SLABS!)
  // =========================================================================
  // Grand Lion Gate, Cathedral of Light, Stormwind Keep & 2 Marble Lion Fountains!
  place('bGate',      -90, 114, 1.25, Math.PI, 0, swY);
  place('bCathedral',-108,  -3, 1.42, Math.PI, 0, swY);
  place('bKeep',      -52,   2, 1.32, Math.PI, 0, swY);
  place('swFountain', -90,  96, 0.95, 0,       0, swY); // Trade District Central Lion Fountain!
  place('swFountain',-108,  36, 1.12, 0,       0, swY); // Cathedral Square Grand Marble Fountain!

  const swBuildings = [
    // --- DISTRICT 1: TRADE DISTRICT (Royal Blue 3-Story Rowhouses, Bank, Auction, Market Stalls!) ---
    ['swBlue',  -122, 108, 1.05, Math.PI], ['swBlue',  -114, 108, 1.02, Math.PI], ['swBlue', -105, 108, 1.04, Math.PI],
    ['swBlue',   -75, 108, 1.05, Math.PI], ['swBlue',  -122,  83, 1.04, 0],       ['swBlue', -114,  83, 1.02, 0],
    ['swBlue',  -100,  83, 1.00, 0],       ['swBlue',   -76,  83, 1.05, 0],
    ['swBlue',  -123,  96, 1.00, Math.PI/2],['swBlue',  -74,  96, 1.00, -Math.PI/2],
    ['qStall1',  -98, 103, 2.3,  Math.PI], ['qStall2',  -82, 103, 2.3,  Math.PI],
    ['qStall1',  -98,  89, 2.3,  0],       ['qStall2',  -82,  89, 2.3,  0],
    ['bCaravan', -81, 106, 1.08, 0.25],    ['qBellTower',-74, 105, 2.2, 0],

    // --- DISTRICT 2: MAGE QUARTER (Arcane Purple Spire Townhouses & Towers!) ---
    ['swPurple',-174, 108, 1.05, Math.PI], ['swPurple',-165, 108, 1.02, Math.PI], ['swPurple',-147, 108, 1.04, Math.PI],
    ['swPurple',-139, 108, 1.00, Math.PI], ['swPurple',-174,  83, 1.05, 0],       ['swPurple',-165,  83, 1.02, 0],
    ['swPurple',-147,  83, 1.04, 0],       ['swPurple',-139,  83, 1.00, 0],
    ['swPurple',-174,  96, 1.02, Math.PI/2],['swTower', -156,  96, 0.72, 0],
    ['qStall1', -149,  92, 2.2,  0.4],     ['qStall2', -163,  92, 2.2, -0.4],

    // --- DISTRICT 3: THE PARK (Lush Emerald Garden, Cherry Trees, Rose Hedges, Gazebo!) ---
    ['qGazebo', -156,  46, 2.1,  0],
    ['wCherry', -170,  60, 1.12, 0.4],     ['wCherry', -142,  60, 1.08, 1.6],
    ['wCherry', -170,  32, 1.10, 2.5],     ['wCherry', -142,  32, 1.12, 0.9],
    ['wOrchard',-168,  46, 0.92, 1.1],     ['wOrchard',-144,  46, 0.92, 2.2],
    ['wOakA',   -164,  20, 0.88, 0.6],     ['wOakB',   -148,  20, 0.88, 1.9],
    ['swBlue',  -174,  10, 0.98, 0],       ['swBlue',  -164,  10, 0.98, 0],       ['swBlue', -146, 10, 0.98, 0],

    // --- DISTRICT 4: CATHEDRAL SQUARE (Royal Blue Rowhouses, Cherry Trees, Benches & Sunburst Plaza!) ---
    ['swBlue',  -124,  64, 1.05, Math.PI], ['swBlue',  -116,  64, 1.02, Math.PI], ['swBlue',  -98,  64, 1.02, Math.PI],
    ['swBlue',   -76,  64, 1.05, Math.PI], ['swBlue',  -124,  54, 1.02, Math.PI/2],['swBlue', -124, 36, 1.05, Math.PI/2],
    ['swBlue',  -124,  26, 1.02, Math.PI/2],['swBlue', -124,  12, 1.04, Math.PI/2],
    ['swBlue',   -76,  54, 1.02,-Math.PI/2],['swBlue',  -76,  36, 1.05,-Math.PI/2],
    ['swBlue',   -76,  26, 1.02,-Math.PI/2],['swBlue',  -76,  12, 1.04,-Math.PI/2],
    ['wCherry', -118,  44, 0.96, 0.5],     ['wCherry',  -98,  44, 0.96, 1.9],
    ['wCherry', -118,  28, 0.96, 2.7],     ['wCherry',  -98,  28, 0.96, 0.8],
    ['wOrchard', -96,  12, 0.90, 1.2],     ['wOrchard',-120,  12, 0.90, 2.4],

    // --- DISTRICT 5: DWARVEN DISTRICT (Terracotta-Orange Stone Rowhouses & Forge Plaza!) ---
    ['swOrange', -60,  64, 1.04, Math.PI], ['swOrange', -42,  64, 1.04, Math.PI],
    ['swOrange', -40,  54, 1.05,-Math.PI/2],['swOrange',-40,  36, 1.06,-Math.PI/2],
    ['swOrange', -60,  54, 1.02, Math.PI/2],['swOrange',-60,  36, 1.04, Math.PI/2],
    ['swOrange', -40,   4, 1.02,-Math.PI/2],['qBonfire',-50,  36, 3.2, 0],
    ['qForge',   -58,  26, 2.1,  Math.PI/2],['bCaravan',-48,  56, 1.05, 0.2],

    // --- DISTRICT 6: OLD TOWN (Warm Ochre Townhouses, SI:7 Barracks & Training Grounds!) ---
    ['swOchre',  -60, 108, 1.04, Math.PI], ['swOchre',  -42, 108, 1.04, Math.PI],
    ['swOchre',  -60,  83, 1.02, 0],       ['swOchre',  -42,  83, 1.04, 0],
    ['qBarracks',-42,  96, 4.4, -Math.PI/2],['qArchery',-58,  96, 4.2,  Math.PI/2],
    ['qDummy',   -50,  90, 2.2,  0.4],     ['qTarget',  -50, 102, 2.2, -0.5],
  ];
  for (const [k, x, z, sc, r] of swBuildings) place(k, x, z, sc, r, 0, swY);

  // Stormwind Flower Beds, Benches, Barrels, Crates & Royal Banners!
  for (const [k, x, z, sc, r] of [
    ['fFlower',-101,36,1.3,0], ['fFlower',-115,36,1.3,1], ['fFlower',-108,43,1.3,2], ['fFlower',-108,29,1.3,3],
    ['fFlower',-162,52,1.5,0], ['fFlower',-150,52,1.5,1], ['fFlower',-162,40,1.5,2], ['fFlower',-150,40,1.5,3],
    ['fBerry', -172,46,1.4,0], ['fBerry', -140,46,1.4,2], ['fFlower',-96,96,1.2,0],  ['fFlower',-84,96,1.2,1],
    ['qBench', -114,42,2.2,0.7],['qBench',-102,42,2.2,-0.7],['qBench',-156,54,2.2,0],['qBench',-156,38,2.2,Math.PI],
    ['qCart',   -86,102,2.2,0.5],['qCrate',-46,42,2.2,0.2],['qBarrel',-45,40,2.2,0],['qBags',-96,102,2.2,0.6],
    ['qBanner', -96,118,2.8,0], ['qBanner',-84,118,2.8,0], ['qBanner',-32,16,2.6,Math.PI/2],['qBanner',-32,24,2.6,Math.PI/2],
    ['qBanner',-115, 13,2.7,0], ['qBanner',-101,13,2.7,0], ['qBanner',-59, 14,2.7,0], ['qBanner',-45, 14,2.7,0],
  ]) place(k, x, z, sc, r, 0, swY, true);

  // 50 Ornate Glowing Stormwind Streetlamps lining EVERY Boulevard, Canal Bridge, Plaza, Cathedral & Keep!
  for (const [lx, lz, lr] of [
    // Trade District & Lion Fountain Plaza
    [-95,109,0], [-85,109,Math.PI], [-95,99,0], [-85,99,Math.PI], [-95,88,0], [-85,88,Math.PI],
    [-112,99,0], [-112,91,0], [-126,96,Math.PI/2], [-72,96,-Math.PI/2],
    // Canal Bridge Lamps!
    [-94,74,0], [-86,74,Math.PI], [-112,74,0], [-152,74,0], [-54,74,0],
    [-132,50,Math.PI/2], [-66,50,-Math.PI/2],
    // Cathedral Square, Cathedral Steps & Stormwind Keep Forecourt!
    [-114,48,0], [-102,48,Math.PI], [-116,36,0], [-100,36,Math.PI], [-114,24,0], [-102,24,Math.PI],
    [-116,14,0], [-100,14,Math.PI], [-58,15,0],  [-46,15,Math.PI],
    [-90,48,0],  [-90,24,0], [-82,18,0], [-66,18,0],
    // The Park & Mage Quarter
    [-162,46,0], [-150,46,Math.PI], [-156,60,0], [-156,32,Math.PI],
    [-162,96,0], [-150,96,Math.PI], [-156,104,0], [-156,88,Math.PI],
    // Dwarven District & Old Town
    [-54,46,0],  [-46,46,Math.PI],  [-54,28,0],  [-46,28,Math.PI],
    [-54,96,0],  [-46,96,Math.PI],
    // Valley of Heroes Bridge Lamps!
    [-95,121,0], [-85,121,Math.PI], [-95,131,0], [-85,131,Math.PI],
  ]) placeLamp(lx, lz, lr, lz <= 114 ? swY : null);

  // STORMWIND HARBOR (West Coast: -216, +46) — Port + Alliance Galleon + Harbor Lamps!
  place('qPort', -216, 46, 5.6, Math.PI * 0.5, 4.8, 0.25);
  place('bGalleon', -246, 42, 1.55, 0.32, 0, WATER_Y - 0.15);
  place('bCaravan', -198, 54, 1.12, 0.5, 0);
  place('qCrate', -208, 40, 2.4, 0.3, 0, null, true);
  place('qBarrel', -206, 38, 2.4, 0, 0, null, true);
  placeLamp(-192, 42, 0); placeLamp(-192, 50, Math.PI); placeLamp(-210, 42, 0);

  // =========================================================================
  // 3. ELWYNN FOREST LANDMARKS + ROADSIDE SIGNPOSTS & LAMPS
  // =========================================================================
  const elwynnHubs = [
    // Goldshire (-10, 192)
    ['qForge',    6, 186, 2.2, -1.1, 0, 'village'],
    ['qStable', -26, 198, 2.2,  0.6, 0, 'farm'],
    ['qHouseA',   4, 204, 2.2, -0.8, 0, 'village'],
    ['qHouseC', -24, 180, 2.2,  0.4, 0, 'farm'],
    ['qGazebo',  -2, 196, 1.9,  0.2, 0, null],
    ['qWell',   -16, 192, 2.5,  0,   1.8, null],
    ['bCaravan', -2, 178, 1.15,-0.45, 0, null],
    ['qFarmDirt',14, 204, 4.4,  0.2, 0, null],
    ['qWheat',   16, 178, 5.8,  0.3, 0, null],
    ['wOrchard', -20,172, 0.96, 0.5, 1.1, null],
    ['wCherry',   12,212, 0.98, 1.8, 1.1, null],
    ['aHorse',  -22, 204, 0.32, 0.8, 0, null],
    ['aHorseW', -18, 206, 0.32, 0.2, 0, null],
    ['aCow',     20, 194, 0.34, 1.1, 0, null],

    // Northshire Abbey Valley (66, 98)
    ['qTemple',   66,  90, 5.2, 0, 0, 'village'],
    ['qBellTower',76,  92, 2.4, -0.3, 0, null],
    ['qHouseB',   54, 100, 2.2,  0.7, 0, 'farm'],
    ['qHouseD',   78, 106, 2.2, -0.9, 0, 'farm'],
    ['qWheat',    82, 118, 6.2,  0.2, 0, null],
    ['qCorn',     72, 116, 2.4,  0.4, 0, null],
    ['qFarmDirt', 58, 114, 4.4,  0.1, 0, null],
    ['wCherry',   56,  88, 0.98, 0.8, 1.1, null],
    ['wOrchard',  76,  82, 0.94, 2.1, 1.1, null],
    ['bCaravan',  60, 108, 1.08, 0.7, 0, null],

    // Crystal Lake Dock (48, 192)
    ['qDock',     46, 192, 3.4, 0.4, 0, null, 0.05],
    // Fargodeep Mine (-10, 264)
    ['qMine',    -10, 268, 4.8, Math.PI, 0, 'village'],
    ['qCart',     -2, 260, 2.2, -0.5, 0, null],
    // Tower of Azora (118, 214)
    ['swTower',  118, 222, 0.88, 0.2, 0, null],
    ['qHouseA',  108, 226, 2.1,  0.8, 0, 'village'],
    // Stone Cairn Lake Central Island Ruins (184, 124)
    ['qWatchRoof',184,124, 2.6,  0.5, 0, null],
    ['wOakA',    188, 126, 1.05, 0.4, 1.1, null],
    // Eastvale Logging Camp (236, 186)
    ['qSawmill', 240, 182, 2.4, -0.7, 0, 'village'],
    ['qHouseB',  228, 196, 2.2,  0.5, 0, 'farm'],
    ['qHouseC',  244, 196, 2.2, -1.1, 0, 'village'],
    ['bCaravan', 220, 178, 1.12, 0.3, 0, null],
    ['aHorse',   224, 194, 0.32,-0.6, 0, null],
    ['aCow',     234, 206, 0.34, 0.4, 0, null],
    // Westbrook Garrison (-78, 206)
    ['qWatchRTS',-78, 196, 4.6,  0.4, 0, null],
    ['qBarracks',-74, 216, 4.2, -0.6, 0, 'village'],
    ['qDummy',   -84, 212, 2.2,  0.6, 0, null],
    ['qTarget',  -84, 202, 2.2, -0.4, 0, null],
    ['qBonfire', -78, 210, 3.2,  0,   1.0, null],
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of elwynnHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }
  for (const [lx, lz] of [[-16,188],[-4,188],[-44,166],[-72,148],[34,208],[-58,202],[64,104],[232,188]]) {
    placeLamp(lx, lz, 0);
  }
  // Iconic WoW Wooden Crossroad Signposts!
  for (const [sx, sz, sr] of [[-32,178,0.4],[-14,196,-0.5],[-94,202,1.2],[-22,-48,0.2],[28,-108,-0.4],[-122,-258,0.7]]) {
    place('fSign', sx, sz, 1.15, sr, 0, null, true);
  }

  // =========================================================================
  // 4. WESTFALL LANDMARKS
  // =========================================================================
  const westfallHubs = [
    ['qMill',   -144, 160, 2.5,  0.4, 0, 'farm'],
    ['qHouseB', -132, 168, 2.2, -0.7, 0, 'farm'],
    ['qWheat',  -156, 174, 7.2,  0.2, 0, null],
    ['qWheat',  -134, 152, 6.8, -0.1, 0, null],
    ['qFarmDirt',-146,180, 4.8,  0.1, 0, null],
    ['qCorn',   -138, 178, 2.5,  0.5, 0, null],
    ['aCow',    -148, 170, 0.34, 0.7, 0, null],
    ['bCaravan',-130, 178, 1.15, 0.6, 0, null],

    ['qMill',   -160, 202, 2.5, -0.3, 0, 'farm'],
    ['qHouseD', -144, 212, 2.2,  0.6, 0, 'farm'],
    ['qWheat',  -174, 214, 7.4,  0.1, 0, null],
    ['qWheat',  -168, 192, 6.8, -0.2, 0, null],
    ['qCorn',   -156, 218, 2.5, -0.3, 0, null],
    ['qFarmDirt',-148,198, 4.8,  0.3, 0, null],
    ['aCow',    -164, 208, 0.34, 1.2, 0, null],

    ['qMine',   -208, 154, 4.8,  0.3, 0, 'village'],
    ['qMine',   -236, 224, 4.8,  1.4, 0, 'village'],
    ['qWheat',  -202, 246, 7.0,  0.4, 0, null],

    ['qWatchRTS',-164,248, 5.4,  0.3, 0, null],
    ['qWatchRoof',-174,254,2.7,  0.6, 0, 'village'],
    ['qHouseA', -172, 240, 2.2,  0.8, 0, 'farm'],
    ['bCaravan',-156, 258, 1.15,-0.5, 0, null],
    ['qDummy',  -158, 244, 2.2,  0.4, 0, null],
    ['qBonfire',-157, 254, 3.4,  0,   1.2, null],

    ['qMine',   -214, 294, 5.0,  0.5, 0, null],
    ['qHouseC', -194, 282, 2.2, -0.9, 0, 'village'],
    ['qHouseD', -204, 278, 2.2,  0.2, 0, 'village'],
    ['qHouseA', -194, 296, 2.2, -1.4, 0, 'village'],
    ['bLighthouse',-252,304,1.45,0,   0, null],
  ];
  for (const [k, x, z, sc, r, br, dress] of westfallHubs) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'westfall', dress);
  }
  for (const [lx, lz] of [[-160,242],[-152,250],[-140,174],[-198,288]]) placeLamp(lx, lz, 0);

  // =========================================================================
  // 5. DUN MOROGH & IRONFORGE (SNOWY ALPINE PEAKS, GREAT GATE & KHARANOS!)
  // =========================================================================
  place('bIronforge', -28, -206, 1.45, Math.PI, 0, getTerrainHeight(-28, -206));
  const ironforgeHubs = [
    ['qWatchRTS', -48, -186, 5.0,  0.3, 0, null],
    ['qWatchRTS',  -8, -186, 5.0, -0.3, 0, null],
    ['qForge',    -46, -172, 2.3,  0.8, 0, 'village'],
    ['qBarracks',  -6, -168, 4.4, -0.9, 0, 'village'],
    ['swOrange',  -52, -160, 0.96, 0.5, 0, 'village'],
    ['bCaravan',  -16, -164, 1.15, 0.4, 0, null],
    ['qBonfire',  -38, -180, 3.4,  0,   1.2, null],
    ['qBonfire',  -18, -180, 3.4,  0,   1.2, null],
    ['qDummy',    -14, -172, 2.2,  0.3, 0, null],
    ['qBanner',   -37, -190, 3.0,  0,   0, null],
    ['qBanner',   -19, -190, 3.0,  0,   0, null],

    // Kharanos Snowy Village (-28, -112)
    ['qForge',    -12, -112, 2.2, -0.9, 0, 'village'],
    ['swOrange',  -44, -104, 0.96, 0.7, 0, 'village'],
    ['qHouseC',   -42, -122, 2.2,  0.3, 0, 'village'],
    ['qHouseD',   -14, -124, 2.2, -0.6, 0, 'village'],
    ['bCaravan',  -20,  -98, 1.12,-0.3, 0, null],
    ['qBonfire',  -28, -106, 3.4,  0,   1.2, null],
    ['aHorseW',   -36,  -98, 0.32, 0.6, 0, null],

    // Anvilmar Dwarven Outpost (-112, -74)
    ['qHouseB',  -112,  -68, 2.2,  0.4, 0, 'village'],
    ['qHouseD',  -122,  -78, 2.2,  0.9, 0, 'village'],
    ['qWatchRoof',-104, -82, 2.6, -0.4, 0, null],
    ['qBonfire', -112,  -76, 3.2,  0,   1.1, null],
  ];
  for (const [k, x, z, sc, r, br, dress] of ironforgeHubs) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'snow', dress);
  }
  for (const [lx, lz] of [[-34,-136],[-22,-136],[-34,-162],[-22,-162],[-34,-94],[-22,-94],[-34,-184],[-22,-184]]) {
    placeLamp(lx, lz, lx < -28 ? 0 : Math.PI);
  }

  // =========================================================================
  // 6. LOCH MODAN — THELSAMAR & STONEWROUGHT DAM!
  // =========================================================================
  place('bDam', 192, -198, 1.45, Math.PI, 0, getTerrainHeight(192, -198) - 4.5);
  const lochHubs = [
    ['qForge',    134, -112, 2.2,  0.5, 0, 'village'],
    ['swOrange',  158,  -96, 0.96,-0.7, 0, 'farm'],
    ['qHouseB',   158, -114, 2.2, -0.4, 0, 'village'],
    ['qHouseC',   134,  -90, 2.2,  0.8, 0, 'farm'],
    ['qWatchRoof',172, -104, 2.6, -0.2, 0, null],
    ['qDock',     182, -120, 3.4, -0.4, 0, null, 0.05],
    ['bCaravan',  142,  -88, 1.12, 0.2, 0, null],
    ['qWheat',    124,  -96, 5.8,  0.3, 0, null],
    ['wCherry',   140, -122, 0.95, 0.4, 1.1, null],
    ['aCow',      126, -108, 0.34, 0.5, 0, null],
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of lochHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }
  for (const [lx, lz] of [[142,-98],[152,-108],[188,-188]]) placeLamp(lx, lz, 0);

  // =========================================================================
  // 7. WETLANDS — MENETHIL HARBOR, WHELGAR'S & GREENWARDEN!
  // =========================================================================
  const wetlandsHubs = [
    ['qPort',    -206, -264, 5.6, Math.PI * 0.5, 4.8, null, 0.25],
    ['bGalleon', -236, -268, 1.55,-0.25, 0, null, WATER_Y - 0.15],
    ['swTower',  -164, -250, 0.95, 0, 0, null],
    ['swTower',  -164, -278, 0.95, 0, 0, null],
    ['swWall',   -164, -258, 0.9,  Math.PI/2, 0, null],
    ['swWall',   -164, -270, 0.9,  Math.PI/2, 0, null],
    ['qForge',   -190, -252, 2.2,  0.6, 0, 'village'],
    ['swOchre',  -190, -278, 0.95, 0.4, 0, 'village'],
    ['swOchre',  -176, -278, 0.95,-0.5, 0, 'village'],
    ['qMarket',  -174, -252, 3.6,  0.2, 0, null],
    ['bCaravan', -154, -262, 1.12, 0.2, 0, null],
    ['qDummy',   -158, -256, 2.2,  0.4, 0, null],

    ['qMine',     -66, -278, 4.8,  0.2, 0, 'village'],
    ['qHouseD',   -54, -264, 2.2, -0.6, 0, 'village'],
    ['qBonfire',  -62, -268, 3.4,  0,   1.1, null],
    ['qWatchRoof', 56, -276, 2.6,  0.3, 0, 'village'],
    ['qHouseB',    66, -264, 2.2, -0.8, 0, 'village'],
    ['qBonfire',   56, -264, 3.2,  0,   1.1, null],
    ['qWatchRTS',  94, -210, 4.6,  0.5, 0, null],
  ];
  for (const [k, x, z, sc, r, br, dress, yO] of wetlandsHubs) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'wetlands', dress);
  }
  for (const [lx, lz] of [[-186,-262],[-172,-262],[-198,-262],[-60,-264],[58,-268]]) placeLamp(lx, lz, 0);

  // =========================================================================
  // 8. FLIGHT MASTER PERCHED GRYPHONS + AMBIENT WILDLIFE
  // =========================================================================
  const perchedGryphons = [];
  for (const fn of Object.values(FLIGHT_NODES)) {
    const fy = getTerrainHeight(fn.x, fn.z);
    placeLamp(fn.x + 2.8, fn.z - 1.8, 0, fy);
    const pg = createGryphonInstance(MODELS, 1.08);
    pg.position.set(fn.x, fy + 0.15, fn.z);
    pg.rotation.y = Math.atan2(-fn.x, -fn.z);
    scene.add(pg);
    perchedGryphons.push(pg);
  }

  for (const [k, dx, dz] of [
    ['aDeer', 66, 158], ['aStag', 32, 232], ['aDeer', 124, 168], ['aFox', 88, 148],
    ['aDeer', -48, 174],['aStag', 178, -42],['aFox', 106, -54],  ['aDeer', 24, -242],
  ]) place(k, dx, dz, 0.34, dx, 0, null, true);

  // =========================================================================
  // 9. HANDCRAFTED DENSE CANOPY FORESTS vs. SUNLIT WILDFLOWER MEADOWS! (820 TREES!)
  // =========================================================================
  const elwynnTrees   = ['wOakA', 'wOakB', 'wOakA', 'wPine', 'wPine', 'wOrchard'];
  const meadowTrees   = ['wCherry', 'wOrchard', 'wOakA'];
  const westfallTrees = ['wAutumnOak', 'wAutumnOak', 'wOakB', 'tDead'];
  const snowTrees     = ['wSnowPine', 'wSnowPine', 'wSnowPine', 'wPine'];
  const marshTrees    = ['wOakB', 'wAutumnOak', 'wPine', 'tDead'];
  const lochTrees     = ['wPine', 'wPine', 'wOakA', 'wAutumnOak'];

  const safeHubs = [
    [-90, 126, 18], [-10, 192, 28], [66, 98, 28], [236, 186, 26],
    [-164, 248, 26], [-142, 168, 22], [-152, 208, 22], [-204, 288, 24], [-252, 304, 16],
    [-28, -190, 32], [-28, -112, 26], [-112, -74, 20], [146, -104, 26], [192, -198, 22],
    [-182, -264, 30], [-64, -268, 20], [56, -270, 18], [-216, 46, 22],
  ];

  let s = 424242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // Handcrafted Stormwind North Foothill Pine & Oak Woodland Belt (z = -25..-64, x = -184..+22)!
  // Eliminates any bare lawn behind Cathedral of Light & Stormwind Keep!
  const northRidgeRocks = [];
  for (let i = 0; i < 160; i++) {
    const tx = -184 + rnd() * 206;
    const tz = -25 - rnd() * 42;
    if (getWaterMask(tx, tz) > 0.08 || getRoadFactor(tx, tz) > 0.08) continue;
    const h = getTerrainHeight(tx, tz);
    if (h < 1.4) continue;
    if (i < 82) {
      const key = (tz < -48 && rnd() < 0.45) ? 'wSnowPine' : (rnd() < 0.62 ? 'wPine' : (rnd() < 0.5 ? 'wOakA' : 'wOakB'));
      place(key, tx, tz, 0.92 + rnd() * 0.55, rnd() * 6.28, 1.15, h - 0.12, false);
    } else if (northRidgeRocks.length < 48) {
      northRidgeRocks.push({ x: tx, y: h - 0.3, z: tz, rot: rnd() * 6.28, sc: 2.2 + rnd() * 2.4 });
    }
  }

  let treesPlaced = 0;
  for (let i = 0; i < 3400 && treesPlaced < 840; i++) {
    const tx = (rnd() - 0.5) * (WORLD_SIZE - 34);
    const tz = (rnd() - 0.5) * (WORLD_SIZE - 34);
    // Exact rectangular Stormwind wall footprint so forests hug right outside the walls!
    if (tx > -186 && tx < -30 && tz > -24 && tz < 118) continue;
    if (getWaterMask(tx, tz) > 0.08) continue;
    if (getRoadFactor(tx, tz) > 0.08) continue;
    const h = getTerrainHeight(tx, tz);
    if (h < 1.15) continue;
    if (safeHubs.some(([hx, hz, hr]) => Math.hypot(tx - hx, tz - hz) < hr)) continue;

    const bw = getBiomeWeights(tx, tz);
    const fl = getFloraZones(tx, tz);

    // Keep Sunlit Wildflower Meadows open & airy (only occasional blossoming Cherry/Orchard accents!)
    if (fl.meadow > 0.52 && bw.snow < 0.3 && rnd() < 0.86) continue;
    if (bw.westfall > 0.5 && rnd() < 0.68) continue;
    if (bw.marsh > 0.5 && rnd() < 0.38) continue;
    // Outside dense forests, slightly sparser so dense forests visibly stand out as lush dark woods!
    if (fl.denseForest < 0.35 && bw.snow < 0.35 && rnd() < 0.42) continue;

    let pool = elwynnTrees;
    if (bw.snow > 0.45) pool = snowTrees;
    else if (bw.marsh > 0.45) pool = marshTrees;
    else if (bw.westfall > 0.45) pool = westfallTrees;
    else if (bw.loch > 0.45) pool = lochTrees;
    else if (fl.meadow > 0.45) pool = meadowTrees;

    const key = pool[Math.floor(rnd() * pool.length)];
    const sc = key === 'tDead' ? (2.8 + rnd() * 1.1) : (0.86 + rnd() * 0.52) * (fl.denseForest > 0.5 ? 1.12 : 1.0);
    place(key, tx, tz, sc, rnd() * Math.PI * 2, 1.15, h - 0.08, false);
    treesPlaced++;
  }

  // Crafting Stations (Dwarven District Anvils, Mage Quarter Alchemy Tables) & Outskirts Hunting Camps!
  const anvils = [[-45, 44, 0.4], [-55, 52, -0.8], [-44, 56, 1.2], [4, 189, 0.2], [-34, -174, 0.5]];
  for (const [ax, az, ar] of anvils) place('pAnvil', ax, az, 1.15, ar, 0.85, null, false);
  const alchTables = [[-160, 92, 0.2], [-152, 102, 1.5], [-164, 100, -0.6]];
  for (const [ax, az, ar] of alchTables) place('pAlchemy', ax, az, 1.1, ar, 1.0, null, false);
  const camps = [
    [130, 145, 0.6], [190, 228, -0.5], [-172, 182, 0.8], [-222, 255, 0.2],
    [-82, -104, 1.1], [95, -138, -0.7], [-88, -242, 0.4], [24, -252, -0.9],
  ];
  for (const [cx, cz, cr] of camps) {
    if (getWaterMask(cx, cz) > 0.1) continue;
    place('pTent', cx, cz, 1.15, cr, 1.4, null, false);
    place('pTent', cx + Math.cos(cr + 1.4) * 4.2, cz + Math.sin(cr + 1.4) * 4.2, 1.05, cr + 1.9, 1.3, null, false);
    place('qBonfire', cx + Math.cos(cr) * 3.0, cz + Math.sin(cr) * 3.0, 2.5, 0, 0.9, null, false);
  }
  // Iconic Duel Arena Flags outside Goldshire & Stormwind Valley of Heroes!
  place('pDuelFlag', -24, 186, 1.0, 0.3, 0.4, null, false);
  place('pDuelFlag', -76, 142, 1.0, -0.4, 0.4, null, false);

  // =========================================================================
  // 10. GPU-INSTANCED ARCHITECTURE, TREES, LAMPS & 3,400+ BOTANICAL PROPS!
  //     Cuts visible scene draw calls by >90% (from ~1,200 down to ~95 draw calls!)
  // =========================================================================
  function buildInstancedBuckets(modelKey, placements, maxDist = 115, gridN = 6, castShadow = false) {
    const tpl = MODELS[modelKey];
    if (!tpl || !placements || !placements.length) return [];
    const meshes = [];
    tpl.updateMatrixWorld(true);
    tpl.traverse((o) => {
      if (o.isMesh && o.geometry) meshes.push({ geo: o.geometry, mat: o.material, localMat: o.matrixWorld.clone() });
    });
    if (!meshes.length) return [];

    const F_SZ = WORLD_SIZE / gridN;
    const buckets = Array.from({ length: gridN * gridN }, () => []);
    for (const p of placements) {
      const cx = Math.max(0, Math.min(gridN - 1, Math.floor((p.x + HALF_WORLD) / F_SZ)));
      const cz = Math.max(0, Math.min(gridN - 1, Math.floor((p.z + HALF_WORLD) / F_SZ)));
      buckets[cz * gridN + cx].push(p);
    }

    const outChunks = [];
    const dummy = new THREE.Object3D();
    const mFinal = new THREE.Matrix4();
    for (let bi = 0; bi < buckets.length; bi++) {
      const list = buckets[bi];
      if (!list.length) continue;
      const cx = bi % gridN, cz = (bi / gridN) | 0;
      const grp = new THREE.Group();
      grp.userData = {
        cx: -HALF_WORLD + (cx + 0.5) * F_SZ,
        cz: -HALF_WORLD + (cz + 0.5) * F_SZ,
        radius: F_SZ * 0.85,
        maxDist,
      };
      const tintArch = modelKey === 'swBlue' || modelKey === 'swPurple' || modelKey === 'swOrange' || modelKey === 'swOchre' || modelKey === 'swWall' || modelKey === 'swTower';
      const tintCol = new THREE.Color();
      for (const part of meshes) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, list.length);
        im.userData.fullCount = list.length;
        im.frustumCulled = false;
        im.castShadow = castShadow;
        im.receiveShadow = true;
        for (let k = 0; k < list.length; k++) {
          const p = list[k];
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0, p.rot, 0);
          dummy.scale.setScalar(p.sc);
          dummy.updateMatrix();
          mFinal.multiplyMatrices(dummy.matrix, part.localMat);
          im.setMatrixAt(k, mFinal);
          if (tintArch) {
            const h = Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453;
            const t = h - Math.floor(h);
            const warm = 0.94 + t * 0.12;
            const cool = 0.94 + (1 - t) * 0.10;
            tintCol.setRGB(warm, 0.96 + (t - 0.5) * 0.08, cool);
            im.setColorAt(k, tintCol);
          }
        }
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        grp.add(im);
      }
      scene.add(grp);
      outChunks.push(grp);
    }
    return outChunks;
  }

  // Flush ALL repeated Stormwind architecture, streetlamps & 900+ biome trees as GPU InstancedMeshes!
  const instArchChunks = [];
  for (const k of ['swWall','swTower','swBlue','swPurple','swOrange','swOchre']) {
    instArchChunks.push(...buildInstancedBuckets(k, instBatches[k], 420, 2, true));
  }
  instArchChunks.push(...buildInstancedBuckets('swLamp', instBatches.swLamp, 210, 4, false));
  for (const k of ['wOakA','wOakB','wPine','wAutumnOak','wOrchard','wSnowPine','wCherry','tDead']) {
    instArchChunks.push(...buildInstancedBuckets(k, instBatches[k], 340, 5, true));
  }

  // 1-Draw-Call Crossed Radial Lantern Halos + 1-Draw-Call Warm Golden Cobblestone Light Pools!
  if (lampHaloPts.length) {
    const p1 = new THREE.PlaneGeometry(1, 1);
    const p2 = new THREE.PlaneGeometry(1, 1); p2.rotateY(Math.PI * 0.5);
    const posA = p1.attributes.position.array, posB = p2.attributes.position.array;
    const uvA = p1.attributes.uv.array, uvB = p2.attributes.uv.array;
    const idxA = p1.index.array, idxB = p2.index.array;
    const starPos = new Float32Array(posA.length + posB.length);
    starPos.set(posA, 0); starPos.set(posB, posA.length);
    const starUv = new Float32Array(uvA.length + uvB.length);
    starUv.set(uvA, 0); starUv.set(uvB, uvA.length);
    const vOff = posA.length / 3;
    const starIdx = [];
    for (let i = 0; i < idxA.length; i++) starIdx.push(idxA[i]);
    for (let i = 0; i < idxB.length; i++) starIdx.push(idxB[i] + vOff);
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('uv', new THREE.BufferAttribute(starUv, 2));
    starGeo.setIndex(starIdx);

    const haloIM = new THREE.InstancedMesh(starGeo, glowStarMat, lampHaloPts.length);
    const poolGeo = new THREE.PlaneGeometry(1, 1); poolGeo.rotateX(-Math.PI * 0.5);
    const poolIM = new THREE.InstancedMesh(poolGeo, groundPoolMat, lampPoolPts.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lampHaloPts.length; i++) {
      const h = lampHaloPts[i];
      dummy.position.set(h.x, h.y, h.z); dummy.rotation.set(0, Math.PI * 0.25, 0); dummy.scale.setScalar(h.sc * 1.15); dummy.updateMatrix();
      haloIM.setMatrixAt(i, dummy.matrix);
    }
    for (let i = 0; i < lampPoolPts.length; i++) {
      const lp = lampPoolPts[i];
      dummy.position.set(lp.x, lp.y, lp.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(lp.sc * 1.15); dummy.updateMatrix();
      poolIM.setMatrixAt(i, dummy.matrix);
    }
    haloIM.instanceMatrix.needsUpdate = true; haloIM.frustumCulled = false; haloIM.renderOrder = 3;
    poolIM.instanceMatrix.needsUpdate = true; poolIM.frustumCulled = false; poolIM.renderOrder = 1;
    scene.add(haloIM);
    scene.add(poolIM);
  }

  const berryPts = [], flowerPts = [], fernPts = [], logPts = [], rockPts = [...northRidgeRocks];
  for (let i = 0; i < 6500; i++) {
    const x = (rnd() - 0.5) * (WORLD_SIZE - 28);
    const z = (rnd() - 0.5) * (WORLD_SIZE - 28);
    if (getWaterMask(x, z) > 0.08 || getRoadFactor(x, z) > 0.14) continue;
    const bw = getBiomeWeights(x, z);
    const park = getStormwindParkMask(x, z);
    if (bw.inSW > 0.05 && park < 0.45) continue;
    if (bw.ironforgePlaza > 0.25) continue;
    const y = getTerrainHeight(x, z);
    if (y < 1.05 || getTerrainSlope(x, z) > 0.55) continue;
    const fl = getFloraZones(x, z);

    if (bw.snow > 0.5) {
      if (rockPts.length < 320 && rnd() < 0.24) rockPts.push({ x, y: y - 0.15, z, rot: rnd() * 6.28, sc: 1.6 + rnd() * 1.8 });
      continue;
    }
    // 1. Sunlit Wildflower Meadows & Stormwind Park -> dense colorful Wildflower Bushes + Red Berry/Cherry Shrubs!
    if ((fl.meadow > 0.35 || park > 0.45) && flowerPts.length < 1050 && rnd() < 0.62) {
      flowerPts.push({ x, y: y - 0.06, z, rot: rnd() * 6.28, sc: 0.95 + rnd() * 0.72 });
    } else if ((fl.berryPatch > 0.35 || fl.meadow > 0.30) && berryPts.length < 800 && rnd() < 0.50) {
      berryPts.push({ x, y: y - 0.06, z, rot: rnd() * 6.28, sc: 1.05 + rnd() * 0.75 });
    } else if (fl.denseForest > 0.30 && fernPts.length < 1000 && rnd() < 0.65) {
      // 2. Dense Canopy Forests -> thick carpets of Woodland Ferns & Mossy Fallen Logs!
      fernPts.push({ x, y: y - 0.05, z, rot: rnd() * 6.28, sc: 0.95 + rnd() * 0.65 });
    } else if (fl.denseForest > 0.45 && logPts.length < 130 && rnd() < 0.16) {
      logPts.push({ x, y: y - 0.04, z, rot: rnd() * 6.28, sc: 0.85 + rnd() * 0.55 });
    } else if (rockPts.length < 320 && rnd() < 0.14) {
      rockPts.push({ x, y: y - 0.15, z, rot: rnd() * 6.28, sc: 1.5 + rnd() * 1.8 });
    }
  }

  const fineFloraChunks = [
    ...buildInstancedBuckets('fBerry',  berryPts,  118, 6, false),
    ...buildInstancedBuckets('fFlower', flowerPts, 118, 6, false),
    ...buildInstancedBuckets('fFern',   fernPts,   105, 6, false),
    ...buildInstancedBuckets('fLog',    logPts,    115, 5, false),
    ...buildInstancedBuckets('tRock1',  rockPts,   165, 5, false),
  ];
  const floraChunks = [...instArchChunks, ...fineFloraChunks];

  function setEcoFloraDensity(isEco) {
    const ratio = isEco ? 0.52 : 1.0;
    for (let i = 0; i < fineFloraChunks.length; i++) {
      const grp = fineFloraChunks[i];
      for (let j = 0; j < grp.children.length; j++) {
        const im = grp.children[j];
        if (im.isInstancedMesh && im.userData.fullCount) {
          im.count = Math.max(1, Math.ceil(im.userData.fullCount * ratio));
        }
      }
    }
  }

  // Zero-Stall Pooled Dynamic PointLights (Fixed 3 warm lights — NEVER toggled .visible so shaders never recompile!)
  const POINT_LIGHT_POOL = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffb347, 0, 34, 1.35);
    pl.position.set(0, -100, 0);
    scene.add(pl);
    POINT_LIGHT_POOL.push(pl);
  }

  function updateStreetLights(camPos, lampGlow, clock, highGfx = true) {
    glowStarMat.opacity   = Math.min(0.98, 0.28 + lampGlow * 0.42);
    groundPoolMat.opacity = Math.min(0.84, Math.max(0.08, (lampGlow - 0.22) * 0.40));
    if (!highGfx || lampGlow < 0.42) {
      for (let i = 0; i < POINT_LIGHT_POOL.length; i++) POINT_LIGHT_POOL[i].intensity = 0;
      return;
    }
    const near = [];
    for (let i = 0; i < lightSources.length; i++) {
      const ls = lightSources[i];
      const d2 = (ls.x - camPos.x) ** 2 + (ls.z - camPos.z) ** 2;
      if (d2 < 64 * 64) near.push({ ls, d2 });
    }
    near.sort((a, b) => a.d2 - b.d2);
    for (let i = 0; i < POINT_LIGHT_POOL.length; i++) {
      const pl = POINT_LIGHT_POOL[i];
      if (i < near.length) {
        const ls = near[i].ls;
        pl.position.set(ls.x, ls.y, ls.z);
        pl.color.setHex(ls.color);
        const flicker = ls.isFire ? (0.88 + 0.12 * Math.sin(clock * 14 + i * 2.1)) : (0.96 + 0.04 * Math.sin(clock * 5 + i));
        pl.intensity = ls.baseInt * lampGlow * flicker;
      } else {
        pl.intensity = 0;
      }
    }
  }

  // Drifting High-Altitude Fluffy Clouds across 720m Eastern Kingdoms
  const clouds = [];
  for (let i = 0; i < 20; i++) {
    const cm = MODELS.cloud.clone();
    cm.position.set((i / 20 - 0.5) * 760, 74 + (i % 4) * 10, (rnd() - 0.5) * 640);
    cm.scale.setScalar(8.5 + (i % 4) * 3.0);
    cm.rotation.y = rnd() * Math.PI * 2;
    scene.add(cm);
    clouds.push({ mesh: cm, speed: 0.8 + (i % 4) * 0.35 });
  }

  return { propChunks, clutterChunks, floraChunks, perchedGryphons, clouds, dressHouse, updateStreetLights, setEcoFloraDensity };
}
