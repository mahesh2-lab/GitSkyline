/* ==========================================================================
   GitSkyline — Highly Realistic 3D Procedural Voxel City Engine
   High-Fidelity PBR Materials, Realistic Textures, Traffic & Atmosphere
   ========================================================================== */

const cv = $("#gl");
const renderer = new THREE.WebGLRenderer({
  canvas: cv,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Photorealistic Tone Mapping & Color Encoding
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(44, 1, 0.1, 800);

// Lighting Rig
const hemi = new THREE.HemisphereLight(0xf0f6fc, 0x161b22, 0.7);
const sun = new THREE.DirectionalLight(0xfff6e5, 1.35);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 28;
sun.shadow.camera.bottom = -28;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 180;
sun.shadow.bias = -0.0003;
sun.shadow.radius = 2.2; // Soft realistic shadow contact penumbra

// Secondary Ambient Fill Light (prevents pitch black shadow sides)
const fillLight = new THREE.DirectionalLight(0x21262d, 0.4);
fillLight.position.set(30, 25, -40);

scene.add(hemi, sun, fillLight);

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
    t.anisotropy = 4;
  });

  return (texC[st] = { c: colorT, e: emissiveT, b: bumpT });
}

function facade(st, tint, fl, bays) {
  const k = st + tint + fl + bays;
  if (mt[k]) return mt[k];
  const T = tex(st),
    gl = st === "glass",
    m = new THREE.MeshStandardMaterial({
      color: tint,
      roughness: gl ? 0.15 : 0.65,
      metalness: gl ? 0.75 : 0.15,
      emissive: 0xffffff,
      emissiveIntensity: night ? 1.2 : 0.04,
      bumpScale: gl ? 0.04 : 0.06,
    });
  m.map = T.c.clone();
  m.emissiveMap = T.e.clone();
  m.bumpMap = T.b.clone();

  const rx = bays / TS[st][0];
  const ry = fl / TS[st][1];
  [m.map, m.emissiveMap, m.bumpMap].forEach((t) => {
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
  });
  winMats.push(m);
  return (mt[k] = m);
}

// Concrete Rooftop Material with fine gravel texture
const roofM = M("#5a6068", { roughness: 0.9, metalness: 0.1 });

// Mesh Builders with Shadow Configuration
function bx(p, w, h, d, x, y, z, m, sh = true) {
  const o = new THREE.Mesh(BOX, m);
  o.scale.set(w, h, d);
  o.position.set(x, y + h / 2, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  p.add(o);
  return o;
}

function cyl(p, rd, h, x, y, z, m, sh = true) {
  const o = new THREE.Mesh(CYL, m);
  o.scale.set(rd, h, rd);
  o.position.set(x, y + h / 2, z);
  o.castShadow = sh;
  o.receiveShadow = true;
  p.add(o);
  return o;
}

function bld(p, w, d, fl, x, y, z, st, tint) {
  const m = facade(
      st,
      tint,
      fl,
      Math.max(2, Math.round(w * (st === "res" ? 5 : 8))),
    ),
    o = new THREE.Mesh(BOX, [m, m, roofM, roofM, m, m]),
    h = fl * FH;
  o.scale.set(w, h, d);
  o.position.set(x, y + h / 2, z);
  o.castShadow = o.receiveShadow = true;
  p.add(o);

  // Parapet Wall / Cornice Trim on rooftop
  const trimH = 0.04;
  const trimM = M("#71767e", { roughness: 0.6 });
  bx(p, w + 0.02, trimH, d + 0.02, x, y + h, z, trimM, false);

  return y + h + trimH;
}

/* ==========================================================================
   HIGH-DETAIL PROCEDURAL PROPS: Trees, Rooftops, Helipads, Fountains
   ========================================================================== */
function tree(p, x, z, y, s, r) {
  // Natural tapered wooden trunk
  cyl(p, 0.03 * s, 0.22 * s, x, y, z, M("#4a3321", { roughness: 0.9 }));

  // Volumetric multi-sphere organic foliage canopy
  const foliageColor = pick(GRN, r);
  const foliageM = M(foliageColor, { roughness: 0.85, flatShading: true });

  const leafCluster1 = new THREE.Mesh(ICO, foliageM);
  leafCluster1.scale.set(0.18 * s, 0.18 * s, 0.18 * s);
  leafCluster1.position.set(x, y + 0.28 * s, z);
  leafCluster1.castShadow = true;
  p.add(leafCluster1);

  const leafCluster2 = new THREE.Mesh(ICO, foliageM);
  leafCluster2.scale.set(0.13 * s, 0.13 * s, 0.13 * s);
  leafCluster2.position.set(x + 0.04 * s, y + 0.35 * s, z - 0.03 * s);
  leafCluster2.castShadow = true;
  p.add(leafCluster2);
}

// Detailed Civilian Vehicle with Wheels, Windows & Chrome Trim
function pcar(p, x, z, y, rot, col) {
  const q = new THREE.Group();
  // Chassis
  bx(q, 0.32, 0.07, 0.16, 0, 0.02, 0, M(col, { roughness: 0.25, metalness: 0.7 }));
  // Cabin glass
  bx(q, 0.18, 0.065, 0.14, -0.01, 0.085, 0, M("#1a222f", { roughness: 0.1, metalness: 0.85 }));
  // Wheels (4 cylinders)
  const wheelM = M("#111111", { roughness: 0.9 });
  const hubM = M("#cccccc", { metalness: 0.9, roughness: 0.2 });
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
  // Dual-fan HVAC chiller unit
  const hvacM = M("#828892", { roughness: 0.5, metalness: 0.6 });
  const fanM = M("#2b3038", { roughness: 0.4 });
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
   ADVANCED 3D MODELS: Bicycles, Cyclists, Buses, Trucks, Helicopters, Ships
   ========================================================================== */

// Detailed 3D Bicycle & Rider Figure
function createBike({ hasRider = false, color = "#238636", riderCol = "#f0f6fc", helmetCol = "#39d353" } = {}) {
  const q = new THREE.Group();
  const tireM = M("#181a1d", { roughness: 0.9 });
  const metalM = M("#949ba6", { metalness: 0.85, roughness: 0.25 });
  const frameM = M(color, { roughness: 0.35, metalness: 0.6 });

  // Front & Rear Wheels (thin cylinders rotated horizontally)
  [
    [-0.08, 0.035],
    [0.08, 0.035],
  ].forEach(([wx, wy]) => {
    const wh = new THREE.Mesh(CYL, tireM);
    wh.scale.set(0.036, 0.008, 0.036);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, wy, 0);
    q.add(wh);

    // Spokes/Hub rim
    const hub = new THREE.Mesh(CYL, metalM);
    hub.scale.set(0.012, 0.009, 0.012);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, wy, 0);
    q.add(hub);
  });

  // Diamond Frame Structure
  bx(q, 0.01, 0.075, 0.01, -0.01, 0.035, 0, frameM); // Seat tube
  bx(q, 0.09, 0.01, 0.01, 0.035, 0.095, 0, frameM); // Top tube
  bx(q, 0.095, 0.01, 0.01, 0.032, 0.065, 0, frameM); // Down tube
  bx(q, 0.075, 0.008, 0.012, -0.045, 0.055, 0, frameM); // Rear stays
  bx(q, 0.01, 0.07, 0.012, 0.075, 0.055, 0, metalM); // Front fork

  // Saddle & Handlebars
  bx(q, 0.032, 0.01, 0.02, -0.018, 0.11, 0, M("#111111", { roughness: 0.8 }));
  bx(q, 0.008, 0.025, 0.008, 0.075, 0.105, 0, metalM); // Stem
  bx(q, 0.01, 0.008, 0.065, 0.075, 0.12, 0, metalM); // Handlebars
  bx(q, 0.012, 0.01, 0.012, 0.075, 0.12, -0.03, M("#111111"));
  bx(q, 0.012, 0.01, 0.012, 0.075, 0.12, 0.03, M("#111111"));

  // Front LED Headlight & Rear Red Reflector
  bx(q, 0.008, 0.01, 0.01, 0.082, 0.115, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 1.8 : 0.3 }));
  bx(q, 0.006, 0.008, 0.008, -0.028, 0.10, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 1.8 : 0.3 }));

  // Cyclist Figure
  if (hasRider) {
    const riderM = M(riderCol, { roughness: 0.8 });
    const riderGroup = new THREE.Group();
    // Torso (leaning forward into cycling posture)
    const torso = bx(riderGroup, 0.042, 0.065, 0.036, 0.015, 0.13, 0, riderM);
    torso.rotation.z = -0.18;

    // Head with Aerodynamic Helmet
    const head = new THREE.Mesh(ICO, M(helmetCol, { roughness: 0.5 }));
    head.scale.set(0.024, 0.024, 0.024);
    head.position.set(0.04, 0.185, 0);
    head.castShadow = true;
    riderGroup.add(head);

    // Arms reaching to handlebars
    bx(riderGroup, 0.05, 0.01, 0.038, 0.045, 0.13, 0, riderM);
    // Legs
    bx(riderGroup, 0.028, 0.06, 0.032, -0.005, 0.07, 0, M("#1e232a", { roughness: 0.9 }));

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
  b.rotation.z = 0.08; // Natural kickstand lean
  p.add(b);
  return b;
}

