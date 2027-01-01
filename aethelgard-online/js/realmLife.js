// =========================================================================
// WOW: FOREVER — LIVING REALM SYSTEMS (PROFESSIONS, CRITTERS, WEATHER,
// MINIMAP & PROCEDURAL AMBIENT AUDIO)
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y, SW_CX, SW_CZ,
  getTerrainHeight, getTerrainSlope, getWaterMask, getRoadFactor,
  getBiomeWeights, getZoneNameAt, isPointBlocked, clampWalkablePos,
  getIronforgeLavaMask
} from './world.js?v=18';

// -------------------------------------------------------------------------
// 1. PROFESSION NODES: HERBS, ORE VEINS, FISHING SPOTS & CRAFTING STATIONS
// -------------------------------------------------------------------------
export const CRAFT_STATIONS = [
  { id: 'sw_anvil1', type: 'blacksmith', label: 'Stormwind Forge Anvil', x: -56, z: 32, items: ['Copper Shortsword', 'Bronze Battleaxe', 'Rough Sharpening Stone', 'Iron Buckler'] },
  { id: 'sw_anvil2', type: 'blacksmith', label: 'Dwarven District Anvil', x: -36, z: 32, items: ['Silvered Bronze Mace', 'Runed Copper Breastplate', 'Heavy Grinding Stone'] },
  { id: 'sw_anvil3', type: 'blacksmith', label: 'Royal Armory Anvil', x: -56, z: 38, items: ['Stormwind Guard Shield', 'Tempered Steel Blade'] },
  { id: 'gs_anvil',  type: 'blacksmith', label: 'Goldshire Smithy', x: 4, z: 189, items: ['Copper Dagger', 'Rough Weightstone'] },
  { id: 'if_anvil1', type: 'blacksmith', label: 'Ironforge Great Anvil', x: -24, z: -236, items: ['Dwarven Waraxe', 'Mithril Coif', 'Truesilver Champion'] },
  { id: 'if_anvil2', type: 'blacksmith', label: 'Great Forge Molten Smithy', x: -33, z: -244, items: ['Dark Iron Sunderer', 'Thorium Shield Spike', 'Arcanite Reaper'] },
  { id: 'sw_alch1',  type: 'alchemy',    label: 'Mage Quarter Alchemy', x: -172, z: 85, items: ['Minor Healing Potion', 'Elixir of Lion\'s Strength', 'Swiftness Potion'] },
  { id: 'sw_alch2',  type: 'alchemy',    label: 'Arcane Apothecary', x: -150, z: 102, items: ['Minor Mana Potion', 'Elixir of Wisdom', 'Frost Oil'] },
  { id: 'sw_alch3',  type: 'alchemy',    label: 'Cathedral Herb Table', x: -166, z: 102, items: ['Lesser Healing Potion', 'Troll\'s Blood Potion'] },
];

export const FISHING_SPOTS = [
  { x: -220, z: 42, wx: -230, wz: 40, name: 'Stormwind Harbor' },
  { x: -220, z: 54, wx: -230, wz: 56, name: 'Stormwind Harbor' },
  { x:  -84, z: 76.2, wx: -84, wz: 70, name: 'Stormwind Canal' },
  { x: -119, z: 63.8, wx: -119, wz: 70, name: 'Stormwind Canal' },
  { x:   45, z: 192, wx:  54, wz: 192, name: 'Crystal Lake' },
  { x:   62, z: 173, wx:  62, wz: 182, name: 'Crystal Lake' },
  { x:   78, z: 195, wx:  70, wz: 195, name: 'Crystal Lake' },
  { x:  160, z: 124, wx: 168, wz: 124, name: 'Stone Cairn Lake' },
  { x:  184, z: 100, wx: 184, wz: 108, name: 'Stone Cairn Lake' },
  { x:  356, z: 162, wx: 362, wz: 174, name: 'Lake Everstill' },
  { x:  182, z: -124, wx: 192, wz: -124, name: 'The Loch' },
  { x: -190, z: -260, wx: -198, wz: -258, name: 'Menethil Harbor' },
  { x: -190, z: -268, wx: -198, wz: -270, name: 'Menethil Harbor' },
];

