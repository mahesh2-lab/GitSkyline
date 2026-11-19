/* ==========================================================================
   GitSkyline — Highly Realistic 3D Procedural Voxel City Engine
   High-Fidelity PBR Materials, Realistic Textures, Traffic & Atmosphere
   With Intelligent Low-End Hardware Detection & Adaptive LOD Pipeline
   ========================================================================== */

const cv = $("#gl");

/* Hardware Tier Detection & Adaptive Quality State */
function detectHardwareTier() {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  let isIntegratedOrMobile = false;

  try {
    const gl = cv.getContext("webgl") || cv.getContext("experimental-webgl");
    if (gl) {
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rend = (gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "").toLowerCase();
        if (
          rend.includes("intel") ||
          rend.includes("hd graphics") ||
          rend.includes("uhd graphics") ||
          rend.includes("iris") ||
          rend.includes("mali") ||
          rend.includes("adreno") ||
          rend.includes("powervr") ||
          rend.includes("apple gpu") ||
          rend.includes("swiftshader") ||
          rend.includes("llvmpipe") ||
          rend.includes("basic render") ||
          rend.includes("microsoft") ||
          rend.includes("software")
        ) {
          isIntegratedOrMobile = true;
        }
      }
    }
  } catch (_) {}

  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;

  if (isMobile || cores <= 4 || memory <= 4 || isIntegratedOrMobile) {
    return "low";
  }
  return "high";
}

let qualitySetting = "auto";
try {
  qualitySetting = localStorage.getItem("gitskyline-quality") || "auto";
} catch (_) {}
let currentQuality = qualitySetting === "auto" ? detectHardwareTier() : qualitySetting;

const renderer = new THREE.WebGLRenderer({
  canvas: cv,
  antialias: currentQuality !== "low",
  preserveDrawingBuffer: false, // Performance win: eliminates tile buffer copies on integrated/mobile GPUs
  powerPreference: "default",   // Prevents thermal throttling & battery drain
});

function getTargetPixelRatio(q) {
  if (q === "low") return 1.0;
  if (q === "med") return Math.min(window.devicePixelRatio || 1, 1.0);
  return Math.min(window.devicePixelRatio || 1, 1.5);
}

renderer.setPixelRatio(getTargetPixelRatio(currentQuality));
renderer.shadowMap.enabled = (currentQuality !== "low");
renderer.shadowMap.type = currentQuality === "high" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

// Photorealistic Tone Mapping & Color Encoding
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(44, 1, 0.1, 800);
const skyCanvas = document.createElement("canvas");
skyCanvas.width = skyCanvas.height = 1024;
const skyContext = skyCanvas.getContext("2d");
const skyTexture = new THREE.CanvasTexture(skyCanvas);
skyTexture.encoding = THREE.sRGBEncoding;

// Balanced 3-Point Architectural Studio Lighting Rig
const hemi = new THREE.HemisphereLight(0xf0f6fc, 0x0d1117, 0.75);
const sun = new THREE.DirectionalLight(0xf4f7fa, 1.0);
sun.castShadow = (currentQuality !== "low");
const shadowRes = currentQuality === "high" ? 1024 : 512;
sun.shadow.mapSize.set(shadowRes, shadowRes);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 28;
sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 180;
sun.shadow.bias = -0.0002;
sun.shadow.radius = currentQuality === "high" ? 2.0 : 1.0;

// Secondary Studio Fill Light (neutral illumination for readable building facets)
const fillLight = new THREE.DirectionalLight(0x38434f, 0.5);
fillLight.position.set(-30, 26, -24);

// Architectural Contour Rim Light (crisp silhouette separation against grid)
const rimLight = new THREE.DirectionalLight(0x388bfd, 0.35);
rimLight.position.set(0, 36, -42);

scene.add(hemi, sun, fillLight, rimLight);

let az = 0.65,
  el = 0.52,
  dist = 64,
  tDist = 64,
  night = true;

const S = 1,
  R = 1.5,
  BW = 4,
  FH = 0.22,
  built = new Array(N).fill(-1),
  cellG = [];

const px = (w) => w * S + Math.floor(w / BW) * R,
  pz = (d) => d * S + (d >= 3 ? R : 0),
  X0 = -px(W - 1) / 2,
  Z0 = -pz(D - 1) / 2;

const pick = (a, r) => a[Math.floor(r() * a.length)];

// Shared Reusable Geometries
const BOX = new THREE.BoxGeometry(1, 1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 16),
  ICO = new THREE.IcosahedronGeometry(1, 1),
  HIP = new THREE.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4),
  CONE = new THREE.ConeGeometry(1, 1, 12),
  SPH = new THREE.SphereGeometry(1, 12, 10);

const mt = {},
  winMats = [],
  lampMats = [],
  glows = [],
  beaconMats = [];

const M = (c, o) => {
  const k = c + JSON.stringify(o || 0);
  return (
    mt[k] ||
    (mt[k] = new THREE.MeshStandardMaterial(
      Object.assign({ color: c, roughness: 0.7, metalness: 0.1 }, o),
    ))
  );
};

// Aviation Hazard Beacon Light
const beacon = new THREE.MeshStandardMaterial({
  color: "#ff2222",
  emissive: "#ff1111",
  emissiveIntensity: 2.5,
  roughness: 0.2,
});
beaconMats.push(beacon);

// High-Resolution Point Glow Sprite (Concentric Flat Steps, Zero Gradients)
const dotT = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  x.fillStyle = "rgba(255, 200, 120, 0.15)";
  x.fillRect(24, 24, 80, 80);
  x.fillStyle = "rgba(255, 220, 160, 0.45)";
  x.fillRect(40, 40, 48, 48);
  x.fillStyle = "rgba(255, 245, 210, 0.85)";
  x.fillRect(52, 52, 24, 24);
  x.fillStyle = "#ffffff";
  x.fillRect(58, 58, 12, 12);
  const t = new THREE.CanvasTexture(c);
  return t;
})();

/* ==========================================================================
   HIGH-FIDELITY PROCEDURAL TEXTURE GENERATORS
   Creates photorealistic facade maps, window mullions, bump maps & blinds
   ========================================================================== */
const TS = { res: [4, 4], glass: [8, 8], tower: [6, 8] },
  texC = {};

function tex(st) {
  if (texC[st]) return texC[st];
  const [tx, ty] = TS[st];
  const Wd = 256, Ht = 256;
  const c = document.createElement("canvas"),
    e = document.createElement("canvas"),
    b = document.createElement("canvas"); // Bump / normal relief map
  c.width = e.width = b.width = Wd;
  c.height = e.height = b.height = Ht;

  const ctxA = c.getContext("2d"),
    ctxE = e.getContext("2d"),
    ctxB = b.getContext("2d");

  const r = rng(tx * 31 + ty * 17 + 9);

  // Black emissive base
  ctxE.fillStyle = "#000000";
  ctxE.fillRect(0, 0, Wd, Ht);

  // Neutral bump map base
  ctxB.fillStyle = "#808080";
  ctxB.fillRect(0, 0, Wd, Ht);

  const cellW = Wd / tx;
  const cellH = Ht / ty;

  for (let y = 0; y < ty; y++) {
    for (let x = 0; x < tx; x++) {
      const X = x * cellW;
      const Y = y * cellH;
      const lit = r() < 0.42;

      if (st === "glass") {
        // Modern Curtain Wall Glass Facade
        // Steel / Aluminum Spandrel Band & Vertical Mullions
        ctxA.fillStyle = "#263238"; // Dark structural mullion
        ctxA.fillRect(X, Y, cellW, cellH);

        // Glass panel with metallic reflection
        const winMargin = 2;
        const gw = cellW - winMargin * 2;
        const gh = cellH - winMargin * 2;
        const gx = X + winMargin;
        const gy = Y + winMargin;

        ctxA.fillStyle = "#202624";
        ctxA.fillRect(gx, gy, gw, gh);

        // Window horizontal divider sill
        ctxA.fillStyle = "#1b242a";
        ctxA.fillRect(gx, gy + gh * 0.72, gw, 1.5);

        // Window Bump Map (recessed glass, raised mullions)
        ctxB.fillStyle = "#b0b0b0"; // Raised mullions
        ctxB.fillRect(X, Y, cellW, cellH);
        ctxB.fillStyle = "#606060"; // Recessed glass pane
        ctxB.fillRect(gx, gy, gw, gh);

        if (lit) {
          // Realistic interior lighting with blinds / color temperature
          const temp = r();
          const lightCol = temp > 0.6 ? "#ffe8b3" : temp > 0.25 ? "#fff8e7" : "#ffffff";
          ctxE.fillStyle = lightCol;

          // Blinds variation
          const blindH = r() * 0.6;
          ctxE.fillRect(gx + 1, gy + 1 + gh * blindH, gw - 2, gh * (1 - blindH) - 2);

          // Subtle horizontal blind slats on lit window
          ctxE.fillStyle = "rgba(0,0,0,0.18)";
          for (let s = gy + gh * blindH; s < gy + gh - 2; s += 3) {
            ctxE.fillRect(gx + 1, s, gw - 2, 0.8);
          }
        }
      } else if (st === "res") {
        // Residential Masonry / Brick / Limestone Facade
        ctxA.fillStyle = "#e0d7c7"; // Warm limestone masonry base
        ctxA.fillRect(X, Y, cellW, cellH);

        // Floor lintel trim
        ctxA.fillStyle = "#c8bead";
        ctxA.fillRect(X, Y, cellW, 3);
        ctxA.fillRect(X, Y + cellH - 3, cellW, 3);

        // Window opening
        const wx = X + cellW * 0.2;
        const wy = Y + cellH * 0.2;
        const ww = cellW * 0.6;
        const wh = cellH * 0.6;

        // Dark window opening with frame
        ctxA.fillStyle = "#2d3748";
        ctxA.fillRect(wx, wy, ww, wh);

        // White stone sill below window
        ctxA.fillStyle = "#f7fafc";
        ctxA.fillRect(wx - 2, wy + wh, ww + 4, 3);

        // Window mullion cross
        ctxA.fillStyle = "#ffffff";
        ctxA.fillRect(wx + ww / 2 - 0.7, wy, 1.4, wh);
        ctxA.fillRect(wx, wy + wh * 0.45, ww, 1.2);

        // Bump map: raised wall, deeply recessed window
        ctxB.fillStyle = "#cccccc";
        ctxB.fillRect(X, Y, cellW, cellH);
        ctxB.fillStyle = "#404040";
        ctxB.fillRect(wx, wy, ww, wh);

        if (lit) {
          // Warm domestic amber/tungsten lamp
          const warm = r() < 0.5 ? "#ffd580" : "#ffe4b5";
          ctxE.fillStyle = warm;
          ctxE.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);

          // Curtain silhouette
          ctxE.fillStyle = "rgba(40, 30, 20, 0.4)";
          ctxE.fillRect(wx + 1, wy + 1, ww * 0.25, wh - 2);
          ctxE.fillRect(wx + ww * 0.75, wy + 1, ww * 0.25, wh - 2);
        }
      } else {
        // Corporate Architectural Concrete & Dark Bronze Glass
        ctxA.fillStyle = "#cfd4dc"; // Honed architectural precast concrete
        ctxA.fillRect(X, Y, cellW, cellH);

        // Vertical architectural pier columns
        ctxA.fillStyle = "#9aa0aa";
        ctxA.fillRect(X, Y, 3, cellH);
        ctxA.fillRect(X + cellW - 3, Y, 3, cellH);

        // Recessed bronze window
        const wx = X + 5;
        const wy = Y + 4;
        const ww = cellW - 10;
        const wh = cellH - 8;

        ctxA.fillStyle = "#1e293b";
        ctxA.fillRect(wx, wy, ww, wh);

        // Bump relief
        ctxB.fillStyle = "#d0d0d0";
        ctxB.fillRect(X, Y, cellW, cellH);
        ctxB.fillStyle = "#505050";
        ctxB.fillRect(wx, wy, ww, wh);

        if (lit) {
          ctxE.fillStyle = r() < 0.5 ? "#ffe9b8" : "#edf2f7";
          ctxE.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
        }
      }
    }
  }

  const colorT = new THREE.CanvasTexture(c);
  const emissiveT = new THREE.CanvasTexture(e);
  const bumpT = new THREE.CanvasTexture(b);

  [colorT, emissiveT, bumpT].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = currentQuality === "high" ? 4 : 1;
  });

  return (texC[st] = { c: colorT, e: emissiveT, b: bumpT });
}

const texRepeatCache = {};

function getRepeatTexture(baseTex, rx, ry) {
  const qx = Math.round(rx * 10) / 10;
  const qy = Math.round(ry * 10) / 10;
  const key = `${baseTex.id || "t"}_${qx}_${qy}`;
  if (texRepeatCache[key]) return texRepeatCache[key];

  const t = baseTex.clone();
  t.repeat.set(qx, qy);
  t.needsUpdate = true;
  return (texRepeatCache[key] = t);
}