// Modern City Bike-Share Docking Terminal & Station
function bikeShareStation(p, x, z, y, count = 4, rot = 0) {
  const g = new THREE.Group();
  // Payment Kiosk / Solar Totem
  bx(g, 0.07, 0.22, 0.06, 0, 0, 0, M("#21262d", { metalness: 0.8, roughness: 0.3 }));
  // Glowing Primer Green interactive screen
  bx(g, 0.01, 0.06, 0.04, 0.036, 0.12, 0, M("#39d353", { emissive: "#238636", emissiveIntensity: night ? 1.5 : 0.3 }));
  // Angled solar top cap
  bx(g, 0.09, 0.008, 0.07, 0, 0.22, 0, M("#0d1117", { metalness: 0.9 }));

  // Steel docking rail
  const railLen = count * 0.16 + 0.04;
  bx(g, 0.1, 0.025, railLen, -0.01, 0, railLen / 2 + 0.04, M("#484f58", { metalness: 0.7 }));

  // Docked bicycles
  const bikeColors = ["#238636", "#39d353", "#d29922", "#2ea043", "#e8e8e8"];
  for (let k = 0; k < count; k++) {
    const dz = 0.08 + k * 0.16;
    bx(g, 0.03, 0.08, 0.03, -0.01, 0.025, dz, M("#30363d"));
    // ~75% occupied slots
    if ((k + 1) % 4 !== 0) {
      const b = createBike({ hasRider: false, color: bikeColors[k % bikeColors.length] });
      b.position.set(-0.06, 0, dz);
      b.rotation.y = 0;
      g.add(b);
    }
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
  for (let k = 0; k < count; k++) {
    const dz = k * 0.18;
    // Inverted U tube
    bx(g, 0.012, 0.12, 0.012, -0.04, 0, dz, rackM);
    bx(g, 0.012, 0.12, 0.012, 0.04, 0, dz, rackM);
    bx(g, 0.09, 0.012, 0.012, 0, 0.115, dz, rackM);
    // Commuter bike locked to first post
    if (k === 0) {
      const b = createBike({ hasRider: false, color: "#238636" });
      b.position.set(0, 0, dz + 0.02);
      b.rotation.y = 0;
      b.rotation.z = 0.06;
      g.add(b);
    }
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  p.add(g);
  return g;
}

// Modern Public Transit Commuter Bus
function createBusModel(col = "#1f883d") {
  const q = new THREE.Group();
  // Main chassis
  bx(q, 0.72, 0.15, 0.22, 0, 0.075, 0, M(col, { roughness: 0.35, metalness: 0.5 }));
  // White roof tier
  bx(q, 0.70, 0.035, 0.21, 0, 0.15, 0, M("#f6f8fa", { roughness: 0.4 }));
  // Wrap-around panoramic window glass band
  bx(q, 0.69, 0.075, 0.222, 0.01, 0.09, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }));
  // Illuminated route headsign
  bx(q, 0.01, 0.025, 0.14, 0.362, 0.15, 0, M("#ffd580", { emissive: "#ffd580", emissiveIntensity: night ? 2.5 : 0.4 }));
  // Roof AC pods
  bx(q, 0.16, 0.025, 0.14, -0.1, 0.175, 0, M("#d0d7de"));
  // 6 Wheels
  const wheelM = M("#111111", { roughness: 0.9 });
  [
    [0.22, -0.11], [0.22, 0.11],
    [-0.18, -0.11], [-0.18, 0.11],
    [-0.26, -0.11], [-0.26, 0.11],
  ].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(CYL, wheelM);
    wh.scale.set(0.042, 0.018, 0.042);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.042, wz);
    q.add(wh);
  });
  // Headlights & Taillights
  bx(q, 0.01, 0.022, 0.18, 0.362, 0.05, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 2.0 : 0.3 }));
  bx(q, 0.01, 0.022, 0.18, -0.362, 0.05, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.0 : 0.3 }));
  return q;
}

