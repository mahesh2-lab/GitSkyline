/* ==========================================================================
   GitSkyline — Animated SVG Export & Embed Engine
   ========================================================================== */

function shade(h, f) {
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

function svgOut() {
  const st = $("#svgStyle").value,
    P = SP[$("#svgPal").value];
  let body = "",
    Wd,
    Ht,
    css;
  if (st == "city") return cityStyle(P, $("#svgPal").value == "gh");
  {
    const p = 13;
    Wd = W * p + 24;
    Ht = D * p + 24;
    css =
      ".ca-p{transform-box:fill-box;transform-origin:center;animation:ca-o .5s ease-out both,ca-w 6s ease-in-out infinite;animation-delay:calc(var(--i)*28ms),calc(1.6s + var(--i)*70ms)}@keyframes ca-o{from{transform:scale(0)}}@keyframes ca-w{0%,12%,100%{opacity:1}6%{opacity:.4}}";
    for (let w = 0; w < W; w++)
      for (let d = 0; d < D; d++)
        body += `<rect class="ca-p" style="--i:${w + d}" x="${12 + w * p}" y="${12 + d * p}" width="10" height="10" fill="${P[g[w * D + d]]}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" width="${Wd}" height="${Ht}" role="img" aria-label="Animated contribution graph"><style>${css}@media (prefers-reduced-motion:reduce){.ca-b,.ca-t,.ca-p{animation:none}}</style><rect width="100%" height="100%" fill="#0d1117"/>${body}</svg>`;
}

function cityStyle(P, gh) {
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
      (win
        ? `<polygon class="ca-w" points="${F}" fill="url(#ca-pf${win})"/><polygon class="ca-w" points="${Rr}" fill="url(#ca-pr${win})"/>`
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
  const lit = gh ? "#aff5b4" : "#ffd48a",
    dk = gh ? "#0d1f14" : "#161b22",
    cc = ["#c0392b", "#e8e8e8", "#238636", "#f1c40f"],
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
  for (let c = 0; c < 13; c++)
    vR.push(X0 + px(c * BW + 3) + S / 2 + R / 2);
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
      under += box(
        xm,
        (za + zb) / 2,
        xb - xa,
        zb - za,
        0,
        0.1,
        "#a2a5ab",
        0,
      );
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
  for (let n = 0; n < 44; n++) {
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
    under += `<g transform="translate(${q(X, Z, 0.04)})"><g class="ca-c" style="--dx:${+vec[0].toFixed(1)}px;--dy:${+vec[1].toFixed(1)}px;animation-duration:${dur.toFixed(1)}s;animation-delay:-${(rr() * dur).toFixed(1)}s"><use href="#ca-c${ci}${vt ? "z" : "x"}"/><circle cx="${+lf[0].toFixed(1)}" cy="${+lf[1].toFixed(1)}" r="2.8" fill="#ffe9b0" opacity=".25"/><circle cx="${+lf[0].toFixed(1)}" cy="${+lf[1].toFixed(1)}" r="1" fill="#ffe9b0"/><circle cx="${+lr[0].toFixed(1)}" cy="${+lr[1].toFixed(1)}" r=".8" fill="#ff2a2a"/></g></g>`;
  }
  /* buildings */
  for (let i = 0; i < N; i++) {
    const w = Math.floor(i / D),
      d = i % D,
      X = X0 + px(w),
      Z = Z0 + pz(d),
      l = g[i],
      r = rng(i * 131 + l * 7 + 1),
      ex = real[i] ? Math.min(6, (real[i] / 6) | 0) : 0,
      u = 0.1,
      wc = (c) => (gh ? P[l] : c);
    let t = r(),
      e = "";
    if (!l) {
      if (t < 0.55) {
        e = flat(X, Z, 0.94, 0.94, u, gh ? "#0e4429" : "#3f7d3a");
        for (let j = 1 + ((r() * 3) | 0); j > 0; j--)
          e += tr(X + (r() - 0.5) * 0.7, Z + (r() - 0.5) * 0.7, u);
      } else if (t < 0.8) {
        e =
          flat(X, Z, 0.94, 0.94, u, gh ? "#21262d" : "#9a968a") +
          box(X, Z, 0.44, 0.44, u, 0.04, "#30363d", 0) +
          flat(X, Z, 0.36, 0.36, u + 0.04, "#238636") +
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
      e = flat(X, Z, 0.94, 0.94, u, gh ? "#0e4429" : "#4a8a40");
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
            gh ? P[2] : pick(ROOFS, r),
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
            pick(["#c0392b", "#238636", "#27ae60", "#d68910"], r),
            0,
          ) +
          box(X, Z + 0.31, 0.4, 0.02, t0 + 0.3, 0.06, "#ffd27a", 0) +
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
          box(
            X + 0.15,
            Z - 0.1,
            0.04,
            0.04,
            t2 + 0.03,
            0.1,
            "#4a3a2a",
            0,
          ) +
          box(
            X + 0.15,
            Z - 0.1,
            0.14,
            0.14,
            t2 + 0.13,
            0.14,
            "#7a5236",
            0,
          ) +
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
  for (let j = 0; j < 46; j++)
    sky += `<circle class="ca-s" style="--i:${j % 9}" cx="${Math.round(rr() * Wd)}" cy="${Math.round(4 + rr() * oy * 0.5)}" r="${(0.5 + rr() * 0.7).toFixed(1)}" fill="#f0f6fc"/>`;
  sky += `<circle cx="${Wd - 70}" cy="40" r="24" fill="#f4f1de" opacity=".1"/><circle cx="${Wd - 70}" cy="40" r="9" fill="#f4f1de" opacity=".9"/>`;
  const css =
    ".ca-b{transform-box:fill-box;transform-origin:50% 100%;animation:ca-r 1s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i)*40ms)}.ca-w{animation:ca-f 4.5s ease-in-out infinite;animation-delay:calc(var(--i)*.3s)}.ca-s{animation:ca-f 3.2s ease-in-out infinite;animation-delay:calc(var(--i)*.45s)}.ca-k{animation:ca-k 1.3s steps(1) infinite}.ca-c{animation:ca-m linear infinite}@keyframes ca-r{from{transform:scaleY(0);opacity:0}}@keyframes ca-f{50%{opacity:.45}}@keyframes ca-k{50%{opacity:.1}}@keyframes ca-m{to{transform:translate(var(--dx),var(--dy))}}@media (prefers-reduced-motion:reduce){.ca-b,.ca-w,.ca-s,.ca-k,.ca-c{animation:none}}";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Wd} ${Ht}" width="${Wd}" height="${Ht}" role="img" aria-label="Contribution graph as an animated night city"><style>${css}</style><defs>${defs}</defs><rect width="100%" height="100%" fill="#0d1117"/>${sky}${under}${ents.map((x) => x[2]).join("")}</svg>`;
}

let svgT;
function refreshSvg() {
  clearTimeout(svgT);
  svgT = setTimeout(drawSvg, 150);
}
let currentTab = "md";
function drawSvg() {
  const v = svgOut();
  $("#pv").innerHTML = v;
  updateExportCode();
}

function updateExportCode() {
  const v = svgOut();
  const codeBox = $("#svgsrc");
  if (!codeBox) return;
  if (currentTab === "md") {
    codeBox.value = `![My GitSkyline](./gitskyline.svg)`;
  } else if (currentTab === "html") {
    codeBox.value = `<img src="./gitskyline.svg" alt="GitSkyline Contribution City" width="850" />`;
  } else {
    codeBox.value = v;
  }
}

function downloadSvg() {
  const svg = svgOut();
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "gitskyline.svg";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Downloaded gitskyline.svg");
}
