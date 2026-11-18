/* ==========================================================================
   GitSkyline — Animated SVG Export & Embed Engine (Advanced Studio)
   ========================================================================== */

function shade(h, f) {
  if (!h || !h.startsWith("#")) return h || "#000000";
  const n = parseInt(h.slice(1), 16);
  return (
    "#" +
    [16, 8, 0]
      .map((s) =>
        Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

function escapeSvg(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getSvgOptions() {
  const style = $("#svgStyle");
  const palette = $("#svgPal");
  const background = $("#svgBg");
  const animationSpeed = $("#svgSpeed");
  const header = $("#svgHeader");
  const radius = $("#svgRadius");
  const traffic = $("#svgTraffic");
  const stars = $("#svgStars");
  const shimmer = $("#svgShimmer");
  const st = style ? style.value : "city";
  const palKey = palette ? palette.value : "gh";
  const P = SP[palKey] || SP.gh;
  const bgOpt = background ? background.value : "dark";
  const speed = animationSpeed ? animationSpeed.value : "normal";
  const headerOpt = header ? header.value : "stats";
  const radiusOpt = radius ? radius.value : "6";
  const hasTraffic = traffic ? traffic.checked : true;
  const hasStars = stars ? stars.checked : true;
  const hasShimmer = shimmer ? shimmer.checked : true;
  return {
    st,
    palKey,
    P,
    bgOpt,
    speed,
    headerOpt,
    radiusOpt,
    hasTraffic,
    hasStars,
    hasShimmer,
  };
}

function generateSvgHeader(
  Wd,
  user,
  yr,
  total,
  active,
  peak,
  isLight,
  accentColor,
) {
  const textCol = isLight ? "#24292f" : "#f0f6fc";
  const mutedCol = isLight ? "#57606a" : "#8b949e";
  const pillBg = isLight ? "#f6f8fa" : "#161b22";
  const borderCol = isLight ? "#d0d7de" : "#30363d";
  const yrLabel = yr === "last" ? "Last 12 Months" : yr;

  // Accurately estimate stats text width to fit the rounded pill dynamically with balanced padding
  const statsPlain = `${total.toLocaleString()} Commits • ${active}d Active • Peak ${peak}`;
  let textEstW = 0;
  for (let i = 0; i < statsPlain.length; i++) {
    const ch = statsPlain[i];
    if (ch >= "0" && ch <= "9") textEstW += 6.8;
    else if (ch >= "A" && ch <= "Z") textEstW += 7.4;
    else if (ch === " " || ch === "•") textEstW += 4.5;
    else if ("il1I|:;,.'".includes(ch)) textEstW += 3.4;
    else if ("wmWM".includes(ch)) textEstW += 8.8;
    else textEstW += 6.0;
  }
  const pillW = Math.max(160, Math.round(textEstW + 24));

  return `
    <g class="ca-hdr" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
      <g transform="translate(18, 14)">
        <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8z" fill="${accentColor}" transform="scale(1.2) translate(0, 0)"/>
        <text x="28" y="14" fill="${textCol}" font-size="13" font-weight="700">@${escapeSvg(user)}</text>
        <text x="28" y="27" fill="${mutedCol}" font-size="11" font-weight="500">GitHub Contributions &bull; ${escapeSvg(yrLabel)}</text>
      </g>
      <g transform="translate(${Wd - 18}, 14)">
        <rect x="${-pillW}" y="0" width="${pillW}" height="26" rx="6" fill="${pillBg}" stroke="${borderCol}" stroke-width="1"/>
        <text x="${-pillW / 2}" y="17" text-anchor="middle" fill="${textCol}" font-size="11" font-weight="600">
          <tspan fill="${accentColor}">${total.toLocaleString()}</tspan> Commits &bull; <tspan fill="${accentColor}">${active}d</tspan> Active &bull; Peak <tspan fill="${accentColor}">${peak}</tspan>
        </text>
      </g>
      <line x1="18" y1="52" x2="${Wd - 18}" y2="52" stroke="${borderCol}" stroke-width="1"/>
    </g>
  `;
}

function svgOut() {
  const opts = getSvgOptions();
  let content;
  if (opts.st === "city") {
    content = cityStyle(opts);
  } else if (opts.st === "skyline") {
    content = skylineStyle(opts);
  } else if (opts.st === "wireframe") {
    content = wireframeStyle(opts);
  } else {
    content = pulseStyle(opts);
  }

  // Calculate statistics for header badge
  const grid = window.g || g;
  const realCounts = window.real || real;
  let totalCommits = 0,
    activeDays = 0,
    maxDay = 0;
  for (let i = 0; i < N; i++) {
    const c = realCounts[i] != null ? realCounts[i] : grid[i] ? grid[i] * 3 : 0;
    totalCommits += c;
    if (c > 0) activeDays++;
    if (c > maxDay) maxDay = c;
  }

  const user = currentUser || "octocat";
  const yr = currentYear || "2026";
  const isLight = opts.bgOpt === "light";
  const Wd = content.Wd;
  const Ht = content.Ht;

  let headerSvg = "";
  let offsetY = 0;
  let totalHt = Ht;

  if (opts.headerOpt === "stats") {
    offsetY = 56;
    totalHt = Ht + offsetY;
    headerSvg = generateSvgHeader(
      Wd,
      user,
      yr,
      totalCommits,
      activeDays,
      maxDay,
      isLight,
      opts.P[4] || opts.P[3],
    );
  }

  // Background and Border styling
  const bgFill =
    opts.bgOpt === "transparent"
      ? "none"
      : isLight
        ? "#ffffff"
        : opts.bgOpt === "midnight"
          ? "#090d16"
          : "#0d1117";
  const borderCol = isLight ? "#d0d7de" : "#30363d";
  const rx = opts.radiusOpt !== "none" ? opts.radiusOpt : "0";
  const stroke =
    opts.radiusOpt !== "none" ? `stroke="${borderCol}" stroke-width="1"` : "";

  // Animation timing configuration
  let animCss = "";
  if (opts.speed === "none") {
    animCss =
      ".ca-b,.ca-w,.ca-s,.ca-k,.ca-c,.ca-p,.ca-sk{animation:none !important}";
  } else if (opts.speed === "fast") {
    animCss =
      ".ca-b{animation-duration:.55s !important}.ca-w{animation-duration:2.5s !important}.ca-s{animation-duration:1.8s !important}.ca-c{animation-duration:calc(var(--dur) * .55) !important}.ca-p{animation-duration:.28s, 3.2s !important}.ca-sk{animation-duration:.5s !important}";
  } else if (opts.speed === "slow") {
    animCss =
      ".ca-b{animation-duration:1.75s !important}.ca-w{animation-duration:7.5s !important}.ca-s{animation-duration:5.2s !important}.ca-c{animation-duration:calc(var(--dur) * 1.75) !important}.ca-p{animation-duration:.85s, 9.5s !important}.ca-sk{animation-duration:1.6s !important}";
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${totalHt}" width="${Wd}" height="${totalHt}" role="img" aria-label="GitSkyline Contribution Profile">
<style>
${content.css || ""}
${animCss}
@media (prefers-reduced-motion:reduce){.ca-b,.ca-w,.ca-s,.ca-k,.ca-c,.ca-p,.ca-sk{animation:none !important}}
</style>
<defs>
${content.defs || ""}
</defs>
<rect width="100%" height="100%" fill="${bgFill}" rx="${rx}" ry="${rx}" ${stroke}/>
${headerSvg}
<g transform="translate(0, ${offsetY})">
${content.svg}
</g>
</svg>`;
}

/* ==========================================================================
   STYLE 1: 3D ISOMETRIC NIGHT CITY
   ========================================================================== */
function cityStyle(opts) {
  const P = opts.P;
  const k = 10,
    v = 13,
    c1 = 0.5,
    c2 = 0.6,
    HX = px(W - 1) / 2 + S / 2 + 4,
    HZ = pz(D - 1) / 2 + S / 2 + 4,
    pad = 10,
    ox = HX * k + HZ * c1 * k + pad,
    oy = HZ * c2 * k + 7.8 * v + pad,
    Wd = Math.round(2 * ox),
    Ht = Math.round(oy + HZ * c2 * k + 0.5 * v + pad);
  const pj = (X, Z, h) => [X * k - Z * c1 * k, Z * c2 * k - h * v],
    pt = (X, Z, h) => {
      const a = pj(X, Z, h);
      return [ox + a[0], oy + a[1]];
    },
    f = (a) => a.map((n) => +n.toFixed(1)).join(","),
    q = (a, b, c, p) => f((p || pt)(a, b, c));
  const box = (X, Z, sx, sz, y0, h, col, win, pp) => {
    const x0 = X - sx / 2,
      x1 = X + sx / 2,
      z0 = Z - sz / 2,
      z1 = Z + sz / 2,
      H = y0 + h,
      F = [
        q(x0, z1, H, pp),
        q(x1, z1, H, pp),
        q(x1, z1, y0, pp),
        q(x0, z1, y0, pp),
      ].join(" "),
      Rr = [
        q(x1, z0, H, pp),
        q(x1, z1, H, pp),
        q(x1, z1, y0, pp),
        q(x1, z0, y0, pp),
      ].join(" "),
      T = [
        q(x0, z0, H, pp),
        q(x1, z0, H, pp),
        q(x1, z1, H, pp),
        q(x0, z1, H, pp),
      ].join(" ");
    return (
      `<polygon points="${F}" fill="${shade(col, 0.72)}"/><polygon points="${Rr}" fill="${shade(col, 0.5)}"/>` +
      (win && opts.hasShimmer
        ? `<polygon class="ca-w" points="${F}" fill="url(#ca-pf${win})"/><polygon class="ca-w" points="${Rr}" fill="url(#ca-pr${win})"/>`
        : win
          ? `<polygon points="${F}" fill="url(#ca-pf${win})"/><polygon points="${Rr}" fill="url(#ca-pr${win})"/>`
          : "") +
      `<polygon points="${T}" fill="${shade(col, 1.1)}"/>`
    );
  };
  const flat = (X, Z, sx, sz, h, c) =>
    `<polygon points="${[q(X - sx / 2, Z - sz / 2, h), q(X + sx / 2, Z - sz / 2, h), q(X + sx / 2, Z + sz / 2, h), q(X - sx / 2, Z + sz / 2, h)].join(" ")}" fill="${c}"/>`;
  const hip = (X, Z, sx, sz, y0, h, c) => {
    const x0 = X - sx / 2,
      x1 = X + sx / 2,
      z0 = Z - sz / 2,
      z1 = Z + sz / 2,
      A = q(X, Z, y0 + h);
    return `<polygon points="${q(x0, z1, y0)} ${q(x1, z1, y0)} ${A}" fill="${shade(c, 0.85)}"/><polygon points="${q(x1, z0, y0)} ${q(x1, z1, y0)} ${A}" fill="${shade(c, 0.55)}"/>`;
  };
  const use = (id, X, Z, h) => {
      const a = pt(X, Z, h);
      return `<use href="#${id}" x="${+a[0].toFixed(1)}" y="${+a[1].toFixed(1)}"/>`;
    },
    tr = (X, Z, h) => use("ca-tr", X, Z, h);

  const lit = P[4] || "#aff5b4",
    dk = shade(P[1] || "#0e4429", 0.55),
    cc = ["#c0392b", "#e8e8e8", P[3] || "#238636", "#f1c40f"],
    rr = rng(77),
    ents = [];
  let defs = "";
  [
    [
      "f1",
      6,
      5.2,
      "",
      `<rect x=".8" y="1" width="1.9" height="2.2" fill="${lit}"/><rect x="3.4" y="1" width="1.9" height="2.2" fill="${dk}"/>`,
    ],
    [
      "f2",
      4.4,
      5.2,
      "",
      `<rect x=".6" y=".7" width="3.2" height="1.6" fill="${lit}"/><rect x=".6" y="3.2" width="3.2" height="1.6" fill="${dk}"/>`,
    ],
    [
      "r1",
      3,
      5.2,
      "skewY(-50.2)",
      `<rect x=".6" y="1" width="1.8" height="2.2" fill="${lit}"/>`,
    ],
    [
      "r2",
      2.4,
      5.2,
      "skewY(-50.2)",
      `<rect x=".5" y=".7" width="1.4" height="1.6" fill="${lit}"/><rect x=".5" y="3.2" width="1.4" height="1.6" fill="${dk}"/>`,
    ],
  ].forEach(
    ([id, w, h, t, c]) =>
      (defs += `<pattern id="ca-p${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"${t ? ` patternTransform="${t}"` : ""}>${c}</pattern>`),
  );
  defs +=
    '<g id="ca-tr"><rect x="-.5" y="-3.5" width="1" height="3.5" fill="#5b3f2a"/><circle cy="-6" r="3" fill="#3d9446"/><circle cx="1.2" cy="-5" r="2" fill="#58a64a"/></g><g id="ca-lp"><line y2="-7" stroke="#5b5f66" stroke-width=".7"/><circle cy="-7.4" r="1" fill="#ffcf80"/><circle cy="-7.4" r="4" fill="#ffb85a" opacity=".2"/></g>';
  cc.forEach((c, i) =>
    ["x", "z"].forEach((a) => {
      const X = a == "x",
        sx = X ? 0.5 : 0.24,
        sz = X ? 0.24 : 0.5;
      defs += `<g id="ca-c${i}${a}">${box(0, 0, sx, sz, 0.04, 0.1, c, 0, pj)}${box(0, 0, sx * 0.5, sz * 0.5, 0.14, 0.06, "#1b2230", 0, pj)}</g>`;
    }),
  );
  /* world */
  const PX = px(W - 1) + S + 5,
    PZ = pz(D - 1) + S + 5;
  let under =
    '<polygon points="' +
    [
      q(-HX, -HZ, -0.45),
      q(HX, -HZ, -0.45),
      q(HX, HZ, -0.45),
      q(-HX, HZ, -0.45),
    ].join(" ") +
    '" fill="#090d12"/>';
  for (let j = 0; j < 14; j++) {
    const X = (rr() - 0.5) * 2 * (HX - 4),
      Z = HZ - 2 + rr() * 1.2;
    under += `<line class="ca-s" style="--i:${j % 9}" x1="${q(X, Z, -0.44).split(",")[0]}" y1="${q(X, Z, -0.44).split(",")[1]}" x2="${q(X + 1.4, Z, -0.44).split(",")[0]}" y2="${q(X + 1.4, Z, -0.44).split(",")[1]}" stroke="#21262d" stroke-width=".7"/>`;
  }
  under +=
    box(0, 0, PX, PZ, -0.5, 0.5, "#4d5057", 0) +
    flat(0, 0, PX, PZ, 0, "#2b2e34");
  const vR = [],
    hR = [
      Z0 - S / 2 - 1.25,
      Z0 + pz(2) + S / 2 + R / 2,
      Z0 + pz(D - 1) + S / 2 + 1.25,
    ];
  for (let c = 0; c < 13; c++) vR.push(X0 + px(c * BW + 3) + S / 2 + R / 2);
  vR.unshift(X0 - S / 2 - 1.25);
  vR.push(X0 + px(W - 1) + S / 2 + 1.25);
  const rx0 = vR[0],
    rx1 = vR[vR.length - 1],
    rz0 = hR[0],
    rz1 = hR[2];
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
      under += box(xm, (za + zb) / 2, xb - xa, zb - za, 0, 0.1, "#a2a5ab", 0);
      [
        [xa + 0.1, za + 0.1],
        [xb - 0.1, za + 0.1],
        [xa + 0.1, zb - 0.1],
        [xb - 0.1, zb - 0.1],
        [xm, za + 0.1],
        [xm, zb - 0.1],
      ].forEach((p) =>
        ents.push([p[1] + 0.05, p[0], use("ca-lp", p[0], p[1], 0.1)]),
      );
      [0.25, 0.75].forEach((fr) =>
        [za + 0.06, zb - 0.06].forEach((z) =>
          ents.push([
            z + 0.05,
            xa + (xb - xa) * fr,
            tr(xa + (xb - xa) * fr, z, 0.1),
          ]),
        ),
      );
    }
  const ln = (a, b) =>
    `<line x1="${a.split(",")[0]}" y1="${a.split(",")[1]}" x2="${b.split(",")[0]}" y2="${b.split(",")[1]}" stroke="#e9e2b0" stroke-width=".7" stroke-dasharray="2.5 3.5" opacity=".8"/>`;
  vR.forEach((x) => (under += ln(q(x, rz0, 0.04), q(x, rz1, 0.04))));
  hR.forEach((z) => (under += ln(q(rx0, z, 0.04), q(rx1, z, 0.04))));

  // Animated Traffic
  if (opts.hasTraffic) {
    for (let n = 0; n < 40; n++) {
      const vt = n % 3 == 0,
        sg = rr() < 0.5 ? 1 : -1,
        rd = pick(vt ? vR : hR, rr),
        a = vt ? rz0 - 0.5 : rx0 - 0.5,
        b = vt ? rz1 + 0.5 : rx1 + 0.5,
        L = b - a,
        ci = Math.floor(rr() * 4),
        o = sg * 0.3,
        X = vt ? rd + o : sg > 0 ? a : b,
        Z = vt ? (sg > 0 ? a : b) : rd + o,
        vec = vt ? pj(0, L * sg, 0) : pj(L * sg, 0, 0),
        dur = L / (vt ? 1.6 : 4 + rr() * 2),
        lf = pj(vt ? 0 : 0.25 * sg, vt ? 0.25 * sg : 0, 0.1),
        lr = pj(vt ? 0 : -0.25 * sg, vt ? -0.25 * sg : 0, 0.1);
      under += `<g transform="translate(${q(X, Z, 0.04)})"><g class="ca-c" style="--dur:${dur.toFixed(1)}s;--dx:${+vec[0].toFixed(1)}px;--dy:${+vec[1].toFixed(1)}px;animation-duration:${dur.toFixed(1)}s;animation-delay:-${(rr() * dur).toFixed(1)}s"><use href="#ca-c${ci}${vt ? "z" : "x"}"/><circle cx="${+lf[0].toFixed(1)}" cy="${+lf[1].toFixed(1)}" r="2.8" fill="#ffe9b0" opacity=".25"/><circle cx="${+lf[0].toFixed(1)}" cy="${+lf[1].toFixed(1)}" r="1" fill="#ffe9b0"/><circle cx="${+lr[0].toFixed(1)}" cy="${+lr[1].toFixed(1)}" r=".8" fill="#ff2a2a"/></g></g>`;
    }
  }

  /* buildings */
  const grid = window.g || g;
  const realCounts = window.real || real;
  for (let i = 0; i < N; i++) {
    const w = Math.floor(i / D),
      d = i % D,
      X = X0 + px(w),
      Z = Z0 + pz(d),
      l = grid[i],
      r = rng(i * 131 + l * 7 + 1),
      ex = realCounts[i] ? Math.min(6, (realCounts[i] / 6) | 0) : 0,
      u = 0.1,
      wc = (c) => (l ? P[l] : c);
    let t = r(),
      e = "";
    if (!l) {
      if (t < 0.55) {
        e = flat(X, Z, 0.94, 0.94, u, P[0] || "#0e4429");
        for (let j = 1 + ((r() * 3) | 0); j > 0; j--)
          e += tr(X + (r() - 0.5) * 0.7, Z + (r() - 0.5) * 0.7, u);
      } else if (t < 0.8) {
        e =
          flat(X, Z, 0.94, 0.94, u, "#21262d") +
          box(X, Z, 0.44, 0.44, u, 0.04, "#30363d", 0) +
          flat(X, Z, 0.36, 0.36, u + 0.04, P[1] || "#238636") +
          tr(X - 0.36, Z - 0.36, u) +
          tr(X + 0.36, Z - 0.36, u);
      } else
        e =
          flat(X, Z, 0.94, 0.94, u, "#34373d") +
          box(X - 0.15, Z - 0.2, 0.3, 0.16, u, 0.08, pick(CARC, r), 0) +
          (r() < 0.7
            ? box(X + 0.15, Z + 0.2, 0.3, 0.16, u, 0.08, pick(CARC, r), 0)
            : "");
      ents.push([Z, X, e]);
      continue;
    }
    const t0 = u + 0.02;
    if (l == 1) {
      e = flat(X, Z, 0.94, 0.94, u, P[1] || "#0e4429");
      if (t < 0.65) {
        const bw = 0.46 + r() * 0.14,
          bd = 0.4 + r() * 0.1,
          bx = X - 0.1,
          bz = Z - 0.08;
        e +=
          tr(X + 0.32, Z - 0.3, t0) +
          box(bx, bz, bw, bd, t0, 0.4, wc(pick(RES, r)), 1) +
          hip(
            bx,
            bz,
            bw * 1.12,
            bd * 1.12,
            t0 + 0.4,
            0.2,
            P[2] || pick(ROOFS, r),
          ) +
          box(
            bx + bw * 0.22,
            bz - 0.05,
            0.06,
            0.06,
            t0 + 0.5,
            0.16,
            "#7a4a3a",
            0,
          );
      } else {
        const fl = 2 + ((r() * 2) | 0),
          sh = fl * FH;
        e +=
          box(X, Z - 0.05, 0.8, 0.62, t0, sh, wc(pick(RES, r)), 1) +
          box(
            X,
            Z + 0.31,
            0.84,
            0.14,
            t0 + 0.17,
            0.03,
            pick([P[2], P[3], "#d68910"], r),
            0,
          ) +
          box(X, Z + 0.31, 0.4, 0.02, t0 + 0.3, 0.06, lit, 0) +
          box(X - 0.15, Z - 0.1, 0.14, 0.1, t0 + sh, 0.06, "#8a9099", 0);
      }
    } else if (l == 2) {
      e = flat(X, Z, 0.94, 0.94, u, "#8b8f96");
      const fl = 5 + ((r() * 3) | 0),
        t1 = t0 + 0.2,
        t2 = t1 + (fl - 1) * FH;
      e +=
        box(X, Z, 0.88, 0.88, t0, 0.2, wc("#d9c7a0"), 2) +
        box(X, Z, 0.76, 0.76, t1, (fl - 1) * FH, wc(pick(RES, r)), 1) +
        box(X, Z, 0.8, 0.8, t2, 0.03, "#b9bcc2", 0) +
        box(X - 0.15, Z + 0.1, 0.12, 0.1, t2 + 0.03, 0.06, "#8a9099", 0);
      if (r() < 0.55)
        e +=
          box(X + 0.15, Z - 0.1, 0.04, 0.04, t2 + 0.03, 0.1, "#4a3a2a", 0) +
          box(X + 0.15, Z - 0.1, 0.14, 0.14, t2 + 0.13, 0.14, "#7a5236", 0) +
          hip(X + 0.15, Z - 0.1, 0.18, 0.18, t2 + 0.27, 0.07, "#4a3a2a");
    } else if (l == 3) {
      e = flat(X, Z, 0.94, 0.94, u, "#8b8f96");
      const p = t0 + 0.6,
        tp = p + (9 + ((r() * 5) | 0) + ex) * FH,
        a = pt(X + 0.1, Z, tp + 0.1),
        b = pt(X + 0.1, Z, tp + 0.45);
      e +=
        box(X, Z, 0.9, 0.9, t0, 0.6, wc(pick(TWR, r)), 2) +
        box(X, Z, 0.64, 0.64, p, tp - p, wc(pick(GLS, r)), 2) +
        box(X, Z, 0.4, 0.4, tp, 0.1, "#7b818b", 0) +
        `<line x1="${f(a).split(",")[0]}" y1="${f(a).split(",")[1]}" x2="${f(b).split(",")[0]}" y2="${f(b).split(",")[1]}" stroke="#c8ccd2" stroke-width=".6"/>`;
    } else {
      e = flat(X, Z, 0.94, 0.94, u, "#8b8f96");
      let y = t0;
      for (const [z, fl, c] of [
        [0.88, 4, TWR],
        [0.7, 10 + ((r() * 6) | 0) + ex, GLS],
        [0.52, 6 + ((r() * 4) | 0), GLS],
        [0.32, 3, TWR],
      ]) {
        e += box(X, Z, z, z, y, fl * FH, wc(pick(c, r)), 2);
        y += fl * FH;
      }
      const a = pt(X, Z, y),
        b = pt(X, Z, y + 0.9);
      e += `<line x1="${+a[0].toFixed(1)}" y1="${+a[1].toFixed(1)}" x2="${+b[0].toFixed(1)}" y2="${+b[1].toFixed(1)}" stroke="#d0d4da" stroke-width=".6"/><circle cx="${+b[0].toFixed(1)}" cy="${+(b[1] - 1).toFixed(1)}" r="3" fill="#ff3030" opacity=".25" class="ca-k"/><circle class="ca-k" cx="${+b[0].toFixed(1)}" cy="${+(b[1] - 1).toFixed(1)}" r="1.2" fill="#ff3030"/>`;
    }
    ents.push([Z, X, `<g class="ca-b" style="--i:${w}">${e}</g>`]);
  }
  ents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  let sky = "";
  if (opts.hasStars) {
    for (let j = 0; j < 46; j++)
      sky += `<circle class="ca-s" style="--i:${j % 9}" cx="${Math.round(rr() * Wd)}" cy="${Math.round(4 + rr() * oy * 0.5)}" r="${(0.5 + rr() * 0.7).toFixed(1)}" fill="#f0f6fc"/>`;
    sky += `<circle cx="${Wd - 70}" cy="40" r="24" fill="#f4f1de" opacity=".1"/><circle cx="${Wd - 70}" cy="40" r="9" fill="#f4f1de" opacity=".9"/>`;
  }

  const css =
    ".ca-b{transform-box:fill-box;transform-origin:50% 100%;animation:ca-r 1s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*40ms)}.ca-w{animation:ca-f 4.5s ease-in-out infinite;animation-delay:calc(var(--i)*.3s)}.ca-s{animation:ca-f 3.2s ease-in-out infinite;animation-delay:calc(var(--i)*.45s)}.ca-k{animation:ca-k 1.3s steps(1) infinite}.ca-c{animation:ca-m linear infinite}@keyframes ca-r{from{transform:scaleY(0);opacity:0}}@keyframes ca-f{50%{opacity:.45}}@keyframes ca-k{50%{opacity:.1}}@keyframes ca-m{to{transform:translate(var(--dx),var(--dy))}}";

  return {
    Wd,
    Ht,
    defs,
    css,
    svg: `${sky}${under}${ents.map((x) => x[2]).join("")}`,
  };
}

/* ==========================================================================
   STYLE 2: 2D PULSE MATRIX (HEATMAP)
   ========================================================================== */
function pulseStyle(opts) {
  const P = opts.P;
  const p = 14;
  const ox = 42;
  const oy = 26;
  const Wd = W * p + ox + 18;
  const Ht = D * p + oy + 24;

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  let labelsSvg = `<g font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="9" fill="${opts.bgOpt === "light" ? "#57606a" : "#8b949e"}">`;

  // Month headers
  for (let m = 0; m < 12; m++) {
    const colIdx = Math.floor(m * (W / 12));
    labelsSvg += `<text x="${ox + colIdx * p}" y="${oy - 8}">${months[m]}</text>`;
  }
  // Day headers
  labelsSvg += `<text x="14" y="${oy + 1 * p + 8}">Mon</text>`;
  labelsSvg += `<text x="14" y="${oy + 3 * p + 8}">Wed</text>`;
  labelsSvg += `<text x="14" y="${oy + 5 * p + 8}">Fri</text>`;
  labelsSvg += `</g>`;

  let cells = "";
  const grid = window.g || g;
  for (let w = 0; w < W; w++) {
    for (let d = 0; d < D; d++) {
      const idx = w * D + d;
      const lvl = grid[idx] || 0;
      const col = P[lvl] || P[0];
      cells += `<rect class="ca-p" style="--i:${w + d}" x="${ox + w * p}" y="${oy + d * p}" width="11" height="11" rx="2" fill="${col}"/>`;
    }
  }

  const css =
    ".ca-p{transform-box:fill-box;transform-origin:center;animation:ca-o .5s ease-out both,ca-w 6s ease-in-out infinite;animation-delay:calc(var(--i)*25ms),calc(1.5s + var(--i)*60ms)}@keyframes ca-o{from{transform:scale(0)}}@keyframes ca-w{0%,15%,100%{opacity:1}7%{opacity:.35}}";

  return {
    Wd,
    Ht,
    defs: "",
    css,
    svg: `${labelsSvg}${cells}`,
  };
}

/* ==========================================================================
   STYLE 3: SKYSCRAPER SKYLINE (2D ARCHITECTURAL SILHOUETTE)
   ========================================================================== */
function skylineStyle(opts) {
  const P = opts.P;
  const Wd = 850;
  const Ht = 230;
  const yBase = 188;
  const colW = 11;
  const step = 15;
  const ox = 26;

  let towers = "";
  let reflections = "";
  const lit = P[4] || "#39d353";

  const grid = window.g || g;
  const realCounts = window.real || real;
  for (let w = 0; w < W; w++) {
    let weekCommits = 0,
      weekMaxLvl = 0;
    for (let d = 0; d < D; d++) {
      const idx = w * D + d;
      const c =
        realCounts[idx] != null
          ? realCounts[idx]
          : grid[idx]
            ? grid[idx] * 2
            : 0;
      weekCommits += c;
      if (grid[idx] > weekMaxLvl) weekMaxLvl = grid[idx];
    }

    const h = Math.max(
      14,
      Math.min(145, Math.round(weekCommits * 3.6 + weekMaxLvl * 16)),
    );
    const x = ox + w * step;
    const y = yBase - h;
    const towerCol = shade(
      P[Math.min(4, Math.max(1, weekMaxLvl))] || P[2],
      0.82,
    );

    let windows = "";
    if (h > 24) {
      const rows = Math.min(14, Math.floor((h - 10) / 9));
      for (let r = 0; r < rows; r++) {
        if ((w + r) % 2 === 0) {
          windows += `<rect x="${x + 2.5}" y="${y + 6 + r * 9}" width="2.2" height="4" fill="${lit}" opacity="${0.6 + (r % 3) * 0.15}"/>`;
          windows += `<rect x="${x + 6.3}" y="${y + 6 + r * 9}" width="2.2" height="4" fill="${lit}" opacity="${0.45 + (w % 3) * 0.2}"/>`;
        }
      }
    }

    let spire = "";
    if (weekCommits > 12) {
      spire = `<line x1="${x + colW / 2}" y1="${y}" x2="${x + colW / 2}" y2="${y - 14}" stroke="#cbd5e1" stroke-width="0.8"/><circle cx="${x + colW / 2}" cy="${y - 15}" r="1.5" fill="#ff3030" class="ca-k"/>`;
    }

    towers += `<g class="ca-sk" style="--i:${w};transform-box:fill-box;transform-origin:center bottom;"><rect x="${x}" y="${y}" width="${colW}" height="${h}" rx="2" fill="${towerCol}"/><rect x="${x}" y="${y}" width="${colW}" height="3" fill="${P[3] || "#238636"}" opacity=".8"/>${windows}${spire}</g>`;

    // Subtle water reflection
    reflections += `<rect x="${x}" y="${yBase + 2}" width="${colW}" height="${Math.min(32, h * 0.35)}" fill="${towerCol}" opacity=".15" transform="scale(1, -1) translate(0, ${-(yBase * 2 + 4)})"/>`;
  }

  let stars = "";
  if (opts.hasStars) {
    const rr = rng(99);
    for (let j = 0; j < 36; j++) {
      stars += `<circle class="ca-s" style="--i:${j % 8}" cx="${Math.round(rr() * Wd)}" cy="${Math.round(8 + rr() * 85)}" r="${(0.5 + rr() * 0.6).toFixed(1)}" fill="#f0f6fc"/>`;
    }
    stars += `<circle cx="${Wd - 65}" cy="35" r="18" fill="#f4f1de" opacity=".08"/><circle cx="${Wd - 65}" cy="35" r="7" fill="#f4f1de" opacity=".85"/>`;
  }

  const baseline = `<line x1="16" y1="${yBase}" x2="${Wd - 16}" y2="${yBase}" stroke="${P[2] || "#30363d"}" stroke-width="1.5" opacity=".7"/>`;

  const css =
    ".ca-sk{animation:ca-sk-r 1s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*18ms)}.ca-s{animation:ca-f 3.2s ease-in-out infinite;animation-delay:calc(var(--i)*.45s)}.ca-k{animation:ca-k 1.3s steps(1) infinite}@keyframes ca-sk-r{from{transform:scaleY(0);opacity:0}}@keyframes ca-f{50%{opacity:.45}}@keyframes ca-k{50%{opacity:.1}}";

  return {
    Wd,
    Ht,
    defs: "",
    css,
    svg: `${stars}${towers}${baseline}${reflections}`,
  };
}

/* ==========================================================================
   STYLE 4: CYBER WIREFRAME (NEON HOLOGRAPHIC GRID)
   ========================================================================== */
function wireframeStyle(opts) {
  const P = opts.P;
  const k = 10,
    v = 13,
    c1 = 0.5,
    c2 = 0.6,
    HX = px(W - 1) / 2 + S / 2 + 4,
    HZ = pz(D - 1) / 2 + S / 2 + 4,
    pad = 10,
    ox = HX * k + HZ * c1 * k + pad,
    oy = HZ * c2 * k + 7.8 * v + pad,
    Wd = Math.round(2 * ox),
    Ht = Math.round(oy + HZ * c2 * k + 0.5 * v + pad);

  const pj = (X, Z, h) => [X * k - Z * c1 * k, Z * c2 * k - h * v],
    pt = (X, Z, h) => {
      const a = pj(X, Z, h);
      return [ox + a[0], oy + a[1]];
    },
    f = (a) => a.map((n) => +n.toFixed(1)).join(","),
    q = (a, b, c) => f(pt(a, b, c));

  const wireBox = (X, Z, sx, sz, y0, h, strokeCol, fillCol) => {
    const x0 = X - sx / 2,
      x1 = X + sx / 2,
      z0 = Z - sz / 2,
      z1 = Z + sz / 2,
      H = y0 + h,
      F = [q(x0, z1, H), q(x1, z1, H), q(x1, z1, y0), q(x0, z1, y0)].join(" "),
      Rr = [q(x1, z0, H), q(x1, z1, H), q(x1, z1, y0), q(x1, z0, y0)].join(" "),
      T = [q(x0, z0, H), q(x1, z0, H), q(x1, z1, H), q(x0, z1, H)].join(" ");
    return `<polygon points="${F}" fill="${fillCol}" fill-opacity="0.3" stroke="${strokeCol}" stroke-width="0.8"/><polygon points="${Rr}" fill="${fillCol}" fill-opacity="0.2" stroke="${strokeCol}" stroke-width="0.8"/><polygon points="${T}" fill="${P[4] || "#39d353"}" fill-opacity="0.5" stroke="${P[4] || "#39d353"}" stroke-width="1"/>`;
  };

  // Base Grid Lines
  let gridSvg = `<g stroke="${P[1] || "#006d32"}" stroke-width="0.6" opacity="0.4">`;
  for (let w = 0; w <= W; w += 4) {
    const x = X0 + px(w);
    gridSvg += `<line x1="${q(x, Z0 - 1, 0).split(",")[0]}" y1="${q(x, Z0 - 1, 0).split(",")[1]}" x2="${q(x, Z0 + pz(D) + 1, 0).split(",")[0]}" y2="${q(x, Z0 + pz(D) + 1, 0).split(",")[1]}"/>`;
  }
  for (let d = 0; d <= D; d += 2) {
    const z = Z0 + pz(d);
    gridSvg += `<line x1="${q(X0 - 2, z, 0).split(",")[0]}" y1="${q(X0 - 2, z, 0).split(",")[1]}" x2="${q(X0 + px(W) + 2, z, 0).split(",")[0]}" y2="${q(X0 + px(W) + 2, z, 0).split(",")[1]}"/>`;
  }
  gridSvg += `</g>`;

  const ents = [];
  const grid = window.g || g;
  for (let i = 0; i < N; i++) {
    const w = Math.floor(i / D),
      d = i % D,
      X = X0 + px(w),
      Z = Z0 + pz(d),
      l = grid[i];
    if (!l) continue;
    const h = (l + 1) * 0.45;
    const boxSvg = wireBox(
      X,
      Z,
      0.82,
      0.82,
      0.05,
      h,
      P[3] || "#26a641",
      P[1] || "#0e4429",
    );
    ents.push([Z, X, `<g class="ca-b" style="--i:${w}">${boxSvg}</g>`]);
  }
  ents.sort((a, b) => a[0] - b[0] || a[1] - b[1]);

  let stars = "";
  if (opts.hasStars) {
    const rr = rng(55);
    for (let j = 0; j < 30; j++) {
      stars += `<circle cx="${Math.round(rr() * Wd)}" cy="${Math.round(8 + rr() * 80)}" r="1" fill="${P[4] || "#39d353"}" opacity="${(0.3 + rr() * 0.6).toFixed(2)}"/>`;
    }
  }

  const css =
    ".ca-b{transform-box:fill-box;transform-origin:50% 100%;animation:ca-r .85s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*35ms)}@keyframes ca-r{from{transform:scaleY(0);opacity:0}}";

  return {
    Wd,
    Ht,
    defs: "",
    css,
    svg: `${stars}${gridSvg}${ents.map((x) => x[2]).join("")}`,
  };
}

/* ==========================================================================
   REFRESH, TAB CYCLING & EXPORT
   ========================================================================== */
let svgT;
function refreshSvg() {
  clearTimeout(svgT);
  svgT = setTimeout(drawSvg, 100);
}

let currentTab = "md";
window.currentTab = currentTab;
function drawSvg() {
  const v = svgOut();
  const pv = $("#pv");
  if (pv) pv.innerHTML = v;
  updateExportCode();
}

function updateExportCode() {
  const v = svgOut();
  const codeBox = $("#svgsrc");
  if (!codeBox) return;
  const user = currentUser || "octocat";
  const yr = currentYear || "2026";
  const fname = `gitskyline-${user}-${yr}.svg`;
  const tab = window.currentTab || currentTab || "md";

  if (tab === "md") {
    codeBox.value = `![${user}'s GitSkyline](./${fname})`;
  } else if (tab === "html") {
    codeBox.value = `<img src="./${fname}" alt="${user}'s GitSkyline Contribution Skyline" width="850" />`;
  } else if (tab === "picture") {
    codeBox.value = `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="./${fname}">\n  <source media="(prefers-color-scheme: light)" srcset="./${fname}">\n  <img src="./${fname}" alt="${user}'s GitSkyline Contribution Skyline" width="100%" />\n</picture>`;
  } else {
    codeBox.value = v;
  }
}

async function copyRawSvg() {
  const svg = svgOut();
  try {
    await navigator.clipboard.writeText(svg);
    showToast("Copied full Raw SVG markup!");
  } catch (_) {
    const codeBox = $("#svgsrc");
    if (codeBox) {
      codeBox.value = svg;
      codeBox.select();
    }
    showToast("Selected Raw SVG: press Ctrl+C");
  }
}

function downloadSvg() {
  const svg = svgOut();
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const user = currentUser || "octocat";
  const yr = currentYear || "2026";
  a.href = url;
  a.download = `gitskyline-${user}-${yr}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Downloaded gitskyline-${user}-${yr}.svg`);
}