export const DUEL_ARENAS = [
  { name: 'Goldshire Gates', x: -24, z: 186 },
  { name: 'Stormwind Gates', x: -76, z: 142 },
];

export const DUNGEON_MEETING_SPOT = { name: 'Deadmines Entrance (Moonbrook)', x: -198, z: 284 };

export function buildGatherNodes(scene, MODELS) {
  const nodes = [];
  let s = 424242;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // 42 Herb Nodes (Peacebloom & Silverleaf) + 24 Copper Ore Veins across all zones
  let herbs = 0, ores = 0;
  for (let tries = 0; tries < 900 && (herbs < 42 || ores < 24); tries++) {
    const x = (rnd() - 0.5) * (WORLD_SIZE - 44);
    const z = (rnd() - 0.5) * (WORLD_SIZE - 44);
    if (getWaterMask(x, z) > 0.08 || getRoadFactor(x, z) > 0.16) continue;
    const bw = getBiomeWeights(x, z);
    if (bw.inSW > 0.08 || bw.ironforgePlaza > 0.2) continue;
    const y = getTerrainHeight(x, z);
    if (y < 1.1 || getTerrainSlope(x, z) > 0.58 || isPointBlocked(x, z, 1.2)) continue;

    const isOre = ores < 24 && (bw.snow > 0.3 || bw.loch > 0.3 || y > 5.5 || (herbs >= 42));
    if (isOre && MODELS.pCopperOre) {
      const m = MODELS.pCopperOre.clone();
      m.position.set(x, y - 0.06, z);
      m.rotation.y = rnd() * Math.PI * 2;
      m.scale.setScalar(0.88 + rnd() * 0.32);
      scene.add(m);
      nodes.push({ id: nodes.length + 1, type: 'mining', name: 'Copper Vein', item: 'Copper Ore', x, y, z, mesh: m, respawn: 0 });
      ores++;
    } else if (herbs < 42 && bw.snow < 0.45 && MODELS.pPeacebloom && MODELS.pSilverleaf) {
      const isSilver = rnd() > 0.52;
      const m = (isSilver ? MODELS.pSilverleaf : MODELS.pPeacebloom).clone();
      m.position.set(x, y - 0.02, z);
      m.rotation.y = rnd() * Math.PI * 2;
      m.scale.setScalar(1.05 + rnd() * 0.35);
      scene.add(m);
      nodes.push({
        id: nodes.length + 1, type: 'herbalism',
        name: isSilver ? 'Silverleaf' : 'Peacebloom',
        item: isSilver ? 'Silverleaf' : 'Peacebloom',
        x, y, z, mesh: m, respawn: 0,
      });
      herbs++;
    }
  }

  // Pooled Fishing Bobbers (14 visible at once)
  const bobGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const bobMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const ringGeo = new THREE.RingGeometry(0.18, 0.34, 12); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const bobberPool = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bobGeo, bobMat);
    const r = new THREE.Mesh(ringGeo, ringMat);
    r.position.y = 0.02;
    g.add(b); g.add(r);
    g.visible = false;
    scene.add(g);
    bobberPool.push({ grp: g, ring: r });
  }

  return { nodes, bobberPool };
}