function facade(st, tint, fl, bays) {
  const isLow = currentQuality === "low";
  const isMed = currentQuality === "med";

  // Quantize floors and bays for low and med quality to maximize material sharing!
  const qFl = isLow ? Math.round(fl / 3) * 3 : isMed ? Math.round(fl / 2) * 2 : fl;
  const qBays = isLow ? 4 : isMed ? Math.round(bays / 2) * 2 : bays;

  const k = `${st}_${tint}_${qFl}_${qBays}_${currentQuality}`;
  if (mt[k]) return mt[k];

  const T = tex(st);
  const gl = st === "glass";

  const rx = qBays / TS[st][0];
  const ry = qFl / TS[st][1];

  const colorMap = getRepeatTexture(T.c, rx, ry);
  const emissiveMap = getRepeatTexture(T.e, rx, ry);
  const bumpMap = (isLow || isMed) ? null : getRepeatTexture(T.b, rx, ry);

  const m = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: gl ? 0.15 : 0.65,
    metalness: gl ? 0.75 : 0.15,
    map: colorMap,
    emissive: 0xffffff,
    emissiveMap: emissiveMap,
    emissiveIntensity: night ? 1.2 : 0.04,
    bumpMap: bumpMap,
    bumpScale: gl ? 0.04 : 0.06,
  });

  winMats.push(m);
  return (mt[k] = m);
}

// Concrete Rooftop Material with fine gravel texture
const roofM = M("#5a6068", { roughness: 0.9, metalness: 0.1 });

// Mesh Builders with Performance-Optimized Shadow & Draw-Call Defaults
function bx(p, w, h, d, x, y, z, m, sh = false) {
  const o = new THREE.Mesh(BOX, m);
  o.scale.set(w, h, d);
  o.position.set(x, y + h / 2, z);
  o.castShadow = (currentQuality !== "low") && sh;
  o.receiveShadow = (currentQuality !== "low") && sh;
  p.add(o);
  return o;
}

function cyl(p, rd, h, x, y, z, m, sh = false) {
  const o = new THREE.Mesh(CYL, m);
  o.scale.set(rd, h, rd);
  o.position.set(x, y + h / 2, z);
  o.castShadow = (currentQuality !== "low") && sh;
  o.receiveShadow = (currentQuality !== "low") && sh;
  p.add(o);
  return o;
}

function bld(p, w, d, fl, x, y, z, st, tint) {
  const isLow = currentQuality === "low";
  const m = facade(
    st,
    tint,
    fl,
    Math.max(2, Math.round(w * (st === "res" ? 5 : 8))),
  );
  // On Low quality, single material avoids multi-material face group splitting (3x draw call reduction!)
  const o = new THREE.Mesh(BOX, isLow ? m : [m, m, roofM, roofM, m, m]);
  const h = fl * FH;
  o.scale.set(w, h, d);
  o.position.set(x, y + h / 2, z);
  o.castShadow = !isLow;
  o.receiveShadow = !isLow;
  p.add(o);

  if (!isLow) {
    // Parapet Wall / Cornice Trim on rooftop
    const trimH = 0.04;
    const trimM = M("#71767e", { roughness: 0.6 });
    bx(p, w + 0.02, trimH, d + 0.02, x, y + h, z, trimM, false);
    return y + h + trimH;
  }
  return y + h;
}

/* ==========================================================================
   HIGH-DETAIL PROCEDURAL PROPS: Trees, Rooftops, Helipads, Fountains
   ========================================================================== */
function tree(p, x, z, y, s, r) {
  const isLow = currentQuality === "low";
  if (isLow) {
    // Single-mesh lightweight tree (1 draw call, no shadow)
    const foliageM = M(pick(GRN, r), { roughness: 0.9, flatShading: true });
    const leaf = new THREE.Mesh(CONE, foliageM);
    leaf.scale.set(0.14 * s, 0.3 * s, 0.14 * s);
    leaf.position.set(x, y + 0.15 * s, z);
    p.add(leaf);
    return;
  }

  // Natural tapered wooden trunk
  cyl(p, 0.03 * s, 0.22 * s, x, y, z, M("#4a3321", { roughness: 0.9 }));

  // Volumetric multi-sphere organic foliage canopy
  const foliageColor = pick(GRN, r);
  const foliageM = M(foliageColor, { roughness: 0.85, flatShading: true });

  const leafCluster1 = new THREE.Mesh(ICO, foliageM);
  leafCluster1.scale.set(0.18 * s, 0.18 * s, 0.18 * s);
  leafCluster1.position.set(x, y + 0.28 * s, z);
  leafCluster1.castShadow = (currentQuality === "high");
  p.add(leafCluster1);

  const leafCluster2 = new THREE.Mesh(ICO, foliageM);
  leafCluster2.scale.set(0.13 * s, 0.13 * s, 0.13 * s);
  leafCluster2.position.set(x + 0.04 * s, y + 0.35 * s, z - 0.03 * s);
  leafCluster2.castShadow = (currentQuality === "high");
  p.add(leafCluster2);
}

// Detailed Civilian Vehicle with Wheels, Windows & Chrome Trim
function pcar(p, x, z, y, rot, col) {
  const isLow = currentQuality === "low";
  if (isLow) {
    // Ultra-lightweight low-poly parked car (1 box mesh instead of 7!)
    const o = bx(p, 0.32, 0.09, 0.16, x, y + 0.045, z, M(col, { roughness: 0.4, metalness: 0.4 }), false);
    o.rotation.y = rot;
    return;
  }

  const q = new THREE.Group();
  // Chassis
  bx(q, 0.32, 0.07, 0.16, 0, 0.02, 0, M(col, { roughness: 0.25, metalness: 0.7 }));
  // Cabin glass
  bx(q, 0.18, 0.065, 0.14, -0.01, 0.085, 0, M("#1a222f", { roughness: 0.1, metalness: 0.85 }));
  // Wheels (4 cylinders)
  const wheelM = M("#111111", { roughness: 0.9 });
  [
    [-0.1, -0.08],
    [0.1, -0.08],
    [-0.1, 0.08],
    [0.1, 0.08],
  ].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(CYL, wheelM);
    wh.scale.set(0.035, 0.015, 0.035);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.035, wz);
    q.add(wh);
  });
  // Headlights
  bx(q, 0.01, 0.02, 0.12, 0.16, 0.05, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 1.5 : 0.2 }));
  q.position.set(x, y, z);
  q.rotation.y = rot;
  p.add(q);
}

// Realistic Rooftop Detailing (HVAC chillers, water towers, satellite dishes)
function roof(p, w, y, r, tank) {
  const isLow = currentQuality === "low";
  if (isLow) {
    // 1 simple HVAC penthouse box on low quality
    const hvacM = M("#71767e", { roughness: 0.7 });
    bx(p, 0.2, 0.1, 0.16, 0, y, 0, hvacM, false);
    return;
  }

  // Dual-fan HVAC chiller unit
  const hvacM = M("#828892", { roughness: 0.5, metalness: 0.6 });
  bx(p, 0.18, 0.09, 0.14, (r() - 0.5) * w * 0.4, y, (r() - 0.5) * w * 0.4, hvacM);

  // Elevator Penthouse access room
  const pentX = (r() - 0.5) * w * 0.3;
  const pentZ = (r() - 0.5) * w * 0.3;
  bx(p, 0.22, 0.14, 0.2, pentX, y, pentZ, M("#656a73"));
  // Door
  bx(p, 0.01, 0.08, 0.05, pentX + 0.11, y, pentZ, M("#3b414d"));

  // Traditional Cedar Wood Water Tower
  if (tank) {
    const tx = -w * 0.22, tz = w * 0.2;
    // 4 timber legs with cross-bracing
    const legM = M("#3e2d1d", { roughness: 0.9 });
    [
      [-0.05, -0.05],
      [0.05, -0.05],
      [-0.05, 0.05],
      [0.05, 0.05],
    ].forEach(([lx, lz]) => {
      bx(p, 0.014, 0.13, 0.014, tx + lx, y, tz + lz, legM);
    });
    // Cedar barrel tank
    cyl(p, 0.08, 0.15, tx, y + 0.13, tz, M("#6b492a", { roughness: 0.85 }));
    // Conical shingle roof
    const cone = new THREE.Mesh(CONE, M("#3b2617", { roughness: 0.8 }));
    cone.scale.set(0.095, 0.08, 0.095);
    cone.position.set(tx, y + 0.32, tz);
    p.add(cone);
  }
}

// Skyscraper Rooftop Helipad
function helipad(p, x, y, z, sz) {
  const isLow = currentQuality === "low";
  if (isLow) {
    cyl(p, sz, 0.02, x, y, z, M("#2d333b", { roughness: 0.8 }));
    return;
  }

  // Circular landing pad base
  cyl(p, sz, 0.02, x, y, z, M("#2d333b", { roughness: 0.8 }));
  // White outer ring
  cyl(p, sz * 0.88, 0.022, x, y, z, M("#e2e8f0", { roughness: 0.5 }));
  cyl(p, sz * 0.78, 0.023, x, y, z, M("#2d333b", { roughness: 0.8 }));
  // Yellow [ H ] landing marker
  const yellowM = M("#f1c40f", { emissive: "#f1c40f", emissiveIntensity: night ? 0.6 : 0.1 });
  bx(p, 0.03, 0.024, sz * 0.9, x - sz * 0.25, y, z, yellowM);
  bx(p, 0.03, 0.024, sz * 0.9, x + sz * 0.25, y, z, yellowM);
  bx(p, sz * 0.5, 0.024, 0.03, x, y, z, yellowM);
}

/* ==========================================================================
   ADVANCED 3D MODELS: Bicycles, Cyclists, Buses, Trucks, Helicopters
   ========================================================================== */

// Lightweight Optimized 3D Bicycle & Rider Figure
function createBike({ hasRider = false, color = "#238636", riderCol = "#f0f6fc", helmetCol = "#39d353" } = {}) {
  const q = new THREE.Group();
  const tireM = M("#181a1d", { roughness: 0.9 });
  const frameM = M(color, { roughness: 0.35, metalness: 0.6 });

  // 2 Wheels (thin cylinders rotated horizontally)
  [-0.08, 0.08].forEach((wx) => {
    const wh = new THREE.Mesh(CYL, tireM);
    wh.scale.set(0.036, 0.008, 0.036);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.035, 0);
    q.add(wh);
  });

  // Streamlined Frame: Top tube / fork & saddle in low-poly blocks
  bx(q, 0.16, 0.016, 0.012, 0, 0.065, 0, frameM, false);
  bx(q, 0.012, 0.07, 0.06, 0.07, 0.09, 0, frameM, false);
  bx(q, 0.03, 0.012, 0.02, -0.02, 0.10, 0, M("#111111"), false);

  // Front LED Headlight & Rear Red Reflector
  bx(q, 0.008, 0.01, 0.01, 0.082, 0.10, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 1.8 : 0.3 }), false);
  bx(q, 0.006, 0.008, 0.008, -0.03, 0.095, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 1.8 : 0.3 }), false);

  // Cyclist Figure
  if (hasRider) {
    const riderGroup = new THREE.Group();
    const torso = bx(riderGroup, 0.045, 0.07, 0.038, 0.015, 0.125, 0, M(riderCol, { roughness: 0.8 }), false);
    torso.rotation.z = -0.2;

    const head = new THREE.Mesh(ICO, M(helmetCol, { roughness: 0.5 }));
    head.scale.setScalar(0.025);
    head.position.set(0.04, 0.18, 0);
    riderGroup.add(head);

    q.add(riderGroup);
    q.userData.rider = riderGroup;
  }

  return q;
}

// Single Parked Bicycle locked to sidewalk/post
function parkedBike(p, x, z, y, rot = 0, col = "#238636") {
  const b = createBike({ hasRider: false, color: col });
  b.position.set(x, y, z);
  b.rotation.y = rot;
  b.rotation.z = 0.08;
  p.add(b);
  return b;
}

// Modern City Bike-Share Docking Terminal & Station
function bikeShareStation(p, x, z, y, count = 3, rot = 0) {
  const g = new THREE.Group();
  bx(g, 0.07, 0.22, 0.06, 0, 0, 0, M("#21262d", { metalness: 0.8, roughness: 0.3 }), false);
  bx(g, 0.01, 0.06, 0.04, 0.036, 0.12, 0, M("#39d353", { emissive: "#238636", emissiveIntensity: night ? 1.5 : 0.3 }), false);

  const railLen = count * 0.16 + 0.04;
  bx(g, 0.08, 0.025, railLen, -0.01, 0, railLen / 2 + 0.04, M("#484f58", { metalness: 0.7 }), false);

  const bikeColors = ["#238636", "#39d353", "#d29922"];
  for (let k = 0; k < Math.min(count, 2); k++) {
    const dz = 0.1 + k * 0.18;
    const b = createBike({ hasRider: false, color: bikeColors[k % bikeColors.length] });
    b.position.set(-0.06, 0, dz);
    g.add(b);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  p.add(g);
  return g;
}

// Inverted Stainless Steel U-Bike Racks
function uBikeRack(p, x, z, y, count = 2, rot = 0) {
  const g = new THREE.Group();
  const rackM = M("#8b949e", { metalness: 0.85, roughness: 0.2 });
  bx(g, 0.012, 0.12, count * 0.18, 0, 0, (count * 0.18) / 2 - 0.09, rackM, false);

  const b = createBike({ hasRider: false, color: "#238636" });
  b.position.set(0.04, 0, 0);
  b.rotation.z = 0.06;
  g.add(b);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  p.add(g);
  return g;
}

// Modern Public Transit Commuter Bus
function createBusModel(col = "#1f883d") {
  const q = new THREE.Group();
  bx(q, 0.72, 0.16, 0.22, 0, 0.08, 0, M(col, { roughness: 0.35, metalness: 0.5 }), true);
  bx(q, 0.70, 0.075, 0.224, 0.01, 0.095, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }), false);
  bx(q, 0.01, 0.025, 0.14, 0.362, 0.15, 0, M("#ffd580", { emissive: "#ffd580", emissiveIntensity: night ? 2.5 : 0.4 }), false);

  const wheelM = M("#111111", { roughness: 0.9 });
  [
    [0.22, -0.11], [0.22, 0.11],
    [-0.22, -0.11], [-0.22, 0.11],
  ].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(CYL, wheelM);
    wh.scale.set(0.042, 0.018, 0.042);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.042, wz);
    q.add(wh);
  });

  bx(q, 0.01, 0.02, 0.18, 0.362, 0.05, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 2.0 : 0.3 }), false);
  bx(q, 0.01, 0.02, 0.18, -0.362, 0.05, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.0 : 0.3 }), false);
  return q;
}

