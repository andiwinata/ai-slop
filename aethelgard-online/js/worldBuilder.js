// =========================================================================
// WOW: FOREVER — MONUMENTAL 6-DISTRICT STORMWIND, 720m 5-ZONE WORLD,
// 140+ GLOWING STREETLAMPS & POOLED POINTLIGHTS, 3,500+ INSTANCED FLORA!
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y, SW_CX, SW_CZ, SW_WALL_POLY, SW_STREET_Y, BRIDGES, FLIGHT_NODES,
  IF_CX, IF_CZ, IF_R, IF_FLOOR_Y, ROAD_SEGMENTS,
  getTerrainHeight, getTerrainSlope, getWaterMask, getRoadFactor, getStormwindAvenueFactor,
  getStormwindPolygonSDF, getBiomeWeights, getStormwindParkMask, getFloraZones,
  isNearBridgeOrCanal, blockCircle, blockBox, blockOBB
} from './world.js?v=18';

export const BUILDING_FOOTPRINTS = [];

const OBB_BUILDING_KEYS = new Set([
  'swWall','swBlue','swPurple','swOrange','swOchre','swTower','swFountain',
  'ifWall','ifTower',
  'qHouseA','qHouseB','qHouseC','qHouseD',
  'qRtsH1','qRtsH2','qRtsH3',
  'qInn','qForge','qMarket','qStall1','qStall2',
  'qBarracks','qArchery','qTemple','qMill','qSawmill','qStable','qBellTower','qMine',
  'qTowerSq','qTowerPt','qWatchRoof','qWatchRTS','qGazebo',
  'qWell','qBonfire','qCart','qPort',
  'pAnvil','pAlchemy','pTent',
  'bCathedral','bKeep','bIronforge','bDam','bLighthouse','bCaravan',
]);

export function registerBuildingOBB(tpl, x, z, scale = 1, rotY = 0, tightness = 0.98) {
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
  const hx = Math.max(0.65, b.hx * scale * tightness);
  const hz = Math.max(0.65, b.hz * scale * tightness);
  blockOBB(wx, wz, hx, hz, rotY);
  const isCity = getStormwindPolygonSDF(wx, wz) < 2.0;
  BUILDING_FOOTPRINTS.push({ cx: wx, cz: wz, hx, hz, cos, sin, isCity });
}

