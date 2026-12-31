// =========================================================================
// WOW: FOREVER — HIGH-RES 1024px TEXTURES, RAPID-TIDE PLANAR-REFLECTION
// WATER SHADER, 5-BIOME TERRAIN SHADER, 12,000+ INSTANCED 3D GRASS TUFTS
// & BIOME ATMOSPHERE PARTICLES
// =========================================================================
import * as THREE from 'three';
import {
  WORLD_SIZE, HALF_WORLD, WATER_Y,
  getTerrainHeight, getWaterMask, getRoadFactor, getStormwindAvenueFactor, getBiomeWeights,
  smoothstep, vnoise
} from './world.js';

export const SUN_DIR = new THREE.Vector3(0.55, 0.58, 0.60).normalize();

// -------------------------------------------------------------------------
// 1. ATMOSPHERIC SKY DOME SHADER (Vibrant Rapid-Tide / WoW Daylight Sky)
// -------------------------------------------------------------------------
export function createSkyDome(scene) {
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uSunDir: { value: SUN_DIR },
      uTopCol: { value: new THREE.Color(0x1f66bc) },
      uMidCol: { value: new THREE.Color(0x6db5ec) },
      uHorCol: { value: new THREE.Color(0xdcf0ff) },
      uSunCol: { value: new THREE.Color(0xfff2c2) },
      uTime:   { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.0));
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir; uniform vec3 uTopCol; uniform vec3 uMidCol; uniform vec3 uHorCol; uniform vec3 uSunCol; uniform float uTime;
      varying vec3 vWorldDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
      }
      float fbmC(vec2 p){
        float v = 0.0, a = 0.52;
        for(int i=0;i<4;i++){ v += a * noise(p); p = p * 2.05 + vec2(3.1, 1.7); a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorCol, uMidCol, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopCol, smoothstep(0.24, 0.85, h));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunAmt, 14.0) * 0.44;
        col += vec3(1.0, 0.98, 0.88) * smoothstep(0.9965, 0.9992, sunAmt) * 1.45;
        if (d.y > 0.03) {
          vec2 cuv = d.xz / (d.y + 0.22) * 1.45 + vec2(uTime * 0.011, uTime * 0.004);
          float c = fbmC(cuv);
          float cloudMask = smoothstep(0.50, 0.78, c) * smoothstep(0.03, 0.20, d.y);
          vec3 cloudCol = mix(vec3(0.86, 0.92, 0.98), vec3(1.0, 0.99, 0.96), smoothstep(0.45, 0.82, c));
          col = mix(col, cloudCol, cloudMask * 0.72);
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(760, 32, 20), skyMat);
  scene.add(mesh);
  return skyMat;
}