// Commercial Delivery Parcel Box Truck
function createTruckModel(col = "#e2e8f0") {
  const q = new THREE.Group();
  bx(q, 0.20, 0.14, 0.19, 0.15, 0.07, 0, M("#21262d", { roughness: 0.35, metalness: 0.6 }), true);
  bx(q, 0.06, 0.06, 0.174, 0.195, 0.10, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }), false);
  bx(q, 0.36, 0.18, 0.21, -0.13, 0.09, 0, M(col, { roughness: 0.5, metalness: 0.2 }), true);
  bx(q, 0.362, 0.02, 0.212, -0.13, 0.12, 0, M("#238636"), false);

  const wheelM = M("#111111", { roughness: 0.9 });
  [
    [0.18, -0.10], [0.18, 0.10],
    [-0.18, -0.10], [-0.18, 0.10],
  ].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(CYL, wheelM);
    wh.scale.set(0.042, 0.018, 0.042);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.042, wz);
    q.add(wh);
  });

  bx(q, 0.01, 0.02, 0.15, 0.252, 0.045, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 2.0 : 0.3 }), false);
  bx(q, 0.01, 0.02, 0.15, -0.312, 0.045, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.0 : 0.3 }), false);
  return q;
}

// Executive Rooftop Helicopter with Spinning Rotors
function createHelicopter(color = "#161b22") {
  const q = new THREE.Group();
  const bodyM = M(color, { roughness: 0.25, metalness: 0.75 });
  const darkGlassM = M("#0d1117", { roughness: 0.1, metalness: 0.95 });
  const metalM = M("#cbd5e1", { metalness: 0.9, roughness: 0.15 });

  bx(q, 0.22, 0.08, 0.11, -0.01, 0.04, 0, bodyM, false);
  bx(q, 0.22, 0.022, 0.022, -0.21, 0.055, 0, bodyM, false);
  bx(q, 0.035, 0.07, 0.008, -0.31, 0.08, 0, bodyM, false);

  const nose = new THREE.Mesh(SPH, darkGlassM);
  nose.scale.set(0.075, 0.065, 0.054);
  nose.position.set(0.09, 0.045, 0);
  q.add(nose);

  [-0.055, 0.055].forEach((sz) => {
    bx(q, 0.24, 0.008, 0.008, -0.01, 0.004, sz, metalM, false);
  });

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.10, 0);
  const bladeM = M("#21262d", { metalness: 0.8, roughness: 0.3 });
  bx(mainRotor, 0.32, 0.004, 0.02, 0, 0, 0, bladeM, false);
  bx(mainRotor, 0.02, 0.004, 0.32, 0, 0, 0, bladeM, false);
  q.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(-0.31, 0.11, 0.006);
  bx(tailRotor, 0.004, 0.08, 0.008, 0, 0, 0, M("#ffd580"), false);
  q.add(tailRotor);

  bx(q, 0.008, 0.008, 0.008, 0.02, 0.05, 0.058, M("#2ea043", { emissive: "#2ea043", emissiveIntensity: night ? 2.5 : 0.5 }), false);
  bx(q, 0.008, 0.008, 0.008, 0.02, 0.05, -0.058, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.5 : 0.5 }), false);

  q.userData.mainRotor = mainRotor;
  q.userData.tailRotor = tailRotor;
  return q;
}

// Transit Bus Stop Shelter with Bench & Digital Arrivals Screen
function busStopShelter(p, x, z, y, rot = 0) {
  const g = new THREE.Group();
  const steelM = M("#30363d", { metalness: 0.8, roughness: 0.3 });
  const glassM = M("#1a241e", { roughness: 0.1, metalness: 0.9 });
  bx(g, 0.24, 0.14, 0.01, 0, 0.07, -0.06, glassM, false);
  bx(g, 0.26, 0.01, 0.14, 0, 0.16, 0, glassM, false);
  bx(g, 0.18, 0.03, 0.04, 0, 0.035, -0.03, M("#6b492a", { roughness: 0.85 }), false);
  bx(g, 0.035, 0.14, 0.015, 0.13, 0.07, 0.02, M("#39d353", { emissive: "#238636", emissiveIntensity: night ? 1.5 : 0.3 }), false);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  p.add(g);
  return g;
}

// Classic Fire Hydrant
function fireHydrant(p, x, z, y) {
  const g = new THREE.Group();
  const hydM = M("#cf222e", { roughness: 0.5, metalness: 0.4 });
  cyl(g, 0.02, 0.06, 0, 0.03, 0, hydM, false);
  cyl(g, 0.024, 0.015, 0, 0.06, 0, hydM, false);
  bx(g, 0.055, 0.014, 0.014, 0, 0.04, 0, hydM, false);
  g.position.set(x, y, z);
  p.add(g);
  return g;
}

// Rooftop Photovoltaic Solar Panel Array
function solarArray(p, x, y, z, w = 0.38, d = 0.22) {
  const g = new THREE.Group();
  const panelM = M("#132337", { metalness: 0.85, roughness: 0.15 });
  const panel = bx(g, w, 0.015, d, 0, 0.04, 0, panelM, false);
  panel.rotation.x = 0.35;
  g.position.set(x, y, z);
  p.add(g);
  return g;
}

// Parabolic Satellite Radar Dish
function satelliteDish(p, x, y, z) {
  const g = new THREE.Group();
  const metalM = M("#cbd5e1", { metalness: 0.9, roughness: 0.2 });
  cyl(g, 0.012, 0.12, 0, 0.06, 0, metalM, false);

  const dish = new THREE.Mesh(CONE, M("#e2e8f0", { roughness: 0.5, metalness: 0.4 }));
  dish.scale.set(0.08, 0.035, 0.08);
  dish.rotation.x = -Math.PI / 3;
  dish.rotation.y = 0.5;
  dish.position.set(0, 0.12, 0);
  g.add(dish);

  g.position.set(x, y, z);
  p.add(g);
  return g;
}

// Outdoor Cafe Patio with Umbrella & Seating
function cafePatio(p, x, z, y) {
  const g = new THREE.Group();
  cyl(g, 0.06, 0.05, 0, 0.025, 0, M("#474d56"), false);
  cyl(g, 0.008, 0.22, 0, 0.11, 0, M("#d0d7de"), false);
  const canopy = new THREE.Mesh(CONE, M("#238636", { roughness: 0.7 }));
  canopy.scale.set(0.16, 0.06, 0.16);
  canopy.position.set(0, 0.22, 0);
  g.add(canopy);

  [-0.09, 0.09].forEach((cx) => {
    bx(g, 0.04, 0.03, 0.04, cx, 0.015, 0, M("#6b492a"), false);
  });

  g.position.set(x, y, z);
  p.add(g);
  return g;
}

/* ==========================================================================
   PROCEDURAL LOT ARCHITECTURE COMPILER (Levels 0 to 4)
   Optimized Landmark & Urban Prop Distribution for Peak 60 FPS
   ========================================================================== */