// Commercial Delivery Parcel Box Truck
function createTruckModel(col = "#e2e8f0") {
  const q = new THREE.Group();
  // Driver Cab
  bx(q, 0.20, 0.13, 0.19, 0.15, 0.065, 0, M("#21262d", { roughness: 0.35, metalness: 0.6 }));
  // Windshield & Side Windows
  bx(q, 0.06, 0.055, 0.17, 0.195, 0.095, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }));
  // Roof Wind Deflector Fairing
  bx(q, 0.12, 0.04, 0.17, 0.13, 0.135, 0, M("#30363d"));
  // Cargo Box
  bx(q, 0.34, 0.18, 0.21, -0.12, 0.09, 0, M(col, { roughness: 0.5, metalness: 0.2 }));
  // Primer Green Livery Stripe
  bx(q, 0.342, 0.02, 0.212, -0.12, 0.12, 0, M("#238636"));
  // Wheels
  const wheelM = M("#111111", { roughness: 0.9 });
  [
    [0.18, -0.10], [0.18, 0.10],
    [-0.14, -0.10], [-0.14, 0.10],
    [-0.22, -0.10], [-0.22, 0.10],
  ].forEach(([wx, wz]) => {
    const wh = new THREE.Mesh(CYL, wheelM);
    wh.scale.set(0.042, 0.018, 0.042);
    wh.rotation.z = Math.PI / 2;
    wh.position.set(wx, 0.042, wz);
    q.add(wh);
  });
  // Headlights & Taillights
  bx(q, 0.01, 0.02, 0.15, 0.252, 0.045, 0, M("#fff8db", { emissive: "#fff8db", emissiveIntensity: night ? 2.0 : 0.3 }));
  bx(q, 0.01, 0.02, 0.15, -0.292, 0.045, 0, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.0 : 0.3 }));
  return q;
}

// Executive Rooftop Helicopter with Spinning Rotors
function createHelicopter(color = "#161b22") {
  const q = new THREE.Group();
  const bodyM = M(color, { roughness: 0.25, metalness: 0.75 });
  const darkGlassM = M("#0d1117", { roughness: 0.1, metalness: 0.95 });
  const metalM = M("#cbd5e1", { metalness: 0.9, roughness: 0.15 });

  // Fuselage Main Cabin
  bx(q, 0.22, 0.08, 0.11, -0.01, 0.04, 0, bodyM);

  // Aerodynamic Cockpit Nose
  const nose = new THREE.Mesh(SPH, darkGlassM);
  nose.scale.set(0.075, 0.065, 0.054);
  nose.position.set(0.09, 0.045, 0);
  q.add(nose);

  // Twin Tubular Landing Skids
  [-0.055, 0.055].forEach((sz) => {
    const skid = new THREE.Mesh(CYL, metalM);
    skid.scale.set(0.007, 0.24, 0.007);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(-0.01, 0.007, sz);
    q.add(skid);

    [-0.06, 0.04].forEach((sx) => {
      bx(q, 0.006, 0.035, 0.006, sx, 0.007, sz, metalM);
    });
  });

  // Tail Boom & Stabilizers
  bx(q, 0.22, 0.022, 0.022, -0.21, 0.055, 0, bodyM);
  bx(q, 0.035, 0.07, 0.008, -0.31, 0.08, 0, bodyM); // Vertical tail fin
  bx(q, 0.03, 0.006, 0.08, -0.27, 0.06, 0, bodyM); // Horizontal stabilizer

  // Main Rotor System
  const rotorMast = new THREE.Group();
  rotorMast.position.set(0, 0.08, 0);
  cyl(rotorMast, 0.012, 0.035, 0, 0, 0, metalM);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 0.035, 0);
  cyl(mainRotor, 0.025, 0.008, 0, 0, 0, metalM);
  const bladeM = M("#21262d", { metalness: 0.8, roughness: 0.3 });
  [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((rot) => {
    const blade = new THREE.Group();
    blade.rotation.y = rot;
    bx(blade, 0.16, 0.003, 0.018, 0.08, 0, 0, bladeM);
    bx(blade, 0.018, 0.004, 0.018, 0.155, 0, 0, M("#f1c40f"));
    mainRotor.add(blade);
  });
  rotorMast.add(mainRotor);
  q.add(rotorMast);

  // Tail Rotor System
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-0.31, 0.11, 0.006);
  [0, Math.PI / 2].forEach((rot) => {
    const blade = new THREE.Group();
    blade.rotation.x = rot;
    bx(blade, 0.006, 0.045, 0.002, 0, 0, 0, M("#ffd580"));
    tailRotor.add(blade);
  });
  q.add(tailRotor);

  // Starboard & Port Navigation Lights
  bx(q, 0.008, 0.008, 0.008, 0.02, 0.05, 0.058, M("#2ea043", { emissive: "#2ea043", emissiveIntensity: night ? 2.5 : 0.5 }));
  bx(q, 0.008, 0.008, 0.008, 0.02, 0.05, -0.058, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 2.5 : 0.5 }));

  q.userData.mainRotor = mainRotor;
  q.userData.tailRotor = tailRotor;
  return q;
}