export const STATIC_MANIFEST = {
  // Custom Blender 4.0.2 Stormwind District Architecture, Walls, Towers, Railings, Fountain & Glowing Lamp!
  swWall:      './assets/blender/city/sw_wall_stone.glb',
  swTower:     './assets/blender/city/sw_tower_stone.glb',
  ifWall:      './assets/blender/city/if_wall_stone.glb',
  ifTower:     './assets/blender/city/if_tower_stone.glb',
  swRailing:   './assets/blender/city/sw_canal_railing.glb',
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

// Relocated rural landmark arrays — EVERY structure sits cleanly off roads & water!
const ELWYNN_HUBS = [
  // Goldshire (-10, 192) — road runs W-E near z=192..204, N-S to Fargodeep at x=-10..-12
  ['qForge',    10, 184, 2.2, -1.1, 0, 'village'],
  ['qStable',  -30, 214, 2.2,  0.6, 0, 'farm'],
  ['qHouseA',   12, 218, 2.2, -0.8, 0, 'village'],
  ['qHouseC',  -26, 162, 2.2,  0.4, 0, 'farm'],
  ['qGazebo',    4, 174, 1.9,  0.2, 0, null],
  ['qWell',     -2, 206, 2.5,  0,   1.8, null],
  ['bCaravan',  -2, 174, 1.15,-0.45, 0, null],
  ['qFarmDirt', 20, 222, 4.4,  0.2, 0, null],
  ['qWheat',    22, 172, 5.8,  0.3, 0, null],
  ['wOrchard', -22, 152, 0.96, 0.5, 1.1, null],
  ['wCherry',   18, 226, 0.98, 1.8, 1.1, null],
  ['aHorse',   -26, 222, 0.32, 0.8, 0, null],
  ['aHorseW',  -20, 222, 0.32, 0.2, 0, null],
  ['aCow',      26, 190, 0.34, 1.1, 0, null],

  // Northshire Abbey Valley (66, 98) — road ends at (66, 98)
  ['qTemple',   66,  86, 5.2, 0, 0, 'village'],
  ['qBellTower',78,  88, 2.4, -0.3, 0, null],
  ['qHouseB',   50,  96, 2.2,  0.7, 0, 'farm'],
  ['qHouseD',   82, 102, 2.2, -0.9, 0, 'farm'],
  ['qWheat',    86, 118, 6.2,  0.2, 0, null],
  ['qCorn',     74, 118, 2.4,  0.4, 0, null],
  ['qFarmDirt', 58, 116, 4.4,  0.1, 0, null],
  ['wCherry',   54,  82, 0.98, 0.8, 1.1, null],
  ['wOrchard',  78,  76, 0.94, 2.1, 1.1, null],
  ['bCaravan',  78, 108, 1.08, 0.7, 0, null],

  // Crystal Lake Dock (46, 192)
  ['qDock',     46, 192, 3.4, 0.4, 0, null, 0.05],
  // Fargodeep Mine (-10, 264)
  ['qMine',    -10, 274, 4.8, Math.PI, 0, 'village'],
  ['qCart',      0, 262, 2.2, -0.5, 0, null],
  // Tower of Azora (118, 224)
  ['swTower',  118, 226, 0.88, 0.2, 0, null],
  ['qHouseA',  104, 228, 2.1,  0.8, 0, 'village'],
  // Stone Cairn Lake Central Island Ruins (184, 124)
  ['qWatchRoof',184,124, 2.6,  0.5, 0, null],
  ['wOakA',    188, 126, 1.05, 0.4, 1.1, null],
  // Eastvale Logging Camp (236, 186) — road ends near (236, 186)
  ['qSawmill', 244, 178, 2.4, -0.7, 0, 'village'],
  ['qHouseB',  228, 202, 2.2,  0.5, 0, 'farm'],
  ['qHouseC',  248, 200, 2.2, -1.1, 0, 'village'],
  ['bCaravan', 220, 172, 1.12, 0.3, 0, null],
  ['aHorse',   224, 198, 0.32,-0.6, 0, null],
  ['aCow',     234, 212, 0.34, 0.4, 0, null],
  // Westbrook Garrison (-78, 206) — road runs z≈206
  ['qWatchRTS',-78, 192, 4.6,  0.4, 0, null],
  ['qBarracks',-74, 222, 4.2, -0.6, 0, 'village'],
  ['qDummy',   -86, 216, 2.2,  0.6, 0, null],
  ['qTarget',  -86, 196, 2.2, -0.4, 0, null],
  ['qBonfire', -64, 218, 3.2,  0,   1.0, null],
];

const WESTFALL_HUBS = [
  ['qMill',   -144, 156, 2.5,  0.4, 0, 'farm'],
  ['qHouseB', -128, 168, 2.2, -0.7, 0, 'farm'],
  ['qWheat',  -156, 174, 7.2,  0.2, 0, null],
  ['qWheat',  -132, 148, 6.8, -0.1, 0, null],
  ['qFarmDirt',-146,184, 4.8,  0.1, 0, null],
  ['qCorn',   -136, 180, 2.5,  0.5, 0, null],
  ['aCow',    -148, 170, 0.34, 0.7, 0, null],
  ['bCaravan',-126, 180, 1.15, 0.6, 0, null],

  ['qMill',   -164, 200, 2.5, -0.3, 0, 'farm'],
  ['qHouseD', -138, 218, 2.2,  0.6, 0, 'farm'],
  ['qWheat',  -176, 212, 7.4,  0.1, 0, null],
  ['qWheat',  -170, 190, 6.8, -0.2, 0, null],
  ['qCorn',   -156, 224, 2.5, -0.3, 0, null],
  ['qFarmDirt',-148,194, 4.8,  0.3, 0, null],
  ['aCow',    -168, 206, 0.34, 1.2, 0, null],

  ['qMine',   -208, 150, 4.8,  0.3, 0, 'village'],
  ['qMine',   -240, 224, 4.8,  1.4, 0, 'village'],
  ['qWheat',  -202, 246, 7.0,  0.4, 0, null],

  ['qWatchRTS',-176,244, 5.4,  0.3, 0, null],
  ['qWatchRoof',-182,256,2.7,  0.6, 0, 'village'],
  ['qHouseA', -178, 234, 2.2,  0.8, 0, 'farm'],
  ['bCaravan',-152, 260, 1.15,-0.5, 0, null],
  ['qDummy',  -160, 238, 2.2,  0.4, 0, null],
  ['qBonfire',-156, 258, 3.4,  0,   1.2, null],

  ['qMine',   -214, 304, 5.0,  0.5, 0, null],
  ['qHouseC', -188, 262, 2.2, -0.9, 0, 'village'],
  ['qHouseD', -208, 274, 2.2,  0.2, 0, 'village'],
  ['qHouseA', -192, 302, 2.2, -1.4, 0, 'village'],
  ['bLighthouse',-256,312,1.45,0,   0, null],
];

const IRONFORGE_HUBS = [
  // Ironforge South Approach Banners & Outpost (South of Great Gate z = -178)
  ['qWatchRTS', -52, -162, 5.0,  0.3, 0, null],
  ['qWatchRTS',  -4, -162, 5.0, -0.3, 0, null],
  ['qForge',    -56, -148, 2.3,  0.8, 0, 'village'],
  ['qBarracks',  -4, -146, 4.4, -0.9, 0, 'village'],
  ['bCaravan',  -14, -152, 1.15, 0.4, 0, null],
  ['qBonfire',  -38, -168, 3.4,  0,   1.2, null],
  ['qBonfire',  -18, -168, 3.4,  0,   1.2, null],
  ['qDummy',    -12, -158, 2.2,  0.3, 0, null],
  ['qBanner',   -37, -172, 3.0,  0,   0, null],
  ['qBanner',   -19, -172, 3.0,  0,   0, null],

  // Kharanos Snowy Village (-28, -112) — roads N-S at x=-28, E at z=-112, WSW to Anvilmar
  ['qForge',     -8, -124, 2.2, -0.9, 0, 'village'],
  ['swOrange',  -48, -116, 0.96, 0.7, 0, 'village'],
  ['qHouseC',   -46, -128, 2.2,  0.3, 0, 'village'],
  ['qHouseD',   -10, -100, 2.2, -0.6, 0, 'village'],
  ['bCaravan',  -14,  -92, 1.12,-0.3, 0, null],
  ['qBonfire',  -42,  -96, 3.4,  0,   1.2, null],
  ['aHorseW',   -38,  -94, 0.32, 0.6, 0, null],

  // Anvilmar Dwarven Outpost (-112, -74)
  ['qHouseB',  -114,  -62, 2.2,  0.4, 0, 'village'],
  ['qHouseD',  -126,  -78, 2.2,  0.9, 0, 'village'],
  ['qWatchRoof',-104, -92, 2.6, -0.4, 0, null],
  ['qBonfire', -116,  -84, 3.2,  0,   1.1, null],
];

const LOCH_HUBS = [
  ['qForge',    132, -116, 2.2,  0.5, 0, 'village'],
  ['swOrange',  162,  -96, 0.96,-0.7, 0, 'farm'],
  ['qHouseB',   162, -116, 2.2, -0.4, 0, 'village'],
  ['qHouseC',   132,  -88, 2.2,  0.8, 0, 'farm'],
  ['qWatchRoof',160,  -82, 2.6, -0.2, 0, null],
  ['qDock',     182, -120, 3.4, -0.4, 0, null, 0.05],
  ['bCaravan',  142,  -86, 1.12, 0.2, 0, null],
  ['qWheat',    122,  -94, 5.8,  0.3, 0, null],
  ['wCherry',   140, -124, 0.95, 0.4, 1.1, null],
  ['aCow',      126, -112, 0.34, 0.5, 0, null],
];

const WETLANDS_HUBS = [
  ['qPort',    -206, -374, 5.6, Math.PI * 0.5, 4.8, null, 0.25],
  ['bGalleon', -236, -378, 1.55,-0.25, 0, null, WATER_Y - 0.15],
  ['swTower',  -164, -358, 0.95, 0, 0, null],
  ['swTower',  -164, -390, 0.95, 0, 0, null],
  ['swWall',   -164, -364, 0.9,  Math.PI/2, 0, null],
  ['swWall',   -164, -384, 0.9,  Math.PI/2, 0, null],
  ['qForge',   -192, -360, 2.2,  0.6, 0, 'village'],
  ['swOchre',  -192, -390, 0.95, 0.4, 0, 'village'],
  ['swOchre',  -176, -390, 0.95,-0.5, 0, 'village'],
  ['qMarket',  -174, -358, 3.6,  0.2, 0, null],
  ['bCaravan', -154, -362, 1.12, 0.2, 0, null],
  ['qDummy',   -158, -362, 2.2,  0.4, 0, null],

  ['qMine',     -68, -392, 4.8,  0.2, 0, 'village'],
  ['qHouseD',   -52, -366, 2.2, -0.6, 0, 'village'],
  ['qBonfire',  -60, -366, 3.4,  0,   1.1, null],
  ['qWatchRoof', 44, -388, 2.6,  0.3, 0, 'village'],
  ['qHouseB',    46, -362, 2.2, -0.8, 0, 'village'],
  ['qBonfire',   56, -362, 3.2,  0,   1.1, null],
  ['qWatchRTS', 118, -246, 4.6,  0.5, 0, null],
];

const REDRIDGE_HUBS = [
  // Lakeshire Town (364, 138) on the north shore of Lake Everstill!
  ['swOrange',  350,  122, 0.98, 0.2, 0, 'village'],
  ['qHouseB',   378,  122, 2.2, -0.5, 0, 'village'],
  ['qForge',    382,  148, 2.2, -1.1, 0, 'village'],
  ['qWatchRoof',342,  148, 2.6,  0.4, 0, null],
  ['qDock',     356,  164, 3.4,  0.1, 0, null, 0.05],
  ['bCaravan',  352,  136, 1.12, 0.3, 0, null],
  ['qBonfire',  370,  148, 3.2,  0,   1.1, null],
  // Stonewatch Keep Outpost (422, 132)
  ['qBarracks', 428,  118, 4.4, -0.4, 0, 'village'],
  ['qWatchRTS', 416,  146, 5.0,  0.5, 0, null],
  ['qBanner',   414,  126, 2.8,  0,   0, null],
];

const DUSKWOOD_HUBS = [
  // Darkshire Gothic Town Square (112, 356)
  ['qTemple',   112,  338, 5.0,  0,   0, 'village'],
  ['qBellTower',126,  342, 2.4, -0.4, 0, null],
  ['swPurple',   94,  346, 0.96, 0.6, 0, 'village'],
  ['qHouseC',   130,  366, 2.2, -0.8, 0, 'village'],
  ['qForge',     96,  372, 2.2,  0.5, 0, 'village'],
  ['qBonfire',  112,  368, 3.4,  0,   1.1, null],
  ['bCaravan',  124,  354, 1.10,-0.3, 0, null],
  // Raven Hill Cemetery (-56, 362)
  ['qWatchRoof',-56,  346, 2.6,  0.2, 0, null],
  ['qHouseD',   -72,  368, 2.2,  0.8, 0, 'village'],
  ['qBonfire',  -46,  372, 3.2,  0,   1.1, null],
];

const CAMP_SPOTS = [
  [130, 145, 0.6], [190, 228, -0.5], [-172, 182, 0.8], [-222, 255, 0.2],
  [-82, -104, 1.1], [95, -138, -0.7], [-88, -352, 0.4], [24, -362, -0.9],
  [310, 158, 0.5], [18, 344, -0.6],
];

export function getRuralTerraces(extraHubs = []) {
  const out = [];
  const skip = (k) => k.startsWith('a') || k.startsWith('w') || k === 'qBanner' || k === 'qDummy' || k === 'qTarget' || k === 'qDock' || k === 'qPort' || k === 'bGalleon' || k === 'qWheat' || k === 'qFarmDirt' || k === 'qCorn' || k === 'qBonfire' || k === 'qWell' || k === 'qCart';
  for (const arr of [ELWYNN_HUBS, WESTFALL_HUBS, IRONFORGE_HUBS, LOCH_HUBS, WETLANDS_HUBS, REDRIDGE_HUBS, DUSKWOOD_HUBS]) {
    for (const row of arr) {
      const [k, x, z] = row;
      if (skip(k)) continue;
      out.push({ x, z, r: 7.8, blend: 6.0 });
    }
  }
  for (const [cx, cz] of CAMP_SPOTS) out.push({ x: cx, z: cz, r: 6.5, blend: 5.5 });
  out.push({ x: -28, z: -206, r: 9.0, blend: 7.0 }); // Ironforge Great Gate
  for (const h of extraHubs) out.push({ x: h.x, z: h.z, r: 6.5, blend: 5.5 });
  return out;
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
    'swWall','swTower','ifWall','ifTower','swRailing','swBlue','swPurple','swOrange','swOchre','swLamp',
    'qHouseA','qHouseB','qHouseC','qHouseD',
    'wOakA','wOakB','wPine','wAutumnOak','wOrchard','wSnowPine','wCherry','tDead',
  ]);
  const instBatches = {};
  const addBatch = (k, x, y, z, rot, sc, sx = null) => {
    if (!instBatches[k]) instBatches[k] = [];
    instBatches[k].push({ x, y, z, rot, sc, sx });
  };

  const lightSources = [];
  const lampHaloPts = [];
  const lampPoolPts = [];

  function placeLamp(x, z, rotY = 0, yOverride = null) {
    if (!MODELS.swLamp) return;
    const y = yOverride !== null ? yOverride : getTerrainHeight(x, z);
    addBatch('swLamp', x, y, z, rotY, 1.0);
    blockCircle(x, z, 0.52);

    // Warm radial lantern halo right around the glass bulb + warm light pool on pavement below!
    const lx = x + Math.cos(rotY) * 0.78;
    const lz = z - Math.sin(rotY) * 0.78;
    const ly = y + 3.85;
    lampHaloPts.push({ x: lx, y: ly, z: lz, sc: 2.8 });
    lampPoolPts.push({ x: lx, y: y + 0.08, z: lz, sc: 8.6 });
    lightSources.push({ x: lx, y: ly, z: lz, color: 0xffb347, baseInt: 5.5, isFire: false });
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
      lampHaloPts.push({ x, y: y + 1.4, z, sc: 3.6 });
      lampPoolPts.push({ x, y: y + 0.09, z, sc: 10.0 });
      lightSources.push({ x, y: y + 1.8, z, color: 0xff7b29, baseInt: 7.0, isFire: true });
    }

    if (OBB_BUILDING_KEYS.has(key) && key !== 'swWall' && key !== 'ifWall') {
      const tight = (key === 'bIronforge' || key === 'bDam') ? 0.76
                  : (key === 'swFountain') ? 0.96 : 0.98;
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
  // 1. BRIDGES, SIDE PARAPETS, OCTAGONAL STORMWIND WALLS & CANAL RAILINGS!
  // =========================================================================
  for (const br of BRIDGES) {
    if (br.type === 'valley') place('bValleyBr', br.x, br.z, 1.08, Math.PI, 0, br.y);
    else if (br.type === 'canal' || br.type === 'forge') place('bCanalBr', br.x, br.z, br.type === 'forge' ? 1.48 : 1.34, br.rotY, 0, br.y);
    else place('bRiverBr', br.x, br.z, 1.12, br.rotY, 0, br.y);

    // Bridge side parapet OBBs so nobody walks sideways off a bridge into water or lava!
    if (br.type === 'canal' || br.type === 'valley' || br.type === 'forge') {
      const spanHalf = br.alongX ? br.lw : br.ld;
      const acrossHalf = br.alongX ? br.ld : br.lw;
      for (const side of [-1, 1]) {
        const lx = br.alongX ? 0 : side * (acrossHalf + 0.15);
        const lz = br.alongX ? side * (acrossHalf + 0.15) : 0;
        const wx = br.x + lx * br.cos + lz * br.sin;
        const wz = br.z - lx * br.sin + lz * br.cos;
        const hx = br.alongX ? spanHalf * 0.92 : 0.38;
        const hz = br.alongX ? 0.38 : spanHalf * 0.92;
        blockOBB(wx, wz, hx, hz, br.rotY);
      }
    }
  }

  const swY = SW_STREET_Y;
  const W_STEP = 8.0;
  // Gate openings along octagonal Stormwind curtain walls
  const GATES = [
    { x:  -96, z: 118, halfGap: 9.0 }, // Grand Lion Gate (South)
    { x: -192, z:  48, halfGap: 7.5 }, // Harbor Gate (West)
    { x:  -22, z:  34, halfGap: 7.0 }, // Mountain Pass Gate (East)
  ];
  const isGateGap = (px, pz) => GATES.some(g => Math.hypot(px - g.x, pz - g.z) < g.halfGap);

  // Build 8-sided non-square octagonal Stormwind curtain walls + rotated OBBs + corner/mid bastions!
  for (let ei = 0; ei < SW_WALL_POLY.length; ei++) {
    const [ax, az] = SW_WALL_POLY[ei];
    const [bx, bz] = SW_WALL_POLY[(ei + 1) % SW_WALL_POLY.length];
    const dx = bx - ax, dz = bz - az;
    const edgeLen = Math.hypot(dx, dz);
    const ux = dx / edgeLen, uz = dz / edgeLen;
    // sw_wall_stone.glb runs along local X; Three.js rotation.y = -atan2(dz, dx) aligns local +X to (dx, dz)!
    const rotY = -Math.atan2(dz, dx);

    const nSegs = Math.max(1, Math.round(edgeLen / W_STEP));
    const stepLen = edgeLen / nSegs;
    let runStart = -1;
    const flushRun = (sIdx, eIdx) => {
      if (sIdx < 0 || eIdx < sIdx) return;
      const t0 = (sIdx / nSegs) * edgeLen;
      const t1 = ((eIdx + 1) / nSegs) * edgeLen;
      const tm = (t0 + t1) * 0.5;
      const len = t1 - t0;
      blockOBB(ax + ux * tm, az + uz * tm, len * 0.5, 1.95, rotY);
    };

    for (let si = 0; si < nSegs; si++) {
      const tm = ((si + 0.5) / nSegs) * edgeLen;
      const px = ax + ux * tm, pz = az + uz * tm;
      if (isGateGap(px, pz)) {
        flushRun(runStart, si - 1);
        runStart = -1;
        continue;
      }
      if (runStart < 0) runStart = si;
      const sc = Math.max(1.0, stepLen / 8.0);
      place('swWall', px, pz, sc, rotY, 0, swY);
    }
    flushRun(runStart, nSegs - 1);

    // Bastion tower at vertex + mid-edge bastion on long curtain walls
    place('swTower', ax, az, 1.15, rotY, 0, swY);
    if (edgeLen > 52) {
      const mx = ax + ux * edgeLen * 0.5, mz = az + uz * edgeLen * 0.5;
      if (!isGateGap(mx, mz)) place('swTower', mx, mz, 1.0, rotY, 0, swY);
    }
  }
  // Flanking Gate Bastion Towers
  for (const [tx, tz] of [[-107, 118], [-85, 118], [-192, 39], [-192, 57], [-22, 25], [-22, 43]]) {
    place('swTower', tx, tz, 1.06, 0, 0, swY);
  }

  // Grand Stone Canal Railings (sw_canal_railing.glb, GPU-instanced) — GAPLESS right up to every bridge parapet & canal corner!
  const canalRuns = [
    // E-W Canal at z = 70 (flat stone quay lips at z = 65.4 & 74.6)
    { a0: -184, a1:  -26, fixed:  65.4, axis: 'x' },
    { a0: -184, a1:  -26, fixed:  74.6, axis: 'x' },
    // West N-S Canal at x = -134 (quay lips at x = -138.4 & -129.6)
    { a0:   12, a1:  110, fixed: -138.4, axis: 'z' },
    { a0:   12, a1:  110, fixed: -129.6, axis: 'z' },
    // East N-S Canal at x = -70 (quay lips at x = -74.4 & -65.6)
    { a0:   12, a1:  110, fixed:  -74.4, axis: 'z' },
    { a0:   12, a1:  110, fixed:  -65.6, axis: 'z' },
  ];

  // Subtract a list of [lo, hi] openings from an initial [a0, a1] interval
  const subtractIntervals = (base, cuts) => {
    let spans = [base];
    for (const [c0, c1] of cuts) {
      const next = [];
      for (const [s0, s1] of spans) {
        if (c1 <= s0 || c0 >= s1) { next.push([s0, s1]); continue; }
        if (c0 > s0) next.push([s0, c0]);
        if (c1 < s1) next.push([c1, s1]);
      }
      spans = next;
    }
    return spans.filter(([s0, s1]) => s1 - s0 >= 0.75);
  };

  for (const cr of canalRuns) {
    // Clip run endpoints strictly inside Stormwind outer polygon (sdf <= -3.2)
    let lo = cr.a0, hi = cr.a1;
    const sdfAt = (v) => cr.axis === 'x' ? getStormwindPolygonSDF(v, cr.fixed) : getStormwindPolygonSDF(cr.fixed, v);
    while (lo < hi && sdfAt(lo) > -3.2) lo += 0.5;
    while (hi > lo && sdfAt(hi) > -3.2) hi -= 0.5;
    if (hi - lo < 1.0) continue;

    const cuts = [];
    // 1. Cut exact bridge deck openings (flush with bridge parapet outer edge + 0.12m clearance -> ZERO gap!)
    for (const br of BRIDGES) {
      if (br.type !== 'canal') continue;
      if (cr.axis === 'x' && Math.abs(cr.fixed - br.z) < br.d * 0.5 + 0.8) {
        cuts.push([br.x - br.w * 0.5 - 0.12, br.x + br.w * 0.5 + 0.12]);
      } else if (cr.axis === 'z' && Math.abs(cr.fixed - br.x) < br.w * 0.5 + 0.8) {
        cuts.push([br.z - br.d * 0.5 - 0.12, br.z + br.d * 0.5 + 0.12]);
      }
    }
    // 2. Cut perpendicular canal intersections flush at the mating quay lips (corner-to-corner, ZERO gap!)
    if (cr.axis === 'x') {
      cuts.push([-138.4, -129.6], [-74.4, -65.6]);
    } else {
      cuts.push([65.4, 74.6]);
    }

    const rotY = cr.axis === 'x' ? 0 : Math.PI * 0.5;
    const spans = subtractIntervals([lo, hi], cuts);
    for (const [s0, s1] of spans) {
      const spanLen = s1 - s0;
      const mid = (s0 + s1) * 0.5;
      const cx = cr.axis === 'x' ? mid : cr.fixed;
      const cz = cr.axis === 'x' ? cr.fixed : mid;
      // Continuous solid OBB flush up to bridge parapet / canal corner!
      blockOBB(cx, cz, cr.axis === 'x' ? spanLen * 0.5 : 0.30, cr.axis === 'x' ? 0.30 : spanLen * 0.5, 0);
      // Tile exact-fit GPU-instanced railing segments along [s0, s1]
      const segs = Math.max(1, Math.ceil(spanLen / 4.0));
      const segLen = spanLen / segs;
      const sx = segLen / 4.0;
      for (let i = 0; i < segs; i++) {
        const v = s0 + (i + 0.5) * segLen;
        const px = cr.axis === 'x' ? v : cr.fixed;
        const pz = cr.axis === 'x' ? cr.fixed : v;
        addBatch('swRailing', px, swY, pz, rotY, 1.0, sx);
      }
    }
  }

  // =========================================================================
  // 2. SPACIOUS 6-DISTRICT OCTAGONAL STORMWIND CITY (ZERO AVENUES BLOCKED!)
  // =========================================================================
  // Grand Lion Gate at (-96, 118) — TWO hollow side pillar OBBs leaving center 9.8m walkable!
  place('bGate',      -96, 118, 1.25, Math.PI, 0, swY);
  blockOBB(-103.5, 118, 2.6, 3.2, 0);
  blockOBB( -88.5, 118, 2.6, 3.2, 0);

  // Cathedral of Light (far North of grand 40m Cathedral Square) & Stormwind Keep (elevated NE promontory!)
  place('bCathedral', -108, -8, 1.44, Math.PI, 0, swY);
  place('bKeep',       -48,  2, 1.32, Math.PI, 0, getTerrainHeight(-48, 2));
  place('swFountain',  -96, 94, 1.00, 0,       0, swY); // Trade Plaza Grand Lion Fountain!
  place('swFountain', -108, 28, 1.18, 0,       0, swY); // Cathedral Square Grand Marble Fountain!

  const swBuildings = [
    // --- DISTRICT 1: TRADE DISTRICT (Dense Rowhouses framing the wide 35m Trade Plaza!) ---
    ['swBlue',  -124, 111, 1.02, Math.PI], ['swBlue',  -114, 112, 0.96, Math.PI],
    ['swBlue',   -79, 112, 0.96, Math.PI], ['swBlue',  -124,  79, 1.02, 0],
    ['qStall1', -116,  83, 2.1,  0],       ['qStall2', -116, 106, 2.1,  Math.PI],
    ['bCaravan', -81,  80, 1.05, 0.25],    ['qBellTower',-124,103, 2.1, Math.PI/2],

    // --- DISTRICT 2: MAGE QUARTER (Arcane Purple Spire Townhouses filling the SW octagon!) ---
    ['swPurple',-154, 111, 1.00, Math.PI], ['swPurple',-165,  14, 0.94, 0],
    ['swPurple',-184,  81, 0.94, 0],       ['swPurple',-172,  81, 0.98, 0],
    ['swPurple',-145,  81, 1.00, 0],       ['swPurple',-144,  11, 0.94, Math.PI/2],
    ['swTower', -144, 106, 0.80, 0],       ['qStall1', -172,  76, 2.0,  Math.PI],

    // --- DISTRICT 3: THE PARK (Curved Western Terrace, Cozy NW Rowhouses & Blossoming Trees!) ---
    ['qGazebo', -170,  34, 2.1,  0],
    ['wCherry', -176,  60, 1.12, 0.4],     ['wCherry', -145,  60, 1.08, 1.6],
    ['wCherry', -176,  24, 1.10, 2.5],     ['wCherry', -145,  32, 1.12, 0.9],
    ['wOrchard',-170,  46, 0.92, 1.1],     ['wOrchard',-146,  44, 0.92, 2.2],
    ['wOakA',   -164,  10, 0.88, 0.6],     ['wOakB',   -148,   8, 0.88, 1.9],
    ['swBlue',  -176,  10, 0.96, 0.6],     ['swBlue',  -164,   0, 0.94, 0.25],
    ['swBlue',  -152,  -6, 0.94, 0.15],    ['swBlue',  -183,  20, 0.92, Math.PI/2],

    // --- DISTRICT 4: CATHEDRAL SQUARE (Spacious 40m Square framed cleanly along outer flanks & abbey backs!) ---
    ['swBlue',  -124,  60, 1.02, Math.PI], ['swBlue',  -124,   6, 1.02, Math.PI/2],
    ['swBlue',   -80,  60, 1.02, Math.PI], ['swBlue',   -80,   6, 1.02,-Math.PI/2],
    ['swBlue',  -144, -15, 0.96, 0],       ['swBlue',  -126, -15, 0.96, 0],
    ['swBlue',   -90, -15, 0.96, 0],       ['swBlue',   -78, -15, 0.96, 0],
    ['swBlue',  -144,  -3, 0.94, Math.PI/2],['swBlue',  -87,  14, 0.94,-Math.PI/2],
    ['wCherry', -123,  38, 0.96, 0.5],     ['wCherry',  -92,  38, 0.96, 1.9],
    ['wCherry', -123,  16, 0.96, 2.7],     ['wCherry',  -92,  16, 0.96, 0.8],

    // --- DISTRICT 5: DWARVEN DISTRICT (Terracotta Rowhouses & Forge Plaza set off avenues!) ---
    ['swOrange', -60,  60, 1.00, Math.PI], ['swOrange', -39,   5, 0.94,-Math.PI/2],
    ['swOrange', -33,  60, 1.00, Math.PI], ['swOrange', -32,  14, 1.02,-Math.PI/2],
    ['swOrange', -60, -12, 0.96, Math.PI/2],['swOrange', -60,  -2, 0.94, Math.PI/2],
    ['qBonfire', -60,  34, 2.9,  0],       ['qForge',   -60,  14, 2.0, Math.PI/2],

    // --- DISTRICT 6: OLD TOWN (Ochre Townhouses, SI:7 Barracks & Archery Grounds!) ---
    ['swOchre',  -59, 108, 1.00, Math.PI], ['swOchre',  -48, 110, 1.00, Math.PI],
    ['swOchre',  -59,  81, 1.00, 0],       ['swOchre',  -51, -10, 0.94, 0],
    ['swOchre',  -39, 102, 0.92,-Math.PI/2],
    ['qBarracks',-34,  81, 4.2, -Math.PI/2],['qArchery',-59, 103, 4.0, Math.PI/2],
    ['qDummy',   -38,  82, 2.2,  0.4],     ['qTarget',  -38,  76, 2.2, -0.5],
  ];
  for (const [k, x, z, sc, r] of swBuildings) {
    const isTree = k.startsWith('w');
    place(k, x, z, sc, r, isTree ? 1.15 : 0, swY);
  }

  // Dense Stormwind District Residential Fill (instanced townhouses filling non-plaza, non-avenue city blocks!)
  const swExtraHouses = [
    // Trade District outer flanks (Trade Plaza (-96,94) r=17.5 stays completely open!)
    ['swBlue',  -124,  92, 0.96, Math.PI/2], ['swBlue',  -114,  79, 0.96, 0],
    ['swBlue',   -79,  79, 0.96, 0],         ['swBlue',   -79, 104, 0.94, -Math.PI/2],
    ['swBlue',  -124, 100, 0.94, Math.PI/2],
    // Mage Quarter dense arcane townhouses (SW octagon)
    ['swPurple',-145, 111, 0.98, Math.PI],   ['swPurple',-172, 108, 0.96, Math.PI],
    ['swPurple',-182,  99, 0.94, Math.PI/2], ['swPurple',-184,  90, 0.94, Math.PI/2],
    ['swPurple',-145,  99, 0.94,-Math.PI/2], ['swPurple',-168, 104, 0.94, Math.PI],
    ['swPurple',-178,  81, 0.94, 0],         ['swPurple',-152,  81, 0.94, 0],
    // The Park outer residential rim (central Park lawn (-162,48) stays green & open!)
    ['swBlue',  -184,  34, 0.94, Math.PI/2], ['swBlue',  -184,  60, 0.94, Math.PI/2],
    ['swBlue',  -144,  60, 0.94, Math.PI],   ['swBlue',  -172,  -6, 0.94, 0.2],
    ['swBlue',  -158, -14, 0.94, 0],         ['swBlue',  -146, -15, 0.94, 0],
    // Cathedral Square outer residential perimeter (40m Cathedral Plaza stays open!)
    ['swBlue',  -116,  60, 0.98, Math.PI],   ['swBlue',   -88,  60, 0.98, Math.PI],
    ['swBlue',  -125,  40, 0.96, Math.PI/2], ['swBlue',  -125,  18, 0.96, Math.PI/2],
    ['swBlue',   -80,  40, 0.96,-Math.PI/2], ['swBlue',   -80,  20, 0.96,-Math.PI/2],
    ['swBlue',  -136, -15, 0.94, 0],         ['swBlue',  -118, -18, 0.94, 0],
    ['swBlue',   -98, -18, 0.94, 0],         ['swBlue',   -80,  -4, 0.94,-Math.PI/2],
    // Dwarven District dense terracotta rowhouses
    ['swOrange', -60,  36, 0.96, Math.PI/2], ['swOrange', -34,  36, 0.96,-Math.PI/2],
    ['swOrange', -34,  58, 0.96, Math.PI],   ['swOrange', -60,   2, 0.94, Math.PI/2],
    ['swOrange', -36,  -8, 0.94, 0],         ['swOrange', -48, -16, 0.94, 0],
    ['swOrange', -60,  48, 0.94, Math.PI/2], ['swOrange', -32,  26, 0.94,-Math.PI/2],
    // Old Town dense ochre townhouses
    ['swOchre',  -48,  81, 0.96, 0],         ['swOchre',  -36, 108, 0.94, Math.PI],
    ['swOchre',  -31,  94, 0.94,-Math.PI/2], ['swOchre',  -32,  82, 0.94, 0],
    ['swOchre',  -59,  92, 0.94, Math.PI/2], ['swOchre',  -40,  81, 0.94, 0],
  ];
  const isCitySlotFree = (x, z, minClear = 7.4) => {
    if (getStormwindPolygonSDF(x, z) > -5.2) return false;
    if (getWaterMask(x, z) > 0.04 || getStormwindAvenueFactor(x, z) > 0.12) return false;
    if (Math.hypot(x + 96, z - 94) < 19.5 || Math.hypot(x + 108, z - 28) < 22.0) return false;
    if (isNearBridgeOrCanal(x, z, 2.2)) return false;
    for (let i = 0; i < BUILDING_FOOTPRINTS.length; i++) {
      const bf = BUILDING_FOOTPRINTS[i];
      if (Math.hypot(x - bf.cx, z - bf.cz) < minClear) return false;
    }
    return true;
  };
  for (const [k, x, z, sc, r] of swExtraHouses) {
    if (isCitySlotFree(x, z, 7.2)) place(k, x, z, sc, r, 0, swY);
  }

  // Stormwind Flower Beds, Benches, Barrels, Crates & Royal Banners (ALL kept cleanly off road centerlines!)
  for (const [k, x, z, sc, r] of [
    ['fFlower',-128,40,1.3,0], ['fFlower',-128,12,1.3,1], ['fFlower',-86,12,1.3,3],
    ['fFlower',-170,58,1.4,0], ['fFlower',-148,58,1.4,1], ['fFlower',-170,38,1.4,2],
    ['fBerry', -178,38,1.3,0], ['fBerry', -145,38,1.3,2], ['fFlower',-116,84,1.2,0], ['fFlower',-78,84,1.2,1],
    ['qBench', -129,34,2.2,Math.PI/2],['qBench',-88,36,2.2,-Math.PI/2],['qBench',-166,57,2.2,0],['qBench',-166,38,2.2,Math.PI],
    ['qCart',  -118,86,2.2,0.5],['qCrate',-60,40,2.2,0.2],['qBarrel',-60,38,2.2,0],['qBags',-114,104,2.2,0.6],
    ['qBanner',-104,116,2.8,0],['qBanner',-88,116,2.8,0], ['qBanner',-25,26,2.6,Math.PI/2],['qBanner',-26,56,2.6,Math.PI/2],
    ['qBanner',-118,  2,2.7,0],['qBanner',-86,  2,2.7,0], ['qBanner',-56,14,2.7,0], ['qBanner',-41,14,2.7,0],
  ]) place(k, x, z, sc, r, 0, swY, true);

  // Ornate Glowing Stormwind Streetlamps (ALL placed strictly along curbsides & plaza edges — ZERO on roads/bridges/water!)
  for (const [lx, lz, lr] of [
    // Trade Plaza Perimeter & Lion Gate Boulevard Curbsides
    [-105,112,0], [-87,112,Math.PI], [-115,103,0], [-78,103,Math.PI], [-115,85,0], [-78,85,Math.PI],
    [-122,104,0], [-122,84,0],       [-128,102,Math.PI/2], [-76,102,-Math.PI/2],
    // Canal Quay Approaches (curbside off bridge decks & dry land!)
    [-116,64,0],  [-116,76,0],       [-87,64,Math.PI],     [-87,76,Math.PI],
    [-166,64,0],  [-150,76,0],       [-56,64,Math.PI],     [-40,76,Math.PI],
    [-140,56,Math.PI/2], [-128,40,-Math.PI/2], [-76,56,Math.PI/2], [-64,40,-Math.PI/2],
    [-140,86,Math.PI/2], [-128,102,-Math.PI/2],[-76,86,Math.PI/2], [-64,102,-Math.PI/2],
    // Cathedral Square Perimeter & Keep Forecourt Curbsides
    [-127,39,0],  [-82,39,Math.PI],  [-127,12,0],  [-81,31,Math.PI],  [-124,12,0], [-88,12,Math.PI],
    [-116, 4,0],  [-87, 4,Math.PI],  [-56,14,0],   [-40,14,Math.PI],
    [-82,38,0],   [-79,14,0],        [-62,14,0],
    // The Park & Mage Quarter Curbsides
    [-166,56,0],  [-150,56,Math.PI], [-166,38,0],  [-150,38,Math.PI],
    [-166,102,0], [-150,102,Math.PI],[-166,86,0],  [-150,86,Math.PI],
    // Dwarven District & Old Town Curbsides
    [-56,56,0],   [-40,56,Math.PI],  [-56,34,0],   [-40,34,Math.PI],
    [-56,102,0],  [-40,102,Math.PI], [-56,86,0],   [-40,86,Math.PI],
    // Valley of Heroes Causeway Approaches (on dry stone banks flanking the bridge!)
    [-104,120,0], [-88,120,Math.PI], [-104,141,0], [-88,141,Math.PI],
  ]) placeLamp(lx, lz, lr, lz <= 118 ? swY : null);

  // STORMWIND HARBOR (West Coast: -222, +48) — Port + Alliance Galleon + Harbor Lamps!
  place('qPort', -226, 48, 5.4, Math.PI * 0.5, 4.8, 0.25);
  place('bGalleon', -254, 42, 1.55, 0.32, 0, WATER_Y - 0.15);
  place('bCaravan', -204, 58, 1.12, 0.5, 0);
  place('qCrate', -212, 40, 2.4, 0.3, 0, null, true);
  place('qBarrel', -210, 38, 2.4, 0, 0, null, true);
  placeLamp(-198, 43, 0); placeLamp(-198, 53, Math.PI); placeLamp(-216, 43, 0);

  // =========================================================================
  // 3-7. RURAL LANDMARKS & VILLAGES (ALL OFFSET CLEANLY OFF ROADS!)
  // =========================================================================
  for (const [k, x, z, sc, r, br, dress, yO] of ELWYNN_HUBS) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }
  for (const [lx, lz] of [[-22,206],[-4,184],[-44,162],[-72,144],[34,204],[-58,198],[56,102],[228,178]]) {
    placeLamp(lx, lz, 0);
  }
  for (const [sx, sz, sr] of [[-32,182,0.4],[-16,198,-0.5],[-94,199,1.2],[-10,-48,0.2],[28,-104,-0.4],[-122,-256,0.7]]) {
    place('fSign', sx, sz, 1.15, sr, 0, null, true);
  }

  for (const [k, x, z, sc, r, br, dress] of WESTFALL_HUBS) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'westfall', dress);
  }
  for (const [lx, lz] of [[-166,236],[-150,254],[-128,178],[-196,282]]) placeLamp(lx, lz, 0);

  // =========================================================================
  // 5. MASSIVE CIRCULAR IRONFORGE STRONGHOLD (GREAT FORGE, MOLTEN RING & 4 WARDS!)
  // =========================================================================
  const ifY = IF_FLOOR_Y;
  // South Great Gate Monument (-28, -178) — flanked by hollow side pillar OBBs leaving center walkable!
  place('bIronforge', IF_CX, IF_CZ + IF_R + 4, 1.50, Math.PI, 0, ifY);
  blockOBB(IF_CX - 10.0, IF_CZ + IF_R + 2, 3.0, 3.4, 0);
  blockOBB(IF_CX + 10.0, IF_CZ + IF_R + 2, 3.0, 3.4, 0);

  // Circular Ironforge Fortress Curtain Wall (r = 62m) with S Great Gate & N Postern Gate openings!
  const ifWallSegs = 28;
  for (let wi = 0; wi < ifWallSegs; wi++) {
    const a0 = (wi / ifWallSegs) * Math.PI * 2;
    const a1 = ((wi + 1) / ifWallSegs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const wx = IF_CX + Math.cos(am) * IF_R;
    const wz = IF_CZ + Math.sin(am) * IF_R;
    // Leave wide 16m South Great Gate (z = IF_CZ + IF_R) and 13m North Postern Gate (z = IF_CZ - IF_R)
    if (Math.abs(wx - IF_CX) < 8.5 && (wz > IF_CZ + IF_R - 8 || wz < IF_CZ - IF_R + 8)) continue;
    const segLen = 2 * IF_R * Math.sin(Math.PI / ifWallSegs);
    const rotY = -Math.atan2(Math.sin(a1) - Math.sin(a0), Math.cos(a1) - Math.cos(a0));
    place('ifWall', wx, wz, Math.max(1.0, segLen / 8.0), rotY, 0, ifY);
    blockOBB(wx, wz, segLen * 0.48, 1.9, rotY);
    if (wi % 3 === 0) place('ifTower', wx, wz, 1.12, rotY, 0, ifY);
  }
  // Flanking Gate Bastion Towers (South & North Ironforge Gates — Blazing Dwarven Braziers!)
  for (const [tx, tz] of [[IF_CX - 10, IF_CZ + IF_R], [IF_CX + 10, IF_CZ + IF_R], [IF_CX - 9, IF_CZ - IF_R], [IF_CX + 9, IF_CZ - IF_R]]) {
    place('ifTower', tx, tz, 1.10, 0, 0, ifY);
  }

  // THE GREAT FORGE (Spacious Center Island r = 18.0m): Monumental Great Anvil, 4 Diagonal Compact Anvils & 4 Braziers!
  // Keeping all 4 cardinal bridge avenues (N/S/E/W) 100% unobstructed (>= 10m clear) so ZERO characters circle or wedge!
  place('pAnvil', IF_CX, IF_CZ, 2.45, 0.3, 1.6, ifY); // Monumental Great Anvil centerpiece!
  for (let fi = 0; fi < 4; fi++) {
    const a = fi * (Math.PI * 0.5) + Math.PI * 0.25;
    const ax = IF_CX + Math.cos(a) * 9.2, az = IF_CZ + Math.sin(a) * 9.2;
    place('pAnvil', ax, az, 1.15, -a, 0.85, ifY);
    const bx = IF_CX + Math.cos(a) * 14.4, bz = IF_CZ + Math.sin(a) * 14.4;
    place('qBonfire', bx, bz, 2.5, 0, 0.9, ifY);
    lightSources.push({ x: bx, y: ifY + 2.2, z: bz, color: 0xff6b1a, baseInt: 5.5, isFire: true });
  }
  // 8 Glowing Molten Lava Ring Emissive Light Sources around the trench!
  for (let li = 0; li < 8; li++) {
    const a = (li / 8) * Math.PI * 2 + 0.39;
    lightSources.push({ x: IF_CX + Math.cos(a) * 22.0, y: ifY + 0.6, z: IF_CZ + Math.sin(a) * 22.0, color: 0xff5a14, baseInt: 6.0, isFire: true });
  }

  // 4 Dense Concentric Dwarven Wards (Commons, Mystic Ward, Military Ward, Hall of Explorers — 36+ houses/halls!)
  // Great Ring Boulevard (r = 28..33m) & 4 Cardinal Bridge Avenues (N/S/E/W) stay wide open!
  const ifWards = [
    // Inner Ward Ring (r = 37.5m, 3 buildings per quadrant = 12 buildings, including the 4 Great Ring Smithies)
    ['qForge',     0.38, 37.5, 1.95], ['qHouseA',    0.78, 37.5, 2.05], ['swOrange',   1.18, 37.5, 0.94],
    ['swOrange',   1.96, 37.5, 0.94], ['qForge',     2.36, 37.5, 1.95], ['qHouseC',    2.76, 37.5, 2.05],
    ['qHouseB',    3.52, 37.5, 2.05], ['qForge',     3.92, 37.5, 1.95], ['swOrange',   4.32, 37.5, 0.94],
    ['swOrange',   5.10, 37.5, 0.94], ['qForge',     5.50, 37.5, 1.95], ['qHouseD',    5.90, 37.5, 2.05],
    // Outer Ward Ring (r = 49.5m, 6 buildings per quadrant = 24 dense dwarven rowhouses & guildhalls!)
    ['swOrange',   0.26, 49.5, 0.98], ['qHouseA',    0.46, 49.5, 2.15], ['qMarket',    0.68, 49.5, 3.6],
    ['swOchre',    0.90, 49.5, 0.96], ['qHouseB',    1.10, 49.5, 2.15], ['swOrange',   1.30, 49.5, 0.96],
    ['swOrange',   1.84, 49.5, 0.96], ['qHouseC',    2.04, 49.5, 2.15], ['swOchre',    2.24, 49.5, 0.96],
    ['qForge',     2.46, 49.5, 2.15], ['qHouseD',    2.68, 49.5, 2.15], ['swOrange',   2.88, 49.5, 0.96],
    ['qBarracks',  3.42, 49.5, 4.1],  ['qHouseA',    3.64, 49.5, 2.15], ['swOrange',   3.84, 49.5, 0.98],
    ['qHouseB',    4.04, 49.5, 2.15], ['qArchery',   4.26, 49.5, 3.9],  ['swOchre',    4.46, 49.5, 0.96],
    ['swOrange',   4.98, 49.5, 0.96], ['qHouseC',    5.18, 49.5, 2.15], ['qBellTower', 5.38, 49.5, 2.2],
    ['swOchre',    5.58, 49.5, 0.96], ['qHouseD',    5.78, 49.5, 2.15], ['swOrange',   5.98, 49.5, 0.96],
  ];
  for (const [k, ang, rad, sc] of ifWards) {
    const wx = IF_CX + Math.cos(ang) * rad, wz = IF_CZ + Math.sin(ang) * rad;
    place(k, wx, wz, sc, -ang - Math.PI * 0.5, 0, ifY);
  }
  // 16 Ironforge Warm Streetlamps lining the Great Ring Boulevard (r = 30.5m)
  for (let li = 0; li < 12; li++) {
    const a = (li / 12) * Math.PI * 2 + 0.26;
    placeLamp(IF_CX + Math.cos(a) * 30.5, IF_CZ + Math.sin(a) * 30.5, -a, ifY);
  }

  for (const [k, x, z, sc, r, br, dress] of IRONFORGE_HUBS) {
    place(k, x, z, sc, r, br);
    if (dress) dressHouse(x, z, 'snow', dress);
  }
  for (const [lx, lz] of [[-36,-136],[-20,-136],[-36,-162],[-20,-162],[-36,-94],[-20,-94]]) {
    placeLamp(lx, lz, lx < -28 ? 0 : Math.PI);
  }

  place('bDam', 192, -198, 1.45, Math.PI, 0, getTerrainHeight(192, -198) - 4.5);
  for (const [k, x, z, sc, r, br, dress, yO] of LOCH_HUBS) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'elwynn', dress);
  }
  for (const [lx, lz] of [[140,-95],[162,-118],[186,-186]]) placeLamp(lx, lz, 0);

  for (const [k, x, z, sc, r, br, dress, yO] of WETLANDS_HUBS) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'wetlands', dress);
  }
  for (const [lx, lz] of [[-186,-366],[-172,-366],[-198,-366],[-58,-368],[58,-370]]) placeLamp(lx, lz, 0);

  // REDRIDGE MOUNTAINS (Lakeshire & Stonewatch Keep) + Warm Canyon Lamps
  for (const [k, x, z, sc, r, br, dress, yO] of REDRIDGE_HUBS) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'westfall', dress);
  }
  for (const [lx, lz] of [[358,128],[374,142],[322,174],[410,138]]) placeLamp(lx, lz, 0);

  // DUSKWOOD (Darkshire Gothic Town & Raven Hill) + Eerie Glowing Lanterns
  for (const [k, x, z, sc, r, br, dress, yO] of DUSKWOOD_HUBS) {
    place(k, x, z, sc, r, br, yO !== undefined ? yO : null);
    if (dress) dressHouse(x, z, 'wetlands', dress);
  }
  for (const [lx, lz] of [[104,348],[120,348],[104,366],[120,366],[-48,354],[-64,358]]) placeLamp(lx, lz, 0);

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
    ['aDeer', -48, 174],['aStag', 178, -42],['aFox', 106, -54],  ['aDeer', 24, -352],
    ['aStag', 308, 140],['aFox', 72, 336],
  ]) place(k, dx, dz, 0.34, dx, 0, null, true);

  // =========================================================================
  // 9. HANDCRAFTED DENSE CANOPY FORESTS vs. SUNLIT WILDFLOWER MEADOWS! (960 TREES!)
  // =========================================================================
  const elwynnTrees   = ['wOakA', 'wOakB', 'wOakA', 'wPine', 'wPine', 'wOrchard'];
  const meadowTrees   = ['wCherry', 'wOrchard', 'wOakA'];
  const westfallTrees = ['wAutumnOak', 'wAutumnOak', 'wOakB', 'tDead'];
  const snowTrees     = ['wSnowPine', 'wSnowPine', 'wSnowPine', 'wPine'];
  const marshTrees    = ['wOakB', 'wAutumnOak', 'wPine', 'tDead'];
  const lochTrees     = ['wPine', 'wPine', 'wOakA', 'wAutumnOak'];
  const redridgeTrees = ['wAutumnOak', 'wPine', 'wOakB', 'tDead'];
  const duskwoodTrees = ['tDead', 'wOakB', 'tDead', 'wPine'];

  const safeHubs = [
    [-96, 130, 18], [-10, 192, 28], [66, 98, 28], [236, 186, 26],
    [-164, 248, 26], [-142, 168, 22], [-152, 208, 22], [-204, 288, 24], [-252, 304, 16],
    [IF_CX, IF_CZ, IF_R + 10], [-28, -112, 26], [-112, -74, 20], [146, -104, 26], [192, -198, 22],
    [-182, -374, 30], [-64, -378, 20], [56, -376, 18], [-226, 48, 22],
    [108, -246, 16], [364, 138, 28], [422, 132, 22], [112, 356, 28], [-56, 362, 22],
  ];

  let s = 424242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // Handcrafted Stormwind North Foothill Pine & Oak Woodland Belt (z = -29..-68, x = -188..+22)!
  const northRidgeRocks = [];
  for (let i = 0; i < 160; i++) {
    const tx = -188 + rnd() * 210;
    const tz = -29 - rnd() * 42;
    if (getStormwindPolygonSDF(tx, tz) < 5.0 || getWaterMask(tx, tz) > 0.08 || getRoadFactor(tx, tz) > 0.08) continue;
    const h = getTerrainHeight(tx, tz);
    if (h < 1.4) continue;
    if (i < 82) {
      const key = (tz < -50 && rnd() < 0.45) ? 'wSnowPine' : (rnd() < 0.62 ? 'wPine' : (rnd() < 0.5 ? 'wOakA' : 'wOakB'));
      place(key, tx, tz, 0.92 + rnd() * 0.55, rnd() * 6.28, 1.15, h - 0.12, false);
    } else if (northRidgeRocks.length < 48) {
      northRidgeRocks.push({ x: tx, y: h - 0.3, z: tz, rot: rnd() * 6.28, sc: 2.2 + rnd() * 2.4 });
    }
  }

  let treesPlaced = 0;
  for (let i = 0; i < 4200 && treesPlaced < 960; i++) {
    const tx = (rnd() - 0.5) * (WORLD_SIZE - 34);
    const tz = (rnd() - 0.5) * (WORLD_SIZE - 34);
    if (getStormwindPolygonSDF(tx, tz) < 5.0) continue;
    if (Math.hypot(tx - IF_CX, tz - IF_CZ) < IF_R + 6) continue;
    if (getWaterMask(tx, tz) > 0.08) continue;
    if (getRoadFactor(tx, tz) > 0.08) continue;
    const h = getTerrainHeight(tx, tz);
    if (h < 1.15) continue;
    if (safeHubs.some(([hx, hz, hr]) => Math.hypot(tx - hx, tz - hz) < hr)) continue;

    const bw = getBiomeWeights(tx, tz);
    const fl = getFloraZones(tx, tz);

    if (fl.meadow > 0.52 && bw.snow < 0.3 && bw.duskwood < 0.3 && rnd() < 0.86) continue;
    if (bw.westfall > 0.5 && rnd() < 0.68) continue;
    if (bw.redridge > 0.5 && rnd() < 0.55) continue;
    if (bw.marsh > 0.5 && rnd() < 0.38) continue;
    if (fl.denseForest < 0.35 && bw.snow < 0.35 && bw.duskwood < 0.4 && rnd() < 0.42) continue;

    let pool = elwynnTrees;
    if (bw.snow > 0.45) pool = snowTrees;
    else if (bw.duskwood > 0.45) pool = duskwoodTrees;
    else if (bw.redridge > 0.45) pool = redridgeTrees;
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
  const anvils = [[-57, 36, 0.4], [-35, 38, -0.8], [-57, 41, 1.2], [6, 185, 0.2], [-42, -166, 0.5]];
  for (const [ax, az, ar] of anvils) place('pAnvil', ax, az, 1.15, ar, 0.85, null, false);
  const alchTables = [[-174, 86, 0.2], [-150, 102, 1.5], [-164, 104, -0.6]];
  for (const [ax, az, ar] of alchTables) place('pAlchemy', ax, az, 1.1, ar, 1.0, null, false);
  for (const [cx, cz, cr] of CAMP_SPOTS) {
    if (getWaterMask(cx, cz) > 0.1) continue;
    place('pTent', cx, cz, 1.15, cr, 1.4, null, false);
    place('pTent', cx + Math.cos(cr + 1.4) * 4.2, cz + Math.sin(cr + 1.4) * 4.2, 1.05, cr + 1.9, 1.3, null, false);
    place('qBonfire', cx + Math.cos(cr) * 3.0, cz + Math.sin(cr) * 3.0, 2.5, 0, 0.9, null, false);
  }
  // Iconic Duel Arena Flags outside Goldshire & Stormwind Valley of Heroes!
  place('pDuelFlag', -26, 182, 1.0, 0.3, 0.4, null, false);
  place('pDuelFlag', -80, 146, 1.0, -0.4, 0.4, null, false);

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
          dummy.scale.set(p.sx ?? p.sc, p.sc, p.sc);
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

  // =========================================================================
  // 10b. RICH ROADSIDE DRESSING PASS (TREES, BUSHES, FLOWERS, LOGS & FENCES ALONG EVERY HIGHWAY!)
  // Strictly kept off roads (getRoadFactor < 0.10), bridges, water & city interiors!
  // =========================================================================
  const roadBerryPts = [], roadFlowerPts = [], roadFernPts = [], roadLogPts = [], roadRockPts = [], roadFencePts = [], roadBarrelPts = [];
  for (let si = 0; si < ROAD_SEGMENTS.length; si++) {
    const s = ROAD_SEGMENTS[si];
    const mx = (s[0] + s[2]) * 0.5, mz = (s[1] + s[3]) * 0.5;
    const dx = s[2] - s[0], dz = s[3] - s[1];
    const segLen = Math.hypot(dx, dz) || 1;
    const nx = -dz / segLen, nz = dx / segLen;
    const roadAng = Math.atan2(dx, dz);

    for (const side of [-1, 1]) {
      // Roadside bushes/flowers/ferns/props along shoulders (offset 4.8..7.8m off centerline)
      const bOff = s[4] * 0.5 + 2.8 + rnd() * 3.0;
      const bx = mx + nx * side * bOff, bz = mz + nz * side * bOff;
      if (Math.abs(bx) < HALF_WORLD - 16 && Math.abs(bz) < HALF_WORLD - 16 &&
          getWaterMask(bx, bz) < 0.06 && getRoadFactor(bx, bz) < 0.10 && !isNearBridgeOrCanal(bx, bz, 5.5)) {
        const bw = getBiomeWeights(bx, bz);
        if (bw.inSW < 0.05 && bw.ironforgePlaza < 0.12) {
          const by = getTerrainHeight(bx, bz);
          if (by > 1.05 && getTerrainSlope(bx, bz) < 0.52) {
            const r = rnd();
            if (bw.snow > 0.45) {
              if (r < 0.35) roadRockPts.push({ x: bx, y: by - 0.14, z: bz, rot: rnd() * 6.28, sc: 1.4 + rnd() * 1.3 });
            } else if (bw.duskwood > 0.40) {
              if (r < 0.45) roadFernPts.push({ x: bx, y: by - 0.05, z: bz, rot: rnd() * 6.28, sc: 1.05 + rnd() * 0.65 });
              else if (r < 0.72) roadLogPts.push({ x: bx, y: by - 0.04, z: bz, rot: roadAng + (rnd() - 0.5) * 0.8, sc: 0.85 + rnd() * 0.45 });
              else if (r < 0.88) roadRockPts.push({ x: bx, y: by - 0.14, z: bz, rot: rnd() * 6.28, sc: 1.3 + rnd() * 1.1 });
            } else {
              if (r < 0.36) roadFlowerPts.push({ x: bx, y: by - 0.05, z: bz, rot: rnd() * 6.28, sc: 1.0 + rnd() * 0.65 });
              else if (r < 0.66) roadBerryPts.push({ x: bx, y: by - 0.05, z: bz, rot: rnd() * 6.28, sc: 1.05 + rnd() * 0.7 });
              else if (r < 0.82) roadFernPts.push({ x: bx, y: by - 0.05, z: bz, rot: rnd() * 6.28, sc: 0.95 + rnd() * 0.55 });
              else if (r < 0.90) roadFencePts.push({ x: bx, y: by, z: bz, rot: roadAng + Math.PI * 0.5, sc: 2.15 });
              else if (r < 0.96) roadBarrelPts.push({ x: bx, y: by, z: bz, rot: rnd() * 6.28, sc: 2.1 });
              else roadLogPts.push({ x: bx, y: by - 0.04, z: bz, rot: roadAng + 0.3, sc: 0.85 + rnd() * 0.4 });
            }
          }
        }
      }

      // Roadside flanking trees every 2nd segment (offset 7.5..11.5m off centerline)
      if ((si + (side > 0 ? 1 : 0)) % 2 === 0 && rnd() < 0.62) {
        const tOff = s[4] * 0.5 + 5.6 + rnd() * 4.2;
        const tx = mx + nx * side * tOff, tz = mz + nz * side * tOff;
        if (Math.abs(tx) < HALF_WORLD - 18 && Math.abs(tz) < HALF_WORLD - 18 &&
            getWaterMask(tx, tz) < 0.06 && getRoadFactor(tx, tz) < 0.08 && !isNearBridgeOrCanal(tx, tz, 6.5)) {
          const bw = getBiomeWeights(tx, tz);
          if (bw.inSW < 0.05 && bw.ironforgePlaza < 0.12) {
            const ty = getTerrainHeight(tx, tz);
            if (ty > 1.15 && getTerrainSlope(tx, tz) < 0.48) {
              let nearBldg = false;
              for (let bi = 0; bi < BUILDING_FOOTPRINTS.length; bi++) {
                const bf = BUILDING_FOOTPRINTS[bi];
                if (Math.hypot(tx - bf.cx, tz - bf.cz) < Math.max(bf.hx, bf.hz) + 4.5) { nearBldg = true; break; }
              }
              if (!nearBldg) {
                let tk = 'wOakA';
                if (bw.snow > 0.45) tk = 'wSnowPine';
                else if (bw.duskwood > 0.40) tk = rnd() < 0.55 ? 'tDead' : 'wPine';
                else if (bw.redridge > 0.40) tk = rnd() < 0.6 ? 'wAutumnOak' : 'wPine';
                else if (bw.westfall > 0.45) tk = rnd() < 0.65 ? 'wAutumnOak' : 'wOakB';
                else if (bw.marsh > 0.45) tk = rnd() < 0.55 ? 'wPine' : 'tDead';
                else if (bw.loch > 0.45) tk = rnd() < 0.65 ? 'wPine' : 'wOakA';
                else tk = rnd() < 0.16 ? 'wCherry' : (rnd() < 0.25 ? 'wOrchard' : (rnd() < 0.55 ? 'wOakA' : 'wOakB'));
                const tsc = tk === 'tDead' ? (1.8 + rnd() * 0.8) : (0.82 + rnd() * 0.36);
                addBatch(tk, tx, ty - 0.12, tz, rnd() * 6.28, tsc);
                blockCircle(tx, tz, 1.05);
              }
            }
          }
        }
      }
    }
  }

  // Flush ALL repeated Stormwind/Ironforge architecture, village houses, canal railings, streetlamps & HD biome trees as GPU InstancedMeshes!
  const instArchChunks = [];
  for (const k of ['swWall','swTower','ifWall','ifTower','swBlue','swPurple','swOrange','swOchre','qHouseA','qHouseB','qHouseC','qHouseD']) {
    instArchChunks.push(...buildInstancedBuckets(k, instBatches[k], 310, 2, true));
  }
  instArchChunks.push(...buildInstancedBuckets('swRailing', instBatches.swRailing, 210, 3, false));
  instArchChunks.push(...buildInstancedBuckets('swLamp', instBatches.swLamp, 195, 4, false));
  for (const k of ['wOakA','wOakB','wPine','wAutumnOak','wOrchard','wSnowPine','wCherry','tDead']) {
    const tChunks = buildInstancedBuckets(k, instBatches[k], 225, 5, true);
    for (const tc of tChunks) tc.userData.isTreeLOD = true;
    instArchChunks.push(...tChunks);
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

  const berryPts = [...roadBerryPts], flowerPts = [...roadFlowerPts], fernPts = [...roadFernPts], logPts = [...roadLogPts], rockPts = [...northRidgeRocks, ...roadRockPts];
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
      if (rockPts.length < 440 && rnd() < 0.24) rockPts.push({ x, y: y - 0.15, z, rot: rnd() * 6.28, sc: 1.6 + rnd() * 1.8 });
      continue;
    }
    if ((fl.meadow > 0.35 || park > 0.45) && flowerPts.length < 1350 && rnd() < 0.62) {
      flowerPts.push({ x, y: y - 0.06, z, rot: rnd() * 6.28, sc: 0.95 + rnd() * 0.72 });
    } else if ((fl.berryPatch > 0.35 || fl.meadow > 0.30) && berryPts.length < 1100 && rnd() < 0.50) {
      berryPts.push({ x, y: y - 0.06, z, rot: rnd() * 6.28, sc: 1.05 + rnd() * 0.75 });
    } else if (fl.denseForest > 0.30 && fernPts.length < 1250 && rnd() < 0.65) {
      fernPts.push({ x, y: y - 0.05, z, rot: rnd() * 6.28, sc: 0.95 + rnd() * 0.65 });
    } else if (fl.denseForest > 0.45 && logPts.length < 220 && rnd() < 0.16) {
      logPts.push({ x, y: y - 0.04, z, rot: rnd() * 6.28, sc: 0.85 + rnd() * 0.55 });
    } else if (rockPts.length < 440 && rnd() < 0.14) {
      rockPts.push({ x, y: y - 0.15, z, rot: rnd() * 6.28, sc: 1.5 + rnd() * 1.8 });
    }
  }

  const fineFloraChunks = [
    ...buildInstancedBuckets('fBerry',  berryPts,       96, 6, false),
    ...buildInstancedBuckets('fFlower', flowerPts,      96, 6, false),
    ...buildInstancedBuckets('fFern',   fernPts,        88, 6, false),
    ...buildInstancedBuckets('fLog',    logPts,         96, 5, false),
    ...buildInstancedBuckets('tRock1',  rockPts,       145, 5, false),
    ...buildInstancedBuckets('qFence',  roadFencePts,   95, 5, false),
    ...buildInstancedBuckets('qBarrel', roadBarrelPts,  90, 5, false),
  ];
  for (const ffc of fineFloraChunks) ffc.userData.isFineLOD = true;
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

  // Subtle Pooled Dynamic PointLights (world-baked uLightMap handles global warm city glow at ALL zoom levels!)
  const POINT_LIGHT_POOL = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xffb347, 0, 28, 1.45);
    pl.position.set(0, -100, 0);
    scene.add(pl);
    POINT_LIGHT_POOL.push(pl);
  }

  function updateStreetLights(camPos, lampGlow, clock, highGfx = true) {
    glowStarMat.opacity   = Math.min(0.95, 0.28 + lampGlow * 0.36);
    groundPoolMat.opacity = Math.min(0.34, Math.max(0.06, (lampGlow - 0.18) * 0.16));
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
        pl.intensity = ls.baseInt * 0.45 * lampGlow * flicker;
      } else {
        pl.intensity = 0;
      }
    }
  }

  // =========================================================================
  // 11. WORLD-WIDE FEAST OF WINTER VEIL (GPU-INSTANCED ACROSS ALL 7 ZONES — ZERO ASSETS REMOVED!)
  // =========================================================================
  const winterVeilGroup = new THREE.Group();
  winterVeilGroup.name = 'WinterVeilDecor';
  const xPineMat  = new THREE.MeshStandardMaterial({ color: 0x165b33, roughness: 0.78 });
  const xTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.90 });
  const xGoldMat  = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.6 });
  const xRedMat   = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.30, metalness: 0.2 });
  const xBlueMat  = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1e3a8a, emissiveIntensity: 0.35, roughness: 0.30, metalness: 0.2 });
  const xSnowMat  = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 });
  const xCoalMat  = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const xCarMat   = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });

  const xMatList = {
    trunk: [], cone: [], garland: [], star: [],
    orbRed: [], orbGold: [], orbBlue: [],
    boxRed: [], boxGold: [], boxBlue: [],
    snowBall: [], scarf: [], nose: [], hat: [],
    wreathRing: [], wreathBow: [], caneStem: [], caneHook: [],
  };
  const _xm = new THREE.Matrix4(), _xp = new THREE.Vector3(), _xq = new THREE.Quaternion(), _xs = new THREE.Vector3(), _xe = new THREE.Euler();
  const pushX = (arr, x, y, z, rx, ry, rz, sx, sy, sz) => {
    _xe.set(rx, ry, rz); _xq.setFromEuler(_xe); _xp.set(x, y, z); _xs.set(sx, sy, sz);
    _xm.compose(_xp, _xq, _xs);
    arr.push(_xm.clone());
  };

  // Decorated Winter Veil Christmas Trees across ALL 7 zones — using real HD sculpted PBR pine trees (MODELS.wPine) instead of primitive cones!
  const XMAS_TREES = [
    [-112,  86, 1.08, swY],               // Stormwind Trade Plaza
    [-122,  34, 1.15, swY],               // Stormwind Cathedral Square
    [-162,  96, 0.92, swY],               // Stormwind Mage Quarter
    [ -46,  86, 0.92, swY],               // Stormwind Old Town
    [   2, 184, 0.98, null],              // Elwynn · Goldshire Village Square
    [  58, 108, 0.90, null],              // Elwynn · Northshire Abbey Courtyard
    [ 226, 184, 0.92, null],              // Elwynn · Eastvale Logging Camp
    [-164, 244, 0.95, null],              // Westfall · Sentinel Hill
    [IF_CX + 12, IF_CZ + 31, 1.12, ifY],  // Ironforge · Commons
    [IF_CX - 12, IF_CZ - 31, 1.02, ifY],  // Ironforge · Hall of Explorers
    [ -18, -112, 0.95, null],             // Dun Morogh · Kharanos Village
    [ 146, -100, 0.95, null],             // Loch Modan · Thelsamar Square
    [-178, -372, 0.95, null],             // Wetlands · Menethil Harbor Plaza
    [ 364,  134, 0.96, null],             // Redridge · Lakeshire Town Square
    [ 112,  348, 0.96, null],             // Duskwood · Darkshire Town Square
  ];
  const tiers = [[3.0, 2.8, 2.7], [2.4, 2.6, 4.7], [1.75, 2.3, 6.6], [1.1, 1.9, 8.4]];
  const orbBuckets = [xMatList.orbRed, xMatList.orbGold, xMatList.orbBlue];
  const boxBuckets = [xMatList.boxRed, xMatList.boxGold, xMatList.boxBlue];
  const xPinePts = [];

  for (const [tx, tz, sc, yO] of XMAS_TREES) {
    const y = yO !== null ? yO : getTerrainHeight(tx, tz);
    xPinePts.push({ x: tx, y, z: tz, rot: (tx * 0.13) % 6.28, sc: sc * 0.96 });
    for (let ti = 0; ti < tiers.length; ti++) {
      const [r, h, cy] = tiers[ti];
      pushX(xMatList.garland, tx, y + (cy - h * 0.22) * sc, tz, Math.PI * 0.5, 0, 0, r * 0.78 * sc, r * 0.78 * sc, sc);
      const nOrbs = 7 - ti;
      for (let oi = 0; oi < nOrbs; oi++) {
        const oa = (oi / nOrbs) * Math.PI * 2 + ti * 0.6;
        pushX(orbBuckets[(oi + ti) % 3], tx + Math.cos(oa) * r * 0.80 * sc, y + (cy - h * 0.24) * sc, tz + Math.sin(oa) * r * 0.80 * sc, 0, 0, 0, sc * 1.05, sc * 1.05, sc * 1.05);
      }
    }
    pushX(xMatList.star, tx, y + 10.6 * sc, tz, 0, 0, 0, sc * 1.1, sc * 1.1, sc * 1.1);
    for (let gi = 0; gi < 6; gi++) {
      const ga = (gi / 6) * Math.PI * 2 + 0.3;
      const bw = (0.7 + (gi % 3) * 0.22) * sc, bh = (0.55 + (gi % 2) * 0.28) * sc;
      const bx = tx + Math.cos(ga) * 2.2 * sc, bz = tz + Math.sin(ga) * 2.2 * sc;
      pushX(boxBuckets[gi % 3], bx, y + bh * 0.5, bz, 0, ga * 1.4, 0, bw, bh, bw);
      pushX(xMatList.boxGold, bx, y + bh * 0.5, bz, 0, ga * 1.4, 0, bw + 0.04, bh + 0.04, bw * 0.22);
    }
    lightSources.push({ x: tx, y: y + 5.5 * sc, z: tz, color: 0xffd166, baseInt: 5.0, isFire: false });
  }
  // Attach GPU-instanced HD PBR pine trees directly into winterVeilGroup so #xmasBtn toggles them cleanly!
  if (MODELS.wPine && xPinePts.length) {
    MODELS.wPine.updateMatrixWorld(true);
    const _dm = new THREE.Object3D(), _mf = new THREE.Matrix4();
    MODELS.wPine.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, xPinePts.length);
      for (let i = 0; i < xPinePts.length; i++) {
        const p = xPinePts[i];
        _dm.position.set(p.x, p.y, p.z); _dm.rotation.set(0, p.rot, 0); _dm.scale.setScalar(p.sc); _dm.updateMatrix();
        _mf.multiplyMatrices(_dm.matrix, o.matrixWorld);
        im.setMatrixAt(i, _mf);
      }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true; im.frustumCulled = false;
      winterVeilGroup.add(im);
    });
  }

  // Jolly Snowmen across ALL 7 zones & crossroads!
  const XMAS_SNOWMEN = [
    [-104, 106, 0.4, swY], [-86, 106, -0.4, swY], [-116, 18, 0.3, swY], [-152, 86, 0.8, swY],
    [-20, 180, 0.5, null], [64, 114, -0.5, null], [220, 192, 0.3, null],
    [-156, 240, 0.6, null], [-196, 282, -0.4, null],
    [-38, -116, 0.3, null], [-108, -70, 0.2, null],
    [IF_CX - 12, IF_CZ + 31, -0.4, ifY], [IF_CX + 12, IF_CZ - 31, 0.4, ifY],
    [138, -106, 0.5, null], [-186, -366, 0.2, null], [356, 142, -0.3, null], [104, 354, 0.4, null],
  ];
  for (const [sx, sz, sr, yO] of XMAS_SNOWMEN) {
    const y = yO !== null ? yO : getTerrainHeight(sx, sz);
    pushX(xMatList.snowBall, sx, y + 0.60, sz, 0, sr, 0, 0.68, 0.68, 0.68);
    pushX(xMatList.snowBall, sx, y + 1.45, sz, 0, sr, 0, 0.50, 0.50, 0.50);
    pushX(xMatList.snowBall, sx, y + 2.12, sz, 0, sr, 0, 0.35, 0.35, 0.35);
    pushX(xMatList.scarf, sx, y + 1.82, sz, Math.PI * 0.5, sr, 0, 1, 1, 1);
    pushX(xMatList.nose, sx + Math.sin(sr) * 0.42, y + 2.12, sz + Math.cos(sr) * 0.42, Math.PI * 0.5, 0, -sr, 1, 1, 1);
    pushX(xMatList.hat, sx, y + 2.60, sz, 0, sr, 0, 1, 1, 1);
  }

  // Festive Candy Canes flanking city gates, bridges & village entrances world-wide!
  const XMAS_CANES = [
    [-104, 118, swY], [-88, 118, swY], [-104, 140, null], [-88, 140, null],
    [-16, 188, null], [ -4, 188, null], [54, 102, null], [232, 180, null],
    [-160, 250, null], [-36, -172, null], [-20, -172, null],
    [IF_CX - 6, IF_CZ + 31, ifY], [IF_CX + 6, IF_CZ + 31, ifY],
    [142, -108, null], [-174, -370, null], [358, 134, null], [116, 352, null],
    [-34, -110, null], [-96, 198, null], [326, 186, null],
  ];
  for (let ci = 0; ci < XMAS_CANES.length; ci++) {
    const [cx, cz, yO] = XMAS_CANES[ci];
    const y = yO !== null ? yO : getTerrainHeight(cx, cz);
    const ry = (ci % 2 === 0 ? 0.3 : -0.3) + ci * 0.25;
    pushX(xMatList.caneStem, cx, y + 1.1, cz, 0, ry, 0, 1, 1, 1);
    pushX(xMatList.caneHook, cx, y + 2.18, cz, 0, ry, 0, 1, 1, 1);
  }

  // Festive Gate & Landmark Wreaths across Eastern Kingdoms
  for (const [wx, wy, wz, rotY, sc] of [
    [-96, swY + 9.2, 119.5, 0, 1.45],
    [-108, swY + 8.5, 0.5, 0, 1.35],
    [IF_CX, ifY + 10.2, IF_CZ + IF_R + 6, 0, 1.55],
    [-10, getTerrainHeight(-10, 192) + 4.8, 186, 0, 1.1],
    [146, getTerrainHeight(146, -104) + 4.8, -108, 0, 1.1],
    [364, getTerrainHeight(364, 138) + 4.8, 132, 0, 1.1],
    [112, getTerrainHeight(112, 356) + 4.8, 350, 0, 1.1],
  ]) {
    pushX(xMatList.wreathRing, wx, wy, wz, 0, rotY, 0, sc, sc, sc);
    pushX(xMatList.wreathBow, wx, wy - 0.88 * sc, wz, 0, rotY, 0, sc, sc, sc);
  }

  const addXInst = (geo, mat, mats, castShadow = false) => {
    if (!mats.length) return;
    const im = new THREE.InstancedMesh(geo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = castShadow;
    im.frustumCulled = false;
    winterVeilGroup.add(im);
  };
  addXInst(new THREE.CylinderGeometry(0.45, 0.62, 1.8, 8), xTrunkMat, xMatList.trunk);
  addXInst(new THREE.ConeGeometry(1.0, 1.0, 10), xPineMat, xMatList.cone, true);
  addXInst(new THREE.TorusGeometry(1.0, 0.09, 6, 16), xGoldMat, xMatList.garland);
  addXInst(new THREE.OctahedronGeometry(0.62, 0), xGoldMat, xMatList.star);
  addXInst(new THREE.SphereGeometry(0.20, 8, 6), xRedMat, xMatList.orbRed);
  addXInst(new THREE.SphereGeometry(0.20, 8, 6), xGoldMat, xMatList.orbGold);
  addXInst(new THREE.SphereGeometry(0.20, 8, 6), xBlueMat, xMatList.orbBlue);
  addXInst(new THREE.BoxGeometry(1, 1, 1), xRedMat, xMatList.boxRed);
  addXInst(new THREE.BoxGeometry(1, 1, 1), xGoldMat, xMatList.boxGold);
  addXInst(new THREE.BoxGeometry(1, 1, 1), xBlueMat, xMatList.boxBlue);
  addXInst(new THREE.SphereGeometry(1.0, 10, 8), xSnowMat, xMatList.snowBall);
  addXInst(new THREE.TorusGeometry(0.36, 0.08, 6, 12), xRedMat, xMatList.scarf);
  addXInst(new THREE.ConeGeometry(0.06, 0.34, 6), xCarMat, xMatList.nose);
  addXInst(new THREE.CylinderGeometry(0.28, 0.36, 0.48, 10), xCoalMat, xMatList.hat);
  addXInst(new THREE.TorusGeometry(0.95, 0.24, 8, 16), xPineMat, xMatList.wreathRing);
  addXInst(new THREE.BoxGeometry(0.75, 0.42, 0.32), xRedMat, xMatList.wreathBow);
  addXInst(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 8), xRedMat, xMatList.caneStem);
  addXInst(new THREE.TorusGeometry(0.28, 0.11, 6, 12, Math.PI), xSnowMat, xMatList.caneHook);
  scene.add(winterVeilGroup);

  // Drifting High-Altitude Fluffy Clouds across 960m Eastern Kingdoms
  const clouds = [];
  for (let i = 0; i < 24; i++) {
    const cm = MODELS.cloud.clone();
    cm.position.set((i / 24 - 0.5) * 980, 74 + (i % 4) * 10, (rnd() - 0.5) * 860);
    cm.scale.setScalar(8.5 + (i % 4) * 3.0);
    cm.rotation.y = rnd() * Math.PI * 2;
    scene.add(cm);
    clouds.push({ mesh: cm, speed: 0.8 + (i % 4) * 0.35 });
  }

  return { propChunks, clutterChunks, floraChunks, fineFloraChunks, instArchChunks, perchedGryphons, clouds, lightSources, winterVeilGroup, dressHouse, updateStreetLights, setEcoFloraDensity };
}