function buildCell(i) {
  const c = cellG[i];
  while (c.children.length) c.remove(c.children[0]);
  c.userData.heliRotor = null;
  c.userData.heliTail = null;
  if (i === 0) activeHelis.length = 0;

  const lv = g[i],
    r = rng(i * 131 + lv * 7 + 1),
    ex = real[i] ? Math.min(6, (real[i] / 6) | 0) : 0;
  let y = 0.1;
  const isLow = currentQuality === "low";

  // Level 0: Open Space, Parks, Fountains, Parking
  if (lv === 0) {
    const t = r();
    if (t < 0.55) {
      // Lush City Park
      bx(c, 0.94, 0.02, 0.94, 0, y, 0, M("#3d7838", { roughness: 0.9 }), false);
      bx(c, 0.16, 0.022, 0.88, 0.08, y, 0, M("#d4cebe", { roughness: 0.9 }), false);

      if (isLow) {
        tree(c, 0, 0, y + 0.02, 1.0, r);
      } else {
        const n = 1 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++)
          tree(c, (r() - 0.5) * 0.68, (r() - 0.5) * 0.68, y + 0.02, 0.85 + r() * 0.5, r);

        // Wooden park bench
        const benchM = M("#6b492a", { roughness: 0.85 });
        bx(c, 0.18, 0.03, 0.06, -0.15, y + 0.02, 0.28, benchM, false);
        bx(c, 0.18, 0.06, 0.015, -0.15, y + 0.05, 0.31, benchM, false);

        // Sparse bike placement: selective landmark lots
        if (r() < 0.14) {
          uBikeRack(c, 0.28, -0.22, y + 0.02, 2, 0.3);
        } else if (r() < 0.22) {
          parkedBike(c, -0.28, 0.22, y + 0.02, 0.6, pick(["#238636", "#0969da"], r));
        }
      }
    } else if (t < 0.8) {
      // Grand Civic Fountain Plaza
      bx(c, 0.94, 0.02, 0.94, 0, y, 0, M("#ded8ca", { roughness: 0.6 }), false);
      cyl(c, 0.26, 0.06, 0, y + 0.02, 0, M("#9aa0a6"), false);
      cyl(
        c,
        0.22,
        0.07,
        0,
        y + 0.02,
        0,
        M("#238636", {
          emissive: "#0e4429",
          emissiveIntensity: 0.6,
          roughness: 0.1,
          metalness: 0.85,
        }),
        false,
      );
      if (!isLow) {
        cyl(c, 0.02, 0.22, 0, y + 0.08, 0, M("#39d353", { emissive: "#39d353", emissiveIntensity: 0.8 }), false);
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].forEach((a) => tree(c, a[0] * 0.36, a[1] * 0.36, y + 0.02, 0.72, r));

        // Landmark civic bike share & cafe patio
        if (i === 170 || i === 240) {
          bikeShareStation(c, -0.32, 0.32, y + 0.02, 3, 0);
        }
        if (r() < 0.12) {
          cafePatio(c, 0.26, 0.26, y + 0.02);
        }
      }
    } else {
      // Asphalt Parking Lot
      bx(c, 0.94, 0.016, 0.94, 0, y, 0, M("#262930", { roughness: 0.9 }), false);
      pcar(c, -0.15, -0.25, y + 0.016, Math.PI / 2, pick(CARC, r));
      if (!isLow) {
        for (const z of [-0.25, 0.25])
          for (const x of [-0.3, 0, 0.3])
            bx(c, 0.012, 0.004, 0.3, x, y + 0.016, z, M("#e2e8f0"), false);

        if (r() < 0.75)
          pcar(c, 0.15, 0.25, y + 0.016, Math.PI / 2, pick(CARC, r));

        if (r() < 0.08) {
          uBikeRack(c, -0.36, 0.30, y + 0.016, 2, Math.PI / 2);
        } else if (r() < 0.05) {
          const pt = createTruckModel(pick(["#f6f8fa", "#e2e8f0"], r));
          pt.position.set(0.15, y + 0.016, -0.24);
          pt.rotation.y = Math.PI / 2;
          c.add(pt);
        }
      }
    }
    return;
  }

  // Base Foundation Curb Slab
  bx(c, 0.94, 0.02, 0.94, 0, y, 0, M(lv === 1 ? "#4d8544" : "#838891"), false);
  y += 0.02;

  // Level 1: Low-Rise Residential & Main Street Retail
  if (lv === 1) {
    if (r() < 0.65) {
      // Suburban Cottage
      const w = 0.48 + r() * 0.12,
        d = 0.42 + r() * 0.1,
        hz = -0.06,
        top = bld(c, w, d, 2, -0.1, y, hz, "res", pick(RES, r)),
        rf = new THREE.Mesh(HIP, M(pick(ROOFS, r), { roughness: 0.7 }));
      rf.scale.set(w * 0.84, 0.22, d * 0.84);
      rf.position.set(-0.1, top + 0.11, hz);
      rf.castShadow = !isLow;
      c.add(rf);

      if (!isLow) {
        bx(c, 0.065, 0.2, 0.065, -0.1 + w * 0.22, top, hz - 0.05, M("#8d3d2f", { roughness: 0.85 }), false);
        bx(c, 0.08, 0.14, 0.014, -0.1 + w * 0.18, y, hz + d / 2, M(pick(["#8d3d2f", "#21262d", "#276749"], r)), false);
        bx(c, 0.16, 0.012, 0.42, 0.32, y, 0.1, M("#a0aec0"), false);
        tree(c, 0.32, -0.3, y, 0.9, r);

        if (r() < 0.16) {
          parkedBike(c, 0.24, 0.22, y, 0.45, pick(["#238636", "#0969da", "#cf222e"], r));
        }
      }
    } else {
      // Main Street Commercial Storefront
      const w = 0.82,
        d = 0.64,
        top = bld(c, w, d, 2 + ((r() * 2) | 0), 0, y, -0.05, "res", pick(RES, r));

      if (!isLow) {
        const ac = pick(["#c53030", "#238636", "#2f855a", "#c05621"], r);
        bx(c, w + 0.04, 0.035, 0.14, 0, y + 0.18, -0.05 + d / 2 + 0.06, M(ac, { roughness: 0.6 }), false);
        bx(c, 0.48, 0.06, 0.012, 0, y + 0.32, -0.05 + d / 2 + 0.005, M("#ffe082", { emissive: "#ffe082", emissiveIntensity: night ? 1.4 : 0.2 }), false);
        roof(c, w, top, r, false);

        if (r() < 0.14) {
          uBikeRack(c, -0.32, 0.36, y, 2, 0);
        }
        if (r() < 0.08) {
          cafePatio(c, 0.26, 0.36, y);
        }
      }
    }
  } else if (lv === 2) {
    // Level 2: Mid-Rise Apartment Block
    const fl = 5 + ((r() * 3) | 0),
      b = bld(c, 0.88, 0.88, 1, 0, y, 0, "glass", "#cfc2a0"),
      t = bld(c, 0.78, 0.78, fl - 1, 0, b, 0, "res", pick(RES, r));
    roof(c, 0.78, t, r, r() < 0.65);

    if (!isLow) {
      if (r() < 0.12) {
        uBikeRack(c, -0.36, 0.36, y, 2, 0);
      }
      if (r() < 0.15) {
        solarArray(c, 0.14, t, -0.05, 0.44, 0.28);
      } else if (r() < 0.08) {
        satelliteDish(c, 0.18, t, 0.15);
      }
    }
  } else if (lv === 3) {
    // Level 3: Corporate Office Tower
    const p = bld(c, 0.9, 0.9, 3, 0, y, 0, "tower", pick(TWR, r)),
      t = bld(c, 0.66, 0.66, 9 + ((r() * 5) | 0) + ex, 0, p, 0, "glass", pick(GLS, r));
    if (!isLow) {
      bx(c, 0.42, 0.12, 0.42, 0, t, 0, M("#64748b", { metalness: 0.5 }), false);
      roof(c, 0.52, t, r, false);
      cyl(c, 0.014, 0.42, 0.1, t + 0.12, 0.1, M("#cbd5e1", { metalness: 0.8, roughness: 0.2 }), false);
      if (r() < 0.18) {
        solarArray(c, -0.14, t + 0.12, 0.12, 0.36, 0.22);
      }
      if (r() < 0.14) {
        satelliteDish(c, 0.18, t + 0.12, -0.14);
      }
    } else {
      roof(c, 0.52, t, r, false);
    }
  } else {
    // Level 4: Megacity Supertall Skyscraper (4 Setback Tiers)
    let h = bld(c, 0.9, 0.9, 4, 0, y, 0, "tower", pick(TWR, r));
    h = bld(c, 0.74, 0.74, 11 + ((r() * 6) | 0) + ex, 0, h, 0, "glass", pick(GLS, r));
    h = bld(c, 0.54, 0.54, 7 + ((r() * 4) | 0), 0, h, 0, "glass", pick(GLS, r));
    h = bld(c, 0.36, 0.36, 3, 0, h, 0, "tower", pick(TWR, r));

    // Rooftop Helipad
    helipad(c, 0, h + 0.01, 0, 0.15);

    // Executive Helicopter on prominent supertalls (only on high/med)
    if (!isLow && (r() < 0.35 || real[i] > 15)) {
      const heli = createHelicopter(pick(["#0969da", "#1f2328", "#238636", "#cf222e"], r));
      heli.position.set(0, h + 0.02, 0);
      heli.rotation.y = r() * Math.PI * 2;
      c.add(heli);
      c.userData.heliRotor = heli.userData.mainRotor;
      c.userData.heliTail = heli.userData.tailRotor;
      activeHelis.push({
        rotor: heli.userData.mainRotor,
        tail: heli.userData.tailRotor,
      });
    }

    if (!isLow) {
      cyl(c, 0.014, 0.95, 0, h, 0, M("#cbd5e1", { metalness: 0.9, roughness: 0.1 }), false);
    }
    const b = new THREE.Mesh(ICO, beacon);
    b.scale.setScalar(0.045);
    b.position.set(0, h + (isLow ? 0.1 : 0.95), 0);
    c.add(b);
  }
}

/* ==========================================================================
   ROADS, HIGHWAYS, PEDESTRIAN CROSSWALKS & AUTONOMOUS TRAFFIC
   ========================================================================== */
const cars = [],
  bikes = [],
  heavyVehicles = [],
  activeHelis = [],
  D3 = new THREE.Object3D();
let carM, cabM, wheelM, lightP, groundPlane, majorGrid, minorGrid, slabMat, pavementMat, curbMat, hoverBox, staticPropsGroup, lastFilterKey = "";

function inst(geo, m, list, shadow) {
  const o = new THREE.InstancedMesh(geo, m, list.length),
    d = new THREE.Object3D();
  list.forEach((a, i) => {
    d.position.set(a[0], a[1], a[2]);
    d.scale.set(a[3], a[4], a[5]);
    d.rotation.y = 0;
    d.updateMatrix();
    o.setMatrixAt(i, d.matrix);
    if (a[6]) o.setColorAt(i, new THREE.Color(a[6]));
  });
  o.castShadow = shadow;
  scene.add(o);
  return o;
}

// Architectural Precision Coordinate Grid & Ground Floor System
function buildGridGround(TW, TD) {
  // 1. Soft Matte Ground Plane that anchors buildings and receives soft shadows
  const groundGeo = new THREE.PlaneGeometry(360, 360, 2, 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: "#0d1117",
    roughness: 0.95,
    metalness: 0.05,
  });
  groundPlane = new THREE.Mesh(groundGeo, groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = -0.005;
  groundPlane.receiveShadow = (currentQuality !== "low");
  scene.add(groundPlane);

  // 2. Dual-Layer Precision CAD Floor Grid
  // Major Grid: 260x260 with 26 divisions = 10 units per cell (major district grid)
  majorGrid = new THREE.GridHelper(260, 26, 0x238636, 0x30363d);
  majorGrid.position.y = 0.005;
  majorGrid.material.transparent = true;
  majorGrid.material.opacity = 0.7;
  scene.add(majorGrid);

  // Minor Grid: 260x260 with 130 divisions = 2 units per cell (blocks & roads)
  minorGrid = new THREE.GridHelper(260, 130, 0x21262d, 0x161b22);
  minorGrid.position.y = 0.004;
  minorGrid.material.transparent = true;
  minorGrid.material.opacity = 0.45;
  scene.add(minorGrid);
}

/* ==========================================================================
   3D ARCHITECTURAL MODEL BRANDING & MONUMENT PLAQUE
   ========================================================================== */
const plaqueCanvas = document.createElement("canvas");
plaqueCanvas.width = 2048;
plaqueCanvas.height = 384;
const plaqueCtx = plaqueCanvas.getContext("2d");
const plaqueTexture = new THREE.CanvasTexture(plaqueCanvas);
plaqueTexture.encoding = THREE.sRGBEncoding;
plaqueTexture.minFilter = THREE.LinearFilter;
plaqueTexture.magFilter = THREE.LinearFilter;
plaqueTexture.generateMipmaps = false;

let plaqueMesh = null, plaquePedestal = null, plaqueRimMat = null, plaqueFaceMat = null;
let modelBrandingGroup = null, cityBaseGroup = null;
let currentBrandingUser = "octocat", currentBrandingYear = "2026", currentBrandingCount = 0;

