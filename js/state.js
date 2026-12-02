let g = new Array(N).fill(0);
let real = new Array(N).fill(null);
window.g = g;
window.real = real;
let mode = "city";
let brush = 3;
let reveal = W + 2;
let orbit = true;
let dirty = true;

let currentUser = "";
let currentYear = "";
window.currentUser = currentUser;
window.currentYear = currentYear;
let allYearsData = null;
let userProfile = null;

let today = new Date();
today.setHours(0, 0, 0, 0);
let start = new Date(today);
start.setDate(today.getDate() - today.getDay() - 52 * 7);

const dateOf = (i) => {
  const d = new Date(start);
  d.setDate(start.getDate() + Math.floor(i / D) * 7 + (i % D));
  return d;
};

function rng(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cnt(i) {
  return real[i] != null ? real[i] : CNT[g[i]];
}

let activeFilter = "all";
let heightScale = 1.0;
let longestStreakRange = { start: -1, end: -1, length: 0 };
window.activeFilter = activeFilter;
window.heightScale = heightScale;
window.longestStreakRange = longestStreakRange;

function stats() {
  if (!allYearsData || !Array.isArray(allYearsData.contributions)) {
    const emptyStats = {
      statCommits: "—",
      statActive: "—",
      statStreak: "—",
      statPeak: "—",
      statHeight: "—",
      statDensity: "—",
      statYoy: "—",
      statPeakDay: "—",
      statPeakMonth: "—",
      statWeekendSplit: "—",
      blocksVal: "—",
      hlStreak: "—",
      hlStreakSub: "No profile loaded",
      hlVelocity: "—",
      hlPeakDay: "—",
      hlPeakDate: "—",
      hlConsistency: "—",
      hlConsistencySub: "—",
      activeYearBadge: "No profile loaded",
      heatmapInsights: "Sync a GitHub username to load contribution stats.",
      cellStatus: "Sync a GitHub username to inspect contribution details.",
      monthlyPeakBadge: "No contribution data",
    };
    for (const [id, value] of Object.entries(emptyStats)) {
      const el = $(`#${id}`);
      if (el) el.textContent = value;
    }

    const tabs = $("#yearTabs");
    if (tabs) tabs.textContent = "Sync a username to load years.";
    const monthlyBars = $("#monthlyBarsTrack");
    if (monthlyBars) monthlyBars.replaceChildren();
    window.activeMonthTotals = null;
    return;
  }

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

  const DAY_NAMES = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  let maxDayIdx = 0;
  for (let d = 1; d < 7; d++) {
    if (dayTotals[d] > dayTotals[maxDayIdx]) maxDayIdx = d;
  }
  const statPeakDay = $("#statPeakDay");
  if (statPeakDay) {
    statPeakDay.textContent = `${DAY_NAMES[maxDayIdx]} (${dayTotals[maxDayIdx].toLocaleString()})`;
  }

  const MONTH_NAMES = [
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

  let maxSingleDay = 0;
  let maxSingleDayIdx = -1;
  for (let i = 0; i < N; i++) {
    const q = real[i] != null ? real[i] : cnt(i);
    if (q > maxSingleDay) {
      maxSingleDay = q;
      maxSingleDayIdx = i;
    }
  }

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
  if (hlPeakDay)
    hlPeakDay.textContent = `${maxSingleDay.toLocaleString()} Commits`;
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
  if (hlConsistencySub)
    hlConsistencySub.textContent = `${act} of ${N} days active`;

  renderMonthlyDistribution(monthTotals);

  const statYoy = $("#statYoy");
  if (statYoy) {
    if (
      allYearsData &&
      allYearsData.total &&
      currentYear &&
      currentYear !== "last"
    ) {
      const prevYr = String(+currentYear - 1);
      if (allYearsData.total[prevYr] != null) {
        const prevTot = allYearsData.total[prevYr];
        const diff = tot - prevTot;
        const pct = prevTot > 0 ? Math.round((diff / prevTot) * 1000) / 10 : 0;
        const sign = diff >= 0 ? "+" : "";
        const deltaColor =
          diff >= 0 ? "var(--color-accent-fg)" : "var(--color-danger-fg)";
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
  const MONTHS = [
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

function changed() {
  dirty = true;
  if (window.refreshSvg) refreshSvg();
  reveal = W + 2;
  if (window.drawEd) drawEd();
  stats();
}

function generateDemoContributions() {
  const contributions = [];
  const r = rng(777);
  const total = {};
  const years = [2026, 2025, 2024, 2023];

  for (const yr of years) {
    const jan1 = new Date(yr, 0, 1);
    const startD = new Date(jan1);
    startD.setDate(jan1.getDate() - jan1.getDay());
    let yrCount = 0;

    for (let i = 0; i < N; i++) {
      const d = new Date(startD);
      d.setDate(startD.getDate() + Math.floor(i / D) * 7 + (i % D));
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const dateStr = `${yyyy}-${mm}-${dd}`;

      if (yyyy === yr) {
        const w = Math.floor(i / D);
        const day = i % D;
        const distCenter = Math.abs(w - 26) / 26;
        const isWeekend = day === 0 || day === 6;
        const activeProb =
          (isWeekend ? 0.38 : 0.76) * (1.1 - distCenter * 0.35);

        let count = 0;
        let level = 0;
        if (r() < activeProb) {
          const mult = distCenter < 0.2 ? 4.2 : distCenter < 0.45 ? 2.5 : 1.2;
          count = Math.max(1, Math.round((1 + r() * 5.5) * mult));
          level = count >= 16 ? 4 : count >= 10 ? 3 : count >= 4 ? 2 : 1;
          yrCount += count;
        }
        contributions.push({ date: dateStr, count, level });
      }
    }
    total[String(yr)] = yrCount;
  }
  return { contributions, total };
}
window.generateDemoContributions = generateDemoContributions;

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
      const l =
        entry.level != null
          ? entry.level
          : c > 0
            ? Math.min(4, Math.ceil(c / 4))
            : 0;
      nr[i] = c;
      ng[i] = l;
      yearTotal += c;
      if (c > 0) activeDays++;
      if (c > peakDay.count) {
        peakDay = {
          count: c,
          date: d.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          }),
        };
      }
    } else {
      nr[i] = 0;
      ng[i] = 0;
    }
  }

  g = ng;
  real = nr;
  window.g = g;
  window.real = real;
  if (window.resetHeatmapSelection) window.resetHeatmapSelection();
  changed();
  reveal = 0;
  if (window.renderMonthLabels) renderMonthLabels();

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
  if (msg) {
    msg.className = "dev-sync-badge";
    msg.innerHTML = "";
  }

  document.querySelectorAll(".year-tab-btn").forEach((btn) => {
    const active = btn.dataset.year === String(year);
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", active);
  });

  if (window.updateModelBranding) {
    window.updateModelBranding(
      currentUser || window.currentUser,
      year,
      yearTotal,
    );
  }
}
window.setYear = setYear;
