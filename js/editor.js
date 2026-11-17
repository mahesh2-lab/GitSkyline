/* ==========================================================================
   GitSkyline — Proper 2D Matrix Sequencer (GitHub Grid Editor)
   Strict Constraints: Zero Round Borders, Zero Blue Colors, Zero Gradients
   Pixel-Perfect 53-Week Alignment & Interactive Tooltip
   ========================================================================== */

const ed = $("#ed");
const ex = ed.getContext("2d");
let hoveredCell = -1;

/* Render Month Labels perfectly aligned above the 53 week columns */
function renderMonthLabels() {
  const el = $("#monthLabels");
  if (!el) return;
  el.innerHTML = "";
  let lastM = -1;
  for (let w = 0; w < W; w++) {
    const d = dateOf(w * D);
    const m = d.getMonth();
    // Only place label when month changes and not at the very edge
    if (m !== lastM && w < W - 2) {
      const span = document.createElement("span");
      span.textContent = d.toLocaleDateString(undefined, { month: "short" });
      span.style.left = `${(w / W) * 100}%`;
      el.appendChild(span);
      lastM = m;
    }
  }
}

/* Render the 53x7 Contribution Matrix Grid */
function drawEd() {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const cw = ed.clientWidth;
  const ch = ed.clientHeight;

  const targetW = Math.round(cw * dpr);
  const targetH = Math.round(ch * dpr);

  if (ed.width !== targetW || ed.height !== targetH) {
    ed.width = targetW;
    ed.height = targetH;
  }

  ex.setTransform(dpr, 0, 0, dpr, 0, 0);
  ex.clearRect(0, 0, cw, ch);

  const cs = cw / W;
  const rh = ch / D;
  const P = typeof getActivePalette === "function" ? getActivePalette(mode) : (isLight ? PAL_LIGHT.city : PAL_DARK.city);
  const gap = 2;

  /* Subtle crosshair guide on hover */
  if (hoveredCell >= 0) {
    const hw = Math.floor(hoveredCell / D);
    const hd = hoveredCell % D;
    ex.fillStyle = isLight ? "rgba(31, 35, 40, 0.05)" : "rgba(255, 255, 255, 0.04)";
    ex.fillRect(hw * cs, 0, cs, ch);
    ex.fillRect(0, hd * rh, cw, rh);
  }

  /* Render 371 cells (53 weeks × 7 days) */
  for (let i = 0; i < N; i++) {
    const w = Math.floor(i / D);
    const d = i % D;

    const x = Math.round(w * cs + gap / 2);
    const y = Math.round(d * rh + gap / 2);
    const sw = Math.max(2, Math.round(cs - gap));
    const sh = Math.max(2, Math.round(rh - gap));

    const lv = g[i];
    const inFilter = typeof isCellInFilter === "function" ? isCellInFilter(i) : true;
    const isFilteredOut = activeFilter && activeFilter !== "all" && !inFilter;

    if (lv === 0) {
      // Level 0: Clean GitHub empty cell with subtle boundary
      ex.fillStyle = isLight ? (isFilteredOut ? "#f6f8fa" : "#ebedf0") : (isFilteredOut ? "#090d13" : "#161b22");
      ex.fillRect(x, y, sw, sh);
      ex.strokeStyle = isLight ? "#d0d7de" : "#21262d";
      ex.lineWidth = 1;
      ex.strokeRect(x + 0.5, y + 0.5, sw - 1, sh - 1);
    } else {
      // Levels 1–4: Authentic GitHub Contribution Green Scale
      if (isFilteredOut) {
        ex.globalAlpha = 0.2;
        ex.fillStyle = P[lv];
        ex.fillRect(x, y, sw, sh);
        ex.globalAlpha = 1.0;
        ex.strokeStyle = isLight ? "rgba(31, 35, 40, 0.05)" : "rgba(255, 255, 255, 0.05)";
        ex.lineWidth = 1;
      } else {
        ex.fillStyle = P[lv];
        ex.fillRect(x, y, sw, sh);
        if (activeFilter && activeFilter !== "all") {
          ex.strokeStyle = activeFilter === "streak" ? "#d29922" : (isLight ? "#1f883d" : "#39d353");
          ex.lineWidth = 1.4;
        } else {
          ex.strokeStyle = isLight ? "rgba(31, 35, 40, 0.12)" : "rgba(0, 0, 0, 0.25)";
          ex.lineWidth = 1;
        }
      }
      ex.strokeRect(x + 0.5, y + 0.5, sw - 1, sh - 1);
    }

    // Active hovered cell highlight
    if (i === hoveredCell) {
      ex.strokeStyle = isLight ? "#1f2328" : "#ffffff";
      ex.lineWidth = 1.6;
      ex.strokeRect(x, y, sw, sh);
    }
  }
}