// -------------------------------------------------------------------------
// 2. AMBIENT CRITTERS: RABBITS, FOREST DEER, CIRCLING BIRDS & LAKE DUCKS
// -------------------------------------------------------------------------
export function buildCritters(scene, MODELS) {
  const critters = [];
  let s = 777123;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // 18 Hopping Rabbits in Elwynn & Westfall meadows
  if (MODELS.pRabbit) {
    for (let i = 0; i < 18; i++) {
      const rx = -180 + rnd() * 380, rz = 125 + rnd() * 165;
      if (getWaterMask(rx, rz) > 0.05 || isPointBlocked(rx, rz, 1.0)) continue;
      const [x, z] = clampWalkablePos(rx, rz, 0.5);
      const m = MODELS.pRabbit.clone();
      m.scale.setScalar(1.0 + rnd() * 0.25);
      const y = getTerrainHeight(x, z);
      m.position.set(x, y, z);
      scene.add(m);
      critters.push({ kind: 'rabbit', mesh: m, homeX: x, homeZ: z, x, z, tx: x, tz: z, rot: rnd() * 6.28, timer: rnd() * 3, phase: rnd() * 6.28 });
    }
  }

  // 10 Forest Deer / Stags / Foxes
  const wildKeys = ['aDeer', 'aStag', 'aFox'].filter(k => MODELS[k]);
  if (wildKeys.length) {
    const spots = [[25,155],[110,165],[170,195],[-130,185],[-190,225],[95,-75],[165,-75],[-85,-95],[-40,-245],[65,-245]];
    spots.forEach(([sx, sz], i) => {
      const [x, z] = clampWalkablePos(sx, sz, 0.8);
      const key = wildKeys[i % wildKeys.length];
      const m = MODELS[key].clone();
      m.scale.setScalar(key === 'aFox' ? 0.52 : 0.68);
      m.position.set(x, getTerrainHeight(x, z), z);
      scene.add(m);
      critters.push({ kind: 'deer', mesh: m, homeX: x, homeZ: z, x, z, tx: x, tz: z, rot: rnd() * 6.28, timer: 1 + rnd() * 4, phase: rnd() * 6.28 });
    });
  }

  // 12 Lake Ducks gliding on Crystal Lake, Stone Cairn Lake & Stormwind Canals
  const duckGeo = new THREE.SphereGeometry(0.24, 7, 5); duckGeo.scale(1.0, 0.65, 1.45);
  const duckMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
  const lakeCenters = [[62, 192, 9], [184, 124, 15], [214, -124, 18], [-118, 70, 2.0]];
  for (let i = 0; i < 12; i++) {
    const [lx, lz, lr] = lakeCenters[i % lakeCenters.length];
    const m = new THREE.Mesh(duckGeo, duckMat);
    scene.add(m);
    critters.push({ kind: 'duck', mesh: m, cx: lx, cz: lz, rad: lr * (0.4 + rnd() * 0.5), ang: rnd() * 6.28, spd: (0.14 + rnd() * 0.14) * (i % 2 ? 1 : -1) });
  }

  // 28 Soaring Birds in overhead flocks (1 single InstancedMesh!)
  const birdPos = new Float32Array([
    0, 0, 0.35,  -0.75, 0.18, -0.2,  0, 0, -0.25,
    0, 0, 0.35,   0, 0, -0.25,       0.75, 0.18, -0.2,
  ]);
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.BufferAttribute(birdPos, 3));
  birdGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });
  const birdIM = new THREE.InstancedMesh(birdGeo, birdMat, 28);
  birdIM.frustumCulled = false;
  scene.add(birdIM);
  const birds = [];
  const flockCenters = [[-100, 60], [10, 185], [-160, 230], [170, 140], [-30, -140], [-140, -250]];
  for (let i = 0; i < 28; i++) {
    const fc = flockCenters[i % flockCenters.length];
    birds.push({ cx: fc[0], cz: fc[1], rad: 18 + rnd() * 34, y: 24 + rnd() * 20, ang: rnd() * 6.28, spd: 0.22 + rnd() * 0.18, phase: rnd() * 6.28 });
  }
  const dummy = new THREE.Object3D();

  function update(dt, simClock, camPos) {
    for (let i = 0; i < critters.length; i++) {
      const c = critters[i];
      if (c.kind === 'duck') {
        c.ang += c.spd * dt;
        const dx = c.cx + Math.cos(c.ang) * c.rad;
        const dz = c.cz + Math.sin(c.ang) * c.rad;
        c.mesh.position.set(dx, WATER_Y + 0.08 + Math.sin(simClock * 3 + i) * 0.03, dz);
        c.mesh.rotation.y = -c.ang + (c.spd > 0 ? 0 : Math.PI);
        continue;
      }
      const dCam2 = (c.x - camPos.x) ** 2 + (c.z - camPos.z) ** 2;
      c.mesh.visible = dCam2 < 145 * 145;
      if (!c.mesh.visible) continue;
      c.timer -= dt;
      if (c.timer <= 0) {
        c.timer = (c.kind === 'rabbit' ? 2.2 : 4.0) + Math.random() * 3.5;
        const rad = c.kind === 'rabbit' ? 9 : 16;
        const [nx, nz] = clampWalkablePos(c.homeX + (Math.random() - 0.5) * rad * 2, c.homeZ + (Math.random() - 0.5) * rad * 2, 0.5);
        c.tx = nx; c.tz = nz;
      }
      const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
      let hop = 0;
      if (d > 0.5) {
        const spd = c.kind === 'rabbit' ? 2.4 : 2.1;
        const st = Math.min(d, spd * dt);
        c.x += (dx / d) * st; c.z += (dz / d) * st;
        c.rot = Math.atan2(dx, dz);
        if (c.kind === 'rabbit') hop = Math.abs(Math.sin(simClock * 11 + c.phase)) * 0.34;
      }
      c.mesh.position.set(c.x, getTerrainHeight(c.x, c.z) + hop, c.z);
      c.mesh.rotation.y = c.rot;
    }
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.ang += b.spd * dt;
      const bx = b.cx + Math.cos(b.ang) * b.rad;
      const bz = b.cz + Math.sin(b.ang) * b.rad;
      const by = b.y + Math.sin(simClock * 2.2 + b.phase) * 1.4;
      dummy.position.set(bx, by, bz);
      dummy.rotation.set(0, -b.ang, Math.sin(simClock * 9 + b.phase) * 0.32);
      dummy.scale.setScalar(1.0);
      dummy.updateMatrix();
      birdIM.setMatrixAt(i, dummy.matrix);
    }
    birdIM.instanceMatrix.needsUpdate = true;
  }

  return { critters, update };
}