// Maritime Harbor Ships & Watercraft
function createShipModel(type = "cargo") {
  const q = new THREE.Group();
  if (type === "cargo") {
    // Red Keel & Dark Hull
    bx(q, 3.8, 0.14, 0.78, 0, 0.07, 0, M("#8a2b2b", { roughness: 0.8 }));
    bx(q, 4.0, 0.16, 0.82, 0, 0.21, 0, M("#1e232a", { roughness: 0.6 }));
    const bow = new THREE.Mesh(HIP, M("#1e232a", { roughness: 0.6 }));
    bow.scale.set(0.45, 0.3, 0.82);
    bow.rotation.y = Math.PI / 2;
    bow.position.set(2.0, 0.18, 0);
    q.add(bow);

    // Bridge Tower Superstructure at stern
    const bridgeX = -1.2;
    bx(q, 0.65, 0.35, 0.65, bridgeX, 0.36, 0, M("#f6f8fa", { roughness: 0.4 }));
    bx(q, 0.45, 0.08, 0.66, bridgeX + 0.05, 0.52, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }));
    cyl(q, 0.06, 0.18, bridgeX - 0.15, 0.58, 0, M("#238636"));
    cyl(q, 0.01, 0.22, bridgeX + 0.1, 0.62, 0, M("#d0d7de", { metalness: 0.9 }));

    // Cargo Container Stacks on deck
    const containerColors = ["#238636", "#c0392b", "#d29922", "#30363d", "#3fb950", "#f6f8fa"];
    for (let bay = 0; bay < 4; bay++) {
      const bxPos = 0.8 - bay * 0.55;
      [-0.18, 0.18].forEach((bzPos, row) => {
        const col1 = containerColors[(bay * 3 + row) % containerColors.length];
        const col2 = containerColors[(bay * 2 + row + 3) % containerColors.length];
        bx(q, 0.48, 0.11, 0.28, bxPos, 0.34, bzPos, M(col1, { roughness: 0.5 }));
        bx(q, 0.48, 0.11, 0.28, bxPos, 0.45, bzPos, M(col2, { roughness: 0.5 }));
      });
    }

    // Navigation Lights
    bx(q, 0.03, 0.03, 0.03, bridgeX + 0.2, 0.55, 0.34, M("#2ea043", { emissive: "#2ea043", emissiveIntensity: night ? 3.0 : 0.5 }));
    bx(q, 0.03, 0.03, 0.03, bridgeX + 0.2, 0.55, -0.34, M("#cf222e", { emissive: "#cf222e", emissiveIntensity: night ? 3.0 : 0.5 }));
  } else if (type === "tug") {
    // Harbor Tugboat
    bx(q, 1.4, 0.22, 0.58, 0, 0.11, 0, M("#1e232a", { roughness: 0.7 }));
    bx(q, 0.55, 0.22, 0.42, -0.1, 0.26, 0, M("#f6f8fa", { roughness: 0.4 }));
    bx(q, 0.42, 0.08, 0.43, -0.05, 0.38, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }));
    cyl(q, 0.045, 0.16, -0.22, 0.42, 0, M("#d29922"));
    cyl(q, 0.05, 0.5, 0.68, 0.18, 0, M("#111111", { roughness: 0.9 }));
  } else {
    // Modern Motor Yacht
    bx(q, 1.8, 0.18, 0.52, 0, 0.09, 0, M("#f6f8fa", { roughness: 0.2, metalness: 0.6 }));
    bx(q, 0.9, 0.14, 0.38, -0.1, 0.22, 0, M("#f6f8fa", { roughness: 0.2 }));
    bx(q, 0.65, 0.07, 0.39, 0.0, 0.24, 0, M("#161b22", { roughness: 0.1, metalness: 0.9 }));
    bx(q, 0.08, 0.16, 0.34, -0.32, 0.32, 0, M("#f6f8fa"));
  }
  return q;
}

// Transit Bus Stop Shelter with Bench & Digital Arrivals Screen
function busStopShelter(p, x, z, y, rot = 0) {
  const g = new THREE.Group();
  const steelM = M("#30363d", { metalness: 0.8, roughness: 0.3 });
  const glassM = M("#1a241e", { roughness: 0.1, metalness: 0.9 });
  bx(g, 0.24, 0.14, 0.01, 0, 0.07, -0.06, glassM);
  bx(g, 0.015, 0.16, 0.015, -0.11, 0.08, -0.06, steelM);
  bx(g, 0.015, 0.16, 0.015, 0.11, 0.08, -0.06, steelM);
  bx(g, 0.26, 0.01, 0.14, 0, 0.16, 0, glassM); // Glass roof
  bx(g, 0.18, 0.03, 0.04, 0, 0.035, -0.03, M("#6b492a", { roughness: 0.85 })); // Timber bench
  bx(g, 0.035, 0.14, 0.015, 0.13, 0.07, 0.02, M("#39d353", { emissive: "#238636", emissiveIntensity: night ? 1.5 : 0.3 }));

  g.position.set(x, y, z);
  g.rotation.y = rot;
  p.add(g);
  return g;
}

// Classic Fire Hydrant
function fireHydrant(p, x, z, y) {
  const g = new THREE.Group();
  const hydM = M("#cf222e", { roughness: 0.5, metalness: 0.4 });
  cyl(g, 0.02, 0.06, 0, 0.03, 0, hydM);
  cyl(g, 0.024, 0.015, 0, 0.06, 0, hydM);
  bx(g, 0.01, 0.01, 0.01, 0, 0.07, 0, M("#ffd580"));
  bx(g, 0.055, 0.014, 0.014, 0, 0.04, 0, hydM);
  g.position.set(x, y, z);
  p.add(g);
  return g;
}

// Rooftop Photovoltaic Solar Panel Array
function solarArray(p, x, y, z, w = 0.38, d = 0.22) {
  const g = new THREE.Group();
  const frameM = M("#484f58", { metalness: 0.8, roughness: 0.3 });
  const panelM = M("#132337", { metalness: 0.85, roughness: 0.15 });

  const panel = bx(g, w, 0.01, d, 0, 0.06, 0, panelM);
  panel.rotation.x = 0.35; // Angled to sunlight

  bx(g, 0.01, 0.08, 0.01, -w / 2 + 0.02, 0.04, -d / 2 + 0.02, frameM);
  bx(g, 0.01, 0.08, 0.01, w / 2 - 0.02, 0.04, -d / 2 + 0.02, frameM);
  bx(g, 0.01, 0.03, 0.01, -w / 2 + 0.02, 0.015, d / 2 - 0.02, frameM);
  bx(g, 0.01, 0.03, 0.01, w / 2 - 0.02, 0.015, d / 2 - 0.02, frameM);

  g.position.set(x, y, z);
  p.add(g);
  return g;
}

