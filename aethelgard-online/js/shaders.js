// =========================================================================
// WOW: FOREVER — PAINTERLY WOW TERRAIN SHADER + CLIFF ROCK, RAPID-TIDE
// WATER SHADER, 360° MOUNTAIN+OCEAN BACKDROP, DAY/SUNSET/NIGHT CYCLE,
// 16,000 MEADOW GRASS TUFTS & BIOME ATMOSPHERE PARTICLES
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y, TERRAIN_SEG,
  IF_CX, IF_CZ, IF_FLOOR_Y,
  getTerrainHeight, getTerrainSlope, getWaterMask, getRoadFactor, getStormwindAvenueFactor,
  getStormwindParkMask, getBiomeWeights, getFloraZones, isPointBlocked,
  smoothstep, vnoise
} from './world.js?v=18';

export const SUN_DIR = new THREE.Vector3(-0.62, 0.56, 0.54).normalize();

// -------------------------------------------------------------------------
// 1. DYNAMIC DAY / SUNSET / NIGHT SKY DOME (Sun, Golden Sunset, Moon & Stars!)
// -------------------------------------------------------------------------
export function createSkyDome(scene) {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uSunDir:    { value: SUN_DIR.clone() },
      uTopCol:    { value: new THREE.Color(0x1b6ed6) },
      uMidCol:    { value: new THREE.Color(0x64b8f4) },
      uHorCol:    { value: new THREE.Color(0xdcf3ff) },
      uSunCol:    { value: new THREE.Color(0xfff2c2) },
      uSunsetAmt: { value: 0.0 },
      uNightAmt:  { value: 0.0 },
      uTime:      { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.0));
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir; uniform vec3 uTopCol; uniform vec3 uMidCol; uniform vec3 uHorCol; uniform vec3 uSunCol;
      uniform float uSunsetAmt; uniform float uNightAmt; uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), f.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), f.x), f.y);
      }
      float fbmWarp(vec2 p){
        float v = 0.0, a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for(int i=0;i<2;i++){
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(3.1, 1.7);
          a *= 0.50;
        }
        return v;
      }
      float fbmC(vec2 p){
        float v = 0.0, a = 0.50;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for(int i=0;i<4;i++){
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(3.1, 1.7);
          a *= 0.50;
        }
        return v;
      }
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorCol, uMidCol, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopCol, smoothstep(0.20, 0.82, h));

        vec3 sunD = normalize(uSunDir);
        float sunAmt = max(dot(d, sunD), 0.0);
        // Warm horizon sunset bloom around the setting sun!
        float horizonBand = (1.0 - smoothstep(0.0, 0.36, h));
        col += vec3(1.0, 0.48, 0.16) * pow(sunAmt, 3.0) * horizonBand * (0.22 + uSunsetAmt * 0.95);
        col += uSunCol * pow(sunAmt, 16.0) * (0.45 + uSunsetAmt * 0.45) * (1.0 - uNightAmt * 0.85);
        // Crisp glowing solar disc
        col += mix(vec3(1.0, 0.98, 0.88), vec3(1.0, 0.72, 0.34), uSunsetAmt) * smoothstep(0.9955, 0.9990, sunAmt) * 1.65 * (1.0 - uNightAmt * 0.9);

        // Silver Moon + Twinkling Night Stars when night falls!
        if (uNightAmt > 0.02 && d.y > 0.01) {
          vec3 moonD = normalize(vec3(-sunD.x * 0.7, max(0.28, -sunD.y + 0.45), -sunD.z * 0.7));
          float mAmt = max(dot(d, moonD), 0.0);
          col += vec3(0.75, 0.86, 1.0) * pow(mAmt, 20.0) * 0.48 * uNightAmt;
          col += vec3(0.96, 0.98, 1.0) * smoothstep(0.9968, 0.9992, mAmt) * 1.55 * uNightAmt;
          vec2 sCell = floor((d.xz / (d.y + 0.25)) * 125.0);
          float st = hash(sCell);
          if (st > 0.985) {
            float tw = 0.55 + 0.45 * sin(uTime * 2.6 + st * 90.0);
            col += vec3(0.88, 0.94, 1.0) * tw * smoothstep(0.05, 0.32, d.y) * uNightAmt * 1.25;
          }
        }

        // Crisp sculpted domain-warped cumulus clouds (bright cream crests + cool blue undersides!)
        if (d.y > 0.015) {
          vec2 cuv = d.xz / (d.y + 0.24) * 1.42 + vec2(uTime * 0.011, uTime * 0.005);
          vec2 warp = vec2(fbmWarp(cuv * 0.72 + vec2(1.4, 3.2)), fbmWarp(cuv * 0.72 + vec2(5.7, 2.1)));
          float c = fbmC(cuv + (warp - 0.5) * 0.95);
          float cLit = fbmC(cuv + (warp - 0.5) * 0.95 + sunD.xz * 0.24);
          float shade = clamp(0.45 + (c - cLit) * 2.6 + smoothstep(0.50, 0.78, c) * 0.38, 0.0, 1.0);
          float cloudMask = smoothstep(0.47, 0.70, c) * smoothstep(0.015, 0.16, d.y);
          vec3 dayC    = mix(vec3(0.70, 0.82, 0.95), vec3(1.0, 0.99, 0.95), shade);
          vec3 sunsetC = mix(vec3(0.52, 0.28, 0.44), vec3(1.0, 0.74, 0.40), shade);
          vec3 nightC  = mix(vec3(0.11, 0.18, 0.32), vec3(0.30, 0.40, 0.58), shade);
          vec3 cloudCol = mix(dayC, sunsetC, uSunsetAmt);
          cloudCol = mix(cloudCol, nightC, uNightAmt);
          cloudCol += vec3(1.0, 0.68, 0.32) * pow(sunAmt, 5.0) * (0.22 + uSunsetAmt * 0.68) * (1.0 - uNightAmt);
          col = mix(col, cloudCol, cloudMask * 0.90);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(980, 32, 20), skyMat);
  scene.add(mesh);
  return skyMat;
}