// -------------------------------------------------------------------------
// 3. ZONE-AWARE WEATHER SYSTEM (CRISP SNOWFLAKE & RAINDROP STREAK SPRITES!)
// -------------------------------------------------------------------------
function createSnowflakeSpriteTex() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, S * 0.46);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(0.35, 'rgba(232, 244, 255, 0.65)');
  g.addColorStop(0.75, 'rgba(210, 232, 255, 0.14)');
  g.addColorStop(1.0, 'rgba(210, 232, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // Crisp 6-pointed crystal star arms + feathered branches
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -S * 0.39); ctx.stroke();
    ctx.lineWidth = 2.6;
    for (const frac of [0.18, 0.29]) {
      const y = -S * frac;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(-10, y - 9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(10, y - 9); ctx.stroke();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRainStreakSpriteTex() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(-0.14);
  const g = ctx.createLinearGradient(0, -S * 0.46, 0, S * 0.46);
  g.addColorStop(0.0, 'rgba(180, 218, 255, 0.0)');
  g.addColorStop(0.25, 'rgba(196, 228, 255, 0.52)');
  g.addColorStop(0.75, 'rgba(235, 246, 255, 0.92)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6, S * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildWeatherSystem(scene) {
  const N = 720;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 90;
    pos[i * 3 + 1] = Math.random() * 44;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const snowTex = createSnowflakeSpriteTex();
  const rainTex = createRainStreakSpriteTex();
  const mat = new THREE.PointsMaterial({
    color: 0xdbeafe,
    map: rainTex,
    size: 1.15,
    transparent: true,
    opacity: 0.0,
    alphaTest: 0.02,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  let mode = 'auto'; // 'auto' | 'clear' | 'rain' | 'snow'
  let rainCycleT = 0;
  let lastSpriteType = 'rain';

  function setMode(m) { mode = m; }
  function getMode() { return mode; }

  function update(dt, camPos, highGfx) {
    rainCycleT += dt;
    const bw = getBiomeWeights(camPos.x, camPos.z);
    let active = 'clear';
    if (mode === 'rain') active = 'rain';
    else if (mode === 'snow') active = 'snow';
    else if (mode === 'auto') {
      if (bw.snow > 0.35) active = 'snow';
      else if (bw.marsh > 0.35 || bw.duskwood > 0.45) active = 'rain';
      else if (Math.sin(rainCycleT * 0.035) > 0.68) active = 'rain';
    }

    if (active === 'clear') {
      mat.opacity = Math.max(0, mat.opacity - dt * 1.2);
      pts.visible = mat.opacity > 0.02;
      return active;
    }

    pts.visible = true;
    const isSnow = active === 'snow';
    if ((isSnow ? 'snow' : 'rain') !== lastSpriteType) {
      lastSpriteType = isSnow ? 'snow' : 'rain';
      mat.map = isSnow ? snowTex : rainTex;
      mat.needsUpdate = true;
    }
    mat.color.setHex(isSnow ? 0xffffff : 0xb6d8ff);
    mat.size = isSnow ? (highGfx ? 0.92 : 0.72) : (highGfx ? 1.55 : 1.25);
    mat.opacity = Math.min(isSnow ? 0.86 : 0.62, mat.opacity + dt * 0.9);
    const fallSpd = isSnow ? 4.8 : 28.0;
    const drift = isSnow ? 2.2 : 3.6;
    const p = geo.attributes.position.array;
    const cx = camPos.x, cy = camPos.y, cz = camPos.z;
    for (let i = 0; i < N; i++) {
      let x = p[i * 3] + Math.sin(rainCycleT + i) * drift * dt;
      let y = p[i * 3 + 1] - fallSpd * dt;
      let z = p[i * 3 + 2] + drift * 0.4 * dt;
      if (y < Math.max(0, cy - 18)) y = cy + 20 + Math.random() * 14;
      if (x - cx > 46) x -= 92; else if (x - cx < -46) x += 92;
      if (z - cz > 46) z -= 92; else if (z - cz < -46) z += 92;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
    return active;
  }

  return { setMode, getMode, update, snowTex, rainTex, mat };
}

// -------------------------------------------------------------------------
// 4. COMPACT WOW MINIMAP (PRE-BAKED TERRAIN + LIVE DOTS + CLICK TO JUMP!)
// -------------------------------------------------------------------------
export function createMinimap(canvasEl, zoneLabelEl, onJump) {
  const S = canvasEl.width;
  const ctx = canvasEl.getContext('2d');
  const bg = document.createElement('canvas');
  bg.width = S; bg.height = S;
  const bctx = bg.getContext('2d');
  const img = bctx.createImageData(S, S);
  const d = img.data;

  for (let py = 0; py < S; py++) {
    const wz = (py / (S - 1) - 0.5) * WORLD_SIZE;
    for (let px = 0; px < S; px++) {
      const wx = (px / (S - 1) - 0.5) * WORLD_SIZE;
      const idx = (py * S + px) * 4;
      const wm = getWaterMask(wx, wz);
      const lm = getIronforgeLavaMask(wx, wz);
      let r = 68, g = 122, b = 52;
      if (lm > 0.25) { r = 248; g = 112; b = 24; }
      else if (wm > 0.35) { r = 30; g = 88; b = 148; }
      else {
        const bw = getBiomeWeights(wx, wz);
        if (bw.inSW > 0.4) { r = 176; g = 166; b = 142; }
        else if (bw.ironforgePlaza > 0.4) { r = 132; g = 136; b = 148; }
        else if (bw.redridge > 0.4) { r = 176; g = 96; b = 54; }
        else if (bw.duskwood > 0.4) { r = 52; g = 66; b = 78; }
        else if (bw.snow > 0.4) { r = 212; g = 226; b = 240; }
        else if (bw.westfall > 0.4) { r = 188; g = 148; b = 68; }
        else if (bw.marsh > 0.4) { r = 56; g = 98; b = 82; }
        else if (bw.loch > 0.4) { r = 84; g = 124; b = 66; }
        const rd = getRoadFactor(wx, wz);
        if (rd > 0.25) { r = r * 0.4 + 178 * 0.6; g = g * 0.4 + 148 * 0.6; b = b * 0.4 + 104 * 0.6; }
      }
      d[idx] = r; d[idx + 1] = g; d[idx + 2] = b; d[idx + 3] = 255;
    }
  }
  bctx.putImageData(img, 0, 0);

  canvasEl.addEventListener('click', (e) => {
    const rect = canvasEl.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    const wx = (u - 0.5) * WORLD_SIZE;
    const wz = (v - 0.5) * WORLD_SIZE;
    onJump(wx, wz);
  });

  function draw(bots, npcs, parties, camTarget) {
    ctx.drawImage(bg, 0, 0);
    const toPx = (v) => ((v + HALF_WORLD) / WORLD_SIZE) * S;

    // NPC dots (subtle gold)
    ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
    for (let i = 0; i < npcs.length; i += 2) {
      const n = npcs[i];
      ctx.fillRect(toPx(n.x) - 1, toPx(n.z) - 1, 2, 2);
    }
    // Player dots (bright green or party color!)
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (b.partyId) {
        const p = parties.find(pt => pt.id === b.partyId);
        ctx.fillStyle = p ? p.css : '#4ade80';
      } else {
        ctx.fillStyle = '#4ade80';
      }
      ctx.fillRect(toPx(b.x) - 1, toPx(b.z) - 1, 2, 2);
    }
    // Camera target marker
    const cx = toPx(camTarget.x), cz = toPx(camTarget.z);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cz, 4.5, 0, Math.PI * 2); ctx.stroke();
    if (zoneLabelEl) zoneLabelEl.textContent = getZoneNameAt(camTarget.x, camTarget.z);
  }

  return { draw };
}

// -------------------------------------------------------------------------
// 5. PROCEDURAL WEB AUDIO AMBIENT SOUND (OFF BY DEFAULT, ZERO ASSETS!)
// -------------------------------------------------------------------------
export function createAmbientAudio() {
  let ctx = null, master = null, windFilter = null, enabled = false, chirpTimer = 0;

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.0;
    master.connect(ctx.destination);

    // Filtered pink-ish wind noise bed
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      ch[i] = (b0 + b1 + b2) * 0.25;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 420;
    const windGain = ctx.createGain(); windGain.gain.value = 0.28;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    src.start();
    return true;
  }

  function toggle() {
    if (!ctx && !init()) return false;
    enabled = !enabled;
    if (enabled && ctx.state === 'suspended') ctx.resume();
    master.gain.setTargetAtTime(enabled ? 0.35 : 0.0, ctx.currentTime, 0.25);
    return enabled;
  }

  function playChirp(inCity, isNight) {
    if (!ctx || !enabled) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    if (inCity) {
      // Soft distant forge clink or bell chime
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(580 + Math.random() * 240, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.04, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
      osc.connect(g); g.connect(master);
      osc.start(now); osc.stop(now + 0.36);
    } else {
      // Gentle bird chirp (day) or cricket (night)
      osc.type = 'sine';
      const f0 = isNight ? 3600 : (1700 + Math.random() * 900);
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * (isNight ? 1.02 : 1.32), now + 0.09);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.032, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g); g.connect(master);
      osc.start(now); osc.stop(now + 0.18);
    }
  }

  function update(dt, camPos, isNight) {
    if (!enabled || !ctx) return;
    const bw = getBiomeWeights(camPos.x, camPos.z);
    if (windFilter) windFilter.frequency.setTargetAtTime(bw.inSW > 0.4 ? 260 : (bw.snow > 0.4 ? 680 : 420), ctx.currentTime, 0.4);
    chirpTimer -= dt;
    if (chirpTimer <= 0) {
      chirpTimer = 2.2 + Math.random() * 4.2;
      playChirp(bw.inSW > 0.4, isNight);
    }
  }

  return { toggle, update, isEnabled: () => enabled };
}