// Parabolic Satellite Radar Dish
function satelliteDish(p, x, y, z) {
  const g = new THREE.Group();
  const metalM = M("#cbd5e1", { metalness: 0.9, roughness: 0.2 });
  cyl(g, 0.012, 0.12, 0, 0.06, 0, metalM);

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
  cyl(g, 0.06, 0.05, 0, 0.025, 0, M("#474d56"));
  cyl(g, 0.008, 0.22, 0, 0.11, 0, M("#d0d7de"));
  const canopy = new THREE.Mesh(CONE, M("#238636", { roughness: 0.7 }));
  canopy.scale.set(0.16, 0.06, 0.16);
  canopy.position.set(0, 0.22, 0);
  g.add(canopy);

  [-0.09, 0.09].forEach((cx) => {
    bx(g, 0.04, 0.03, 0.04, cx, 0.015, 0, M("#6b492a"));
    bx(g, 0.04, 0.06, 0.008, cx, 0.045, 0.016, M("#6b492a"));
  });

  g.position.set(x, y, z);
  p.add(g);
  return g;
}

/* ==========================================================================
   PROCEDURAL LOT ARCHITECTURE COMPILER (Levels 0 to 4)
   ========================================================================== */
function buildCell(i) {
  const c = cellG[i];
  while (c.children.length) c.remove(c.children[0]);
  c.userData.heliRotor = null;
  c.userData.heliTail = null;
  const lv = g[i],
    r = rng(i * 131 + lv * 7 + 1),
    ex = real[i] ? Math.min(6, (real[i] / 6) | 0) : 0;
  let y = 0.1;

  // Level 0: Open Space, Parks, Fountains, Parking
  if (lv === 0) {
    const t = r();
    if (t < 0.55) {
      // Lush City Park
      bx(c, 0.94, 0.02, 0.94, 0, y, 0, M("#3d7838", { roughness: 0.9 }), false);
      // Winding gravel path
      bx(c, 0.16, 0.022, 0.88, 0.08, y, 0, M("#d4cebe", { roughness: 0.9 }), false);

      const n = 1 + ((r() * 3) | 0);
      for (let k = 0; k < n; k++)
        tree(c, (r() - 0.5) * 0.68, (r() - 0.5) * 0.68, y + 0.02, 0.85 + r() * 0.5, r);

      // Wooden park bench with backrest
      const benchM = M("#6b492a", { roughness: 0.85 });
      bx(c, 0.18, 0.03, 0.06, -0.15, y + 0.02, 0.28, benchM);
      bx(c, 0.18, 0.06, 0.015, -0.15, y + 0.05, 0.31, benchM);

      // Park Bike Rack with commuter bicycle & occasional path bike
      uBikeRack(c, 0.28, -0.22, y + 0.02, 2, 0.3);
      if (r() < 0.6)
        parkedBike(c, -0.28, 0.22, y + 0.02, 0.6, pick(["#238636", "#0969da", "#d29922"], r));
    } else if (t < 0.8) {
      // Grand Civic Fountain Plaza
      bx(c, 0.94, 0.02, 0.94, 0, y, 0, M("#ded8ca", { roughness: 0.6 }), false);
      // Outer stone fountain basin
      cyl(c, 0.26, 0.06, 0, y + 0.02, 0, M("#9aa0a6"));
      // Inner glowing water pool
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
      );
      // Central fountain jet column
      cyl(c, 0.02, 0.22, 0, y + 0.08, 0, M("#39d353", { emissive: "#39d353", emissiveIntensity: 0.8 }));
      // 4 corner ornamental plaza topiary trees
      [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].forEach((a) => tree(c, a[0] * 0.36, a[1] * 0.36, y + 0.02, 0.72, r));

      // Modern city bike-share docking terminal
      bikeShareStation(c, -0.32, 0.32, y + 0.02, 4, 0);
      // Outdoor cafe terrace patio with umbrella & seating
      cafePatio(c, 0.26, 0.26, y + 0.02);
    } else {
      // Asphalt Parking Lot
      bx(c, 0.94, 0.016, 0.94, 0, y, 0, M("#262930", { roughness: 0.9 }), false);
      // White stall stripes
      for (const z of [-0.25, 0.25])
        for (const x of [-0.3, 0, 0.3])
          bx(c, 0.012, 0.004, 0.3, x, y + 0.016, z, M("#e2e8f0"), false);
      // Parked vehicles
      pcar(c, -0.15, -0.25, y + 0.016, Math.PI / 2, pick(CARC, r));
      if (r() < 0.75)
        pcar(c, 0.15, 0.25, y + 0.016, Math.PI / 2, pick(CARC, r));

      // Inverted U bike parking rack
      uBikeRack(c, -0.36, 0.30, y + 0.016, 3, Math.PI / 2);
      if (r() < 0.35) {
        const pt = createTruckModel(pick(["#f6f8fa", "#e2e8f0"], r));
        pt.position.set(0.15, y + 0.016, -0.24);
        pt.rotation.y = Math.PI / 2;
        c.add(pt);
      } else if (r() < 0.65) {
        parkedBike(c, 0.34, -0.15, y + 0.016, -0.35, "#238636");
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
      rf.castShadow = true;
      c.add(rf);

      // Brick Chimney
      bx(c, 0.065, 0.2, 0.065, -0.1 + w * 0.22, top, hz - 0.05, M("#8d3d2f", { roughness: 0.85 }));
      // Front Entry Door
      bx(c, 0.08, 0.14, 0.014, -0.1 + w * 0.18, y, hz + d / 2, M(pick(["#8d3d2f", "#21262d", "#276749"], r)));
      // Walkway & Yard Tree
      bx(c, 0.16, 0.012, 0.42, 0.32, y, 0.1, M("#a0aec0"), false);
      tree(c, 0.32, -0.3, y, 0.9, r);

      // Commuter bicycle leaning near cottage walkway
      parkedBike(c, 0.24, 0.22, y, 0.45, pick(["#238636", "#0969da", "#cf222e", "#d97706"], r));
    } else {
      // Main Street Commercial Storefront
      const w = 0.82,
        d = 0.64,
        top = bld(c, w, d, 2 + ((r() * 2) | 0), 0, y, -0.05, "res", pick(RES, r)),
        ac = pick(["#c53030", "#238636", "#2f855a", "#c05621"], r);

      // Fabric Store Awning
      bx(c, w + 0.04, 0.035, 0.14, 0, y + 0.18, -0.05 + d / 2 + 0.06, M(ac, { roughness: 0.6 }));
      // Glowing Storefront Display Window
      bx(c, 0.48, 0.06, 0.012, 0, y + 0.32, -0.05 + d / 2 + 0.005, M("#ffe082", { emissive: "#ffe082", emissiveIntensity: night ? 1.4 : 0.2 }), false);
      roof(c, w, top, r, false);

      // Storefront Bike Rack & Outdoor Cafe Seating
      uBikeRack(c, -0.32, 0.36, y, 2, 0);
      if (r() < 0.5) cafePatio(c, 0.26, 0.36, y);
    }
  } else if (lv === 2) {
    // Level 2: Mid-Rise Apartment Block
    const fl = 5 + ((r() * 3) | 0),
      b = bld(c, 0.88, 0.88, 1, 0, y, 0, "glass", "#cfc2a0"),
      t = bld(c, 0.78, 0.78, fl - 1, 0, b, 0, "res", pick(RES, r));
    roof(c, 0.78, t, r, r() < 0.65);

    // Ground sidewalk bike rack
    uBikeRack(c, -0.36, 0.36, y, 3, 0);

    // Rooftop Solar Array or Communications Satellite Dish
    if (r() < 0.55) {
      solarArray(c, 0.14, t, -0.05, 0.44, 0.28);
    } else {
      satelliteDish(c, 0.18, t, 0.15);
    }
  } else if (lv === 3) {
    // Level 3: Corporate Office Tower
    const p = bld(c, 0.9, 0.9, 3, 0, y, 0, "tower", pick(TWR, r)),
      t = bld(c, 0.66, 0.66, 9 + ((r() * 5) | 0) + ex, 0, p, 0, "glass", pick(GLS, r));
    bx(c, 0.42, 0.12, 0.42, 0, t, 0, M("#64748b", { metalness: 0.5 }));
    roof(c, 0.52, t, r, false);

    // Communications Spire Mast, Rooftop Solar Panels & Radar Dish
    cyl(c, 0.014, 0.42, 0.1, t + 0.12, 0.1, M("#cbd5e1", { metalness: 0.8, roughness: 0.2 }));
    solarArray(c, -0.14, t + 0.12, 0.12, 0.36, 0.22);
    satelliteDish(c, 0.18, t + 0.12, -0.14);

    // Ground plaza bike share station
    if (r() < 0.6) bikeShareStation(c, 0.36, 0.38, y, 3, Math.PI / 2);
  } else {
    // Level 4: Megacity Supertall Skyscraper (4 Setback Tiers)
    let h = bld(c, 0.9, 0.9, 4, 0, y, 0, "tower", pick(TWR, r)); // Tier 1: Grand Lobby
    h = bld(c, 0.74, 0.74, 11 + ((r() * 6) | 0) + ex, 0, h, 0, "glass", pick(GLS, r)); // Tier 2: Lower Tower
    h = bld(c, 0.54, 0.54, 7 + ((r() * 4) | 0), 0, h, 0, "glass", pick(GLS, r)); // Tier 3: Upper Setback
    h = bld(c, 0.36, 0.36, 3, 0, h, 0, "tower", pick(TWR, r)); // Tier 4: Architectural Crown

    // Rooftop Helipad with Executive 3D Helicopter
    helipad(c, 0, h + 0.01, 0, 0.15);

    const heli = createHelicopter(pick(["#0969da", "#1f2328", "#238636", "#cf222e", "#8250df", "#f6f8fa"], r));
    heli.position.set(0, h + 0.02, 0);
    heli.rotation.y = r() * Math.PI * 2;
    c.add(heli);
    c.userData.heliRotor = heli.userData.mainRotor;
    c.userData.heliTail = heli.userData.tailRotor;

    // Skyscraper Antenna Mast & Red Flashing Aviation Beacon
    cyl(c, 0.014, 0.95, 0, h, 0, M("#cbd5e1", { metalness: 0.9, roughness: 0.1 }));
    const b = new THREE.Mesh(ICO, beacon);
    b.scale.setScalar(0.045);
    b.position.set(0, h + 0.95, 0);
    c.add(b);
  }
}