// -------------------------------------------------------------------------
// 2. HIGH-RES 1024x1024 PAINTERLY PROCEDURAL GROUND DETAIL TEXTURES
// -------------------------------------------------------------------------
function createHDDetailTex(mode) {
  const S = 1024; // High-resolution 1024x1024 ground detail texture!
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  let seed = mode === 'grass' ? 219 : mode === 'dirt' ? 443 : mode === 'snow' ? 613 : mode === 'cobble' ? 881 : 557;
  const r = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  if (mode === 'cobble' || mode === 'avenue') {
    const base = mode === 'cobble' ? '#707988' : '#444d5c';
    const stA  = mode === 'cobble' ? '#c2c8d2' : '#8b95a6';
    const stB  = mode === 'cobble' ? '#cfc9bc' : '#9fa8b6';
    ctx.fillStyle = base; ctx.fillRect(0, 0, S, S);
    const rows = mode === 'avenue' ? 18 : 14, cols = rows;
    const rw = S / cols, rh = S / rows;
    for (let y = 0; y < rows; y++) {
      const off = (y % 2) * (rw * 0.5);
      for (let x = -1; x <= cols; x++) {
        ctx.fillStyle = r() > 0.45 ? stA : stB;
        ctx.beginPath();
        ctx.roundRect(x * rw + off + 3.5, y * rh + 3.5, rw - 7, rh - 7, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(20,25,35,0.24)'; ctx.lineWidth = 1.5;
        ctx.strokeRect(x * rw + off + 6, y * rh + 6, rw - 12, rh - 12);
      }
    }
    // Fine stone grain speckles
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,24,30,0.09)';
      ctx.fillRect(r() * S, r() * S, 3, 3);
    }
  } else if (mode === 'grass') {
    ctx.fillStyle = '#478338'; ctx.fillRect(0, 0, S, S);
    // Rich painterly soil & turf variation blobs
    for (let i = 0; i < 620; i++) {
      const x = r() * S, y = r() * S, rad = 18 + r() * 58;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(116,174,64,0.40)' : i % 3 === 1 ? 'rgba(42,96,34,0.42)' : 'rgba(84,142,48,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    // 7,500 crisp fine grass blade strokes + tiny clover/wildflower flecks!
    for (let i = 0; i < 7500; i++) {
      const x = r() * S, y = r() * S, len = 7 + r() * 14, lean = (r() - 0.5) * 9;
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(164,212,92,0.36)' : i % 4 === 1 ? 'rgba(30,72,24,0.32)' : 'rgba(98,158,56,0.30)';
      ctx.lineWidth = 1.4 + r() * 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - len); ctx.stroke();
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,170,0.45)' : 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.arc(r() * S, r() * S, 1.8 + r() * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (mode === 'dirt') {
    ctx.fillStyle = '#a8875b'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 550; i++) {
      const x = r() * S, y = r() * S, rad = 16 + r() * 54;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(204,172,122,0.44)' : 'rgba(116,86,54,0.42)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp road pebbles, ruts & gravel texture
    for (let i = 0; i < 3600; i++) {
      const x = r() * S, y = r() * S, pr = 1.2 + r() * 3.2;
      ctx.fillStyle = r() > 0.45 ? 'rgba(232,210,174,0.28)' : 'rgba(78,58,38,0.30)';
      ctx.beginPath(); ctx.ellipse(x, y, pr * 1.3, pr * 0.85, r() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  } else if (mode === 'snow') {
    ctx.fillStyle = '#e8f1fa'; ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) {
      const x = r() * S, y = r() * S, rad = 24 + r() * 78;
      const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(182,208,236,0.38)');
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
  t.anisotropy = 8;
  return t;
}

// -------------------------------------------------------------------------
// 3. DUAL 512x512 RGBA DataTexture SPLATMAPS + EXACT DEPTH HEIGHTFIELD TEX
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
      const road = getRoadFactor(wx, wz);
      const swAve = bw.inSW * getStormwindAvenueFactor(wx, wz);
      const h = getTerrainHeight(wx, wz);

      // Splat A: R=Westfall Gold, G=Dirt Road, B=Stormwind Cobble, A=Stormwind Avenue
      dataA[idx + 0] = Math.round(bw.westfall * 255);
      dataA[idx + 1] = Math.round(road * 255);
      dataA[idx + 2] = Math.round(bw.inSW * 255);
      dataA[idx + 3] = Math.round(swAve * 255);

      // Splat B: R=Dun Morogh Snow, G=Wetlands Marsh, B=Ironforge Plaza Stone, A=Loch Modan Highland
      dataB[idx + 0] = Math.round(bw.snow * 255);
      dataB[idx + 1] = Math.round(bw.marsh * 255);
      dataB[idx + 2] = Math.round(bw.ironforgePlaza * 255);
      dataB[idx + 3] = Math.round(bw.loch * 255);

      // Depth Texture: R = Water Depth normalized (0..4.5m), G = Marsh Tint, B = Snow/Ice Tint, A = 255
      const depthNorm = Math.max(0, Math.min(1, (WATER_Y - h) / 4.2));
      dataDepth[idx + 0] = Math.round(depthNorm * 255);
      dataDepth[idx + 1] = Math.round(bw.marsh * 255);
      dataDepth[idx + 2] = Math.round(bw.snow * 255);
      dataDepth[idx + 3] = 255;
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
// 4. TERRAIN + RAPID-TIDE PLANAR-REFLECTION WATER SHADER
// -------------------------------------------------------------------------
export function buildTerrainAndWater(scene, renderer, camera) {
  const { splatA, splatB, depthTex } = createWorldDataTextures();

  // High-detail sculpted 520x520 terrain mesh (224x224 grid)
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 224, 224);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const texGrass  = createHDDetailTex('grass');
  const texDirt   = createHDDetailTex('dirt');
  const texSnow   = createHDDetailTex('snow');
  const texCobble = createHDDetailTex('cobble');
  const texAvenue = createHDDetailTex('avenue');

  const terrainMat = new THREE.MeshStandardMaterial({ roughness: 0.90, metalness: 0.02 });
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uSplatA = { value: splatA };
    shader.uniforms.uSplatB = { value: splatB };
    shader.uniforms.uGrass  = { value: texGrass };
    shader.uniforms.uDirt   = { value: texDirt };
    shader.uniforms.uSnow   = { value: texSnow };
    shader.uniforms.uCobble = { value: texCobble };
    shader.uniforms.uAvenue = { value: texAvenue };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `
        #include <common>
        uniform sampler2D uSplatA; uniform sampler2D uSplatB;
        uniform sampler2D uGrass; uniform sampler2D uDirt; uniform sampler2D uSnow;
        uniform sampler2D uCobble; uniform sampler2D uAvenue;
        varying vec3 vWorldPos; varying vec3 vWorldNorm;

        float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float vnoise2(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
          return mix(mix(hash21(i), hash21(i+vec2(1,0)), f.x), mix(hash21(i+vec2(0,1)), hash21(i+vec2(1,1)), f.x), f.y);
        }
        vec3 sampleNoTile(sampler2D tex, vec2 uv) {
          float n = vnoise2(uv * 0.14);
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          vec3 a = texture2D(tex, uv).rgb;
          vec3 b = texture2D(tex, rot * (uv * 0.68) + vec2(3.7, 1.9)).rgb;
          return mix(a, b, smoothstep(0.22, 0.78, n));
        }
      `)
      .replace('#include <map_fragment>', `
        vec2 mapUV = vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + 0.5;
        vec4 spA = texture2D(uSplatA, mapUV);
        vec4 spB = texture2D(uSplatB, mapUV);

        // Dual-frequency high-res detail sampling (crisp up close, zero tiling far away!)
        vec3 grassHi   = sampleNoTile(uGrass, vWorldPos.xz * 0.135);
        vec3 grassLo   = sampleNoTile(uGrass, vWorldPos.xz * 0.045);
        vec3 grassBase = mix(grassHi, grassLo, 0.35);
        vec3 dirtCol   = sampleNoTile(uDirt,  vWorldPos.xz * 0.125);
        vec3 snowCol   = sampleNoTile(uSnow,  vWorldPos.xz * 0.105);
        vec3 cobbleCol = texture2D(uCobble, vWorldPos.xz * 0.15).rgb;
        vec3 aveCol    = texture2D(uAvenue, vWorldPos.xz * 0.19).rgb;

        float macro = 0.88 + 0.24 * vnoise2(vWorldPos.xz * 0.022 + vec2(4.2, 1.7));
        float micro = 0.92 + 0.16 * vnoise2(vWorldPos.xz * 0.24);

        // 1. Elwynn Forest emerald -> Westfall golden wheat plains -> Loch Modan highlands -> Wetlands marsh -> Dun Morogh snow!
        vec3 elwynn   = grassBase * vec3(1.00, 1.09, 0.88);
        vec3 westfall = mix(grassBase * vec3(1.88, 1.38, 0.56), dirtCol * vec3(1.32, 1.06, 0.60), 0.42);
        vec3 lochCol  = grassBase * vec3(0.95, 1.02, 0.78);
        vec3 marshCol = mix(grassBase * vec3(0.62, 0.88, 0.72), dirtCol * vec3(0.68, 0.66, 0.52), 0.32);

        vec3 col = mix(elwynn, westfall, spA.r);
        col = mix(col, lochCol, spB.a * 0.85);
        col = mix(col, marshCol, spB.g);
        col = mix(col, snowCol * vec3(0.98, 1.00, 1.04), spB.r);

        // 2. Steep mountain cliffs expose stratified slate-granite rock!
        float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
        float strata = 0.86 + 0.14 * sin(vWorldPos.y * 2.8 + vnoise2(vWorldPos.xz * 0.18) * 3.0);
        vec3 cliffCol = dirtCol * vec3(0.68, 0.70, 0.76) * strata;
        col = mix(col, cliffCol, smoothstep(0.15, 0.34, slope));

        // 3. Warm sandy beaches & submerged riverbeds (visible through Rapid-Tide translucent shallow water!)
        float shore = 1.0 - smoothstep(-0.15, 0.85, vWorldPos.y);
        vec3 sandCol = mix(dirtCol * vec3(1.26, 1.14, 0.88), snowCol * vec3(0.84, 0.90, 0.96), spB.r * 0.75);
        col = mix(col, sandCol, shore * 0.82);

        // 4. Curved Eastern Kingdoms spline roads (crisp warm dirt / snow-dusted alpine road)
        float roadMask = smoothstep(0.06, 0.76, spA.g);
        float roadEdge = smoothstep(0.02, 0.35, spA.g) * (1.0 - roadMask);
        vec3 roadCol = mix(dirtCol * vec3(1.24, 1.08, 0.84), cobbleCol * vec3(1.02, 0.98, 0.90), 0.22);
        roadCol = mix(roadCol, cobbleCol * vec3(0.95, 0.98, 1.04), spB.r * 0.55);
        col = mix(col, dirtCol * vec3(0.76, 0.65, 0.48), roadEdge * 0.55);
        col = mix(col, roadCol, roadMask * 0.96);

        // 5. Ironforge Dwarven Plaza Stone & Stormwind Wall-to-Wall Cobblestone + Avenues
        col = mix(col, aveCol * vec3(0.88, 0.92, 0.98), spB.b * 0.92);
        vec3 swGround = mix(cobbleCol, aveCol, spA.a);
        col = mix(col, swGround, spA.b);

        diffuseColor.rgb = col * macro * micro;
      `);
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // =========================================================================
  // RAPID-TIDE INSPIRED WATER SHADER:
  // Real-Time Planar Reflection + Depth Beer-Lambert Translucency +
  // Multi-Directional Wave Normals + Soft Feathered Shoreline Foam + Sparkles!
  // =========================================================================
  const reflectRT = new THREE.WebGLRenderTarget(512, 512, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
  const reflectCam = new THREE.PerspectiveCamera();
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y + 0.12);
  const textureMatrix = new THREE.Matrix4();

  const waterUniforms = {
    uTime:       { value: 0 },
    uSunDir:     { value: SUN_DIR },
    uDepthTex:   { value: depthTex },
    uReflectTex: { value: reflectRT.texture },
    uUsePlanar:  { value: 1.0 },
    uTexMatrix:  { value: textureMatrix },
    uFogCol:     { value: new THREE.Color(0x9bc7ec) },
    uFogDens:    { value: 0.0022 },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uTexMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflectUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle undulating ocean swells
        wp.y += sin(wp.x * 0.16 + uTime * 1.45) * 0.045
              + cos(wp.z * 0.19 - uTime * 1.15) * 0.040
              + sin((wp.x + wp.z) * 0.28 + uTime * 1.8) * 0.022;
        vWorldPos = wp.xyz;
        vReflectUv = uTexMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform sampler2D uDepthTex;
      uniform sampler2D uReflectTex;
      uniform float uUsePlanar;
      uniform vec3 uFogCol;
      uniform float uFogDens;
      varying vec3 vWorldPos;
      varying vec4 vReflectUv;

      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float wn(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0 - 2.0*f);
        return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y);
      }
      float fbmW(vec2 p){
        float v = 0.0, a = 0.5;
        mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
        for(int i=0;i<3;i++){ v += a * wn(p); p = m * p * 2.08; a *= 0.5; }
        return v;
      }

      // Smooth 3-layer multi-directional wave height for crisp Rapid-Tide reflections!
      float waveHeight(vec2 p, float t){
        float w1 = wn(p * 0.24 + vec2(t * 0.32, t * 0.20));
        float w2 = wn(p * 0.52 + vec2(-t * 0.26, t * 0.38) + 7.3);
        float w3 = wn(p * 1.15 + vec2(t * 0.48, -t * 0.34) + 19.1);
        return w1 * 0.52 + w2 * 0.32 + w3 * 0.16;
      }

      void main() {
        vec2 mapUV = vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + 0.5;
        vec4 dInfo = texture2D(uDepthTex, mapUV);
        float depth = dInfo.r;       // 0 = shoreline, 1 = deep ocean
        float marsh = dInfo.g;
        float ice   = dInfo.b;

        // Compute multi-octave analytical wave normal
        float eps = 0.35;
        float hC = waveHeight(vWorldPos.xz, uTime);
        float hX = waveHeight(vWorldPos.xz + vec2(eps, 0.0), uTime);
        float hZ = waveHeight(vWorldPos.xz + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((hC - hX) * 0.72, 1.0, (hC - hZ) * 0.72));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 R = reflect(-V, N);

        // Rapid-Tide Beer-Lambert Palette: Translucent emerald-turquoise shallows -> cerulean-teal -> deep navy-teal!
        vec3 shallowCol = vec3(0.14, 0.72, 0.66); // #24b8a8
        vec3 midCol     = vec3(0.06, 0.43, 0.52); // #106e85
        vec3 deepCol    = vec3(0.035, 0.21, 0.33); // #093654

        // Biome water color shifts (Wetlands mossy teal, Dun Morogh crisp glacial blue)
        shallowCol = mix(shallowCol, vec3(0.16, 0.52, 0.44), marsh * 0.65);
        midCol     = mix(midCol,     vec3(0.07, 0.32, 0.28), marsh * 0.60);
        shallowCol = mix(shallowCol, vec3(0.42, 0.78, 0.92), ice * 0.65);
        midCol     = mix(midCol,     vec3(0.18, 0.50, 0.74), ice * 0.55);

        vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.05, 0.46, depth));
        waterCol = mix(waterCol, deepCol, smoothstep(0.42, 0.92, depth));

        // Subtle soft seabed caustic mottling in translucent shallows (no harsh geometric grid)
        float mottle = fbmW(vWorldPos.xz * 0.36 + vec2(uTime * 0.22, -uTime * 0.16));
        waterCol += vec3(0.08, 0.18, 0.16) * (mottle - 0.42) * (1.0 - smoothstep(0.0, 0.52, depth));

        // Procedural sky+cloud reflection fallback (used on Eco & blended at horizon)
        float rh = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(vec3(0.84, 0.93, 1.0), vec3(0.24, 0.56, 0.88), smoothstep(0.0, 0.55, rh));
        vec2 rcuv = R.xz / (max(R.y, 0.08) + 0.24) * 1.45 + vec2(uTime * 0.011, uTime * 0.004);
        float rc = fbmW(rcuv);
        skyRefl = mix(skyRefl, vec3(1.0, 0.99, 0.96), smoothstep(0.48, 0.76, rc) * 0.65);

        // Real-time planar reflection distorted smoothly by wave normals!
        vec3 reflCol = skyRefl;
        if (uUsePlanar > 0.5 && vReflectUv.w > 0.001) {
          vec2 puv = vReflectUv.xy / vReflectUv.w;
          vec2 distUV = clamp(puv + N.xz * 0.045, vec2(0.002), vec2(0.998));
          vec3 planar = texture2D(uReflectTex, distUV).rgb;
          float valid = step(0.005, puv.x) * step(puv.x, 0.995) * step(0.005, puv.y) * step(puv.y, 0.995);
          reflCol = mix(skyRefl, planar, valid * 0.88);
        }

        // Schlick Fresnel reflection (rich grazing reflections like Rapid Tide!)
        float NdotV = max(dot(N, V), 0.0);
        float fresnel = 0.06 + 0.86 * pow(1.0 - NdotV, 3.6);
        vec3 col = mix(waterCol, reflCol, fresnel * 0.86);

        // Crisp white sun-glint specular sparkles on wave slopes facing sun!
        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0);
        float glint = pow(NdotH, 320.0) * 1.65 + pow(NdotH, 48.0) * 0.24;
        col += vec3(1.0, 0.98, 0.90) * glint;

        // Soft feathered shoreline foam hugging beaches & riverbanks (zero polka dots!)
        float foamNoise = fbmW(vWorldPos.xz * 0.42 + vec2(uTime * 0.16, -uTime * 0.12));
        float shoreBand = (1.0 - smoothstep(0.0, 0.14 + foamNoise * 0.09, depth)) * smoothstep(0.0, 0.025, depth);
        float foam = smoothstep(0.32, 0.72, shoreBand + foamNoise * 0.26 * shoreBand);
        col = mix(col, vec3(0.91, 0.97, 0.99), foam * 0.72);

        // Depth-based translucency: crystal clear shallows -> opaque deep channels
        float alpha = clamp(0.46 + smoothstep(0.0, 0.45, depth) * 0.46 + fresnel * 0.22 + foam * 0.25, 0.42, 0.96);

        // Distance exponential atmospheric fog
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDens, 2.0));
        col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE + 80, WORLD_SIZE + 80, 96, 96), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = WATER_Y;
  scene.add(waterMesh);

  let reflTick = 0;
  function updatePlanarReflection(enablePlanar) {
    waterUniforms.uUsePlanar.value = enablePlanar ? 1.0 : 0.0;
    if (!enablePlanar) return;
    reflTick++;
    if (reflTick % 2 !== 0) return; // Half-rate planar pass = 2x faster, visually identical!

    // Mirror camera across horizontal plane y = WATER_Y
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
    const prevShadows = renderer.shadowMap.enabled;
    waterMesh.visible = false;
    renderer.shadowMap.enabled = false;
    renderer.clippingPlanes = [clipPlane];
    renderer.setRenderTarget(reflectRT);
    renderer.clear();
    renderer.render(scene, reflectCam);
    renderer.setRenderTarget(prevTarget);
    renderer.clippingPlanes = prevClip;
    renderer.shadowMap.enabled = prevShadows;
    waterMesh.visible = true;
  }

  return { terrainMesh, waterMesh, waterUniforms, updatePlanarReflection };
}

