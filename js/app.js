/* ==========================================================================
   GitSkyline — Main App Controller & Event Listeners
   Clean Architecture: Theme Engine (Light & Dark), Zero Audio SFX
   ========================================================================== */

function copyShareLink() {
  const user = currentUser || "mahesh2-lab";
  const year = currentYear || "2026";
  const url = `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(user)}&year=${encodeURIComponent(year)}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showToast(`Copied shareable link: ${url}`);
    }).catch(() => {
      showToast(`Share URL: ${url}`);
    });
  } else {
    showToast(`Share URL: ${url}`);
  }
}
window.copyShareLink = copyShareLink;

/* ==========================================================================
   PROFESSIONAL THEME MANAGEMENT ENGINE (GitHub Dark & Light)
   ========================================================================== */
function applyThemeUI(theme) {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem("gitskyline-theme", theme);
  } catch (_) {}

  const themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.setAttribute("title", isLight ? "Switch to Dark Mode (T)" : "Switch to Light Mode (T)");
    themeBtn.setAttribute("aria-label", isLight ? "Switch to Dark Mode" : "Switch to Light Mode");

    const icon = $("#themeBtnIcon");
    if (icon) {
      if (isLight) {
        // Crescent moon icon for switching to dark
        icon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
      } else {
        // Sun icon for switching to light
        icon.innerHTML = `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line>`;
      }
    }
    const text = $("#themeBtnText");
    if (text) {
      text.textContent = isLight ? "Dark Mode" : "Light Mode";
    }
  }

  // Synchronize 3D Atmosphere & Lighting with Theme
  if (window.applyTime) {
    applyTime();
  }

  // Redraw 2D Contribution Matrix with Active Theme Palette
  if (window.drawEd) {
    drawEd();
  }

  // Refresh SVG preview if available
  if (window.refreshSvg) {
    refreshSvg();
  }
}
window.applyThemeUI = applyThemeUI;

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  night = (next === "dark");
  applyThemeUI(next);
  showToast(`Theme: ${next === "dark" ? "GitHub Dark" : "GitHub Light"}`);
}
window.toggleTheme = toggleTheme;

function init() {
  /* Year Archives Tab Delegation */
  const yearTabs = $("#yearTabs");
  if (yearTabs) {
    yearTabs.onclick = (e) => {
      const btn = e.target.closest(".year-tab-btn");
      if (btn && btn.dataset.year) {
        setYear(btn.dataset.year);
        showToast(`Viewing: ${btn.dataset.year === "last" ? "Last 12 Months" : btn.dataset.year}`);
      }
    };
  }

  /* Quick Actions: 3D STL Export, Social Card & Share Link */
  const btnStl = $("#exportStlBtn");
  if (btnStl) {
    btnStl.onclick = () => {
      exportSTL(currentUser || "mahesh2-lab", currentYear || "2026");
    };
  }

  const btnCard = $("#exportCardBtn");
  if (btnCard) {
    btnCard.onclick = () => {
      exportSocialCard(currentUser || "mahesh2-lab", currentYear || "2026");
    };
  }

  const btnShare = $("#shareCityBtn");
  if (btnShare) {
    btnShare.onclick = () => {
      copyShareLink();
    };
  }

  /* Camera HUD Buttons */
  const camIso = $("#camIso");
  if (camIso) camIso.onclick = () => setCameraPreset("iso");
  const camTop = $("#camTop");
  if (camTop) camTop.onclick = () => setCameraPreset("top");
  const camStreet = $("#camStreet");
  if (camStreet) camStreet.onclick = () => setCameraPreset("street");
  const camTour = $("#camTour");
  if (camTour) camTour.onclick = () => setCameraPreset("tour");

  /* Architectural Zoning Filters */
  const zoningBar = $("#zoningFilters");
  if (zoningBar) {
    zoningBar.onclick = (e) => {
      const chip = e.target.closest(".filter-chip");
      if (chip && chip.dataset.filter) {
        setZoningFilter(chip.dataset.filter);
        const labels = {
          all: "Showing all city plots",
          megatowers: "Filtered: Megatowers (10+ commits)",
          weekend: "Filtered: Weekend coding hacks",
          streak: "Filtered: Longest continuous coding streak"
        };
        showToast(labels[chip.dataset.filter] || "Filter updated");
      }
    };
  }

  /* Skyline Height Elevation Buttons */
  document.querySelectorAll(".height-btn").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.scale) setHeightScale(btn.dataset.scale);
    };
  });

  /* Popular Profiles Showcase Chips */
  document.querySelectorAll(".showcase-chip").forEach((chip) => {
    chip.onclick = () => {
      const u = chip.dataset.user;
      if (u) {
        const input = $("#uname");
        if (input) input.value = u;
        doFetchUser(u);
      }
    };
  });

  const orbitBtn = $("#orbitBtn");
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) {
    orbit = false;
    if (orbitBtn) {
      orbitBtn.classList.remove("active");
      orbitBtn.setAttribute("aria-pressed", "false");
    }
  }
  if (orbitBtn) {
    orbitBtn.onclick = () => {
      orbit = !orbit;
      orbitBtn.setAttribute("aria-pressed", orbit);
      orbitBtn.classList.toggle("active", orbit);
      showToast(`Auto-Orbit: ${orbit ? "ON" : "OFF"}`);
    };
  }

  const todBtn = $("#todBtn");
  if (todBtn) {
    todBtn.onclick = () => {
      night = !night;
      applyTime();
      showToast(`Lighting: ${night ? "Night Mode" : "Daylight"}`);
    };
  }

  const replayBtn = $("#replayBtn");
  if (replayBtn) {
    replayBtn.onclick = () => {
      reveal = 0;
      showToast("Replaying city growth wave...");
    };
  }

  const snapBtn = $("#snapshotBtn");
  if (snapBtn) snapBtn.onclick = takeSnapshot;
  const fsBtn = $("#fsBtn");
  if (fsBtn) fsBtn.onclick = toggleFullscreen;

  /* Theme Toggle Button */
  const themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.onclick = toggleTheme;
  }

  /* Export Tabs */
  const styleSelect = $("#svgStyle");
  const palSelect = $("#svgPal");
  if (styleSelect) styleSelect.onchange = refreshSvg;
  if (palSelect) palSelect.onchange = refreshSvg;

  document.querySelectorAll(".export-tabs .tab-btn").forEach((btn) => {
    btn.onclick = () => {
      document
        .querySelectorAll(".export-tabs .tab-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentTab = btn.dataset.tab;
      updateExportCode();
    };
  });

  const cpSvgBtn = $("#cpsvg");
  if (cpSvgBtn) {
    cpSvgBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText($("#svgsrc").value);
        showToast("Copied embed snippet to clipboard!");
      } catch (_) {
        $("#svgsrc").select();
        showToast("Selected: press Ctrl+C");
      }
    };
  }

  const dlSvgBtn = $("#downloadSvgBtn");
  if (dlSvgBtn) dlSvgBtn.onclick = downloadSvg;

  /* Shortcuts Modal */
  const modal = $("#shortcutsModal");
  const helpBtn = $("#helpBtn");
  const closeBtn = $("#closeModal");
  if (helpBtn && modal) helpBtn.onclick = () => modal.showModal();
  if (closeBtn && modal) closeBtn.onclick = () => modal.close();
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) modal.close();
    };
  }

  /* Global Keyboard Shortcuts */
  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;

    if (e.code === "Space") {
      e.preventDefault();
      const b = $("#orbitBtn"); if (b) b.click();
    } else if (e.key === "t" || e.key === "T") {
      toggleTheme();
    } else if (e.key === "1") {
      const b = $("#camIso"); if (b) b.click();
    } else if (e.key === "2") {
      const b = $("#camTop"); if (b) b.click();
    } else if (e.key === "3") {
      const b = $("#camStreet"); if (b) b.click();
    } else if (e.key === "d" || e.key === "D") {
      const b = $("#todBtn"); if (b) b.click();
    } else if (e.key === "r" || e.key === "R") {
      const b = $("#replayBtn"); if (b) b.click();
    } else if (e.key === "s" || e.key === "S") {
      takeSnapshot();
    } else if (e.key === "f" || e.key === "F") {
      toggleFullscreen();
    } else if (e.key === "e" || e.key === "E") {
      exportSTL(currentUser || "mahesh2-lab", currentYear || "2026");
    } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      // Cycle through available year tabs
      const tabs = Array.from(document.querySelectorAll(".year-tab-btn"));
      if (!tabs.length) return;
      const idx = tabs.findIndex((t) => t.classList.contains("active"));
      const nextIdx =
        e.key === "ArrowRight"
          ? (idx + 1) % tabs.length
          : (idx - 1 + tabs.length) % tabs.length;
      tabs[nextIdx].click();
    } else if (e.key === "?") {
      if (modal) modal.showModal();
    }
  });

  renderMonthLabels();
}

/* Application Boot */
init();

// Restore saved theme or default to dark
const savedTheme = localStorage.getItem("gitskyline-theme") || localStorage.getItem("atlas-theme") || "dark";
night = (savedTheme === "dark");
applyThemeUI(savedTheme);

changed();
resize();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});

// Auto-load GitHub profile from URL query param or default to mahesh2-lab
const urlUser = new URLSearchParams(window.location.search).get("user");
const bootUser = urlUser ? urlUser.trim() : "mahesh2-lab";
doFetchUser(bootUser);