function drawPlaqueCanvas(username = "octocat", year = "2026", count = 0, isLight = false) {
  const w = plaqueCanvas.width;
  const h = plaqueCanvas.height;

  plaqueCtx.clearRect(0, 0, w, h);

  const rawUser = String(username || window.currentUser || currentBrandingUser || "octocat").trim();
  const cleanUser = rawUser.replace(/^@/, "") || "octocat";
  const displayYr = String(year || window.currentYear || currentBrandingYear || "2026").toUpperCase();
  const yrLabel = displayYr === "LAST" ? "LAST 12 MONTHS" : `${displayYr} ANNUAL ARCHIVE`;
  const commitCount = typeof count === "number" && count > 0 ? count : (currentBrandingCount || 0);
  const commitStr = commitCount > 0 ? commitCount.toLocaleString() : "ACTIVE";

  // 1. Brushed Titanium / Obsidian Dark Base Plate
  const bgGrad = plaqueCtx.createLinearGradient(0, 0, 0, h);
  if (isLight) {
    bgGrad.addColorStop(0, "#ffffff");
    bgGrad.addColorStop(0.5, "#f6f8fa");
    bgGrad.addColorStop(1, "#eaeef2");
  } else {
    bgGrad.addColorStop(0, "#161b22");
    bgGrad.addColorStop(0.5, "#0d1117");
    bgGrad.addColorStop(1, "#090d13");
  }
  plaqueCtx.fillStyle = bgGrad;
  plaqueCtx.fillRect(0, 0, w, h);

  // 2. Chamfered Metallic Edge & High-Precision Accent Inset
  plaqueCtx.lineWidth = 6;
  plaqueCtx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  plaqueCtx.strokeRect(3, 3, w - 6, h - 6);

  plaqueCtx.lineWidth = 2;
  plaqueCtx.strokeStyle = isLight ? "rgba(9, 105, 218, 0.35)" : "rgba(63, 185, 80, 0.4)";
  plaqueCtx.strokeRect(16, 16, w - 32, h - 32);

  // 3. Four Corner Architectural Hex Rivets / Screws
  const rivets = [
    [36, 36],
    [w - 36, 36],
    [36, h - 36],
    [w - 36, h - 36],
  ];
  rivets.forEach(([rx, ry]) => {
    plaqueCtx.fillStyle = isLight ? "#afb8c1" : "#484f58";
    plaqueCtx.beginPath();
    plaqueCtx.arc(rx, ry, 10, 0, Math.PI * 2);
    plaqueCtx.fill();
    plaqueCtx.strokeStyle = isLight ? "#ffffff" : "#161b22";
    plaqueCtx.lineWidth = 2;
    plaqueCtx.beginPath();
    plaqueCtx.moveTo(rx - 7, ry);
    plaqueCtx.lineTo(rx + 7, ry);
    plaqueCtx.moveTo(rx, ry - 7);
    plaqueCtx.lineTo(rx, ry + 7);
    plaqueCtx.stroke();
  });

  // 4. Git Skyline Architectural Circular Emblem
  const emX = 120, emY = h / 2;
  plaqueCtx.fillStyle = isLight ? "#dafbe1" : "rgba(63, 185, 80, 0.12)";
  plaqueCtx.beginPath();
  plaqueCtx.arc(emX, emY, 66, 0, Math.PI * 2);
  plaqueCtx.fill();
  plaqueCtx.strokeStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.lineWidth = 4;
  plaqueCtx.stroke();

  // Git Branch Vector Glyph
  const gx = emX, gy = emY;
  plaqueCtx.fillStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.strokeStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.lineWidth = 5.5;
  plaqueCtx.lineCap = "round";

  plaqueCtx.beginPath();
  plaqueCtx.moveTo(gx - 16, gy - 34);
  plaqueCtx.lineTo(gx - 16, gy + 34);
  plaqueCtx.stroke();

  plaqueCtx.beginPath();
  plaqueCtx.moveTo(gx - 16, gy + 6);
  plaqueCtx.quadraticCurveTo(gx - 1, gy - 10, gx + 20, gy - 18);
  plaqueCtx.stroke();

  [[gx - 16, gy - 34], [gx - 16, gy + 34], [gx + 20, gy - 18]].forEach(([nx, ny]) => {
    plaqueCtx.beginPath();
    plaqueCtx.arc(nx, ny, 8.5, 0, Math.PI * 2);
    plaqueCtx.fill();
    plaqueCtx.strokeStyle = isLight ? "#ffffff" : "#0d1117";
    plaqueCtx.lineWidth = 2.5;
    plaqueCtx.stroke();
  });

  // 5. Center-Left Typography: Hero Username & Archive Specs
  plaqueCtx.textAlign = "left";

  // Top Eyebrow Header
  plaqueCtx.fillStyle = isLight ? "#57606a" : "#8b949e";
  plaqueCtx.font = "bold 26px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
  plaqueCtx.fillText("GITSKYLINE • 3D ARCHITECTURAL MODEL", 230, 84);

  // Eyebrow Pill Badge
  const bX = 855, bY = 60, bW = 210, bH = 32;
  plaqueCtx.fillStyle = isLight ? "#ddf4ff" : "rgba(56, 139, 253, 0.16)";
  plaqueCtx.fillRect(bX, bY, bW, bH);
  plaqueCtx.strokeStyle = isLight ? "#0969da" : "rgba(56, 139, 253, 0.45)";
  plaqueCtx.lineWidth = 1.5;
  plaqueCtx.strokeRect(bX, bY, bW, bH);
  plaqueCtx.fillStyle = isLight ? "#0969da" : "#58a6ff";
  plaqueCtx.font = "bold 17px ui-monospace, SFMono-Regular, monospace";
  plaqueCtx.fillText("53 WEEKS × 7 DAYS", bX + 16, bY + 22);

  // HERO USERNAME (Prominent Hero Element)
  const maxUnameWidth = 1080;
  let uFontSize = 118;
  plaqueCtx.font = `900 ${uFontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
  while (plaqueCtx.measureText(`@${cleanUser}`).width > maxUnameWidth && uFontSize > 54) {
    uFontSize -= 4;
    plaqueCtx.font = `900 ${uFontSize}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
  }

  const uX = 230, uY = 210;
  // Green '@' prefix accent
  plaqueCtx.fillStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.fillText("@", uX, uY);
  const atWidth = plaqueCtx.measureText("@").width;

  // Ultra-crisp high-contrast Username
  plaqueCtx.fillStyle = isLight ? "#1f2328" : "#f0f6fc";
  plaqueCtx.fillText(cleanUser, uX + atWidth, uY);

  // Bottom Line: Contribution Archive & Live Indicator
  plaqueCtx.fillStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.beginPath();
  plaqueCtx.arc(242, 298, 6.5, 0, Math.PI * 2);
  plaqueCtx.fill();

  plaqueCtx.font = "bold 28px ui-monospace, SFMono-Regular, monospace";
  plaqueCtx.fillStyle = isLight ? "#1a7f37" : "#7ee787";
  plaqueCtx.fillText(`${yrLabel} • ${commitStr} COMMITS`, 260, 308);

  // 6. Vertical Architectural Dividing Seam
  const divX = 1360;
  plaqueCtx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  plaqueCtx.lineWidth = 2;
  plaqueCtx.beginPath();
  plaqueCtx.moveTo(divX, 46);
  plaqueCtx.lineTo(divX, h - 46);
  plaqueCtx.stroke();

  // 7. Right Specification Card (Verified Developer Profile & CAD Specs)
  const cardX = 1390, cardY = 46, cardW = 615, cardH = 292;
  plaqueCtx.fillStyle = isLight ? "#f6f8fa" : "#161b22";
  plaqueCtx.fillRect(cardX, cardY, cardW, cardH);
  plaqueCtx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  plaqueCtx.lineWidth = 2;
  plaqueCtx.strokeRect(cardX, cardY, cardW, cardH);

  // Card Header
  plaqueCtx.fillStyle = isLight ? "#57606a" : "#8b949e";
  plaqueCtx.font = "bold 20px ui-monospace, SFMono-Regular, monospace";
  plaqueCtx.fillText("DEVELOPER SPECIFICATION", cardX + 30, cardY + 42);

  // Monospace Repository Link
  let specFontSize = 32;
  plaqueCtx.font = `bold ${specFontSize}px ui-monospace, SFMono-Regular, monospace`;
  while (plaqueCtx.measureText(`github.com/${cleanUser}`).width > 550 && specFontSize > 20) {
    specFontSize -= 2;
    plaqueCtx.font = `bold ${specFontSize}px ui-monospace, SFMono-Regular, monospace`;
  }
  plaqueCtx.fillStyle = isLight ? "#0969da" : "#58a6ff";
  plaqueCtx.fillText(`github.com/${cleanUser}`, cardX + 30, cardY + 98);

  // CAD Technical Details Grid
  plaqueCtx.font = "bold 21px ui-monospace, SFMono-Regular, monospace";
  plaqueCtx.fillStyle = isLight ? "#57606a" : "#8b949e";
  plaqueCtx.fillText("ANNUAL COMMITS:", cardX + 30, cardY + 160);
  plaqueCtx.fillText("CAD MATRIX:", cardX + 30, cardY + 215);
  plaqueCtx.fillText("SCALE / EXPORT:", cardX + 30, cardY + 265);

  plaqueCtx.fillStyle = isLight ? "#1a7f37" : "#3fb950";
  plaqueCtx.fillText(commitStr, cardX + 245, cardY + 160);

  plaqueCtx.fillStyle = isLight ? "#1f2328" : "#f0f6fc";
  plaqueCtx.fillText("53 × 7 VOXELS (371 CELLS)", cardX + 245, cardY + 215);
  plaqueCtx.fillText("1:1 METRIC • STL / OBJ / PNG", cardX + 245, cardY + 265);

  plaqueTexture.needsUpdate = true;
}

function updateModelBranding(user, year, count) {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const u = user || window.currentUser || currentBrandingUser || "octocat";
  const y = year || window.currentYear || currentBrandingYear || "2026";

  let c = count;
  if (c == null) {
    if (window.allYearsData && window.allYearsData.total && window.allYearsData.total[y] != null) {
      c = window.allYearsData.total[y];
    } else if (window.real && Array.isArray(window.real)) {
      c = window.real.reduce((acc, val) => acc + (val || 0), 0);
    } else {
      c = currentBrandingCount || 0;
    }
  }
  currentBrandingUser = u;
  currentBrandingYear = y;
  currentBrandingCount = c;

  drawPlaqueCanvas(u, y, c, isLight);

  if (plaqueRimMat) {
    plaqueRimMat.color.set(isLight ? 0xd0d7de : 0x21262d);
  }
  if (plaquePedestal) {
    plaquePedestal.material.color.set(isLight ? 0xeaeef2 : 0x161b22);
  }
}
window.updateModelBranding = updateModelBranding;

function buildModelBranding(TW, TD) {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  modelBrandingGroup = new THREE.Group();
  modelBrandingGroup.name = "ArchitecturalMonumentPlaque";

  // 1. Sleek Chamfered Pedestal Base
  const pedGeo = new THREE.BoxGeometry(22, 0.4, 2.5);
  const pedMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xeaeef2 : 0x161b22,
    roughness: 0.85,
    metalness: 0.15,
  });
  plaquePedestal = new THREE.Mesh(pedGeo, pedMat);
  plaquePedestal.position.set(0, 0.2, 7.35);
  plaquePedestal.castShadow = (currentQuality !== "low");
  plaquePedestal.receiveShadow = (currentQuality !== "low");
  modelBrandingGroup.add(plaquePedestal);

  // 2. Dual Metallic Standoff Pins
  const pinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.7, 16);
  const pinMat = new THREE.MeshStandardMaterial({
    color: 0x8b949e,
    roughness: 0.25,
    metalness: 0.85,
  });
  const pinL = new THREE.Mesh(pinGeo, pinMat);
  pinL.position.set(-8.5, 0.7, 7.35);
  pinL.castShadow = (currentQuality !== "low");

  const pinR = new THREE.Mesh(pinGeo, pinMat);
  pinR.position.set(8.5, 0.7, 7.35);
  pinR.castShadow = (currentQuality !== "low");
  modelBrandingGroup.add(pinL, pinR);

  // 3. Tilted Architectural Display Plaque Plate
  // Exact 2048 x 384 aspect ratio (5.333:1) -> 20.0 x 3.75
  const plaqueBoxGeo = new THREE.BoxGeometry(20, 3.75, 0.28);
  plaqueRimMat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xd0d7de : 0x21262d,
    roughness: 0.35,
    metalness: 0.75,
  });
  plaqueFaceMat = new THREE.MeshStandardMaterial({
    map: plaqueTexture,
    roughness: 0.28,
    metalness: 0.65,
  });

  const boxMats = [
    plaqueRimMat,
    plaqueRimMat,
    plaqueRimMat,
    plaqueRimMat,
    plaqueFaceMat,
    plaqueRimMat,
  ];

  plaqueMesh = new THREE.Mesh(plaqueBoxGeo, boxMats);
  plaqueMesh.position.set(0, 2.1, 7.35);
  plaqueMesh.rotation.x = -0.38; // 22° tilt back facing the camera
  plaqueMesh.castShadow = (currentQuality !== "low");
  plaqueMesh.receiveShadow = (currentQuality !== "low");
  modelBrandingGroup.add(plaqueMesh);

  scene.add(modelBrandingGroup);
  updateModelBranding(window.currentUser || "octocat", window.currentYear || "2026");
}