// -------------------------------------------------------------------------
// 5. 12,000+ INSTANCED FRUSTUM-CULLED WIND-SWAYING 3D GRASS TUFTS (4x4 CHUNKS)
// -------------------------------------------------------------------------
export function buildInstancedGrass(scene) {
  // Build a crisp crossed 3-blade tapered grass tuft geometry (18 tris per tuft, double-sided)
  const positions = [];
  const uvs = [];
  const normals = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (let b = 0; b < 3; b++) {
    const a = angles[b];
    const ca = Math.cos(a), sa = Math.sin(a);
    const w0 = 0.14, w1 = 0.06, h1 = 0.42, h2 = 0.86, lean = 0.10;
    const ox = (b - 1) * 0.07, oz = ((b % 2) - 0.5) * 0.07;
    // Lower quad (2 tris)
    const p0 = [ox - ca * w0, 0, oz - sa * w0];
    const p1 = [ox + ca * w0, 0, oz + sa * w0];
    const p2 = [ox - ca * w1 + sa * lean * 0.4, h1, oz - sa * w1 - ca * lean * 0.4];
    const p3 = [ox + ca * w1 + sa * lean * 0.4, h1, oz + sa * w1 - ca * lean * 0.4];
    const tip = [ox + sa * lean, h2, oz - ca * lean];
    const pushTri = (A, B, C, ua, ub, uc) => {
      positions.push(...A, ...B, ...C);
      uvs.push(...ua, ...ub, ...uc);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    };
    pushTri(p0, p1, p3, [0, 0], [1, 0], [1, 0.5]);
    pushTri(p0, p3, p2, [0, 0], [1, 0.5], [0, 0.5]);
    pushTri(p2, p3, tip, [0, 0.5], [1, 0.5], [0.5, 1.0]);
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

  const grassUniforms = { uTime: { value: 0 }, uMaxDist: { value: 105.0 } };
  const grassMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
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
        float distFade = 1.0 - smoothstep(uMaxDist * 0.68, uMaxDist, camD);
        transformed *= distFade;
        float sway = sin(uTime * 2.3 + instPos.x * 0.24 + instPos.z * 0.19) * 0.18
                   + cos(uTime * 3.7 + instPos.x * 0.51) * 0.06;
        transformed.x += sway * uv.y * uv.y;
        transformed.z += sway * 0.55 * uv.y * uv.y;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBladeH;`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        // Root-to-tip sunlit gradient (darker rich base -> bright golden-green tip!)
        diffuseColor.rgb *= mix(0.62, 1.24, vBladeH);
      `);
  };

  // Partition into 4x4 spatial chunks so Three.js Frustum Culling skips off-screen chunks!
  const CHUNKS = 4;
  const chunkSize = WORLD_SIZE / CHUNKS;
  const buckets = Array.from({ length: CHUNKS * CHUNKS }, () => []);

  let gs = 918273;
  const grand = () => { gs = (gs * 16807) % 2147483647; return (gs - 1) / 2147483646; };

  const TARGET_TUFTS = 14500;
  for (let i = 0; i < TARGET_TUFTS; i++) {
    const gx = (grand() - 0.5) * (WORLD_SIZE - 20);
    const gz = (grand() - 0.5) * (WORLD_SIZE - 20);
    if (getWaterMask(gx, gz) > 0.06) continue;
    if (getRoadFactor(gx, gz) > 0.14) continue;
    const bw = getBiomeWeights(gx, gz);
    if (bw.inSW > 0.06 || bw.ironforgePlaza > 0.15 || bw.snow > 0.55) continue;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 1.05) continue;
    // Skip ultra-steep rock cliffs
    if (Math.abs(getTerrainHeight(gx + 1.5, gz) - gy) > 1.0) continue;

    const cx = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gx + HALF_WORLD) / chunkSize)));
    const cz = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gz + HALF_WORLD) / chunkSize)));
    buckets[cz * CHUNKS + cx].push([gx, gy - 0.04, gz, bw.westfall, bw.marsh, bw.loch, grand()]);
  }

  const grassChunks = [];
  const dummy = new THREE.Object3D();
  const cElwynn = new THREE.Color(0x52a13c);
  const cWest   = new THREE.Color(0xc8a346);
  const cMarsh  = new THREE.Color(0x3a7c5e);
  const cLoch   = new THREE.Color(0x639844);
  const col = new THREE.Color();

  for (let ci = 0; ci < buckets.length; ci++) {
    const list = buckets[ci];
    if (!list.length) continue;
    const im = new THREE.InstancedMesh(grassGeo, grassMat, list.length);
    im.frustumCulled = true;
    im.receiveShadow = false;
    im.castShadow = false;

    for (let k = 0; k < list.length; k++) {
      const [x, y, z, wf, ma, lo, rnd] = list[k];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd * Math.PI * 2, 0);
      const tall = (0.75 + rnd * 0.72) * (1 + wf * 0.35 + ma * 0.30);
      const wide = 0.85 + rnd * 0.55;
      dummy.scale.set(wide, tall, wide);
      dummy.updateMatrix();
      im.setMatrixAt(k, dummy.matrix);

      col.copy(cElwynn);
      if (wf > 0.05) col.lerp(cWest, wf);
      if (lo > 0.05) col.lerp(cLoch, lo * 0.8);
      if (ma > 0.05) col.lerp(cMarsh, ma);
      col.offsetHSL((rnd - 0.5) * 0.04, 0, (rnd - 0.5) * 0.08);
      im.setColorAt(k, col);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    scene.add(im);
    grassChunks.push(im);
  }
  return { grassChunks, grassUniforms };
}