/* ==========================================================================
   ROADS, HIGHWAYS, PEDESTRIAN CROSSWALKS & AUTONOMOUS TRAFFIC
   ========================================================================== */
const cars = [],
  bikes = [],
  heavyVehicles = [],
  harborShips = [],
  D3 = new THREE.Object3D();
let carM, cabM, wheelM, lightP, waterPlane, hoverBox;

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

// Procedural Dynamic Ocean Water & Harbor Shipping Lanes
function buildWater(TW, TD) {
  const waterGeo = new THREE.PlaneGeometry(900, 900, 32, 32);
  const waterMat = new THREE.MeshStandardMaterial({
    color: "#080c10",
    roughness: 0.1,
    metalness: 0.85,
  });
  waterPlane = new THREE.Mesh(waterGeo, waterMat);
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.y = -0.46;
  waterPlane.receiveShadow = true;
  scene.add(waterPlane);

  // Spawn Harbor Ships & Watercraft in ocean channels around perimeter
  const shipConfigs = [
    // 2 Cargo Container Ships
    { type: "cargo", axis: "x", dir: 1, minPos: -52, maxPos: 52, fixedPos: 11.5, sp: 0.85, bobFreq: 0.0018, bobPhase: 0 },
    { type: "cargo", axis: "x", dir: -1, minPos: -52, maxPos: 52, fixedPos: -11.5, sp: 0.75, bobFreq: 0.0021, bobPhase: 2.1 },
    // 2 Harbor Tugboats
    { type: "tug", axis: "x", dir: 1, minPos: -38, maxPos: 38, fixedPos: 8.5, sp: 1.1, bobFreq: 0.0028, bobPhase: 1.2 },
    { type: "tug", axis: "z", dir: -1, minPos: -9, maxPos: 9, fixedPos: 49, sp: 0.9, bobFreq: 0.0026, bobPhase: 3.4 },
    // 2 Modern Luxury Yachts
    { type: "yacht", axis: "x", dir: -1, minPos: -42, maxPos: 42, fixedPos: -8.5, sp: 1.35, bobFreq: 0.0025, bobPhase: 4.5 },
    { type: "yacht", axis: "z", dir: 1, minPos: -9, maxPos: 9, fixedPos: -49, sp: 1.2, bobFreq: 0.0027, bobPhase: 5.2 },
  ];

  shipConfigs.forEach((cfg) => {
    const mesh = createShipModel(cfg.type);
    mesh.castShadow = true;
    scene.add(mesh);
    harborShips.push({
      ...cfg,
      mesh,
      pos: cfg.minPos + Math.random() * (cfg.maxPos - cfg.minPos),
      baseY: -0.44,
    });
  });
}