function buildStatic() {
  const TW = px(W - 1) + S + 5,
    TD = pz(D - 1) + S + 5;

  buildGridGround(TW, TD);

  // Foundation Bed Slab & Asphalt Road Grid Layer
  slabMat = M("#21262d", { roughness: 0.85 });
  pavementMat = M("#161b22", { roughness: 0.95 });
  curbMat = M("#30363d", { roughness: 0.8 });

  cityBaseGroup = new THREE.Group();
  cityBaseGroup.name = "FoundationBedAndRoads";
  scene.add(cityBaseGroup);

  bx(cityBaseGroup, TW, 0.5, TD, 0, -0.5, 0, slabMat, false);
  bx(cityBaseGroup, TW, 0.04, TD, 0, 0, 0, pavementMat, false); // Pavement

  staticPropsGroup = new THREE.Group();
  staticPropsGroup.name = "SidewalkStreetFurnitureAndTrees";
  scene.add(staticPropsGroup);

  const poles = [],
    heads = [],
    tr = [],
    glw = [],
    crosswalks = [];

  for (let c = 0; c * BW < W; c++)
    for (const [d0, d1] of [
      [0, 2],
      [3, 6],
    ]) {
      const w0 = c * BW,
        w1 = Math.min(W - 1, w0 + BW - 1),
        xa = X0 + px(w0) - S / 2 - 0.08,
        xb = X0 + px(w1) + S / 2 + 0.08,
        za = Z0 + pz(d0) - S / 2 - 0.08,
        zb = Z0 + pz(d1) + S / 2 + 0.08,
        xm = (xa + xb) / 2;

      // Concrete Raised Sidewalk Block Curb
      bx(cityBaseGroup, xb - xa, 0.1, zb - za, xm, 0, (za + zb) / 2, curbMat, false);

      // Modern Curved Gooseneck Street Lamps
      [
        [xa + 0.12, za + 0.12],
        [xb - 0.12, za + 0.12],
        [xa + 0.12, zb - 0.12],
        [xb - 0.12, zb - 0.12],
        [xm, za + 0.12],
        [xm, zb - 0.12],
      ].forEach((p) => {
        poles.push([p[0], 0.38, p[1], 0.016, 0.56, 0.016]);
        heads.push([p[0], 0.68, p[1], 0.05, 0.04, 0.05]);
        glw.push(p[0], 0.68, p[1]);
      });

      // Avenue Trees along sidewalk edge
      [0.25, 0.75].forEach((f) =>
        [za + 0.06, zb - 0.06].forEach((z, k) => {
          const x = xa + (xb - xa) * f,
            s = 0.8 + ((c * 7 + k * 3 + f * 9) % 5) / 8,
            col = GRN[(c + k) % 3];
          tr.push(
            [x, 0.2 * s + 0.1, z, 0.03 * s, 0.2 * s, 0.03 * s, "#4a3321"],
            [x, 0.38 * s + 0.1, z, 0.16 * s, 0.16 * s, 0.16 * s, col],
          );
        }),
      );

      // Sidewalk Street Furniture: in staticPropsGroup so it can be hidden on low quality!
      if (d0 === 0) {
        if (c === 3 || c === 9) busStopShelter(staticPropsGroup, xm, za + 0.16, 0.1, 0);
        if (c === 6) bikeShareStation(staticPropsGroup, xm + 0.45, zb - 0.16, 0.1, 3, Math.PI);
        if (c === 0 || c === 6 || c === 12) {
          fireHydrant(staticPropsGroup, xa + 0.16, za + 0.16, 0.1);
          fireHydrant(staticPropsGroup, xb - 0.16, zb - 0.16, 0.1);
        }
      }
    }

  staticPropsGroup.visible = (currentQuality !== "low");

  // Avenue Roadways Grid
  const vR = [], hR = [], dv = [], dh = [];
  for (let c = 0; c < 13; c++)
    vR.push(X0 + px(c * BW + 3) + S / 2 + R / 2);
  vR.unshift(X0 - S / 2 - 1.25);
  vR.push(X0 + px(W - 1) + S / 2 + 1.25);

  hR.push(
    Z0 - S / 2 - 1.25,
    Z0 + pz(2) + S / 2 + R / 2,
    Z0 + pz(D - 1) + S / 2 + 1.25,
  );

  const xa = vR[0],
    xb = vR[vR.length - 1],
    za = hR[0],
    zb = hR[2];

  // Road Dashed Highway Markings
  vR.forEach((x) => {
    for (let z = za; z <= zb; z += 0.5)
      dv.push([x, 0.045, z, 0.035, 0.005, 0.22]);
  });
  hR.forEach((z) => {
    for (let x = xa; x <= xb; x += 0.5)
      dh.push([x, 0.045, z, 0.22, 0.005, 0.035]);
  });

  // Road Markings Material (Reflective white/yellow)
  inst(BOX, M("#fff8db", { roughness: 0.4 }), dv.concat(dh), false);

  // Street Lamp Poles & Glowing Lantern Heads
  inst(CYL, M("#474d56", { metalness: 0.8, roughness: 0.3 }), poles, currentQuality === "high");
  const hm = new THREE.MeshStandardMaterial({
    color: "#ffe082",
    emissive: "#ffb74d",
    emissiveIntensity: 3.2,
  });
  lampMats.push(hm);
  inst(ICO, hm, heads, false);

  // Street Trees (Trunk & Canopies)
  inst(CYL, M("#3b2617", { roughness: 0.9 }), tr.filter((_, i) => i % 2 === 0), currentQuality === "high");
  inst(ICO, M("#2e7d32", { flatShading: true, roughness: 0.85 }), tr.filter((_, i) => i % 2 === 1), currentQuality === "high");

  // Street Lamp Halo Glow Particles
  const gp = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(glw, 3)),
    new THREE.PointsMaterial({
      color: 0xffd580,
      size: 1.2,
      map: dotT,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(gp);
  glows.push(gp);

  // Autonomous Vehicles Simulation
  const rr = rng(99);
  for (let k = 0; k < 110; k++) {
    const v = rr() < 0.42;
    cars.push({
      v,
      s: rr() < 0.5 ? 1 : -1,
      rd: pick(v ? vR : hR, rr),
      a: (v ? za : xa) - 0.5,
      b: (v ? zb : xb) + 0.5,
      sp: 0.65 + rr() * 0.85,
      col: pick(CARC, rr),
    });
    cars[k].u = cars[k].a + rr() * (cars[k].b - cars[k].a);
  }

  carM = new THREE.InstancedMesh(BOX, M("#ffffff", { roughness: 0.25, metalness: 0.7 }), cars.length);
  cabM = new THREE.InstancedMesh(BOX, M("#111827", { roughness: 0.1, metalness: 0.9 }), cars.length);

  cars.forEach((c, i) => carM.setColorAt(i, new THREE.Color(c.col)));
  const initialCarCount = currentQuality === "low" ? 20 : currentQuality === "med" ? 40 : 80;
  carM.count = initialCarCount;
  cabM.count = initialCarCount;

  [carM, cabM].forEach((o) => {
    o.frustumCulled = false;
    scene.add(o);
  });
  carM.castShadow = (currentQuality === "high");

  // Real-time Vehicle Headlights & Taillights
  const col = [];
  cars.forEach(() => col.push(1, 0.95, 0.75, 1, 0.12, 0.12)); // Warm front, red rear
  lightP = new THREE.Points(
    new THREE.BufferGeometry()
      .setAttribute("position", new THREE.Float32BufferAttribute(new Array(cars.length * 6).fill(0), 3))
      .setAttribute("color", new THREE.Float32BufferAttribute(col, 3)),
    new THREE.PointsMaterial({
      size: 0.45,
      map: dotT,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  lightP.frustumCulled = false;
  scene.add(lightP);
  glows.push(lightP);

  // 14 Autonomous Commuter Cyclists in Dedicated Bike Lanes
  const bikeColors = ["#238636", "#39d353", "#2ea043", "#0969da", "#d29922"];
  const riderColors = ["#f0f6fc", "#30363d", "#0969da", "#238636", "#e3b341"];
  const helmetColors = ["#39d353", "#238636", "#58a6ff", "#f0883e", "#f6f8fa"];

  for (let k = 0; k < 14; k++) {
    const v = rr() < 0.45;
    const dir = rr() < 0.5 ? 1 : -1;
    const rd = pick(v ? vR : hR, rr);
    const startBound = (v ? za : xa) - 0.4;
    const endBound = (v ? zb : xb) + 0.4;
    const sp = 0.38 + rr() * 0.32;

    const bikeMesh = createBike({
      hasRider: true,
      color: pick(bikeColors, rr),
      riderCol: pick(riderColors, rr),
      helmetCol: pick(helmetColors, rr),
    });
    bikeMesh.visible = (currentQuality === "high") || (currentQuality === "med" && k < 4);
    scene.add(bikeMesh);

    bikes.push({
      mesh: bikeMesh,
      rider: bikeMesh.userData.rider,
      v,
      s: dir,
      rd,
      a: startBound,
      b: endBound,
      u: startBound + rr() * (endBound - startBound),
      sp,
    });
  }

  // 8 Autonomous Public Transit Buses & Delivery Box Trucks
  const busColors = ["#1f883d", "#0969da", "#238636", "#1f2328"];
  const truckColors = ["#f6f8fa", "#e2e8f0", "#d0d7de"];

  for (let k = 0; k < 8; k++) {
    const isBus = k % 2 === 0;
    const v = rr() < 0.4;
    const dir = rr() < 0.5 ? 1 : -1;
    const rd = pick(v ? vR : hR, rr);
    const startBound = (v ? za : xa) - 0.8;
    const endBound = (v ? zb : xb) + 0.8;
    const sp = 0.42 + rr() * 0.35;

    const mesh = isBus
      ? createBusModel(pick(busColors, rr))
      : createTruckModel(pick(truckColors, rr));
    mesh.castShadow = (currentQuality === "high");
    mesh.visible = (currentQuality === "high") || (currentQuality === "med" && k < 2);
    scene.add(mesh);

    heavyVehicles.push({
      mesh,
      v,
      s: dir,
      rd,
      a: startBound,
      b: endBound,
      u: startBound + rr() * (endBound - startBound),
      sp,
    });
  }

  // 371 Cell Matrix Parent Groups
  for (let i = 0; i < N; i++) {
    const q = new THREE.Group();
    q.position.set(X0 + px(Math.floor(i / D)), 0, Z0 + pz(i % D));
    scene.add(q);
    cellG.push(q);
  }

  // 3D Interactive Cell Highlight Wireframe Box
  const hoverGeo = new THREE.BoxGeometry(1.5, 14, 1.5);
  const hoverEdges = new THREE.EdgesGeometry(hoverGeo);
  hoverBox = new THREE.LineSegments(
    hoverEdges,
    new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 }),
  );
  hoverBox.visible = false;
  scene.add(hoverBox);

  // 3D Architectural Model Branding Monument Plaque
  buildModelBranding(TW, TD);
}

function stepCars(dt) {
  if (!carM || !cabM) return;
  const activeCount = currentQuality === "low" ? 20 : currentQuality === "med" ? 40 : 80;
  carM.count = Math.min(activeCount, cars.length);
  cabM.count = Math.min(activeCount, cars.length);

  const pa = lightP ? lightP.geometry.attributes.position.array : null;
  const updateLights = currentQuality !== "low" || (frameCount % 2 === 0);

  for (let i = 0; i < carM.count; i++) {
    const c = cars[i];
    c.u += c.sp * dt;
    if (c.u > c.b) c.u = c.a;
    const p = c.s > 0 ? c.u : c.a + c.b - c.u,
      o = c.s * 0.32,
      x = c.v ? c.rd + o : p,
      z = c.v ? p : c.rd + o,
      th = c.v
        ? ((c.s > 0 ? -1 : 1) * Math.PI) / 2
        : c.s > 0
          ? 0
          : Math.PI,
      cx = Math.cos(th),
      sz = -Math.sin(th);

    D3.position.set(x, 0.1, z);
    D3.scale.set(0.35, 0.08, 0.18);
    D3.rotation.y = th;
    D3.updateMatrix();
    carM.setMatrixAt(i, D3.matrix);

    D3.position.set(x - cx * 0.02, 0.165, z - sz * 0.02);
    D3.scale.set(0.19, 0.075, 0.16);
    D3.updateMatrix();
    cabM.setMatrixAt(i, D3.matrix);

    if (pa && updateLights) {
      pa[i * 6] = x + cx * 0.2;
      pa[i * 6 + 1] = 0.1;
      pa[i * 6 + 2] = z + sz * 0.2;
      pa[i * 6 + 3] = x - cx * 0.2;
      pa[i * 6 + 4] = 0.1;
      pa[i * 6 + 5] = z - sz * 0.2;
    }
  }

  carM.instanceMatrix.needsUpdate = true;
  cabM.instanceMatrix.needsUpdate = true;
  if (lightP && updateLights) {
    lightP.geometry.attributes.position.needsUpdate = true;
  }
}

function stepBikes(dt) {
  bikes.forEach((b) => {
    b.u += b.sp * dt;
    if (b.u > b.b) b.u = b.a;
    const p = b.s > 0 ? b.u : b.a + b.b - b.u;
    const o = b.s * 0.48; // riding along outer bike lane/curb shoulder
    const x = b.v ? b.rd + o : p;
    const z = b.v ? p : b.rd + o;
    const th = b.v
      ? ((b.s > 0 ? -1 : 1) * Math.PI) / 2
      : b.s > 0
        ? 0
        : Math.PI;

    b.mesh.position.set(x, 0.045, z);
    b.mesh.rotation.y = th;

    if (b.rider) {
      b.rider.rotation.z = Math.sin(b.u * 12) * 0.04;
    }
  });
}

function stepHeavyTraffic(dt) {
  heavyVehicles.forEach((h) => {
    h.u += h.sp * dt;
    if (h.u > h.b) h.u = h.a;
    const p = h.s > 0 ? h.u : h.a + h.b - h.u;
    const o = h.s * 0.26; // vehicular roadway lane
    const x = h.v ? h.rd + o : p;
    const z = h.v ? p : h.rd + o;
    const th = h.v
      ? ((h.s > 0 ? -1 : 1) * Math.PI) / 2
      : h.s > 0
        ? 0
        : Math.PI;

    h.mesh.position.set(x, 0.042, z);
    h.mesh.rotation.y = th;
  });
}

/* ==========================================================================
   DYNAMIC STUDIO ATMOSPHERE, CAD GRID & LIGHTING
   ========================================================================== */
function drawGridBackground(isLight, n) {
  const w = skyCanvas.width;
  const h = skyCanvas.height;

  // 1. Clean Studio Background (No harsh outdoor sun or empty void)
  const baseBg = isLight ? (n ? "#161b22" : "#f6f8fa") : (n ? "#090d13" : "#0d1117");
  skyContext.fillStyle = baseBg;
  skyContext.fillRect(0, 0, w, h);

  // 2. Blueprint Precision Coordinate Grid
  const cellSize = 32;
  const majorStep = 4; // Major grid line every 128px
  const minorLineColor = isLight
    ? (n ? "rgba(255, 255, 255, 0.04)" : "rgba(140, 149, 159, 0.18)")
    : (n ? "rgba(255, 255, 255, 0.03)" : "rgba(110, 118, 129, 0.14)");
  const majorLineColor = isLight
    ? (n ? "rgba(56, 139, 253, 0.22)" : "rgba(9, 105, 218, 0.18)")
    : (n ? "rgba(56, 139, 253, 0.18)" : "rgba(56, 139, 253, 0.22)");
  const crossColor = isLight
    ? (n ? "rgba(56, 139, 253, 0.45)" : "rgba(9, 105, 218, 0.38)")
    : (n ? "rgba(56, 139, 253, 0.35)" : "rgba(56, 139, 253, 0.45)");

  // Minor grid lines
  skyContext.lineWidth = 1;
  skyContext.strokeStyle = minorLineColor;
  skyContext.beginPath();
  for (let x = 0; x <= w; x += cellSize) {
    if (x % (cellSize * majorStep) !== 0) {
      skyContext.moveTo(x + 0.5, 0);
      skyContext.lineTo(x + 0.5, h);
    }
  }
  for (let y = 0; y <= h; y += cellSize) {
    if (y % (cellSize * majorStep) !== 0) {
      skyContext.moveTo(0, y + 0.5);
      skyContext.lineTo(w, y + 0.5);
    }
  }
  skyContext.stroke();

  // Major grid lines
  skyContext.lineWidth = 1.5;
  skyContext.strokeStyle = majorLineColor;
  skyContext.beginPath();
  for (let x = 0; x <= w; x += cellSize * majorStep) {
    skyContext.moveTo(x + 0.5, 0);
    skyContext.lineTo(x + 0.5, h);
  }
  for (let y = 0; y <= h; y += cellSize * majorStep) {
    skyContext.moveTo(0, y + 0.5);
    skyContext.lineTo(w, y + 0.5);
  }
  skyContext.stroke();

  // Technical Intersection Crosshairs (+)
  skyContext.lineWidth = 1.5;
  skyContext.strokeStyle = crossColor;
  const arm = 5;
  skyContext.beginPath();
  for (let x = 0; x <= w; x += cellSize * majorStep) {
    for (let y = 0; y <= h; y += cellSize * majorStep) {
      skyContext.moveTo(x - arm, y + 0.5);
      skyContext.lineTo(x + arm, y + 0.5);
      skyContext.moveTo(x + 0.5, y - arm);
      skyContext.lineTo(x + 0.5, y + arm);
    }
  }
  skyContext.stroke();

  // 3. Subtle Peripheral Studio Vignette
  const vignette = skyContext.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, isLight ? (n ? "rgba(0,0,0,0.25)" : "rgba(208, 215, 222, 0.32)") : (n ? "rgba(0,0,0,0.38)" : "rgba(1, 4, 9, 0.42)"));
  skyContext.fillStyle = vignette;
  skyContext.fillRect(0, 0, w, h);

  skyTexture.needsUpdate = true;
  scene.background = skyTexture;
  scene.fog = null; // Removed fog void
}

function updateGridTheme(isLight, n) {
  if (majorGrid) {
    scene.remove(majorGrid);
    if (majorGrid.geometry) majorGrid.geometry.dispose();
  }
  if (minorGrid) {
    scene.remove(minorGrid);
    if (minorGrid.geometry) minorGrid.geometry.dispose();
  }

  const cCenter = isLight ? 0x1a7f37 : 0x238636;
  const cMajor = isLight ? (n ? 0x57606a : 0xd0d7de) : (n ? 0x21262d : 0x30363d);
  const cMinor = isLight ? (n ? 0x21262d : 0xeaeef2) : (n ? 0x161b22 : 0x1c2128);

  majorGrid = new THREE.GridHelper(260, 26, cCenter, cMajor);
  majorGrid.position.y = 0.005;
  majorGrid.material.transparent = true;
  majorGrid.material.opacity = isLight ? 0.75 : 0.65;
  scene.add(majorGrid);

  minorGrid = new THREE.GridHelper(260, 130, cMinor, cMinor);
  minorGrid.position.y = 0.004;
  minorGrid.material.transparent = true;
  minorGrid.material.opacity = isLight ? 0.45 : 0.35;
  scene.add(minorGrid);

  if (groundPlane) {
    const groundCol = isLight ? (n ? 0x161b22 : 0xf6f8fa) : (n ? 0x090d13 : 0x0d1117);
    groundPlane.material.color.set(groundCol);
  }

  if (slabMat) {
    slabMat.color.set(isLight ? (n ? 0x21262d : 0xd0d7de) : (n ? 0x161b22 : 0x21262d));
  }
  if (pavementMat) {
    pavementMat.color.set(isLight ? (n ? 0x161b22 : 0xeaeef2) : (n ? 0x0d1117 : 0x161b22));
  }
  if (curbMat) {
    curbMat.color.set(isLight ? (n ? 0x30363d : 0xd0d7de) : (n ? 0x21262d : 0x30363d));
  }
}

function applyTime() {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const n = night;

  // 1. Grid Background & Zero Fog
  drawGridBackground(isLight, n);

  // 2. 3D Architectural CAD Grid & Materials
  updateGridTheme(isLight, n);

  // 3. Balanced 3-Point Architectural Studio Lighting Rig
  if (isLight) {
    hemi.color.set(n ? 0x485260 : 0xffffff);
    hemi.groundColor.set(n ? 0x161b22 : 0xd0d7de);
    hemi.intensity = n ? 0.55 : 0.85;
  } else {
    hemi.color.set(n ? 0x2d333b : 0xf0f6fc);
    hemi.groundColor.set(n ? 0x090d13 : 0x0d1117);
    hemi.intensity = n ? 0.5 : 0.75;
  }

  // Key Studio Light (Neutral white directional studio light, no sun glare)
  sun.color.set(n ? 0xd0d7de : (isLight ? 0xffffff : 0xf4f7fa));
  sun.intensity = n ? 0.65 : (isLight ? 1.05 : 0.95);
  sun.position.set(24, 42, 28);

  // Fill Light (Gentle uniform fill so building facets and windows are crisp)
  fillLight.color.set(n ? 0x21262d : (isLight ? 0xd8dee4 : 0x38434f));
  fillLight.intensity = n ? 0.35 : 0.52;
  fillLight.position.set(-30, 26, -24);

  // Rim Light (Contour highlight for architectural rooftops against grid)
  if (typeof rimLight !== "undefined") {
    rimLight.color.set(n ? 0x58a6ff : (isLight ? 0x0969da : 0x388bfd));
    rimLight.intensity = n ? 0.28 : 0.38;
    rimLight.position.set(0, 36, -42);
  }

  // Window Mats Emissive Control
  winMats.forEach((m) => (m.emissiveIntensity = n ? 1.25 : 0.05));
  lampMats.forEach((m) => (m.emissiveIntensity = n ? 3.2 : 0));
  glows.forEach((o) => (o.visible = n));

  const todBtn = $("#todBtn");
  if (todBtn) {
    const span = todBtn.querySelector("span");
    if (span) span.textContent = n ? "Daylight" : "Night Mode";
  }

  // Synchronize 3D Plaque Monument Branding with Theme
  updateModelBranding(currentBrandingUser, currentBrandingYear);
}
window.applyTime = applyTime;

buildStatic();
applyTime();

/* ==========================================================================
   CAMERA & ORBIT CONTROLS
   ========================================================================== */
let drag = null;
cv.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, y: e.clientY };
  cv.setPointerCapture(e.pointerId);
});