// -------------------------------------------------------------------------
// 6. AMBIENT BIOME ATMOSPHERE PARTICLES (Pollen, Snowflakes, Forge Embers, Mist)
// -------------------------------------------------------------------------
export function buildAtmosphereParticles(scene) {
  const COUNT = 900;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const vel = new Float32Array(COUNT * 3);
  const c = new THREE.Color();

  for (let i = 0; i < COUNT; i++) {
    let x, y, z;
    if (i < 260) {
      // Dun Morogh / Ironforge Falling Snowflakes!
      x = -115 + Math.random() * 175;
      z = -140 + Math.random() * 125;
      y = 4 + Math.random() * 28;
      vel[i * 3 + 0] = (Math.random() - 0.5) * 1.4;
      vel[i * 3 + 1] = -2.2 - Math.random() * 1.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.4;
      c.setHex(0xf0f8ff);
    } else if (i < 380) {
      // Ironforge Great Forge Rising Molten Embers!
      x = -28 + (Math.random() - 0.5) * 32;
      z = -108 + (Math.random() - 0.5) * 26;
      y = 5 + Math.random() * 18;
      vel[i * 3 + 0] = (Math.random() - 0.5) * 1.0;
      vel[i * 3 + 1] = 1.6 + Math.random() * 2.2;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 1.0;
      c.setHex(0xff8c2b);
    } else if (i < 580) {
      // Wetlands Drifting Marsh Mist / Fireflies!
      x = -160 + Math.random() * 290;
      z = -225 + Math.random() * 88;
      y = 2.0 + Math.random() * 9.0;
      vel[i * 3 + 0] = 0.8 + Math.random() * 0.9;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.35;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.6;
      c.setHex(0xa7f3d0);
    } else {
      // Elwynn Forest & Westfall Golden Sunlit Pollen & Grass Motes!
      x = -180 + Math.random() * 350;
      z = 10 + Math.random() * 210;
      y = 2.5 + Math.random() * 12.0;
      vel[i * 3 + 0] = 0.6 + Math.random() * 0.9;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.7;
      c.setHex(i % 2 === 0 ? 0xfef08a : 0xd9f99d);
    }
    pos[i * 3 + 0] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    col[i * 3 + 0] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.48, vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false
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
      if (i < 260) {
        if (p[i3 + 1] < 2.5) p[i3 + 1] = 28 + Math.random() * 6;
      } else if (i < 380) {
        if (p[i3 + 1] > 24) { p[i3 + 1] = 5.2; p[i3 + 0] = -28 + (Math.random() - 0.5) * 28; }
      } else {
        if (p[i3 + 0] > 175) p[i3 + 0] = -175;
        if (p[i3 + 1] < 2.0 || p[i3 + 1] > 16.0) vel[i3 + 1] *= -1;
      }
    }
    geo.attributes.position.needsUpdate = true;
  }
  return { pts, updateParticles };
}