/* Get cell index from pointer event */
function cellAt(e) {
  const r = ed.getBoundingClientRect();
  const w = Math.floor(((e.clientX - r.left) / r.width) * W);
  const d = Math.floor(((e.clientY - r.top) / r.height) * D);
  return w < 0 || w >= W || d < 0 || d >= D ? -1 : w * D + d;
}

/* Update Floating Tooltip and Status Readout */
function updateTooltipAndStatus(e) {
  const i = hoveredCell;
  const statusEl = $("#cellStatus");
  const tipEl = $("#cellTooltip");

  if (i < 0) {
    if (statusEl) {
      statusEl.textContent = "Hover over a cell to inspect date & building level";
    }
    if (tipEl) {
      tipEl.style.display = "none";
    }
    return;
  }

  const d = dateOf(i);
  const dStr = d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const cCount = real[i] != null ? real[i] : cnt(i);
  const up = d > today ? ' <span class="tip-up">(upcoming)</span>' : "";

  if (statusEl) {
    statusEl.innerHTML = `<strong>${dStr}</strong> &bull; Level ${g[i]} (${NM[g[i]]}) &bull; ${cCount} contributions${up}`;
  }

  if (tipEl) {
    tipEl.innerHTML = `
      <div class="tip-count"><strong>${cCount} contribution${cCount === 1 ? "" : "s"}</strong>${up}</div>
      <div class="tip-date">${dStr}</div>
      <div class="tip-level">Level ${g[i]} &bull; ${NM[g[i]]}</div>
    `;
    tipEl.style.display = "block";

    const wrapper = ed.parentElement;
    const parentRect = wrapper.getBoundingClientRect();
    const x = e.clientX - parentRect.left;
    const y = e.clientY - parentRect.top;

    const tipW = tipEl.offsetWidth || 170;
    const tipH = tipEl.offsetHeight || 55;

    let left = x - tipW / 2;
    left = Math.max(4, Math.min(left, parentRect.width - tipW - 4));
    let top = y - tipH - 12;
    if (top < 0) top = y + 18;

    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${top}px`;
  }
}

/* Pointer Event Listeners */
ed.addEventListener("pointerdown", (e) => {
  const i = cellAt(e);
  if (i >= 0) {
    hoveredCell = i;
    const d = dateOf(i);
    const dStr = d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const count = real[i] != null ? real[i] : cnt(i);
    showToast(`${dStr}: ${count} contribution${count === 1 ? "" : "s"}`);
    if (window.highlightCell3D) highlightCell3D(i);
    drawEd();
  }
});

ed.addEventListener("pointermove", (e) => {
  hoveredCell = cellAt(e);
  updateTooltipAndStatus(e);
  if (window.highlightCell3D) highlightCell3D(hoveredCell);
  drawEd();
});

ed.addEventListener("pointerleave", () => {
  hoveredCell = -1;
  updateTooltipAndStatus({});
  if (window.highlightCell3D) highlightCell3D(-1);
  drawEd();
});

ed.addEventListener("contextmenu", (e) => e.preventDefault());

/* Resize Observation */
new ResizeObserver(() => {
  renderMonthLabels();
  drawEd();
}).observe(ed);
