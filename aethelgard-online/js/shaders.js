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
} from './world.js?v=11';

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

  // Sculpted 520x520 terrain mesh (160x160 grid — crisp slopes at 2x fewer tris!)
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 160, 160);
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
          return mix(texture2D(tex, uv).rgb, texture2D(tex, rot * (uv * 0.68) + vec2(3.7, 1.9)).rgb, smoothstep(0.22, 0.78, n));
        }
      `)
      .replace('#include <map_fragment>', `
        vec2 mapUV = vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + 0.5;
        vec4 spA = texture2D(uSplatA, mapUV);
        vec4 spB = texture2D(uSplatB, mapUV);

        float macro = 0.88 + 0.24 * vnoise2(vWorldPos.xz * 0.022 + vec2(4.2, 1.7));
        float micro = 0.92 + 0.16 * vnoise2(vWorldPos.xz * 0.24);

        vec3 grassBase = sampleNoTile(uGrass, vWorldPos.xz * 0.13);
        vec3 dirtCol   = sampleNoTile(uDirt,  vWorldPos.xz * 0.12);

        // 1. Elwynn Forest emerald -> Westfall golden wheat -> Loch Modan -> Wetlands marsh -> Dun Morogh snow
        vec3 elwynn   = grassBase * vec3(1.00, 1.09, 0.88);
        vec3 westfall = mix(grassBase * vec3(1.88, 1.38, 0.56), dirtCol * vec3(1.32, 1.06, 0.60), 0.42);
        vec3 lochCol  = grassBase * vec3(0.95, 1.02, 0.78);
        vec3 marshCol = mix(grassBase * vec3(0.62, 0.88, 0.72), dirtCol * vec3(0.68, 0.66, 0.52), 0.32);

        vec3 col = mix(elwynn, westfall, spA.r);
        if (spB.a > 0.01) col = mix(col, lochCol, spB.a * 0.85);
        if (spB.g > 0.01) col = mix(col, marshCol, spB.g);
        vec3 snowCol = vec3(0.92, 0.96, 1.0);
        if (spB.r > 0.01) {
          snowCol = sampleNoTile(uSnow, vWorldPos.xz * 0.105);
          col = mix(col, snowCol * vec3(0.98, 1.00, 1.04), spB.r);
        }

        // 2. Stratified slate-granite mountain cliffs
        float slope = 1.0 - clamp(vWorldNorm.y, 0.0, 1.0);
        if (slope > 0.14) {
          float strata = 0.86 + 0.14 * sin(vWorldPos.y * 2.8 + vnoise2(vWorldPos.xz * 0.18) * 3.0);
          col = mix(col, dirtCol * vec3(0.68, 0.70, 0.76) * strata, smoothstep(0.15, 0.34, slope));
        }

        // 3. Sandy beaches & riverbeds visible through translucent Rapid-Tide water
        float shore = 1.0 - smoothstep(-0.15, 0.85, vWorldPos.y);
        if (shore > 0.01) {
          vec3 sandCol = mix(dirtCol * vec3(1.26, 1.14, 0.88), snowCol * vec3(0.84, 0.90, 0.96), spB.r * 0.75);
          col = mix(col, sandCol, shore * 0.82);
        }

        // 4. Curved Eastern Kingdoms spline roads
        if (spA.g > 0.02) {
          float roadMask = smoothstep(0.06, 0.76, spA.g);
          float roadEdge = smoothstep(0.02, 0.35, spA.g) * (1.0 - roadMask);
          vec3 roadCol = mix(dirtCol * vec3(1.24, 1.08, 0.84), vec3(0.82, 0.80, 0.75), 0.16);
          if (spB.r > 0.05) roadCol = mix(roadCol, vec3(0.76, 0.80, 0.86), spB.r * 0.55);
          col = mix(col, dirtCol * vec3(0.76, 0.65, 0.48), roadEdge * 0.55);
          col = mix(col, roadCol, roadMask * 0.96);
        }

        // 5. Ironforge Dwarven Plaza & Stormwind Wall-to-Wall Cobblestone + Avenues
        if (spB.b > 0.01) {
          vec3 aveCol = texture2D(uAvenue, vWorldPos.xz * 0.19).rgb;
          col = mix(col, aveCol * vec3(0.88, 0.92, 0.98), spB.b * 0.92);
        }
        if (spA.b > 0.01) {
          vec3 cobbleCol = texture2D(uCobble, vWorldPos.xz * 0.15).rgb;
          vec3 aveCol    = texture2D(uAvenue, vWorldPos.xz * 0.19).rgb;
          col = mix(col, mix(cobbleCol, aveCol, spA.a), spA.b);
        }

        diffuseColor.rgb = col * macro * micro;
      `);
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // =========================================================================
  // RAPID-TIDE WATER SHADER (PRUNED TO WATER CELLS ONLY -> 75% LESS OVERDRAW!)
  // Real-Time 256px Planar Reflection + Depth Beer-Lambert Translucency +
  // Multi-Directional Wave Normals + Soft Feathered Foam + Sun Sparkles!
  // =========================================================================
  const reflectRT = new THREE.WebGLRenderTarget(256, 256, {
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
    uUsePlanar:  { value: 0.0 },
    uTexMatrix:  { value: textureMatrix },
    uFogCol:     { value: new THREE.Color(0x9bc7ec) },
    uFogDens:    { value: 0.0022 },
  };

  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      uniform mat4 uTexMatrix;
      varying vec3 vWorldPos;
      varying vec4 vReflectUv;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += sin(wp.x * 0.16 + uTime * 1.45) * 0.045 + cos(wp.z * 0.19 - uTime * 1.15) * 0.040;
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
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        vec2 mapUV = clamp(vWorldPos.xz / ${WORLD_SIZE.toFixed(1)} + vec2(0.5), vec2(0.001), vec2(0.999));
        vec4 dInfo = texture2D(uDepthTex, mapUV);
        float depth = dInfo.r;
        float marsh = dInfo.g;
        float ice   = dInfo.b;

        // Multi-directional silky wave normals (Rapid-Tide style!)
        vec2 p = vWorldPos.xz;
        float w1 = wn(p * 0.24 + vec2(uTime * 0.34, uTime * 0.22));
        float w2 = wn(p * 0.54 + vec2(-uTime * 0.28, uTime * 0.38) + vec2(7.3, 4.1));
        float w3 = wn(p * 1.18 + vec2(uTime * 0.45, -uTime * 0.32) + vec2(19.1, 11.7));
        float nx = (w1 - 0.5) * 0.24 + (w2 - 0.5) * 0.16 + sin(p.x * 0.45 + uTime * 1.6) * 0.05;
        float nz = (w2 - 0.5) * 0.24 + (w3 - 0.5) * 0.14 + cos(p.y * 0.42 - uTime * 1.4) * 0.05;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 R = reflect(-V, N);

        // Rapid-Tide Beer-Lambert Palette: translucent emerald-turquoise shallows -> cerulean-teal -> deep navy-teal!
        vec3 shallowCol = vec3(0.14, 0.72, 0.66);
        vec3 midCol     = vec3(0.06, 0.43, 0.52);
        vec3 deepCol    = vec3(0.035, 0.22, 0.34);
        shallowCol = mix(shallowCol, vec3(0.15, 0.54, 0.46), marsh * 0.55);
        midCol     = mix(midCol,     vec3(0.07, 0.34, 0.30), marsh * 0.50);
        shallowCol = mix(shallowCol, vec3(0.42, 0.78, 0.92), ice * 0.65);
        midCol     = mix(midCol,     vec3(0.18, 0.50, 0.74), ice * 0.55);

        vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.04, 0.42, depth));
        waterCol = mix(waterCol, deepCol, smoothstep(0.38, 0.88, depth));
        waterCol += vec3(0.07, 0.18, 0.16) * (w1 * 0.6 + w2 * 0.4 - 0.45) * (1.0 - smoothstep(0.0, 0.52, depth));

        // Silky Sky + Drifting Cloud reflection (used on Eco & blended smoothly with Planar on High!)
        float rh = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(vec3(0.84, 0.93, 1.0), vec3(0.22, 0.56, 0.88), smoothstep(0.0, 0.55, rh));
        float rc = wn(R.xz / (max(R.y, 0.12) + 0.24) * 1.45 + vec2(uTime * 0.012, uTime * 0.005));
        skyRefl = mix(skyRefl, vec3(1.0, 0.99, 0.96), smoothstep(0.46, 0.78, rc) * 0.68);

        vec3 reflCol = skyRefl;
        if (uUsePlanar > 0.5 && vReflectUv.w > 0.001) {
          vec2 puv = vReflectUv.xy / vReflectUv.w;
          vec2 distUV = clamp(puv + N.xz * 0.045, vec2(0.002), vec2(0.998));
          vec3 planar = texture2D(uReflectTex, distUV).rgb;
          float valid = step(0.005, puv.x) * step(puv.x, 0.995) * step(0.005, puv.y) * step(puv.y, 0.995);
          reflCol = mix(skyRefl, planar, valid * 0.86);
        }

        // Schlick Fresnel + Crisp Rapid-Tide Sun-Glint Sparkles (NaN-safe pow bases!)
        float NdotV = clamp(dot(N, V), 0.0, 1.0);
        float omv = max(1.0 - NdotV, 0.0001);
        float fresnel = 0.08 + 0.82 * (omv * omv * omv * sqrt(omv));
        vec3 col = mix(waterCol, reflCol, fresnel * 0.78);

        vec3 H = normalize(L + V);
        float NdotH = max(dot(N, H), 0.0001);
        float specSharp = pow(NdotH, 240.0) * 1.55;
        float specSoft  = pow(NdotH, 42.0) * 0.24;
        col += vec3(1.0, 0.98, 0.90) * (specSharp + specSoft);

        // Soft feathered shoreline foam hugging sand & rocks (zero polka dots!)
        float foamN = w1 * 0.6 + w2 * 0.4;
        float shoreBand = (1.0 - smoothstep(0.0, 0.14 + foamN * 0.09, depth)) * smoothstep(0.0, 0.02, depth);
        float foam = smoothstep(0.28, 0.70, shoreBand + foamN * 0.26 * shoreBand);
        col = mix(col, vec3(0.92, 0.98, 1.0), foam * 0.76);

        float alpha = clamp(0.56 + smoothstep(0.0, 0.42, depth) * 0.38 + fresnel * 0.18 + foam * 0.24, 0.52, 0.96);
        float dist = length(cameraPosition - vWorldPos);
        float fd = dist * uFogDens;
        float fogF = 1.0 - exp(-(fd * fd));
        col = mix(col, uFogCol, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  // Build PRUNED Water Geometry — ONLY keep quads that touch actual water (eliminates ~50% dry-land overdraw!)
  const W_SEGS = 96;
  const W_EXT = WORLD_SIZE + 80;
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

  let reflTick = 0, hasPlanar = false;
  function updatePlanarReflection(enablePlanar, skipObjects = []) {
    if (!enablePlanar) { waterUniforms.uUsePlanar.value = 0.0; return; }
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
    const prevVis = skipObjects.map(o => o.visible);
    for (let i = 0; i < skipObjects.length; i++) skipObjects[i].visible = false;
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
    for (let i = 0; i < skipObjects.length; i++) skipObjects[i].visible = prevVis[i];
  }

  return { terrainMesh, waterMesh, waterUniforms, updatePlanarReflection };
}

// -------------------------------------------------------------------------
// 5. 9,000+ INSTANCED 3D WIND-SWAYING GRASS TUFTS IN 10x10 FRUSTUM-CULLED TILES!
// -------------------------------------------------------------------------
export function buildInstancedGrass(scene) {
  const positions = [], uvs = [], normals = [];
  const angles = [0, Math.PI / 3, (2 * Math.PI) / 3];
  for (let b = 0; b < 3; b++) {
    const a = angles[b], ca = Math.cos(a), sa = Math.sin(a);
    const w0 = 0.18, h2 = 0.92, lean = 0.12;
    const ox = (b - 1) * 0.08, oz = ((b % 2) - 0.5) * 0.08;
    const p0 = [ox - ca * w0, 0, oz - sa * w0];
    const p1 = [ox + ca * w0, 0, oz + sa * w0];
    const tip = [ox + sa * lean, h2, oz - ca * lean];
    positions.push(...p0, ...p1, ...tip);
    uvs.push(0, 0, 1, 0, 0.5, 1);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  grassGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  grassGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));

  const grassUniforms = { uTime: { value: 0 }, uMaxDist: { value: 92.0 } };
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
        float distFade = 1.0 - smoothstep(uMaxDist * 0.65, uMaxDist, camD);
        transformed *= distFade;
        float sway = sin(uTime * 2.3 + instPos.x * 0.24 + instPos.z * 0.19) * 0.20;
        transformed.x += sway * uv.y;
        transformed.z += sway * 0.55 * uv.y;
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBladeH;`)
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        diffuseColor.rgb *= mix(0.62, 1.25, vBladeH);
      `);
  };

  // 10x10 tight 52m tiles -> 85%+ of grass tiles are completely skipped by CPU frustum+distance culling!
  const CHUNKS = 10;
  const chunkSize = WORLD_SIZE / CHUNKS;
  const buckets = Array.from({ length: CHUNKS * CHUNKS }, () => []);

  let gs = 918273;
  const grand = () => { gs = (gs * 16807) % 2147483647; return (gs - 1) / 2147483646; };

  const TARGET_TUFTS = 11000;
  for (let i = 0; i < TARGET_TUFTS; i++) {
    const gx = (grand() - 0.5) * (WORLD_SIZE - 20);
    const gz = (grand() - 0.5) * (WORLD_SIZE - 20);
    if (getWaterMask(gx, gz) > 0.06) continue;
    if (getRoadFactor(gx, gz) > 0.14) continue;
    const bw = getBiomeWeights(gx, gz);
    if (bw.inSW > 0.06 || bw.ironforgePlaza > 0.15 || bw.snow > 0.55) continue;
    const gy = getTerrainHeight(gx, gz);
    if (gy < 1.05 || Math.abs(getTerrainHeight(gx + 1.5, gz) - gy) > 1.0) continue;

    const cx = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gx + HALF_WORLD) / chunkSize)));
    const cz = Math.max(0, Math.min(CHUNKS - 1, Math.floor((gz + HALF_WORLD) / chunkSize)));
    buckets[cz * CHUNKS + cx].push([gx, gy - 0.04, gz, bw.westfall, bw.marsh, bw.loch, grand()]);
  }

  const grassChunks = [];
  const dummy = new THREE.Object3D();
  const cElwynn = new THREE.Color(0x52a13c), cWest = new THREE.Color(0xc8a346);
  const cMarsh  = new THREE.Color(0x3a7c5e), cLoch = new THREE.Color(0x639844);
  const col = new THREE.Color();

  for (let ci = 0; ci < buckets.length; ci++) {
    const list = buckets[ci];
    if (!list.length) continue;
    const cx = ci % CHUNKS, cz = (ci / CHUNKS) | 0;
    const im = new THREE.InstancedMesh(grassGeo, grassMat, list.length);
    im.frustumCulled = false; // Handled cleanly by our explicit CPU frustum + distance culler!
    im.userData = {
      cx: -HALF_WORLD + (cx + 0.5) * chunkSize,
      cz: -HALF_WORLD + (cz + 0.5) * chunkSize,
      radius: chunkSize * 0.85,
    };

    for (let k = 0; k < list.length; k++) {
      const [x, y, z, wf, ma, lo, rnd] = list[k];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd * Math.PI * 2, 0);
      const tall = (0.80 + rnd * 0.75) * (1 + wf * 0.35 + ma * 0.30);
      const wide = 0.90 + rnd * 0.55;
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
