/* ==========================================================================
   GitSkyline — Application State & Data Generators
   ========================================================================== */

// Matrix Data: 371 cells (53 weeks × 7 days)
let g = new Array(N).fill(0);
let real = new Array(N).fill(null);
let mode = "city";
let brush = 3;
let reveal = W + 2;
let orbit = true;
let dirty = true;

// Active Profile & Year State
let currentUser = "mahesh2-lab";
let currentYear = "2026";
window.currentUser = currentUser;
window.currentYear = currentYear;
let allYearsData = null;
let userProfile = null;

// Date calculations
let today = new Date();
today.setHours(0, 0, 0, 0);
let start = new Date(today);
start.setDate(today.getDate() - today.getDay() - 52 * 7);

const dateOf = (i) => {
  const d = new Date(start);
  d.setDate(start.getDate() + Math.floor(i / D) * 7 + (i % D));
  return d;
};

// Seeded pseudorandom generator
function rng(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Actual contribution count or estimation based on level
function cnt(i) {
  return real[i] != null ? real[i] : CNT[g[i]];
}

// Procedural Noise Generator
function noise() {
  const r = rng(7);
  g = g.map((_, i) => {
    const w = Math.floor(i / D),
      d = i % D;
    const v =
      Math.sin(w * 0.21) +
      Math.sin(w * 0.07 + 2) +
      r() * 1.1 -
      (d == 0 || d == 6 ? 0.6 : 0);
    return v > 1.6 ? 4 : v > 1.2 ? 3 : v > 0.8 ? 2 : v > 0.35 ? 1 : 0;
  });
}

// Pattern stamper helper
function stamp(rows, gap, lv) {
  g.fill(0);
  const w0 = rows[0].length;
  for (let x = 1; x + w0 <= W; x += w0 + gap)
    rows.forEach((row, y) =>
      [...row].forEach((c, k) => {
        if (c == "X")
          g[(x + k) * D + y] = typeof lv == "function" ? lv() : lv;
      }),
    );
}

// Generative Presets
const PRE = {
  Metropolis: () => {
    g.fill(0);
    for (let w = 0; w < W; w++) {
      const distFromCenter = Math.abs(w - W / 2) / (W / 2);
      for (let d = 0; d < D; d++) {
        const r = Math.random();
        if (distFromCenter < 0.2) {
          g[w * D + d] = r > 0.25 ? 4 : 3;
        } else if (distFromCenter < 0.45) {
          g[w * D + d] = r > 0.3 ? 3 : 2;
        } else if (distFromCenter < 0.75) {
          g[w * D + d] = r > 0.4 ? 2 : 1;
        } else {
          g[w * D + d] = r > 0.6 ? 1 : 0;
        }
      }
    }
  },
  Skyline: () => {
    const r = rng(11);
    g.fill(0);
    let h = 3;
    for (let w = 0; w < W; w++) {
      h = Math.max(1, Math.min(7, Math.round(h + (r() - 0.5) * 3.2)));
      for (let k = 0; k < h; k++)
        g[w * D + (D - 1 - k)] = Math.min(4, 1 + Math.floor((k * 4) / h));
    }
  },
  Waves: () => {
    g.fill(0);
    for (let w = 0; w < W; w++) {
      const y = Math.round(3 + 2.6 * Math.sin(w * 0.33));
      g[w * D + y] = 4;
      [y - 1, y + 1].forEach((k) => {
        if (k >= 0 && k < D) g[w * D + k] = 2;
      });
    }
  },
  Invaders: () =>
    stamp(
      [
        "..X...X..",
        "...X.X...",
        "..XXXXX..",
        ".XX.X.XX.",
        "XXXXXXXXX",
        "X.XXXXX.X",
        "X.X...X.X",
      ],
      2,
      3,
    ),
  Hearts: () => {
    const r = rng(3);
    stamp(
      [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
      3,
      () => (r() > 0.3 ? 4 : 3),
    );
  },
  Organic: noise,
};

let activeFilter = "all";
let heightScale = 1.0;
let longestStreakRange = { start: -1, end: -1, length: 0 };
window.activeFilter = activeFilter;
window.heightScale = heightScale;
window.longestStreakRange = longestStreakRange;

// Calculate Metrics & Telemetry
function stats() {
  let tot = 0,
    act = 0,
    best = 0,
    bestStart = -1,
    bestEnd = -1,
    run = 0,
    runStart = -1,
    peak = 0,
    totalFloors = 0;

  const dayTotals = [0, 0, 0, 0, 0, 0, 0];
  const monthTotals = new Array(12).fill(0);

  for (let w = 0; w < W; w++) {
    let ws = 0;
    for (let d = 0; d < D; d++) {
      const idx = w * D + d;
      const v = g[idx];
      const q = real[idx] != null ? real[idx] : cnt(idx);
      tot += q;
      ws += q;

      const dateObj = dateOf(idx);
      const dayOfWeek = dateObj.getDay();
      dayTotals[dayOfWeek] += q;
      monthTotals[dateObj.getMonth()] += q;

      if (v > 0) {
        act++;
        if (run === 0) runStart = idx;
        run++;
        if (run > best) {
          best = run;
          bestStart = runStart;
          bestEnd = idx;
        }
        totalFloors += v * 4;
      } else {
        run = 0;
      }
    }
    peak = Math.max(peak, ws);
  }

  longestStreakRange = { start: bestStart, end: bestEnd, length: best };
  window.longestStreakRange = longestStreakRange;

  const statCommits = $("#statCommits");
  if (statCommits) statCommits.textContent = tot.toLocaleString();
  const statActive = $("#statActive");
  if (statActive) statActive.textContent = `${act} / ${N}`;
  const statStreak = $("#statStreak");
  if (statStreak) statStreak.textContent = `${best}d`;
  const statPeak = $("#statPeak");
  if (statPeak) statPeak.textContent = peak.toLocaleString();
  const statHeight = $("#statHeight");
  if (statHeight) statHeight.textContent = totalFloors.toLocaleString();
  const density = Math.round((act / N) * 100);
  const statDensity = $("#statDensity");
  if (statDensity) statDensity.textContent = `${density}%`;
  const blocksEl = $("#blocksVal");
  if (blocksEl) blocksEl.textContent = act;

  // Additional Real Developer Metrics
  const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let maxDayIdx = 0;
  for (let d = 1; d < 7; d++) {
    if (dayTotals[d] > dayTotals[maxDayIdx]) maxDayIdx = d;
  }
  const statPeakDay = $("#statPeakDay");
  if (statPeakDay) {
    statPeakDay.textContent = `${DAY_NAMES[maxDayIdx]} (${dayTotals[maxDayIdx].toLocaleString()})`;
  }

  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let maxMonthIdx = 0;
  for (let m = 1; m < 12; m++) {
    if (monthTotals[m] > monthTotals[maxMonthIdx]) maxMonthIdx = m;
  }
  const statPeakMonth = $("#statPeakMonth");
  if (statPeakMonth) {
    statPeakMonth.textContent = `${MONTH_NAMES[maxMonthIdx]} (${monthTotals[maxMonthIdx].toLocaleString()})`;
  }

  const weekendCommits = dayTotals[0] + dayTotals[6];
  const weekendPct = tot > 0 ? Math.round((weekendCommits / tot) * 100) : 0;
  const statWeekendSplit = $("#statWeekendSplit");
  if (statWeekendSplit) {
    statWeekendSplit.textContent = `${weekendPct}% Weekend · ${100 - weekendPct}% Weekday`;
  }

  window.activeMonthTotals = monthTotals;

  // Find Best Single Day
  let maxSingleDay = 0;
  let maxSingleDayIdx = -1;
  for (let i = 0; i < N; i++) {
    const q = real[i] != null ? real[i] : cnt(i);
    if (q > maxSingleDay) {
      maxSingleDay = q;
      maxSingleDayIdx = i;
    }
  }

  // Update Year Velocity & Highlights Ribbon in Box 2
  const hlStreak = $("#hlStreak");
  if (hlStreak) hlStreak.textContent = `${best} Days`;
  const hlStreakSub = $("#hlStreakSub");
  if (hlStreakSub) {
    if (bestStart >= 0 && bestEnd >= 0) {
      const sDate = dateOf(bestStart);
      const eDate = dateOf(bestEnd);
      const sM = MONTH_NAMES[sDate.getMonth()];
      const eM = MONTH_NAMES[eDate.getMonth()];
      hlStreakSub.textContent = `${sM} ${sDate.getDate()} – ${eM} ${eDate.getDate()}`;
    } else {
      hlStreakSub.textContent = "Continuous run";
    }
  }

  const hlVelocity = $("#hlVelocity");
  if (hlVelocity) {
    const dailyAvg = act > 0 ? (tot / act).toFixed(1) : "0";
    hlVelocity.textContent = `${dailyAvg} / day`;
  }

  const hlPeakDay = $("#hlPeakDay");
  if (hlPeakDay) hlPeakDay.textContent = `${maxSingleDay.toLocaleString()} Commits`;
  const hlPeakDate = $("#hlPeakDate");
  if (hlPeakDate) {
    if (maxSingleDayIdx >= 0) {
      const pD = dateOf(maxSingleDayIdx);
      hlPeakDate.textContent = `${MONTH_NAMES[pD.getMonth()]} ${pD.getDate()}`;
    } else {
      hlPeakDate.textContent = "-";
    }
  }

  const hlConsistency = $("#hlConsistency");
  if (hlConsistency) hlConsistency.textContent = `${density}%`;
  const hlConsistencySub = $("#hlConsistencySub");
  if (hlConsistencySub) hlConsistencySub.textContent = `${act} of ${N} days active`;

  // Render 12-Month Contribution Distribution Bar
  renderMonthlyDistribution(monthTotals);

  // YoY Delta Calculation
  const statYoy = $("#statYoy");
  if (statYoy) {
    if (allYearsData && allYearsData.total && currentYear && currentYear !== "last") {
      const prevYr = String(+currentYear - 1);
      if (allYearsData.total[prevYr] != null) {
        const prevTot = allYearsData.total[prevYr];
        const diff = tot - prevTot;
        const pct = prevTot > 0 ? Math.round((diff / prevTot) * 1000) / 10 : 0;
        const sign = diff >= 0 ? "+" : "";
        const deltaColor = diff >= 0 ? "var(--color-accent-fg)" : "var(--color-danger-fg)";
        statYoy.innerHTML = `<span style="color:${deltaColor};font-weight:600;">${sign}${diff.toLocaleString()} (${sign}${pct}%)</span> <span style="font-size:10px;color:var(--color-fg-muted);">vs ${prevYr}</span>`;
      } else {
        statYoy.textContent = "First Recorded Year";
      }
    } else {
      statYoy.textContent = "N/A (Rolling Range)";
    }
  }
}

function renderMonthlyDistribution(totals) {
  const track = $("#monthlyBarsTrack");
  if (!track) return;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mTotals = totals || window.activeMonthTotals || new Array(12).fill(0);
  const maxMonth = Math.max(1, ...mTotals);

  let peakM = 0;
  for (let m = 1; m < 12; m++) {
    if (mTotals[m] > mTotals[peakM]) peakM = m;
  }
  const badge = $("#monthlyPeakBadge");
  if (badge) {
    badge.textContent = `Peak: ${MONTHS[peakM]} (${mTotals[peakM].toLocaleString()} commits)`;
  }

  track.innerHTML = MONTHS.map((m, idx) => {
    const val = mTotals[idx] || 0;
    const pct = Math.round((val / maxMonth) * 100);
    return `
      <div class="month-col" data-month="${idx}" title="${m}: ${val.toLocaleString()} commits">
        <span class="month-count">${val > 0 ? val : 0}</span>
        <div class="month-bar-wrap">
          <div class="month-bar-fill" style="height: ${Math.max(val > 0 ? 14 : 4, pct)}%"></div>
        </div>
        <span class="month-name">${m}</span>
      </div>
    `;
  }).join("");
}
window.renderMonthlyDistribution = renderMonthlyDistribution;

function setZoningFilter(filter) {
  activeFilter = filter;
  window.activeFilter = filter;
  document.querySelectorAll(".filter-chip").forEach((chip) => {
    const isActive = chip.dataset.filter === filter;
    chip.classList.toggle("active", isActive);
    chip.setAttribute("aria-pressed", isActive);
  });
  if (window.drawEd) drawEd();
  if (window.updateFilterReadout) updateFilterReadout();
}
window.setZoningFilter = setZoningFilter;

function setHeightScale(scale) {
  heightScale = +scale;
  window.heightScale = heightScale;
  document.querySelectorAll(".height-btn").forEach((btn) => {
    const isActive = +btn.dataset.scale === heightScale;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", isActive);
  });
  showToast(`Skyline Elevation: ${scale}x`);
}
window.setHeightScale = setHeightScale;

function isCellInFilter(i) {
  if (!activeFilter || activeFilter === "all") return true;
  if (activeFilter === "megatowers") return g[i] === 4;
  if (activeFilter === "weekend") {
    const day = dateOf(i).getDay();
    return day === 0 || day === 6;
  }
  if (activeFilter === "workweek") {
    const day = dateOf(i).getDay();
    return day >= 1 && day <= 5;
  }
  if (activeFilter === "streak") {
    if (!longestStreakRange || longestStreakRange.start < 0) return false;
    return i >= longestStreakRange.start && i <= longestStreakRange.end;
  }
  return true;
}
window.isCellInFilter = isCellInFilter;

// Trigger re-render across 3D city, 2D matrix, stats, SVG
function changed() {
  dirty = true;
  if (window.refreshSvg) refreshSvg();
  reveal = W + 2;
  if (window.drawEd) drawEd();
  stats();
}

// Switch Active Contribution Year (2026, 2025, 2024... or 'last')
function setYear(year) {
  currentYear = String(year);
  window.currentYear = currentYear;
  if (!allYearsData || !allYearsData.contributions) return;

  const dateMap = new Map();
  for (const c of allYearsData.contributions) {
    dateMap.set(c.date, c);
  }

  if (year === "last") {
    today = new Date();
    today.setHours(0, 0, 0, 0);
    start = new Date(today);
    start.setDate(today.getDate() - today.getDay() - 52 * 7);
    start.setHours(0, 0, 0, 0);
  } else {
    const yr = +year;
    const jan1 = new Date(yr, 0, 1);
    start = new Date(jan1);
    start.setDate(jan1.getDate() - jan1.getDay());
    start.setHours(0, 0, 0, 0);
  }

  const ng = new Array(N).fill(0);
  const nr = new Array(N).fill(null);
  let yearTotal = 0;
  let activeDays = 0;
  let peakDay = { count: 0, date: "" };

  for (let i = 0; i < N; i++) {
    const d = dateOf(i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const ds = `${yyyy}-${mm}-${dd}`;

    const inScope = year === "last" || yyyy === +year;
    const entry = dateMap.get(ds);

    if (entry && inScope) {
      const c = entry.count || 0;
      const l = entry.level != null ? entry.level : (c > 0 ? Math.min(4, Math.ceil(c / 4)) : 0);
      nr[i] = c;
      ng[i] = l;
      yearTotal += c;
      if (c > 0) activeDays++;
      if (c > peakDay.count) {
        peakDay = {
          count: c,
          date: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
        };
      }
    } else {
      nr[i] = 0;
      ng[i] = 0;
    }
  }

  g = ng;
  real = nr;
  changed();
  reveal = 0;
  if (window.renderMonthLabels) renderMonthLabels();

  // Update Year badge and Summary
  const badge = $("#activeYearBadge");
  if (badge) {
    const yrLabel = year === "last" ? "Last 12 Months" : year;
    badge.textContent = `${yrLabel} • ${yearTotal.toLocaleString()} Commits`;
  }

  const summary = $("#heatmapInsights");
  if (summary) {
    summary.innerHTML = `
      <span>Total: <strong>${yearTotal.toLocaleString()}</strong></span>
      <span>&bull; Active: <strong>${activeDays}d</strong></span>
      <span>&bull; Peak: <strong>${peakDay.count} (${peakDay.date || "N/A"})</strong></span>
    `;
  }

  const msg = $("#impmsg");
  if (msg && currentUser) {
    const yrLabel = year === "last" ? "last 12 months" : `in ${year}`;
    msg.className = "dev-sync-badge success active";
    msg.innerHTML = `<svg class="octicon" viewBox="0 0 16 16" width="13" height="13" fill="#39d353" style="vertical-align:text-bottom; margin-right:4px;" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg><span>Synced <strong>@${escapeHtml(currentUser)}</strong> &bull; ${yearTotal.toLocaleString()} contributions ${yrLabel}</span>`;
  }

  // Update active class on year buttons
  document.querySelectorAll(".year-tab-btn").forEach((btn) => {
    const active = btn.dataset.year === String(year);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active);
  });
}
window.setYear = setYear;