cv.addEventListener("pointermove", (e) => {
  if (!drag) return;
  az -= (e.clientX - drag.x) * 0.006;
  el = Math.max(0.08, Math.min(1.45, el + (e.clientY - drag.y) * 0.005));
  drag = { x: e.clientX, y: e.clientY };
});

["pointerup", "pointercancel"].forEach((t) =>
  cv.addEventListener(t, () => (drag = null)),
);

cv.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    tDist = Math.max(14, Math.min(110, tDist * (1 + e.deltaY * 0.001)));
  },
  { passive: false },
);

function resize() {
  const r = cv.parentElement.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  cam.aspect = r.width / r.height;
  cam.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(cv.parentElement);

let cinematicTour = false;
let tourProgress = 0;
window.cinematicTour = cinematicTour;

function setCameraPreset(mode) {
  if (mode === "tour") {
    cinematicTour = !cinematicTour;
    window.cinematicTour = cinematicTour;
    orbit = false;
    const orb = $("#orbitBtn"); if (orb) { orb.classList.remove("active"); orb.setAttribute("aria-pressed", "false"); }
    document.querySelectorAll(".hud-top .hud-btn").forEach((b) => b.classList.remove("active"));
    const tourBtn = $("#camTour");
    if (tourBtn) {
      tourBtn.classList.toggle("active", cinematicTour);
      tourBtn.setAttribute("aria-pressed", cinematicTour);
    }
    showToast(cinematicTour ? "Drone Tour: Flying along code avenue" : "Drone Tour: Exited");
    return;
  }

  cinematicTour = false;
  window.cinematicTour = false;
  const tourBtn = $("#camTour");
  if (tourBtn) {
    tourBtn.classList.remove("active");
    tourBtn.setAttribute("aria-pressed", "false");
  }

  orbit = false;
  const orbBtn = $("#orbitBtn");
  if (orbBtn) {
    orbBtn.classList.remove("active");
    orbBtn.setAttribute("aria-pressed", "false");
  }
  document.querySelectorAll(".hud-top .hud-btn").forEach((b) => b.classList.remove("active"));
  if (mode === "iso") {
    az = 0.65;
    el = 0.52;
    tDist = 62;
    const b = $("#camIso"); if (b) b.classList.add("active");
    showToast("Camera: Isometric View");
  } else if (mode === "top") {
    az = 0;
    el = 1.45;
    tDist = 56;
    const b = $("#camTop"); if (b) b.classList.add("active");
    showToast("Camera: Top-down Plan View");
  } else if (mode === "street") {
    az = 0.85;
    el = 0.12;
    tDist = 36;
    const b = $("#camStreet"); if (b) b.classList.add("active");
    showToast("Camera: Street Horizon View");
  }
}

function takeSnapshot(username, year) {
  try {
    renderer.render(scene, cam);
    const dataUrl = cv.toDataURL("image/png");
    const u = username || window.currentUser || currentBrandingUser || "octocat";
    const y = year || window.currentYear || currentBrandingYear || "2026";
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `github-skyline-${u}-${y}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`Exported 3D Snapshot: github-skyline-${u}-${y}.png`);
  } catch (e) {
    showToast("Snapshot failed");
  }
}

function toggleFullscreen() {
  const stage = document.querySelector(".stage-window");
  if (!document.fullscreenElement) {
    stage.requestFullscreen().catch(() => {});
    showToast("Fullscreen Viewport (Press Esc to exit)");
  } else {
    document.exitFullscreen().catch(() => {});
    showToast("Exited Fullscreen");
  }
}

/* Highlight Cell in 3D City */
function highlightCell3D(i) {
  if (!hoverBox) return;
  if (i < 0 || i >= N || !cellG[i]) {
    hoverBox.visible = false;
    return;
  }
  const pos = cellG[i].position;
  const h = g[i] ? g[i] * 2.5 + 2 : 1;
  hoverBox.scale.set(1, h / 14, 1);
  hoverBox.position.set(pos.x, h / 2, pos.z);
  hoverBox.visible = true;
}
window.highlightCell3D = highlightCell3D;

/* ==========================================================================
   PRODUCTION 3D MODEL EXPORTERS: GLB (Textured), Wavefront OBJ & STL
   Exports the genuine procedural architecture, facades, materials & plaque
   ========================================================================== */

function getExportableModel(username, year) {
  const u = username || window.currentUser || currentBrandingUser || "octocat";
  const y = year || window.currentYear || currentBrandingYear || "2026";

  const exportRoot = new THREE.Group();
  exportRoot.name = `GitSkyline_${u}_${y}`;

  // Ensure matrix hierarchy across the live scene is updated
  scene.updateMatrixWorld(true);

  // 1. Foundation Bed Slab, Pavement & Block Curbs
  if (cityBaseGroup) {
    exportRoot.add(cityBaseGroup.clone(true));
  }

  // 2. 3D Architectural Monument Plaque with Username
  if (modelBrandingGroup) {
    exportRoot.add(modelBrandingGroup.clone(true));
  }

  // 3. Sidewalk Street Lamps & Avenue Trees
  if (staticPropsGroup) {
    exportRoot.add(staticPropsGroup.clone(true));
  }

  // 4. All 371 Contribution Cells (Procedural Buildings, Facade Textures, Roofs, Spire Antennas, Parks)
  const lotsGroup = new THREE.Group();
  lotsGroup.name = "ContributionSkylineBuildings";
  for (let i = 0; i < N; i++) {
    if (cellG[i] && cellG[i].children.length > 0) {
      const cellClone = cellG[i].clone(true);
      cellClone.name = `Lot_W${Math.floor(i / D)}_D${i % D}_L${g[i]}`;
      lotsGroup.add(cellClone);
    }
  }
  exportRoot.add(lotsGroup);

  exportRoot.updateMatrixWorld(true);
  return exportRoot;
}
window.getExportableModel = getExportableModel;

/* 1. Full-Color PBR Textured 3D Model Exporter (GLB / glTF) */
function exportGLB(username, year) {
  if (typeof THREE.GLTFExporter === "undefined") {
    showToast("GLTF Exporter not loaded");
    return;
  }
  const u = username || window.currentUser || currentBrandingUser || "octocat";
  const y = year || window.currentYear || currentBrandingYear || "2026";
  showToast(`Compiling textured 3D model for @${u}...`);

  const model = getExportableModel(u, y);
  const exporter = new THREE.GLTFExporter();

  try {
    exporter.parse(
      model,
      function (result) {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: "model/gltf-binary" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `github-skyline-${u}-${y}.glb`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
          showToast(`Downloaded Textured 3D Model: github-skyline-${u}-${y}.glb (${(blob.size / 1024).toFixed(0)} KB)`);
        } else {
          const output = JSON.stringify(result, null, 2);
          const blob = new Blob([output], { type: "model/gltf+json" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `github-skyline-${u}-${y}.gltf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(a.href);
          showToast(`Downloaded 3D Model: github-skyline-${u}-${y}.gltf`);
        }
      },
      {
        binary: true,
        embedImages: true,
        onlyVisible: true,
      }
    );
  } catch (err) {
    showToast(`GLB export error: ${err.message}`);
  }
}
window.exportGLB = exportGLB;