function buildStatic() {
  const TW = px(W - 1) + S + 5,
    TD = pz(D - 1) + S + 5;

  buildWater(TW, TD);

  // Foundation Bed Slab & Dark Asphalt Road Grid Layer
  bx(scene, TW, 0.5, TD, 0, -0.5, 0, M("#373e48", { roughness: 0.8 }), false);
  bx(scene, TW, 0.04, TD, 0, 0, 0, M("#1e232a", { roughness: 0.95 }), false); // Pavement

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
      bx(scene, xb - xa, 0.1, zb - za, xm, 0, (za + zb) / 2, M("#949ba6", { roughness: 0.8 }), false);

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

      // Sidewalk Street Furniture: Bus Shelters, Fire Hydrants & Bike Share
      if (c % 3 === 1) {
        busStopShelter(scene, xm, za + 0.16, 0.1, 0);
      }
      if (c % 4 === 0) {
        bikeShareStation(scene, xm + 0.45, zb - 0.16, 0.1, 4, Math.PI);
      }
      fireHydrant(scene, xa + 0.16, za + 0.16, 0.1);
      fireHydrant(scene, xb - 0.16, zb - 0.16, 0.1);
    }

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
  inst(CYL, M("#474d56", { metalness: 0.8, roughness: 0.3 }), poles, true);
  const hm = new THREE.MeshStandardMaterial({
    color: "#ffe082",
    emissive: "#ffb74d",
    emissiveIntensity: 3.2,
  });
  lampMats.push(hm);
  inst(ICO, hm, heads, false);

  // Street Trees (Trunk & Canopies)
  inst(CYL, M("#3b2617", { roughness: 0.9 }), tr.filter((_, i) => i % 2 === 0), true);
  inst(ICO, M("#2e7d32", { flatShading: true, roughness: 0.85 }), tr.filter((_, i) => i % 2 === 1), true);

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

  // 110 Autonomous Vehicles Simulation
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
  [carM, cabM].forEach((o) => {
    o.frustumCulled = false;
    scene.add(o);
  });
  carM.castShadow = true;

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

  // 28 Autonomous Commuter Cyclists in Dedicated Bike Lanes
  const bikeColors = ["#238636", "#39d353", "#2ea043", "#0969da", "#d29922", "#f6f8fa"];
  const riderColors = ["#f0f6fc", "#30363d", "#0969da", "#238636", "#e3b341", "#8b949e"];
  const helmetColors = ["#39d353", "#238636", "#58a6ff", "#f0883e", "#f6f8fa", "#1f2328"];

  for (let k = 0; k < 28; k++) {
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

  // 14 Autonomous Public Transit Buses & Delivery Box Trucks
  const busColors = ["#1f883d", "#0969da", "#238636", "#1f2328", "#2ea043"];
  const truckColors = ["#f6f8fa", "#e2e8f0", "#d0d7de", "#f0f6fc"];

  for (let k = 0; k < 14; k++) {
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
    mesh.castShadow = true;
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
}

function stepCars(dt) {
  const pa = lightP.geometry.attributes.position.array;
  cars.forEach((c, i) => {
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

    pa.set(
      [
        x + cx * 0.2, 0.1, z + sz * 0.2,
        x - cx * 0.2, 0.1, z - sz * 0.2,
      ],
      i * 6,
    );
  });
  carM.instanceMatrix.needsUpdate = cabM.instanceMatrix.needsUpdate = true;
  lightP.geometry.attributes.position.needsUpdate = true;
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

function stepShips(now, dt) {
  harborShips.forEach((s) => {
    s.pos += s.dir * s.sp * dt;
    if (s.dir > 0 && s.pos > s.maxPos) s.pos = s.minPos;
    else if (s.dir < 0 && s.pos < s.minPos) s.pos = s.maxPos;

    const x = s.axis === "x" ? s.pos : s.fixedPos;
    const z = s.axis === "z" ? s.pos : s.fixedPos;
    const rot = s.axis === "x" ? (s.dir > 0 ? 0 : Math.PI) : (s.dir > 0 ? -Math.PI / 2 : Math.PI / 2);

    // Realistic ocean wave buoyancy bobbing and gentle roll/pitch
    const bob = Math.sin(now * s.bobFreq + s.bobPhase) * 0.035;
    const roll = Math.cos(now * s.bobFreq * 0.8 + s.bobPhase) * 0.02;

    s.mesh.position.set(x, s.baseY + bob, z);
    s.mesh.rotation.y = rot;
    s.mesh.rotation.z = roll;
    s.mesh.rotation.x = Math.sin(now * s.bobFreq * 1.2 + s.bobPhase) * 0.012;
  });
}

/* ==========================================================================
   DYNAMIC ATMOSPHERE, LIGHTING & DAY/NIGHT CYCLES
   ========================================================================== */
function applyTime() {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const n = night;

  let skyCol;
  if (isLight) {
    skyCol = n ? 0x161b22 : 0xf6f8fa;
  } else {
    skyCol = n ? 0x010409 : 0x161b22;
  }

  scene.background = new THREE.Color(skyCol);
  scene.fog = new THREE.FogExp2(skyCol, n ? 0.009 : 0.0045);

  // Realistic Hemispheric Skylight
  if (isLight) {
    hemi.color.set(n ? 0x57606a : 0xffffff);
    hemi.groundColor.set(n ? 0x161b22 : 0xd0d7de);
    hemi.intensity = n ? 0.5 : 1.1;
  } else {
    hemi.color.set(n ? 0x223026 : 0xf0f6fc);
    hemi.groundColor.set(n ? 0x010409 : 0x0d1117);
    hemi.intensity = n ? 0.42 : 0.95;
  }

  // Directional Sunlight / Cool Moon
  sun.color.set(n ? 0xd0d7de : (isLight ? 0xfffcf5 : 0xfff3db));
  sun.intensity = n ? 0.45 : (isLight ? 1.45 : 1.35);
  sun.position.set(n ? -32 : 36, n ? 48 : 45, 26);

  // Fill Light for Natural Shadow Illumination
  fillLight.color.set(n ? 0x161b22 : (isLight ? 0xe1e4e8 : 0x30363d));
  fillLight.intensity = n ? 0.25 : 0.45;

  // Window Mats Emissive Control
  winMats.forEach((m) => (m.emissiveIntensity = n ? 1.25 : 0.05));
  lampMats.forEach((m) => (m.emissiveIntensity = n ? 3.2 : 0));
  glows.forEach((o) => (o.visible = n));

  const todBtn = $("#todBtn");
  if (todBtn) {
    const span = todBtn.querySelector("span");
    if (span) span.textContent = n ? "Daylight" : "Night Mode";
  }
}
buildStatic();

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

function takeSnapshot() {
  try {
    renderer.render(scene, cam);
    const dataUrl = cv.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `gitskyline-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast("3D Viewport snapshot downloaded");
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

/* 3D Printable STL Model Exporter */
function exportSTL(username = "github-user", year = "skyline") {
  const triangles = [];

  function addBox(x1, y1, z1, x2, y2, z2) {
    const p1 = [x1, y1, z1], p2 = [x2, y1, z1], p3 = [x2, y2, z1], p4 = [x1, y2, z1];
    const p5 = [x1, y1, z2], p6 = [x2, y1, z2], p7 = [x2, y2, z2], p8 = [x1, y2, z2];

    function tri(a, b, c) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nx = u[1] * v[2] - u[2] * v[1];
      const ny = u[2] * v[0] - u[0] * v[2];
      const nz = u[0] * v[1] - u[1] * v[0];
      const len = Math.hypot(nx, ny, nz) || 1;
      triangles.push({
        n: [nx / len, ny / len, nz / len],
        a, b, c,
      });
    }

    // 6 Faces (12 triangles)
    tri(p1, p3, p2); tri(p1, p4, p3);
    tri(p5, p6, p7); tri(p5, p7, p8);
    tri(p1, p8, p4); tri(p1, p5, p8);
    tri(p2, p3, p7); tri(p2, p7, p6);
    tri(p4, p8, p7); tri(p4, p7, p3);
    tri(p1, p2, p6); tri(p1, p6, p5);
  }

  // Ground baseplate slab
  const baseW = 53 * 1.6 + 4;
  const baseD = 7 * 1.6 + 4;
  addBox(-baseW / 2, 0, -baseD / 2, baseW / 2, 1.2, baseD / 2);

  // Buildings for each day
  for (let w = 0; w < W; w++) {
    for (let d = 0; d < D; d++) {
      const idx = w * D + d;
      const v = g[idx];
      if (v > 0) {
        const posX = X0 + px(w);
        const posZ = Z0 + pz(d);
        const bh = Math.max(1.5, v * 2.2 + (cnt(idx) ? Math.min(8, cnt(idx) * 0.35) : 0));
        addBox(posX - 0.6, 1.2, posZ - 0.6, posX + 0.6, 1.2 + bh, posZ + 0.6);
      }
    }
  }

  let stl = `solid github_skyline_${username}_${year}\n`;
  for (const t of triangles) {
    stl += `  facet normal ${t.n[0].toFixed(4)} ${t.n[1].toFixed(4)} ${t.n[2].toFixed(4)}\n`;
    stl += `    outer loop\n`;
    stl += `      vertex ${t.a[0].toFixed(3)} ${t.a[1].toFixed(3)} ${t.a[2].toFixed(3)}\n`;
    stl += `      vertex ${t.b[0].toFixed(3)} ${t.b[1].toFixed(3)} ${t.b[2].toFixed(3)}\n`;
    stl += `      vertex ${t.c[0].toFixed(3)} ${t.c[1].toFixed(3)} ${t.c[2].toFixed(3)}\n`;
    stl += `    endloop\n`;
    stl += `  endfacet\n`;
  }
  stl += `endsolid github_skyline_${username}_${year}\n`;

  const blob = new Blob([stl], { type: "text/plain" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `github-skyline-${username}-${year}.stl`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  showToast(`Exported 3D Model: github-skyline-${username}-${year}.stl`);
}
window.exportSTL = exportSTL;

async function exportSocialCard(username, year) {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const user = username || currentUser || "mahesh2-lab";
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
  ctx.fillText(`Generated with GitSkyline • gitskyline.dev`, pX + 24, pY + pH - 24);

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
   RENDER LOOP WITH REAL-TIME ENGINE TELEMETRY
   ========================================================================== */
let last = performance.now();
let frameCount = 0, lastFpsTime = performance.now(), currentFps = 60;
const ease = (f) => 1 - Math.pow(1 - f, 3);

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // FPS Telemetry
  frameCount++;
  if (now - lastFpsTime >= 500) {
    currentFps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    frameCount = 0;
    lastFpsTime = now;
    const fpsEl = $("#fpsVal");
    if (fpsEl) fpsEl.textContent = currentFps;
  }

  // Cell Rebuild
  if (dirty) {
    for (let i = 0; i < N; i++) {
      if (g[i] * 1000 + (real[i] || 0) !== built[i]) {
        buildCell(i);
        built[i] = g[i] * 1000 + (real[i] || 0);
      }
    }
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
  for (let i = 0; i < N; i++) {
    const inFilt = typeof isCellInFilter === "function" ? isCellInFilter(i) : true;
    const filterMult = (activeFilter && activeFilter !== "all" && !inFilt) ? 0.2 : 1.0;
    cellG[i].scale.y = Math.max(
      ease(Math.max(0, Math.min(1, reveal - Math.floor(i / D)))) * hMult * filterMult,
      0.0001,
    );
  }

  // Rooftop Helicopter Rotors Animation
  const rotorSpeed = dt * 26;
  for (let i = 0; i < N; i++) {
    const cg = cellG[i];
    if (cg) {
      if (cg.userData.heliRotor) cg.userData.heliRotor.rotation.y += rotorSpeed;
      if (cg.userData.heliTail) cg.userData.heliTail.rotation.x += rotorSpeed * 1.5;
    }
  }

  stepCars(dt);
  stepBikes(dt);
  stepHeavyTraffic(dt);
  stepShips(now, dt);

  // Aviation Beacon Pulsing
  const beaconPulse = Math.sin(now / 280) > 0.1 ? 3.5 : 0.3;
  beacon.emissiveIntensity = night ? beaconPulse : 0.6;

  renderer.render(scene, cam);
  requestAnimationFrame(frame);
}