export function createSkyIBL(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vD;
        void main() {
          float h = clamp(vD.y, -1.0, 1.0);
          vec3 zenith = vec3(0.24, 0.52, 0.92);
          vec3 horiz  = vec3(0.92, 0.95, 0.99);
          vec3 ground = vec3(0.28, 0.34, 0.22);
          vec3 col = h >= 0.0 ? mix(horiz, zenith, pow(h, 0.55)) : mix(horiz * 0.72, ground, pow(-h, 0.45));
          vec3 sunDir = normalize(vec3(0.55, 0.65, 0.45));
          float sun = pow(max(dot(normalize(vD), sunDir), 0.0), 48.0);
          col += vec3(1.8, 1.55, 1.15) * sun;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(envSky);
  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  envSky.geometry.dispose();
  envSky.material.dispose();
  return rt.texture;
}

// -------------------------------------------------------------------------
// 2. 360° DISTANT MOUNTAIN RANGE & ENDLESS GREAT SEA HORIZON BACKDROP!
// -------------------------------------------------------------------------
export function buildHorizonBackdrop(scene) {
  // Dramatic 360° WoW Mountain Panorama encircling North (snowy alpine peaks), East & South!
  // Western arc dips seamlessly below the Great Sea so Stormwind Harbor & Westfall overlook endless sunset ocean!
  const RAD_SEGS = 128, RING_SEGS = 4;
  const pos = [], col = [], idx = [];
  const rBands = [505, 595, 700, 825, 960];
  const hScale = [0.0, 0.56, 1.0, 0.70, 0.0];

  const cFoot = new THREE.Color(0x3f5e3e);
  const cRock = new THREE.Color(0x5e697a);
  const cSnow = new THREE.Color(0xf0f6ff);
  const cWarm = new THREE.Color(0x8a7554);
  const tmpC  = new THREE.Color();

  for (let ri = 0; ri <= RING_SEGS; ri++) {
    const baseR = rBands[ri];
    for (let ai = 0; ai <= RAD_SEGS; ai++) {
      const a = (ai / RAD_SEGS) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = ca * baseR, z = sa * baseR;
      // Open Great Sea horizon along the West Coast (ca < -0.35), rising into majestic peaks North, East & South!
      const isSeaArc = smoothstep(-0.28, -0.62, ca) * smoothstep(0.68, 0.12, sa) * smoothstep(-0.82, -0.42, sa);
      const seaMask = isSeaArc;

      const n1 = Math.sin(a * 8.0 + 0.7) * 0.5 + 0.5;
      const n2 = Math.sin(a * 19.0 - 1.3) * 0.5 + 0.5;
      const n3 = Math.cos(a * 35.0 + ri * 1.9) * 0.5 + 0.5;
      const isNorthPeak = smoothstep(0.05, -0.50, sa);
      const peakH = (68 + n1 * 78 + n2 * 44 + n3 * 22) * (1.0 + isNorthPeak * 0.45) * hScale[ri] * (1.0 - seaMask);
      const y = -6.0 + peakH;
      pos.push(x, y, z);

      const isSouth = smoothstep(0.22, 0.78, sa);
      tmpC.copy(cFoot).lerp(cWarm, isSouth * 0.45);
      tmpC.lerp(cRock, smoothstep(22, 68, peakH));
      const snowLine = isNorthPeak > 0.30 ? 58 : 108;
      tmpC.lerp(cSnow, smoothstep(snowLine, snowLine + 32, peakH) * (0.50 + isNorthPeak * 0.50));
      col.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }
  const stride = RAD_SEGS + 1;
  for (let ri = 0; ri < RING_SEGS; ri++) {
    for (let ai = 0; ai < RAD_SEGS; ai++) {
      const a = ri * stride + ai, b = a + 1, c = (ri + 1) * stride + ai, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  mGeo.setIndex(idx);
  mGeo.computeVertexNormals();
  const mMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: true });
  const mMesh = new THREE.Mesh(mGeo, mMat);
  mMesh.frustumCulled = false;
  scene.add(mMesh);

  // Seamless Endless Great Sea Plane (discards exact inner waterMesh square so ZERO horizon seam!)
  const seaGeo = new THREE.PlaneGeometry(3000, 3000, 1, 1);
  seaGeo.rotateX(-Math.PI / 2);
  const seaUniforms = {
    uTime:   { value: 0 },
    uSunDir: { value: SUN_DIR.clone() },
    uSunCol: { value: new THREE.Color(0xfff2c2) },
    uFogCol: { value: new THREE.Color(0x9bc7ec) },
    uFogDens:{ value: 0.00145 },
    uDeepCol:{ value: new THREE.Color(0x063861) },
    uSkyTop: { value: new THREE.Color(0x1b6ed6) },
    uSkyHor: { value: new THREE.Color(0xdcf3ff) },
  };
  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    vertexShader: `
      varying vec3 vWP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol;
      uniform vec3 uFogCol; uniform float uFogDens; uniform vec3 uDeepCol;
      uniform vec3 uSkyTop; uniform vec3 uSkyHor;
      varying vec3 vWP;

      float h21s(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ns(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21s(i), h21s(i+vec2(1.0,0.0)), f.x), mix(h21s(i+vec2(0.0,1.0)), h21s(i+vec2(1.0,1.0)), f.x), f.y);
      }
      float fbmS(vec2 p){
        float v = 0.0, a = 0.50;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for(int i=0;i<3;i++){ v += a * ns(p); p = rot * p * 2.04 + vec2(3.1, 1.7); a *= 0.50; }
        return v;
      }

      void main() {
        // Cut out exact inner waterMesh square so inner & outer seas meet cleanly!
        if (abs(vWP.x) < ${(HALF_WORLD + 18.5).toFixed(1)} && abs(vWP.z) < ${(HALF_WORLD + 18.5).toFixed(1)}) discard;
        vec3 V = normalize(cameraPosition - vWP);
        vec3 L = normalize(uSunDir);
        float r1 = ns(vWP.xz * 0.045 + vec2(uTime * 0.08, uTime * 0.05));
        float r2 = ns(vWP.xz * 0.11 + vec2(-uTime * 0.06, uTime * 0.09) + vec2(7.3, 4.1));
        vec3 N = normalize(vec3((r1 - 0.5) * 0.09 + (r2 - 0.5) * 0.05, 1.0, (r2 - 0.5) * 0.09 - (r1 - 0.5) * 0.05));
        vec3 R = reflect(-V, N);
        float rh = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.55, rh));
        vec2 cuv = R.xz / (max(R.y, 0.12) + 0.24) * 1.42 + vec2(uTime * 0.011, uTime * 0.005);
        float rc = fbmS(cuv);
        skyRefl = mix(skyRefl, mix(vec3(0.76, 0.86, 0.96), uSunCol, 0.22), smoothstep(0.47, 0.70, rc) * 0.80);

        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float omv = max(1.0 - NdotV, 0.0001);
        float fres = 0.22 + 0.78 * (omv * omv * omv);
        vec3 col = mix(uDeepCol, skyRefl, clamp(fres * 0.86, 0.0, 0.92));
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0001);
        col += uSunCol * (pow(NdotH, 220.0) * 1.65 + pow(NdotH, 32.0) * 0.28);
        float dist = length(cameraPosition - vWP);
        float fd = dist * uFogDens;
        float fogF = 1.0 - exp(-(fd * fd));
        col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.y = WATER_Y;
  seaMesh.frustumCulled = false;
  scene.add(seaMesh);
  return { mountainMesh: mMesh, seaMesh, seaUniforms };
}

// -------------------------------------------------------------------------
// 3. HIGH-RES 1024x1024 PAINTERLY WOW GROUND & CLIFF TEXTURES
// -------------------------------------------------------------------------
function createHDDetailTex(mode) {
  const S = 1024;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  let seed = mode === 'grass' ? 219 : mode === 'dirt' ? 443 : mode === 'snow' ? 613 : mode === 'cobble' ? 881 : mode === 'rock' ? 997 : 557;
  const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  if (mode === 'cobble' || mode === 'avenue') {
    // Rich non-repetitive Stormwind irregular flagstones & slate-trimmed royal boulevards!
    const isAve = mode === 'avenue';
    ctx.fillStyle = isAve ? '#3d4552' : '#585146';
    ctx.fillRect(0, 0, S, S);
    const pal = isAve
      ? ['#97a2b2', '#aeb7c4', '#8691a2', '#b9bfca', '#7e8898', '#c2c5cb']
      : ['#cfc3ac', '#c2b59c', '#dcd0ba', '#b6a78d', '#cabca4', '#d5c9b3'];
    const rows = isAve ? 14 : 11;
    const rh = S / rows;
    for (let y = 0; y < rows; y++) {
      let x = -((y * 37) % 90);
      while (x < S + 20) {
        const w = (isAve ? 54 : 68) + Math.floor(r() * (isAve ? 42 : 56));
        const h = rh - 5 - r() * 2.5;
        const py = y * rh + 2.5 + (r() - 0.5) * 2.2;
        const col = pal[Math.floor(r() * pal.length)];
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(x + 2.5, py, w - 5, h, 5 + r() * 4);
        ctx.fill();
        // Subtle directional bevel highlight + inner shadow
        ctx.strokeStyle = 'rgba(255,250,236,0.28)'; ctx.lineWidth = 2.0; ctx.stroke();
        ctx.strokeStyle = 'rgba(32,28,22,0.28)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 5, py + 2.5, w - 10, h - 5);
        // Occasional hairline crack or moss speck inside stone
        if (r() < 0.28) {
          ctx.strokeStyle = 'rgba(42,36,28,0.26)'; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x + w * 0.25, py + h * 0.2);
          ctx.lineTo(x + w * (0.45 + r() * 0.25), py + h * (0.55 + r() * 0.3));
          ctx.stroke();
        }
        x += w;
      }
    }
    // Organic weathering blotches & mossy crevice dust to eliminate grid regularity
    for (let i = 0; i < 110; i++) {
      const gx = r() * S, gy = r() * S, rad = 24 + r() * 88;
      const g = ctx.createRadialGradient(gx, gy, 3, gx, gy, rad);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(72,62,48,0.16)' : i % 3 === 1 ? 'rgba(94,114,68,0.11)' : 'rgba(244,236,216,0.12)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, rad, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 5500; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,248,234,0.09)' : 'rgba(24,20,16,0.10)';
      ctx.fillRect(r() * S, r() * S, 2.5, 2.5);
    }
  } else if (mode === 'rock') {
    // Hand-painted stratified WoW mountain cliff granite!
    ctx.fillStyle = '#6c6a66'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 460; i++) {
      const x = r() * S, y = r() * S, w = 40 + r() * 140, h = 16 + r() * 44;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(136,132,124,0.42)' : i % 3 === 1 ? 'rgba(72,70,68,0.45)' : 'rgba(104,98,88,0.38)';
      ctx.beginPath(); ctx.ellipse(x, y, w, h, (r() - 0.5) * 0.28, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp dark rock fissures & sunlit ridge highlights
    for (let i = 0; i < 180; i++) {
      const x = r() * S, y = r() * S, len = 45 + r() * 130;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(32,30,28,0.42)' : 'rgba(202,196,184,0.24)';
      ctx.lineWidth = 2 + r() * 3.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (r() - 0.5) * 28); ctx.stroke();
    }
  } else if (mode === 'grass') {
    // Warm golden-emerald painterly Elwynn grass (richer, less dark/muddy!)
    ctx.fillStyle = '#538d39'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 680; i++) {
      const x = r() * S, y = r() * S, rad = 18 + r() * 62;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(138,192,72,0.44)' : i % 3 === 1 ? 'rgba(48,104,36,0.38)' : 'rgba(106,162,54,0.36)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 8200; i++) {
      const x = r() * S, y = r() * S, len = 8 + r() * 15, lean = (r() - 0.5) * 9;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(182,226,104,0.38)' : i % 4 === 1 ? 'rgba(36,82,28,0.30)' : 'rgba(116,176,62,0.32)';
      ctx.lineWidth = 1.4 + r() * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - len); ctx.stroke();
    }
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,158,0.52)' : i % 3 === 1 ? 'rgba(255,255,255,0.42)' : 'rgba(235,175,245,0.38)';
      ctx.beginPath(); ctx.arc(r() * S, r() * S, 1.9 + r() * 1.7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (mode === 'dirt') {
    ctx.fillStyle = '#b08b5c'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 580; i++) {
      const x = r() * S, y = r() * S, rad = 16 + r() * 54;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(218,184,132,0.46)' : 'rgba(122,88,52,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 3800; i++) {
      const x = r() * S, y = r() * S, pr = 1.2 + r() * 3.4;
      ctx.fillStyle = r() > 0.45 ? 'rgba(240,218,180,0.30)' : 'rgba(78,56,34,0.32)';
      ctx.beginPath(); ctx.ellipse(x, y, pr * 1.35, pr * 0.85, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  } else if (mode === 'snow') {
    ctx.fillStyle = '#e8f1fa'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const x = r() * S, y = r() * S, rad = 24 + r() * 78;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.58)' : 'rgba(176,204,234,0.38)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 3200; i++) {
      ctx.fillStyle = r() > 0.35 ? 'rgba(255,255,255,0.55)' : 'rgba(148,184,222,0.25)';
      ctx.fillRect(r() * S, r() * S, 2.5, 2.5);
    }
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

// -------------------------------------------------------------------------
// 4. DUAL 512x512 SPLATMAPS + DEPTH / FOREST-FLOOR / MEADOW DATA TEXTURES
// -------------------------------------------------------------------------
function createWorldDataTextures() {
  const N = 512;
  const dataA = new Uint8Array(N * N * 4);
  const dataB = new Uint8Array(N * N * 4);
  const dataDepth = new Uint8Array(N * N * 4);

  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const wx = (px / (N - 1) - 0.5) * WORLD_SIZE;
      const wz = (py / (N - 1) - 0.5) * WORLD_SIZE;
      const idx = (py * N + px) * 4;
      const bw = getBiomeWeights(wx, wz);
      const park = getStormwindParkMask(wx, wz);
      const road = getRoadFactor(wx, wz);
      const swAve = bw.inSW * getStormwindAvenueFactor(wx, wz);
      const flora = getFloraZones(wx, wz);
      const h = getTerrainHeight(wx, wz);

      // Splat A: R=Westfall Gold, G=Dirt Road, B=Stormwind Limestone (excludes lush Park!), A=SW Avenue/Plaza
      dataA[idx + 0] = Math.round(bw.westfall * 255);
      dataA[idx + 1] = Math.round(road * 255);
      dataA[idx + 2] = Math.round(bw.inSW * (1 - park * 0.92) * 255);
      dataA[idx + 3] = Math.round(swAve * 255);

      // Splat B: R=Dun Morogh Snow, G=Wetlands Marsh, B=Ironforge Plaza Stone, A=Loch Modan Highland
      dataB[idx + 0] = Math.round(bw.snow * 255);
      dataB[idx + 1] = Math.round(bw.marsh * 255);
      dataB[idx + 2] = Math.round(bw.ironforgePlaza * 255);
      dataB[idx + 3] = Math.round(bw.loch * 255);

      // Depth & Flora Tex: R=Water Depth, G=Marsh (water) / DenseForest (land), B=Snow (water) / Meadow (land), A=Park
      const depthNorm = Math.max(0, Math.min(1, (WATER_Y - h) / 4.2));
      dataDepth[idx + 0] = Math.round(depthNorm * 255);
      dataDepth[idx + 1] = Math.round((depthNorm > 0.01 ? bw.marsh : flora.denseForest) * 255);
      dataDepth[idx + 2] = Math.round((depthNorm > 0.01 ? bw.snow : flora.meadow) * 255);
      dataDepth[idx + 3] = Math.round(park * 255);
    }
  }

  const mkTex = (buf) => {
    const tex = new THREE.DataTexture(buf, N, N, THREE.RGBAFormat);
    tex.flipY = false;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  };
  return { splatA: mkTex(dataA), splatB: mkTex(dataB), depthTex: mkTex(dataDepth) };
}

// -------------------------------------------------------------------------
// 5. PAINTERLY TERRAIN + RAPID-TIDE PLANAR-REFLECTION WATER SHADER
// -------------------------------------------------------------------------
export function applyWorldLightMapToMaterial(mat, lightMapTex, nightGlowUniform) {
  if (!mat || !lightMapTex || !nightGlowUniform) return false;
  if (!mat.isMeshStandardMaterial && !mat.isMeshLambertMaterial) return false;
  if (mat.userData && mat.userData._hasWorldLM) return false;
  mat.userData = mat.userData || {};
  mat.userData._hasWorldLM = true;
  const prevCompile = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => (prevKey ? prevKey() + '_wlm' : 'wlm');
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uLightMap = { value: lightMapTex };
    shader.uniforms.uNightGlow = nightGlowUniform;
    if (!shader.vertexShader.includes('vLMWorldPos')) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vLMWorldPos;`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvec4 _lmWp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n_lmWp = instanceMatrix * _lmWp;\n#endif\nvLMWorldPos = (modelMatrix * _lmWp).xyz;`);
    }
    if (!shader.fragmentShader.includes('vLMWorldPos')) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform sampler2D uLightMap;\nuniform float uNightGlow;\nvarying vec3 vLMWorldPos;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nvec2 _lmUV = clamp(vLMWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + vec2(0.5), vec2(0.002), vec2(0.998));\nvec3 _lmC = texture2D(uLightMap, _lmUV).rgb;\ntotalEmissiveRadiance += _lmC * uNightGlow * 0.34 * (0.45 + 0.55 * diffuseColor.rgb);`);
    }
  };
  mat.needsUpdate = true;
  return true;
}

export function buildTerrainAndWater(scene, renderer, camera) {
  const { splatA, splatB, depthTex } = createWorldDataTextures();

  // World-Baked 512x512 Warm Night LightMap (renders ALL 140+ lamp & fire pools at ANY zoom level!)
  const LM_N = 512;
  const lmData = new Uint8Array(LM_N * LM_N * 4);
  const lightMapTex = new THREE.DataTexture(lmData, LM_N, LM_N, THREE.RGBAFormat);
  lightMapTex.flipY = false;
  lightMapTex.minFilter = lightMapTex.magFilter = THREE.LinearFilter;
  lightMapTex.generateMipmaps = false;
  lightMapTex.needsUpdate = true;
  const nightGlowUniform = { value: 0.0 };

  function updateLightMap(lightSources = []) {
    lmData.fill(0);
    const invW = (LM_N - 1) / WORLD_SIZE;
    for (let i = 0; i < lightSources.length; i++) {
      const ls = lightSources[i];
      if (!ls) continue;
      const isFire = !!ls.isFire;
      const rad = isFire ? 13.5 : 10.5;
      const cr = 1.0;
      const cg = isFire ? 0.42 : 0.62;
      const cb = isFire ? 0.12 : 0.22;
      const strength = Math.min(0.68, Math.max(0.32, (ls.baseInt || 1.0) * 0.38));
      const px0 = Math.max(0, Math.floor((ls.x - rad + HALF_WORLD) * invW));
      const px1 = Math.min(LM_N - 1, Math.ceil((ls.x + rad + HALF_WORLD) * invW));
      const py0 = Math.max(0, Math.floor((ls.z - rad + HALF_WORLD) * invW));
      const py1 = Math.min(LM_N - 1, Math.ceil((ls.z + rad + HALF_WORLD) * invW));
      for (let py = py0; py <= py1; py++) {
        const wz = (py / (LM_N - 1) - 0.5) * WORLD_SIZE;
        const dz = wz - ls.z;
        for (let px = px0; px <= px1; px++) {
          const wx = (px / (LM_N - 1) - 0.5) * WORLD_SIZE;
          const d = Math.hypot(wx - ls.x, dz);
          if (d >= rad) continue;
          const fall = 1.0 - d / rad;
          const w = fall * fall * strength;
          const idx = (py * LM_N + px) * 4;
          // Screen-style asymptotic blend keeps overlapping lamps rich golden amber instead of clipping to white!
          const pr = lmData[idx + 0] / 255, pg = lmData[idx + 1] / 255, pb = lmData[idx + 2] / 255;
          lmData[idx + 0] = Math.min(255, Math.round((1 - (1 - pr) * (1 - cr * w)) * 255));
          lmData[idx + 1] = Math.min(255, Math.round((1 - (1 - pg) * (1 - cg * w)) * 255));
          lmData[idx + 2] = Math.min(255, Math.round((1 - (1 - pb) * (1 - cb * w)) * 255));
          lmData[idx + 3] = 255;
        }
      }
    }
    lightMapTex.needsUpdate = true;
  }

  // Dynamic Building Footprint Splat (R=Rural Dirt Apron, G=City Wear, B=Wall-Base AO)
  const FP_N = 512;
  const fpData = new Uint8Array(FP_N * FP_N * 4);
  const footprintTex = new THREE.DataTexture(fpData, FP_N, FP_N, THREE.RGBAFormat);
  footprintTex.flipY = false;
  footprintTex.minFilter = footprintTex.magFilter = THREE.LinearFilter;
  footprintTex.generateMipmaps = false;
  footprintTex.needsUpdate = true;

  function updateFootprints(footprints) {
    fpData.fill(0);
    const invW = (FP_N - 1) / WORLD_SIZE;
    for (let i = 0; i < footprints.length; i++) {
      const f = footprints[i];
      const pad = f.isCity ? 1.8 : 3.4;
      const ex = Math.abs(f.cos) * (f.hx + pad) + Math.abs(f.sin) * (f.hz + pad);
      const ez = Math.abs(f.sin) * (f.hx + pad) + Math.abs(f.cos) * (f.hz + pad);
      const px0 = Math.max(0, Math.floor((f.cx - ex + HALF_WORLD) * invW));
      const px1 = Math.min(FP_N - 1, Math.ceil((f.cx + ex + HALF_WORLD) * invW));
      const py0 = Math.max(0, Math.floor((f.cz - ez + HALF_WORLD) * invW));
      const py1 = Math.min(FP_N - 1, Math.ceil((f.cz + ez + HALF_WORLD) * invW));
      for (let py = py0; py <= py1; py++) {
        const wz = (py / (FP_N - 1) - 0.5) * WORLD_SIZE;
        for (let px = px0; px <= px1; px++) {
          const wx = (px / (FP_N - 1) - 0.5) * WORLD_SIZE;
          const dx = wx - f.cx, dz = wz - f.cz;
          const lx = Math.abs(dx * f.cos - dz * f.sin) - f.hx;
          const lz = Math.abs(dx * f.sin + dz * f.cos) - f.hz;
          const sd = Math.max(lx, lz);
          if (sd > pad) continue;
          const idx = (py * FP_N + px) * 4;
          const ao = Math.round((1 - smoothstep(-0.3, 1.45, sd)) * 255);
          if (ao > fpData[idx + 2]) fpData[idx + 2] = ao;
          if (!f.isCity) {
            const dirt = Math.round((1 - smoothstep(0.2, pad, sd)) * 235);
            if (dirt > fpData[idx + 0]) fpData[idx + 0] = dirt;
          } else {
            const wear = Math.round((1 - smoothstep(0.0, pad, sd)) * 210);
            if (wear > fpData[idx + 1]) fpData[idx + 1] = wear;
          }
        }
      }
    }
    footprintTex.needsUpdate = true;
  }

  // Sculpted 720x720 terrain mesh matching world.js TERRAIN_SEG 1:1 -> zero floating/sinking!
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, TERRAIN_SEG, TERRAIN_SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const texGrass  = createHDDetailTex('grass');
  const texDirt   = createHDDetailTex('dirt');
  const texSnow   = createHDDetailTex('snow');
  const texCobble = createHDDetailTex('cobble');
  const texAvenue = createHDDetailTex('avenue');
  const texRock   = createHDDetailTex('rock');

  const terrainMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatA    = { value: splatA };
    shader.uniforms.uSplatB    = { value: splatB };
    shader.uniforms.uDepthTex  = { value: depthTex };
    shader.uniforms.uFootprint = { value: footprintTex };
    shader.uniforms.uGrass     = { value: texGrass };
    shader.uniforms.uDirt      = { value: texDirt };
    shader.uniforms.uSnow      = { value: texSnow };
    shader.uniforms.uCobble    = { value: texCobble };
    shader.uniforms.uAvenue    = { value: texAvenue };
    shader.uniforms.uRock      = { value: texRock };
    shader.uniforms.uLightMap  = { value: lightMapTex };
    shader.uniforms.uNightGlow = nightGlowUniform;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        uniform sampler2D uSplatA; uniform sampler2D uSplatB; uniform sampler2D uDepthTex; uniform sampler2D uFootprint;
        uniform sampler2D uLightMap; uniform float uNightGlow;
        uniform sampler2D uGrass; uniform sampler2D uDirt; uniform sampler2D uSnow;
        uniform sampler2D uCobble; uniform sampler2D uAvenue; uniform sampler2D uRock;
        varying vec3 vWorldPos; varying vec3 vWorldNorm;

        float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise2(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
          return mix(mix(hash21(i), hash21(i+vec2(1.0,0.0)), f.x), mix(hash21(i+vec2(0.0,1.0)), hash21(i+vec2(1.0,1.0)), f.x), f.y);
        }
        vec3 sampleNoTile(sampler2D tex, vec2 uv) {
          float n = vnoise2(uv * 0.14);
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          return mix(texture2D(tex, uv).rgb, texture2D(tex, rot * (uv * 0.68) + vec2(3.7, 1.9)).rgb, smoothstep(0.22, 0.78, n));
        }
        vec3 sampleHD(sampler2D tex, vec2 uv, float closeMix) {
          vec3 base = sampleNoTile(tex, uv);
          if (closeMix > 0.01) {
            vec3 fine = texture2D(tex, uv * 3.15 + vec2(1.7, 2.3)).rgb;
            float grain = 0.89 + 0.22 * vnoise2(uv * 28.0);
            base = mix(base, base * (0.52 + 0.88 * fine) * grain, 0.56 * closeMix);
          }
          return base;
        }
      `)
      .replace('#include <map_fragment>', `
        vec2 mapUV = vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + 0.5;
        vec4 spA = texture2D(uSplatA, mapUV);
        vec4 spB = texture2D(uSplatB, mapUV);
        vec4 spF = texture2D(uDepthTex, mapUV);
        vec4 fp  = texture2D(uFootprint, mapUV);
        float denseFor = spF.g;
        float meadowW  = spF.b;
        float parkW    = spF.a;
        float closeMix = 1.0 - smoothstep(12.0, 48.0, length(cameraPosition - vWorldPos));

        float macro = 0.89 + 0.22 * vnoise2(vWorldPos.xz * 0.018 + vec2(4.2, 1.7));
        float micro = 0.92 + 0.16 * vnoise2(vWorldPos.xz * 0.26);

        vec3 grassBase = sampleHD(uGrass, vWorldPos.xz * 0.13, closeMix);
        vec3 dirtCol   = sampleHD(uDirt,  vWorldPos.xz * 0.12, closeMix);

        // 1. Elwynn Forest: dappled mossy woodland floor vs bright sunlit wildflower meadows!
        vec3 elwynn = grassBase * vec3(0.98, 1.08, 0.84);
        vec3 forestFloor = mix(grassBase * vec3(0.66, 0.82, 0.56), dirtCol * vec3(0.64, 0.54, 0.38), 0.32);
        vec3 meadowTurf  = grassBase * vec3(1.16, 1.24, 0.86);
        elwynn = mix(elwynn, forestFloor, denseFor * 0.72);
        elwynn = mix(elwynn, meadowTurf,  meadowW * 0.68);

        vec3 westfall = mix(grassBase * vec3(1.88, 1.40, 0.56), dirtCol * vec3(1.34, 1.06, 0.60), 0.42);
        vec3 lochCol  = grassBase * vec3(0.95, 1.04, 0.78);
        vec3 marshCol = mix(grassBase * vec3(0.62, 0.88, 0.72), dirtCol * vec3(0.68, 0.66, 0.52), 0.32);
        float redridgeW = smoothstep(255.0, 290.0, vWorldPos.x) * smoothstep(40.0, 82.0, vWorldPos.z) * smoothstep(300.0, 260.0, vWorldPos.z);
        float duskwoodW = smoothstep(268.0, 305.0, vWorldPos.z) * smoothstep(-128.0, -90.0, vWorldPos.x) * (1.0 - redridgeW * 0.85);
        vec3 redridgeCol = mix(grassBase * vec3(1.56, 0.90, 0.44), dirtCol * vec3(1.44, 0.64, 0.34), 0.56);
        vec3 duskwoodCol = mix(grassBase * vec3(0.42, 0.60, 0.52), dirtCol * vec3(0.48, 0.42, 0.58), 0.42);

        vec3 col = mix(elwynn, westfall, spA.r);
        if (spB.a > 0.01) col = mix(col, lochCol, spB.a * 0.85);
        if (spB.g > 0.01) col = mix(col, marshCol, spB.g);
        if (redridgeW > 0.01) col = mix(col, redridgeCol, redridgeW);
        if (duskwoodW > 0.01) col = mix(col, duskwoodCol, duskwoodW);
        if (parkW > 0.01) col = mix(col, meadowTurf * vec3(0.94, 1.08, 0.92), parkW);
        vec3 snowCol = vec3(0.92, 0.96, 1.0);
        if (spB.r > 0.01) {
          snowCol = sampleHD(uSnow, vWorldPos.xz * 0.105, closeMix);
          col = mix(col, snowCol * vec3(0.98, 1.00, 1.04), spB.r);
        }

        // 1b. Matched Packed-Dirt Apron right under rural houses, inns, farms & watchtowers!
        if (fp.r > 0.02 && spA.b < 0.5) {
          float nEdge = vnoise2(vWorldPos.xz * 0.42);
          float apron = smoothstep(0.08, 0.78, fp.r + (nEdge - 0.5) * 0.28);
          vec3 yardCol = mix(dirtCol * vec3(1.06, 0.95, 0.76), snowCol * vec3(0.84, 0.88, 0.94), spB.r * 0.70);
          col = mix(col, yardCol, apron * 0.82);
        }

        // 2. Painterly Stratified Cliff Rock on steep hillsides & mountain passes!
        float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
        if (slope > 0.12) {
          vec3 rockCol = sampleHD(uRock, vec2(vWorldPos.x + vWorldPos.z, vWorldPos.y * 1.45) * 0.09, closeMix);
          float strata = 0.84 + 0.16 * sin(vWorldPos.y * 2.4 + vnoise2(vWorldPos.xz * 0.15) * 3.2);
          rockCol *= mix(vec3(0.96, 0.92, 0.86), vec3(0.84, 0.90, 0.98), spB.r);
          rockCol = mix(rockCol, rockCol * vec3(1.38, 0.72, 0.44), redridgeW * 0.85);
          rockCol = mix(rockCol, rockCol * vec3(0.56, 0.52, 0.68), duskwoodW * 0.70);
          col = mix(col, rockCol * strata, smoothstep(0.13, 0.32, slope));
        }

        // 3. Sandy beaches & riverbeds visible through translucent Rapid-Tide water
        float shore = 1.0 - smoothstep(-0.15, 0.85, vWorldPos.y);
        if (shore > 0.01) {
          vec3 sandCol = mix(dirtCol * vec3(1.26, 1.14, 0.88), snowCol * vec3(0.84, 0.90, 0.96), spB.r * 0.75);
          col = mix(col, sandCol, shore * 0.82);
        }

        // 4. Curved Eastern Kingdoms spline roads with warm worn edges
        if (spA.g > 0.02) {
          float roadMask = smoothstep(0.06, 0.76, spA.g);
          float roadEdge = smoothstep(0.02, 0.35, spA.g) * (1.0 - roadMask);
          vec3 roadCol = mix(dirtCol * vec3(1.24, 1.08, 0.82), vec3(0.84, 0.80, 0.74), 0.16);
          if (spB.r > 0.05) roadCol = mix(roadCol, vec3(0.76, 0.80, 0.86), spB.r * 0.55);
          if (redridgeW > 0.05) roadCol = mix(roadCol, vec3(0.78, 0.46, 0.30), redridgeW * 0.55);
          if (duskwoodW > 0.05) roadCol = mix(roadCol, vec3(0.36, 0.34, 0.42), duskwoodW * 0.55);
          col = mix(col, dirtCol * vec3(0.74, 0.62, 0.44), roadEdge * 0.55);
          col = mix(col, roadCol, roadMask * 0.96);
        }

        // 5. Ironforge Dwarven Flagstones & Warm Great Forge Glow + Stormwind Mosaics!
        if (spB.b > 0.01) {
          vec3 aveCol = sampleHD(uAvenue, vWorldPos.xz * 0.14, closeMix);
          float ifD = length(vWorldPos.xz - vec2(${IF_CX.toFixed(1)}, ${IF_CZ.toFixed(1)}));
          float forgeHeat = 1.0 - smoothstep(14.0, 36.0, ifD);
          vec3 ifStone = mix(aveCol * vec3(0.76, 0.80, 0.88), aveCol * vec3(1.18, 0.82, 0.58), forgeHeat * 0.65);
          col = mix(col, ifStone, spB.b * 0.94);
        }
        if (spA.b > 0.01) {
          vec3 cobbleCol = sampleHD(uCobble, vWorldPos.xz * 0.115, closeMix);
          vec3 aveCol    = sampleHD(uAvenue, vWorldPos.xz * 0.155, closeMix);
          float cityWear = vnoise2(vWorldPos.xz * 0.055 + vec2(9.1, 3.4));
          cobbleCol = mix(cobbleCol * vec3(0.95, 0.93, 0.89), cobbleCol * vec3(1.06, 1.03, 0.97), cityWear);
          // Slate curb trim right along boulevard edges
          float curb = smoothstep(0.18, 0.42, spA.a) * (1.0 - smoothstep(0.42, 0.74, spA.a));
          vec3 swFloor = mix(cobbleCol, aveCol, smoothstep(0.32, 0.78, spA.a) * 0.86);
          swFloor = mix(swFloor, vec3(0.36, 0.40, 0.48), curb * 0.52);
          // Subtle warm dirt/moss dust near building bases
          if (fp.g > 0.02) swFloor = mix(swFloor, dirtCol * vec3(0.76, 0.70, 0.58), fp.g * 0.24);
          // Cathedral Square (-108, 28) & Trade Plaza (-96, 94) royal sunburst mosaic inlay!
          float dCath  = length(vWorldPos.xz - vec2(-108.0, 28.0));
          float dTrade = length(vWorldPos.xz - vec2( -96.0, 94.0));
          float ringC = smoothstep(14.5, 13.8, dCath) * smoothstep(10.6, 11.3, dCath);
          float ringT = smoothstep(12.2, 11.5, dTrade) * smoothstep( 8.6,  9.3, dTrade);
          float goldC = smoothstep(10.7, 10.1, dCath) * smoothstep( 9.0,  9.5, dCath);
          swFloor = mix(swFloor, vec3(0.24, 0.42, 0.72), (ringC + ringT) * 0.44);
          swFloor = mix(swFloor, vec3(0.84, 0.70, 0.36), goldC * 0.42);
          col = mix(col, swFloor, spA.b);
        }

        // 6. Grounding contact shadow (AO) right at building wall bases!
        float wallAO = mix(1.0, 0.56, smoothstep(0.05, 0.85, fp.b));
        diffuseColor.rgb = col * macro * micro * wallAO;
        // Store procedural surface height & roughness for PBR normal/roughness relief!
        float _pbrH = dot(col, vec3(0.299, 0.587, 0.114));
        float _pbrRough = mix(0.88, 0.56, spA.b * 0.7 + spB.b * 0.75);
        _pbrRough = mix(_pbrRough, 0.42, spB.r * 0.65);
        _pbrRough = mix(_pbrRough, 0.24, shore * 0.75);
      `)
      .replace('#include <roughnessmap_fragment>', `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(_pbrRough, 0.20, 0.94);
      `)
      .replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        if (closeMix > 0.02) {
          float _bx = dFdx(_pbrH);
          float _by = dFdy(_pbrH);
          vec3 _dpdx = dFdx(vWorldPos);
          vec3 _dpdy = dFdy(vWorldPos);
          float _bumpScale = mix(1.25, 2.95, spA.b + spB.b + smoothstep(0.13, 0.32, slope)) * closeMix;
          vec3 _surfGrad = normalize(cross(_dpdy, normal)) * _bx + normalize(cross(normal, _dpdx)) * _by;
          if (length(_surfGrad) < 6.0) {
            normal = normalize(normal - _surfGrad * _bumpScale * 0.58);
          }
        }
      `)
      .replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        vec2 _lmMapUV = clamp(vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + vec2(0.5), vec2(0.002), vec2(0.998));
        vec3 _lmSample = texture2D(uLightMap, _lmMapUV).rgb;
        totalEmissiveRadiance += _lmSample * uNightGlow * 0.40 * (0.45 + 0.55 * diffuseColor.rgb);
      `);
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // =========================================================================
  // RAPID-TIDE WATER SHADER (SYNCED TO DAY / GOLDEN SUNSET / MOONLIT NIGHT!)
  // =========================================================================
  const reflectRT = new THREE.WebGLRenderTarget(512, 512, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat,
  });
  const reflectCam = new THREE.PerspectiveCamera();
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y + 0.12);
  const textureMatrix = new THREE.Matrix4();

  const waterUniforms = {
    uTime:       { value: 0 },
    uSunDir:     { value: SUN_DIR.clone() },
    uSunCol:     { value: new THREE.Color(0xfff5d6) },
    uSkyTop:     { value: new THREE.Color(0x1b6ed6) },
    uSkyHor:     { value: new THREE.Color(0xdcf3ff) },
    uDepthTex:   { value: depthTex },
    uReflectTex: { value: reflectRT.texture },
    uUsePlanar:  { value: 0.0 },
    uTexMatrix:  { value: textureMatrix },
    uFogCol:     { value: new THREE.Color(0x9bc7ec) },
    uFogDens:    { value: 0.00145 },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uTexMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflectUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.13 + wp.z * 0.05 + uTime * 1.15) * 0.036 + cos(wp.z * 0.15 - wp.x * 0.06 - uTime * 0.95) * 0.030;
        vWorldPos = wp.xyz;
        vReflectUv = uTexMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir; uniform vec3 uSunCol;
      uniform vec3 uSkyTop; uniform vec3 uSkyHor;
      uniform sampler2D uDepthTex; uniform sampler2D uReflectTex;
      uniform float uUsePlanar; uniform vec3 uFogCol; uniform float uFogDens;
      varying vec3 vWorldPos; varying vec4 vReflectUv;

      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      vec2 h22(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float wn(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbmW(vec2 p){
        float v = 0.0, a = 0.50;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for(int i=0;i<3;i++){ v += a * wn(p); p = rot * p * 2.04 + vec2(3.1, 1.7); a *= 0.50; }
        return v;
      }
      // Cellular Voronoi caustics for luminous Rapid-Tide shallows!
      float voronoiCaustic(vec2 p){
        vec2 n = floor(p), f = fract(p);
        float md = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = h22(n + g);
            o = 0.5 + 0.42 * sin(uTime * 1.35 + 6.2831 * o);
            vec2 r = g + o - f;
            md = min(md, dot(r, r));
          }
        }
        return pow(clamp(sqrt(md), 0.0, 1.0), 3.0);
      }

      void main() {
        vec2 mapUV = clamp(vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + vec2(0.5), vec2(0.001), vec2(0.999));
        vec4 dInfo = texture2D(uDepthTex, mapUV);
        float depth = dInfo.r;
        float marsh = dInfo.g;
        float ice   = dInfo.b;

        vec2 p = vWorldPos.xz;
        // Smooth glossy multi-directional swells + delicate liquid ripple normals
        float sw1 = sin(p.x * 0.24 + p.y * 0.14 + uTime * 1.15);
        float sw2 = cos(p.x * 0.18 - p.y * 0.26 - uTime * 0.92);
        float r1 = wn(p * 0.34 + vec2(uTime * 0.22, uTime * 0.14));
        float r2 = wn(p * 0.72 + vec2(-uTime * 0.18, uTime * 0.26) + vec2(7.3, 4.1));
        float nx = sw1 * 0.042 + sw2 * 0.028 + (r1 - 0.5) * 0.095 + (r2 - 0.5) * 0.055;
        float nz = sw2 * 0.042 - sw1 * 0.026 + (r2 - 0.5) * 0.095 + (r1 - 0.5) * 0.055;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 R = reflect(-V, N);

        vec3 shallowCol = vec3(0.10, 0.76, 0.74);
        vec3 midCol     = vec3(0.05, 0.46, 0.58);
        vec3 deepCol    = vec3(0.025, 0.22, 0.38);
        shallowCol = mix(shallowCol, vec3(0.14, 0.56, 0.48), marsh * 0.55);
        midCol     = mix(midCol,     vec3(0.07, 0.36, 0.32), marsh * 0.50);
        shallowCol = mix(shallowCol, vec3(0.46, 0.82, 0.94), ice * 0.60);
        midCol     = mix(midCol,     vec3(0.18, 0.54, 0.78), ice * 0.50);

        vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.04, 0.40, depth));
        waterCol = mix(waterCol, deepCol, smoothstep(0.36, 0.86, depth));

        // Dual-layer animated Voronoi caustics dancing in translucent shallows
        float caustMask = (1.0 - smoothstep(0.06, 0.60, depth)) * smoothstep(0.0, 0.03, depth);
        if (caustMask > 0.01) {
          float c1 = voronoiCaustic(p * 0.36 + vec2(uTime * 0.14, -uTime * 0.08));
          float c2 = voronoiCaustic(p * 0.52 + vec2(-uTime * 0.10, uTime * 0.16) + vec2(3.7, 1.9));
          waterCol += vec3(0.28, 0.76, 0.74) * (c1 * 0.6 + c2 * 0.5) * caustMask * 0.58;
        }

        // Crisp matching domain-warped cumulus sky fallback reflection
        float rh = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.52, rh));
        vec2 cuv = R.xz / (max(R.y, 0.10) + 0.24) * 1.42 + vec2(uTime * 0.011, uTime * 0.005);
        vec2 cwarp = vec2(wn(cuv * 0.72 + vec2(1.4, 3.2)), wn(cuv * 0.72 + vec2(5.7, 2.1)));
        float rc = fbmW(cuv + (cwarp - 0.5) * 0.80);
        vec3 cCol = mix(mix(uSkyHor, vec3(0.76, 0.86, 0.96), 0.5), mix(vec3(1.0, 0.99, 0.95), uSunCol, 0.28), smoothstep(0.47, 0.76, rc));
        skyRefl = mix(skyRefl, cCol, smoothstep(0.47, 0.70, rc) * 0.85);

        vec3 reflCol = skyRefl;
        if (uUsePlanar > 0.5 && vReflectUv.w > 0.001) {
          vec2 puv = vReflectUv.xy / vReflectUv.w;
          vec2 distUV = clamp(puv + N.xz * 0.028, vec2(0.002), vec2(0.998));
          vec3 planar = texture2D(uReflectTex, distUV).rgb;
          float edgeX = smoothstep(0.004, 0.055, puv.x) * smoothstep(0.004, 0.055, 1.0 - puv.x);
          float edgeY = smoothstep(0.004, 0.055, puv.y) * smoothstep(0.004, 0.055, 1.0 - puv.y);
          reflCol = mix(skyRefl, planar, edgeX * edgeY * 0.92);
        }

        // Stronger mirror-like Schlick Fresnel (F0 = 0.22)
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float omv = max(1.0 - NdotV, 0.0001);
        float fresnel = 0.22 + 0.78 * (omv * omv * omv);
        vec3 col = mix(waterCol, reflCol, clamp(fresnel * 0.88, 0.0, 0.92));

        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0001);
        float specSharp = pow(NdotH, 320.0) * 1.95;
        float specSoft  = pow(NdotH, 42.0) * 0.30;
        col += uSunCol * (specSharp + specSoft);

        float foamN = r1 * 0.6 + r2 * 0.4;
        float shoreBand = (1.0 - smoothstep(0.0, 0.13 + foamN * 0.08, depth)) * smoothstep(0.0, 0.02, depth);
        float foam = smoothstep(0.30, 0.72, shoreBand + foamN * 0.24 * shoreBand);
        col = mix(col, mix(vec3(0.94, 0.99, 1.0), uSkyHor, 0.32), foam * 0.72);

        float alpha = clamp(0.58 + smoothstep(0.0, 0.38, depth) * 0.36 + fresnel * 0.20 + foam * 0.22, 0.56, 0.97);
        float dist = length(cameraPosition - vWorldPos);
        float fd = dist * uFogDens;
        float fogF = 1.0 - exp(-(fd * fd));
        col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  // Pruned Water Geometry — keeps ONLY quads touching water!
  const W_SEGS = 112;
  const W_EXT = WORLD_SIZE + 40;
  const wStep = W_EXT / W_SEGS;
  const wPos = [], wIdx = [];
  const vertMap = new Int32Array((W_SEGS + 1) * (W_SEGS + 1)).fill(-1);
  let vCount = 0;
  const getV = (ix, iz) => {
    const k = iz * (W_SEGS + 1) + ix;
    if (vertMap[k] !== -1) return vertMap[k];
    vertMap[k] = vCount++;
    wPos.push(-W_EXT * 0.5 + ix * wStep, 0, -W_EXT * 0.5 + iz * wStep);
    return vertMap[k];
  };
  for (let iz = 0; iz < W_SEGS; iz++) {
    for (let ix = 0; ix < W_SEGS; ix++) {
      const cx = -W_EXT * 0.5 + (ix + 0.5) * wStep;
      const cz = -W_EXT * 0.5 + (iz + 0.5) * wStep;
      const outOfBounds = Math.abs(cx) > HALF_WORLD - 2 || Math.abs(cz) > HALF_WORLD - 2;
      if (!outOfBounds && getWaterMask(cx, cz) < 0.01 &&
          getWaterMask(cx + wStep * 0.5, cz) < 0.01 &&
          getWaterMask(cx - wStep * 0.5, cz) < 0.01 &&
          getWaterMask(cx, cz + wStep * 0.5) < 0.01 &&
          getWaterMask(cx, cz - wStep * 0.5) < 0.01) continue;
      const a = getV(ix, iz), b = getV(ix + 1, iz), c = getV(ix, iz + 1), d = getV(ix + 1, iz + 1);
      wIdx.push(a, c, b, b, c, d);
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  waterGeo.setIndex(wIdx);
  waterGeo.computeBoundingSphere();

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_Y;
  waterMesh.frustumCulled = false;
  waterMesh.renderOrder = 2;
  scene.add(waterMesh);

  // Ironforge Great Forge Animated Molten Lava Trench Ring!
  const lavaGeo = new THREE.RingGeometry(17.6, 27.2, 64, 4);
  lavaGeo.rotateX(-Math.PI / 2);
  const lavaMat = new THREE.ShaderMaterial({
    uniforms: { uTime: waterUniforms.uTime },
    vertexShader: `
      varying vec3 vWP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWP;
      float h21l(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float nl(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h21l(i), h21l(i+vec2(1.0,0.0)), f.x), mix(h21l(i+vec2(0.0,1.0)), h21l(i+vec2(1.0,1.0)), f.x), f.y);
      }
      float fbmL(vec2 p){
        float v = 0.0, a = 0.5;
        for(int i=0;i<3;i++){ v += a * nl(p); p = p * 2.05 + vec2(1.7, 3.1); a *= 0.5; }
        return v;
      }
      void main() {
        vec2 rel = vWP.xz - vec2(${IF_CX.toFixed(1)}, ${IF_CZ.toFixed(1)});
        float ang = atan(rel.y, rel.x);
        float rad = length(rel);
        vec2 flowUV = vec2(ang * 3.5 + uTime * 0.22, rad * 0.32 - uTime * 0.14);
        float w = fbmL(flowUV + vec2(fbmL(flowUV * 1.4 + uTime * 0.15), 0.0));
        float veins = smoothstep(0.36, 0.72, w);
        float hot   = smoothstep(0.62, 0.86, w);
        vec3 crust = vec3(0.18, 0.05, 0.02);
        vec3 magma = vec3(1.00, 0.34, 0.03);
        vec3 core  = vec3(1.00, 0.88, 0.32);
        vec3 col = mix(crust, magma, veins);
        col = mix(col, core, hot * (0.85 + 0.15 * sin(uTime * 3.2 + rad)));
        float edgeGlow = smoothstep(15.2, 17.0, rad) * smoothstep(26.8, 24.8, rad);
        col *= (0.72 + 0.45 * edgeGlow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
  const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
  lavaMesh.position.set(IF_CX, IF_FLOOR_Y - 1.25, IF_CZ);
  lavaMesh.renderOrder = 1;
  scene.add(lavaMesh);

  let reflTick = 0, hasPlanar = false;
  function updatePlanarReflection(enablePlanar, skipObjects = []) {
    if (!enablePlanar || camera.position.y <= WATER_Y + 0.15) { waterUniforms.uUsePlanar.value = 0.0; return; }
    reflTick++;
    if (reflTick % 3 !== 0 && hasPlanar) return;
    hasPlanar = true;
    waterUniforms.uUsePlanar.value = 1.0;

    reflectCam.copy(camera);
    reflectCam.position.y = 2 * WATER_Y - camera.position.y;
    const lookDir = new THREE.Vector3();
    camera.getWorldDirection(lookDir);
    lookDir.y = -lookDir.y;
    reflectCam.up.set(0, -1, 0);
    reflectCam.lookAt(reflectCam.position.clone().add(lookDir));
    reflectCam.updateMatrixWorld();
    reflectCam.updateProjectionMatrix();

    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    textureMatrix.multiply(reflectCam.projectionMatrix);
    textureMatrix.multiply(reflectCam.matrixWorldInverse);

    const prevTarget = renderer.getRenderTarget();
    const prevClip = renderer.clippingPlanes;
    const prevLocalClip = renderer.localClippingEnabled;
    const prevShadows = renderer.shadowMap.enabled;
    const prevVis = skipObjects.map(o => o ? o.visible : false);
    for (let i = 0; i < skipObjects.length; i++) if (skipObjects[i]) skipObjects[i].visible = false;
    waterMesh.visible = false;
    renderer.shadowMap.enabled = false;
    renderer.localClippingEnabled = true;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(reflectRT);
    renderer.clear();
    renderer.render(scene, reflectCam);
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = prevClip;
    renderer.localClippingEnabled = prevLocalClip;
    renderer.shadowMap.enabled = prevShadows;
    waterMesh.visible = true;
    for (let i = 0; i < skipObjects.length; i++) if (skipObjects[i]) skipObjects[i].visible = prevVis[i];
  }

  return { terrainMesh, waterMesh, waterUniforms, lightMapTex, nightGlowUniform, updateLightMap, updatePlanarReflection, updateFootprints };
}

// -------------------------------------------------------------------------
// 6. DYNAMIC DAY / GOLDEN SUNSET / MOONLIT NIGHT + ZONE ATMOSPHERE CONTROLLER
// -------------------------------------------------------------------------
export function createDayNightController(scene, skyMat, waterSys, horizonSys, sunLight, hemiLight) {
  // Keyframes: t=0.50 Noon Day, t=0.78 Golden Sunset over Great Sea, t=0.02 Starry Night
  const cTopDay = new THREE.Color(0x1b6ed6), cMidDay = new THREE.Color(0x64b8f4), cHorDay = new THREE.Color(0xdcf3ff), cSunDay = new THREE.Color(0xfff2c8);
  const cTopSun = new THREE.Color(0x282d62), cMidSun = new THREE.Color(0xb8525c), cHorSun = new THREE.Color(0xff9c4a), cSunSun = new THREE.Color(0xff9d3a);
  const cTopNit = new THREE.Color(0x0d1b38), cMidNit = new THREE.Color(0x182d56), cHorNit = new THREE.Color(0x27406b), cSunNit = new THREE.Color(0xa8c8ff);

  const fogElwynn = new THREE.Color(0xa6d0ec);
  const fogWest   = new THREE.Color(0xd6c298);
  const fogSnow   = new THREE.Color(0xc4dcf2);
  const fogMarsh  = new THREE.Color(0x8eb8ac);
  const fogSunset = new THREE.Color(0xdc8556);
  const fogNight  = new THREE.Color(0x1b2d4d);

  const tmpTop = new THREE.Color(), tmpMid = new THREE.Color(), tmpHor = new THREE.Color();
  const tmpSun = new THREE.Color(), tmpFog = new THREE.Color(), tmpDeep = new THREE.Color();
  const nightSkyHemi = new THREE.Color(0x3e5c92);
  const nightGndHemi = new THREE.Color(0x263652);

  function apply(time01, camX = -96, camZ = 94) {
    // Sun arcs East (+X) -> High South/West -> Setting dramatically into Western Great Sea (-X)!
    const ang = (time01 - 0.25) * Math.PI * 2.0; // 0.25=Dawn, 0.50=Noon, 0.75=Sunset, 0.0=Midnight
    const elev = Math.sin(ang);
    const horiz = Math.cos(ang);
    SUN_DIR.set(-horiz * 0.92, Math.max(0.08, elev * 0.85), 0.36 + (1.0 - Math.abs(elev)) * 0.15).normalize();

    const sunsetAmt = smoothstep(0.45, 0.04, elev) * smoothstep(-0.28, -0.02, elev);
    const nightAmt  = smoothstep(0.10, -0.22, elev);

    tmpTop.copy(cTopDay).lerp(cTopSun, sunsetAmt).lerp(cTopNit, nightAmt);
    tmpMid.copy(cMidDay).lerp(cMidSun, sunsetAmt).lerp(cMidNit, nightAmt);
    tmpHor.copy(cHorDay).lerp(cHorSun, sunsetAmt).lerp(cHorNit, nightAmt);
    tmpSun.copy(cSunDay).lerp(cSunSun, sunsetAmt).lerp(cSunNit, nightAmt);

    skyMat.uniforms.uSunDir.value.copy(SUN_DIR);
    skyMat.uniforms.uTopCol.value.copy(tmpTop);
    skyMat.uniforms.uMidCol.value.copy(tmpMid);
    skyMat.uniforms.uHorCol.value.copy(tmpHor);
    skyMat.uniforms.uSunCol.value.copy(tmpSun);
    skyMat.uniforms.uSunsetAmt.value = sunsetAmt;
    skyMat.uniforms.uNightAmt.value  = nightAmt;

    // Zone-aware atmospheric fog tinted smoothly by Sunset & Night!
    const bw = getBiomeWeights(camX, camZ);
    tmpFog.copy(fogElwynn);
    if (bw.westfall > 0.05) tmpFog.lerp(fogWest, bw.westfall * 0.65);
    if (bw.snow > 0.05)     tmpFog.lerp(fogSnow, bw.snow * 0.72);
    if (bw.marsh > 0.05)    tmpFog.lerp(fogMarsh, bw.marsh * 0.68);
    tmpFog.lerp(fogSunset, sunsetAmt * 0.78);
    tmpFog.lerp(fogNight, nightAmt * 0.90);
    scene.fog.color.copy(tmpFog);
    scene.fog.density = 0.00175 + sunsetAmt * 0.00028 + nightAmt * 0.00022;
    if (scene.environment) {
      scene.environmentIntensity = Math.max(0.14, 0.44 * (1.0 - sunsetAmt * 0.24) * (1.0 - nightAmt * 0.68));
    }

    // Lights: Warm Golden Sun vs. Deeper Cool-Blue Ambient Shadows (authentic WoW / UE4 contrast!)
    sunLight.color.copy(tmpSun).lerp(new THREE.Color(0xffdfa0), (1.0 - sunsetAmt) * (1.0 - nightAmt) * 0.45);
    const daySunInt = 2.55 * (1.0 - sunsetAmt * 0.14);
    sunLight.intensity = daySunInt + (0.95 - daySunInt) * nightAmt;
    hemiLight.color.copy(tmpHor).lerp(new THREE.Color(0x7eb4ea), (1.0 - nightAmt) * 0.45).lerp(nightSkyHemi, nightAmt * 0.85);
    hemiLight.groundColor.setHex(0x3b4932).lerp(new THREE.Color(0x4a2c1e), sunsetAmt * 0.6).lerp(nightGndHemi, nightAmt * 0.90);
    const dayHemiInt = 0.72 + sunsetAmt * 0.12;
    hemiLight.intensity = dayHemiInt + (0.72 - dayHemiInt) * nightAmt;

    if (waterSys) {
      waterSys.waterUniforms.uSunDir.value.copy(SUN_DIR);
      waterSys.waterUniforms.uSunCol.value.copy(tmpSun);
      waterSys.waterUniforms.uSkyTop.value.copy(tmpTop);
      waterSys.waterUniforms.uSkyHor.value.copy(tmpHor);
      waterSys.waterUniforms.uFogCol.value.copy(tmpFog);
      waterSys.waterUniforms.uFogDens.value = scene.fog.density;
      if (waterSys.nightGlowUniform) {
        waterSys.nightGlowUniform.value = Math.min(1.0, sunsetAmt * 0.65 + nightAmt * 1.0);
      }
    }
    if (horizonSys) {
      horizonSys.seaUniforms.uSunDir.value.copy(SUN_DIR);
      horizonSys.seaUniforms.uSunCol.value.copy(tmpSun);
      horizonSys.seaUniforms.uFogCol.value.copy(tmpFog);
      horizonSys.seaUniforms.uFogDens.value = scene.fog.density;
      horizonSys.seaUniforms.uSkyTop.value.copy(tmpTop);
      horizonSys.seaUniforms.uSkyHor.value.copy(tmpHor);
      tmpDeep.setHex(0x063861).lerp(new THREE.Color(0x3a2640), sunsetAmt * 0.55).lerp(new THREE.Color(0x0c1e3a), nightAmt * 0.85);
      horizonSys.seaUniforms.uDeepCol.value.copy(tmpDeep);
    }

    // Streetlight & window lantern glow multiplier (glows softly in day, radiant warm gold at sunset/night!)
    const lampGlow = 0.42 + sunsetAmt * 1.25 + nightAmt * 2.15;
    return { sunsetAmt, nightAmt, lampGlow };
  }

  return { apply };
}

// -------------------------------------------------------------------------
// 7. 22,000 ALPHA-CUTOUT 2D GRASS CARDS (LUSH PAINTED BLADES + WIND SWAY!)
// -------------------------------------------------------------------------
function createGrassCardTex() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  let s = 314159;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

  // Draw 18 overlapping tapered curved grass blades with warm sunlit tips & dark roots
  for (let i = 0; i < 18; i++) {
    const bx = S * (0.14 + (i / 17) * 0.72 + (rnd() - 0.5) * 0.06);
    const bw = 9 + rnd() * 9;
    const bh = S * (0.48 + rnd() * 0.46);
    const bend = (rnd() - 0.5) * 68;
    const tx = bx + bend;
    const ty = S - bh;
    const g = ctx.createLinearGradient(bx, S, tx, ty);
    const shade = 0.84 + rnd() * 0.28;
    g.addColorStop(0.0, `rgb(${Math.round(78 * shade)},${Math.round(118 * shade)},${Math.round(52 * shade)})`);
    g.addColorStop(0.55, `rgb(${Math.round(146 * shade)},${Math.round(196 * shade)},${Math.round(92 * shade)})`);
    g.addColorStop(1.0, `rgb(${Math.round(212 * shade)},${Math.round(238 * shade)},${Math.round(142 * shade)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - bw * 0.5, S);
    ctx.quadraticCurveTo(bx + bend * 0.35 - bw * 0.28, S - bh * 0.55, tx, ty);
    ctx.quadraticCurveTo(bx + bend * 0.35 + bw * 0.28, S - bh * 0.55, bx + bw * 0.5, S);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildInstancedGrass(scene) {
  // Two crossed 2D alpha-cutout planes (4 triangles) for rich, natural grass from every angle
  const positions = [], uvs = [], normals = [], indices = [];
  const halfW = 0.52, h = 0.88;
  const angles = [0, Math.PI * 0.5];
  for (let p = 0; p < 2; p++) {
    const a = angles[p], ca = Math.cos(a), sa = Math.sin(a);
    const base = p * 4;
    positions.push(
      -ca * halfW, 0, -sa * halfW,
       ca * halfW, 0,  sa * halfW,
       ca * halfW, h,  sa * halfW,
      -ca * halfW, h, -sa * halfW
    );
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  grassGeo.setIndex(indices);

  const grassTex = createGrassCardTex();
  const grassUniforms = { uTime: { value: 0 }, uMaxDist: { value: 94.0 } };
  const grassMat = new THREE.MeshLambertMaterial({
    map: grassTex,
    color: 0xffffff,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.uniforms.uMaxDist = grassUniforms.uMaxDist;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uMaxDist;\nvarying float vBladeH;`)
      .replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vBladeH = uv.y;
        vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        float camD = distance(cameraPosition, instPos);
        float distFade = 1.0 - smoothstep(uMaxDist * 0.62, uMaxDist, camD);
        transformed *= distFade;
        float sway = sin(uTime * 2.2 + instPos.x * 0.22 + instPos.z * 0.18) * 0.18;
        transformed.x += sway * uv.y * uv.y;
        transformed.z += sway * 0.55 * uv.y * uv.y;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBladeH;`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb *= mix(0.76, 1.18, vBladeH);
      `);
  };

  const CHUNKS = 12;
  const chunkSize = WORLD_SIZE / CHUNKS;
  const buckets = Array.from({ length: CHUNKS * CHUNKS }, () => []);

  let gs = 918273;
  const grand = () => { gs = (gs * 16807) % 2147483647; return (gs - 1) / 2147483646; };

  for (let i = 0; i < 24000; i++) {
    const gx = (grand() - 0.5) * (WORLD_SIZE - 26);
    const gz = (grand() - 0.5) * (WORLD_SIZE - 26);
    if (getWaterMask(gx, gz) > 0.06) continue;
    if (getRoadFactor(gx, gz) > 0.14) continue;
    const bw = getBiomeWeights(gx, gz);
    const park = getStormwindParkMask(gx, gz);
    if ((bw.inSW > 0.06 && park < 0.35) || bw.ironforgePlaza > 0.15 || bw.snow > 0.55) continue;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 1.05 || getTerrainSlope(gx, gz) > 0.55) continue;
    if (isPointBlocked(gx, gz, 0.85)) continue;

    const fl = getFloraZones(gx, gz);
    if (fl.meadow < 0.3 && park < 0.3 && grand() < 0.22) continue;

    const cx = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gx + HALF_WORLD) / chunkSize)));
    const cz = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gz + HALF_WORLD) / chunkSize)));
    buckets[cz * CHUNKS + cx].push([gx, gy - 0.05, gz, bw.westfall, bw.marsh, bw.loch, fl.meadow, grand()]);
  }

  const grassChunks = [];
  const dummy = new THREE.Object3D();
  const cElwynn = new THREE.Color(0x63ae42), cMeadow = new THREE.Color(0x82c44a), cWest = new THREE.Color(0xd8b252);
  const cMarsh  = new THREE.Color(0x428464), cLoch = new THREE.Color(0x6da04a);
  const col = new THREE.Color();

  for (let ci = 0; ci < buckets.length; ci++) {
    const list = buckets[ci];
    if (!list.length) continue;
    const cx = ci % CHUNKS, cz = (ci / CHUNKS) | 0;
    const im = new THREE.InstancedMesh(grassGeo, grassMat, list.length);
    im.userData.fullCount = list.length;
    im.frustumCulled = false;
    im.userData.cx = -HALF_WORLD + (cx + 0.5) * chunkSize;
    im.userData.cz = -HALF_WORLD + (cz + 0.5) * chunkSize;
    im.userData.radius = chunkSize * 0.85;

    for (let k = 0; k < list.length; k++) {
      const [x, y, z, wf, ma, lo, md, rnd] = list[k];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd * Math.PI * 2, 0);
      const tall = (0.78 + rnd * 0.72) * (1 + wf * 0.30 + ma * 0.22 + md * 0.26);
      const wide = 0.85 + rnd * 0.55;
      dummy.scale.set(wide, tall, wide);
      dummy.updateMatrix();
      im.setMatrixAt(k, dummy.matrix);

      col.copy(cElwynn);
      if (md > 0.1) col.lerp(cMeadow, md * 0.75);
      if (wf > 0.05) col.lerp(cWest, wf);
      if (lo > 0.05) col.lerp(cLoch, lo * 0.8);
      if (ma > 0.05) col.lerp(cMarsh, ma);
      col.offsetHSL((rnd - 0.5) * 0.04, 0, (rnd - 0.5) * 0.08);
      im.setColorAt(k, col);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
    grassChunks.push(im);
  }
  return { grassChunks, grassUniforms };
}

// -------------------------------------------------------------------------
// 8. AMBIENT BIOME ATMOSPHERE PARTICLES (Snow, Embers, Fireflies, Butterflies!)
// -------------------------------------------------------------------------
export function buildAtmosphereParticles(scene) {
  const COUNT = 1100;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const vel = new Float32Array(COUNT * 3);
  const c = new THREE.Color();

  for (let i = 0; i < COUNT; i++) {
    let x, y, z;
    if (i < 300) {
      // Dun Morogh / Ironforge Falling Snowflakes!
      x = -165 + Math.random() * 250;
      z = -225 + Math.random() * 155;
      y = 5 + Math.random() * 32;
      vel[i * 3 + 0] = (Math.random() - 0.5) * 1.4;
      vel[i * 3 + 1] = -2.2 - Math.random() * 1.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      c.setHex(0xf0f8ff);
    } else if (i < 440) {
      // Ironforge Great Forge Rising Molten Embers!
      x = -28 + (Math.random() - 0.5) * 42;
      z = -188 + (Math.random() - 0.5) * 34;
      y = 6 + Math.random() * 20;
      vel[i * 3 + 0] = (Math.random() - 0.5) * 1.0;
      vel[i * 3 + 1] = 1.6 + Math.random() * 2.2;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.0;
      c.setHex(0xff8c2b);
    } else if (i < 680) {
      // Wetlands Drifting Marsh Mist & Fireflies!
      x = -220 + Math.random() * 380;
      z = -315 + Math.random() * 100;
      y = 2.0 + Math.random() * 10.0;
      vel[i * 3 + 0] = 0.8 + Math.random() * 0.9;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.35;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
      c.setHex(0xa7f3d0);
    } else {
      // Elwynn Forest, Stormwind Park & Meadows: Golden Sunlit Pollen & Cherry Petals!
      x = -240 + Math.random() * 480;
      z = 10 + Math.random() * 285;
      y = 2.2 + Math.random() * 12.5;
      vel[i * 3 + 0] = 0.6 + Math.random() * 0.9;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.45;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
      c.setHex(i % 5 === 0 ? 0xfbcfe8 : i % 2 === 0 ? 0xfef08a : 0xd9f99d);
    }
    pos[i * 3 + 0] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    col[i * 3 + 0] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.52, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  function updateParticles(dt) {
    const p = geo.attributes.position.array;
    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      p[i3 + 0] += vel[i3 + 0] * dt;
      p[i3 + 1] += vel[i3 + 1] * dt;
      p[i3 + 2] += vel[i3 + 2] * dt;
      if (i < 300) {
        if (p[i3 + 1] < 3.0) p[i3 + 1] = 34 + Math.random() * 6;
      } else if (i < 440) {
        if (p[i3 + 1] > 28) { p[i3 + 1] = 6.2; p[i3 + 0] = -28 + (Math.random() - 0.5) * 36; }
      } else {
        if (p[i3 + 0] > 240) p[i3 + 0] = -240;
        if (p[i3 + 1] < 2.0 || p[i3 + 1] > 16.0) vel[i3 + 1] *= -1;
      }
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { pts, updateParticles };
}