/* 2. Universal Wavefront OBJ 3D Model Exporter */
function exportOBJ(username, year) {
  const u = username || window.currentUser || currentBrandingUser || "octocat";
  const y = year || window.currentYear || currentBrandingYear || "2026";
  showToast(`Compiling detailed 3D Wavefront OBJ model...`);

  const model = getExportableModel(u, y);
  let output = "";

  if (typeof THREE.OBJExporter !== "undefined") {
    const exporter = new THREE.OBJExporter();
    output = exporter.parse(model);
  }

  const header = `# GitSkyline 3D Procedural Architectural Model\n# Developer: @${u} | Year: ${y}\n# Generated with GitSkyline (https://gitskyline.heymahesh.in)\n\n`;
  const blob = new Blob([header + output], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `github-skyline-${u}-${y}.obj`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
  showToast(`Downloaded 3D Model: github-skyline-${u}-${y}.obj (${(blob.size / 1024).toFixed(0)} KB)`);
}
window.exportOBJ = exportOBJ;

/* 3. 3D Printable STL Model Exporter (Watertight Architecture) */
function exportSTL(username = "github-user", year = "skyline", binary = true) {
  const u = username || window.currentUser || currentBrandingUser || "octocat";
  const y = year || window.currentYear || currentBrandingYear || "2026";
  showToast(`Compiling 3D Printable STL mesh...`);

  const model = getExportableModel(u, y);

  if (typeof THREE.STLExporter !== "undefined") {
    const exporter = new THREE.STLExporter();
    const result = exporter.parse(model, { binary: true });
    const blob = new Blob([result.buffer], { type: "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `github-skyline-${u}-${y}.stl`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
    showToast(`Downloaded 3D Print STL: github-skyline-${u}-${y}.stl (${(blob.size / 1024).toFixed(0)} KB)`);
    return;
  }
}
window.exportSTL = exportSTL;

async function exportSocialCard(username, year) {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const user = username || currentUser || "octocat";
  const yr = year || currentYear || "2026";
  const profile = userProfile || {};

  showToast("Generating high-res developer card...");

  // Render fresh scene
  renderer.render(scene, cam);

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = isLight ? "#ffffff" : "#0d1117";
  ctx.fillRect(0, 0, 1200, 630);

  // Outer Sharp Border
  ctx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 1196, 626);

  // Top Header Banner
  ctx.fillStyle = isLight ? "#f6f8fa" : "#161b22";
  ctx.fillRect(4, 4, 1192, 90);
  ctx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, 94);
  ctx.lineTo(1196, 94);
  ctx.stroke();

  // Header Title
  ctx.fillStyle = isLight ? "#1f2328" : "#f0f6fc";
  ctx.font = "bold 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  ctx.fillText("GITSKYLINE", 32, 44);

  ctx.fillStyle = isLight ? "#656d76" : "#8b949e";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("GitHub 3D Skyline & Annual Contribution Archive", 32, 68);

  // Year Badge in Header Right
  ctx.fillStyle = isLight ? "#dafbe1" : "#122117";
  ctx.fillRect(990, 24, 178, 46);
  ctx.strokeStyle = isLight ? "#1f883d" : "#3fb950";
  ctx.lineWidth = 2;
  ctx.strokeRect(990, 24, 178, 46);

  ctx.fillStyle = isLight ? "#1a7f37" : "#39d353";
  ctx.font = "bold 16px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`${yr} ARCHIVE`, 990 + 89, 53);
  ctx.textAlign = "left";

  // Draw 3D Viewport Snapshot onto Card (Left/Center area)
  const vpX = 32, vpY = 120, vpW = 740, vpH = 470;
  ctx.fillStyle = isLight ? "#f6f8fa" : "#010409";
  ctx.fillRect(vpX, vpY, vpW, vpH);
  ctx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  ctx.lineWidth = 2;
  ctx.strokeRect(vpX, vpY, vpW, vpH);

  // Draw WebGL Canvas Image
  try {
    ctx.drawImage(cv, vpX, vpY, vpW, vpH);
  } catch (_) {}

  // Right-hand Developer & Stats Panel (Right area)
  const pX = 800, pY = 120, pW = 368, pH = 470;
  ctx.fillStyle = isLight ? "#f6f8fa" : "#161b22";
  ctx.fillRect(pX, pY, pW, pH);
  ctx.strokeStyle = isLight ? "#d0d7de" : "#30363d";
  ctx.lineWidth = 2;
  ctx.strokeRect(pX, pY, pW, pH);

  // Profile Header inside Panel
  const displayName = profile.name || user;
  ctx.fillStyle = isLight ? "#1f2328" : "#f0f6fc";
  ctx.font = "bold 20px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.fillText(displayName, pX + 24, pY + 44);

  ctx.fillStyle = isLight ? "#1a7f37" : "#3fb950";
  ctx.font = "14px ui-monospace, monospace";
  ctx.fillText(`@${user}`, pX + 24, pY + 68);

  // Metrics Table inside Panel
  const totCommits = real ? real.reduce((a, b) => a + (b || 0), 0) : 1622;
  const actDays = g ? g.filter((x) => x > 0).length : 192;
  const metrics = [
    { label: "Total Contributions", val: totCommits.toLocaleString() },
    { label: "Active Days", val: `${actDays} / ${N}` },
    { label: "Longest Streak", val: `${window.longestStreakRange ? window.longestStreakRange.length : 122}d` },
    { label: "Urban Density", val: `${Math.round((actDays / N) * 100)}%` },
    { label: "Skyline Floors", val: (document.querySelector("#statHeight")?.textContent || "1,020") },
    { label: "Peak Single Week", val: (document.querySelector("#statPeak")?.textContent || "183") }
  ];

  let my = pY + 105;
  metrics.forEach((m) => {
    ctx.strokeStyle = isLight ? "#eaeef2" : "#21262d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pX + 24, my);
    ctx.lineTo(pX + pW - 24, my);
    ctx.stroke();

    ctx.fillStyle = isLight ? "#656d76" : "#8b949e";
    ctx.font = "12px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(m.label, pX + 24, my + 24);

    ctx.fillStyle = isLight ? "#1f2328" : "#f0f6fc";
    ctx.font = "bold 15px ui-monospace, monospace";
    ctx.textAlign = "right";
    ctx.fillText(m.val, pX + pW - 24, my + 24);
    ctx.textAlign = "left";

    my += 48;
  });

  // Footer Tagline on Card
  ctx.fillStyle = isLight ? "#8c959f" : "#6e7681";
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillText(`Generated with GitSkyline • gitskyline.heymahesh.in`, pX + 24, pY + pH - 24);

  // Convert to Blob and Download
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gitskyline-card-${user}-${yr}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded Social Card: gitskyline-card-${user}-${yr}.png`);
  }, "image/png");
}
window.exportSocialCard = exportSocialCard;

/* ==========================================================================
   GRAPHICS QUALITY & PERFORMANCE ENGINE
   ========================================================================== */
function applyQualityTier(tier) {
  currentQuality = tier;

  // 1. Shadows
  if (tier === "low") {
    renderer.shadowMap.enabled = false;
    sun.castShadow = false;
  } else if (tier === "med") {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  } else {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  if (groundPlane) {
    groundPlane.receiveShadow = (tier !== "low");
  }

  // 2. Pixel Ratio & Canvas Sizing
  renderer.setPixelRatio(getTargetPixelRatio(tier));
  resize();

  // 3. Static Props Visibility
  if (staticPropsGroup) {
    staticPropsGroup.visible = (tier !== "low");
  }

  // 4. Vehicles Density
  const targetCars = tier === "low" ? 20 : tier === "med" ? 40 : 80;
  if (carM && cabM) {
    carM.count = Math.min(targetCars, cars.length);
    cabM.count = Math.min(targetCars, cars.length);
    carM.castShadow = (tier === "high");
  }
  bikes.forEach((b, i) => {
    b.mesh.visible = tier === "high" ? true : tier === "med" ? (i < 4) : false;
  });
  heavyVehicles.forEach((h, i) => {
    h.mesh.visible = tier === "high" ? true : tier === "med" ? (i < 2) : false;
  });

  // 5. Materials & Shaders
  winMats.forEach((m) => {
    if (tier === "low") {
      m.bumpMap = null;
    }
  });

  // 6. Trigger Cell Matrix Rebuild with target LOD
  dirty = true;
  built.fill(-1);
}

function setQuality(mode, persist = true) {
  qualitySetting = mode;
  if (persist) {
    try {
      localStorage.setItem("gitskyline-quality", mode);
    } catch (_) {}
  }

  const targetTier = mode === "auto" ? detectHardwareTier() : mode;
  applyQualityTier(targetTier);
  updateQualityUI();

  const labels = {
    auto: `Auto (${targetTier.toUpperCase()} Mode)`,
    low: "Low Mode",
    med: "Medium Mode",
    high: "High Mode",
  };
  showToast(`Graphics Quality: ${labels[mode] || mode}`);
}
window.setQuality = setQuality;

function cycleQuality() {
  const modes = ["auto", "low", "med", "high"];
  const nextIdx = (modes.indexOf(qualitySetting) + 1) % modes.length;
  setQuality(modes[nextIdx]);
}
window.cycleQuality = cycleQuality;

function updateQualityUI() {
  document.querySelectorAll(".quality-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.quality === qualitySetting);
  });
}
window.updateQualityUI = updateQualityUI;

/* ==========================================================================
   RENDER LOOP WITH REAL-TIME ENGINE TELEMETRY & ADAPTIVE STABILIZATION
   ========================================================================== */
let last = performance.now();
let frameCount = 0, lastFpsTime = performance.now(), currentFps = 60;
let lowFpsCounter = 0;
let isRenderingPaused = false;
const ease = (f) => 1 - Math.pow(1 - f, 3);

// Background tab pause to save CPU & battery
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    isRenderingPaused = true;
  } else {
    if (isRenderingPaused) {
      isRenderingPaused = false;
      last = performance.now();
      lastFpsTime = performance.now();
      frameCount = 0;
      requestAnimationFrame(frame);
    }
  }
});

function frame(now) {
  if (isRenderingPaused) return;

  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // FPS Telemetry & Dynamic Stabilization
  frameCount++;
  if (now - lastFpsTime >= 500) {
    currentFps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    frameCount = 0;
    lastFpsTime = now;
    const fpsEl = $("#fpsVal");
    if (fpsEl) fpsEl.textContent = currentFps;

    // Auto-stabilize if framerate drops on low-end systems
    if (qualitySetting === "auto" && reveal >= W + 2) {
      if (currentFps < 28) {
        lowFpsCounter++;
        if (lowFpsCounter >= 3) {
          lowFpsCounter = 0;
          if (currentQuality === "high") {
            applyQualityTier("med");
            updateQualityUI();
            showToast("⚡ Auto-Adjust: Balanced Mode for smoother framerate");
          } else if (currentQuality === "med") {
            applyQualityTier("low");
            updateQualityUI();
            showToast("⚡ Auto-Adjust: Low Mode for smooth 60 FPS");
          }
        }
      } else if (currentFps >= 55) {
        lowFpsCounter = Math.max(0, lowFpsCounter - 1);
      }
    }
  }

  // Cell Rebuild
  if (dirty) {
    for (let i = 0; i < N; i++) {
      if (g[i] * 1000 + (real[i] || 0) !== built[i]) {
        buildCell(i);
        built[i] = g[i] * 1000 + (real[i] || 0);
      }
    }
    updateModelBranding(window.currentUser, window.currentYear);
    dirty = false;
  }

  // Wave growth reveal
  if (reveal < W + 2) reveal += dt * 11;

  if (cinematicTour) {
    tourProgress = (tourProgress + dt * 0.04) % 1.0;
    const xPos = -24 + tourProgress * 48;
    cam.position.set(xPos, 5.2, 8.5);
    cam.lookAt(xPos + 6, 3.8, 0);
    const camEl = $("#camVal");
    if (camEl) camEl.textContent = `TOUR ${Math.round(tourProgress * 100)}%`;
  } else {
    if (orbit && !drag) az += dt * 0.08;
    dist += (tDist - dist) * 0.08;

    cam.position.set(
      Math.sin(az) * Math.cos(el) * dist,
      Math.sin(el) * dist + 2,
      Math.cos(az) * Math.cos(el) * dist,
    );
    cam.lookAt(0, 1.5, 0);

    const camEl = $("#camVal");
    if (camEl) {
      const azDeg = Math.round(((az * 180) / Math.PI) % 360);
      const elDeg = Math.round((el * 180) / Math.PI);
      camEl.textContent = `AZ ${azDeg}° · EL ${elDeg}°`;
    }
  }

  const hMult = window.heightScale || 1.0;
  const currentFilt = typeof activeFilter !== "undefined" ? activeFilter : (window.activeFilter || "all");
  const currentFilterKey = `${hMult}_${currentFilt}_${reveal < W + 2 ? reveal.toFixed(1) : "done"}`;
  if (reveal < W + 2 || currentFilterKey !== lastFilterKey) {
    lastFilterKey = currentFilterKey;
    for (let i = 0; i < N; i++) {
      const inFilt = typeof isCellInFilter === "function" ? isCellInFilter(i) : true;
      const filterMult = (currentFilt && currentFilt !== "all" && !inFilt) ? 0.2 : 1.0;
      cellG[i].scale.y = Math.max(
        ease(Math.max(0, Math.min(1, reveal - Math.floor(i / D)))) * hMult * filterMult,
        0.0001,
      );
    }
  }

  // Rooftop Helicopter Rotors Animation (only when active)
  if (activeHelis.length > 0) {
    const rotorSpeed = dt * 26;
    for (let k = 0; k < activeHelis.length; k++) {
      const h = activeHelis[k];
      if (h.rotor) h.rotor.rotation.y += rotorSpeed;
      if (h.tail) h.tail.rotation.x += rotorSpeed * 1.5;
    }
  }

  stepCars(dt);
  if (currentQuality !== "low") {
    stepBikes(dt);
    stepHeavyTraffic(dt);
  }

  // Aviation Beacon Pulsing
  if (night) {
    const beaconPulse = Math.sin(now / 280) > 0.1 ? 3.5 : 0.3;
    beacon.emissiveIntensity = beaconPulse;
  } else {
    beacon.emissiveIntensity = 0.6;
  }

  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}

// Initial UI sync
updateQualityUI();
