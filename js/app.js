/* ==========================================================================
   GitSkyline — Main App Controller & Event Listeners
   Clean Architecture: Theme Engine (Light & Dark), Zero Audio SFX
   ========================================================================== */

function copyShareLink() {
  const user = currentUser;
  if (!user) {
    $("#uname").focus();
    showToast("Enter a GitHub username first");
    return;
  }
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

let siteTourTarget = null;
let siteTourHighlight = null;

function positionSiteTourCard() {
  if (!siteTourTarget) return;
  const card = $("#siteTourCard");
  const rect = siteTourTarget.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const left = Math.max(16, Math.min(innerWidth - cardRect.width - 16, rect.left + rect.width / 2 - cardRect.width / 2));
  const below = rect.bottom + cardRect.height + 20 <= innerHeight;
  const top = below
    ? rect.bottom + 12
    : Math.max(16, rect.top - cardRect.height - 12);
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  card.dataset.placement = below ? "below" : "above";
  card.style.setProperty("--tour-arrow-left", `${Math.max(16, Math.min(cardRect.width - 16, rect.left + rect.width / 2 - left))}px`);
}

function showSiteTour() {
  siteTourHighlight?.classList.remove("site-tour-highlight");
  siteTourTarget = $("#uname");
  if (!siteTourTarget) return closeSiteTour();

  siteTourTarget.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  siteTourHighlight = siteTourTarget.closest(".dev-search-bar") || siteTourTarget;
  siteTourHighlight.classList.add("site-tour-highlight");
  $("#siteTourTitle").textContent = "Enter a GitHub username";
  $("#siteTourText").textContent = "Type a username here, then select Sync to load its contribution skyline.";
  requestAnimationFrame(positionSiteTourCard);
  setTimeout(positionSiteTourCard, 350);
}

function startSiteTour() {
  const tour = $("#siteTour");
  tour.hidden = false;
  tour.setAttribute("aria-hidden", "false");
  showSiteTour();
  $("#siteTourNext").focus();
}

function closeSiteTour() {
  const tour = $("#siteTour");
  siteTourHighlight?.classList.remove("site-tour-highlight");
  siteTourHighlight = null;
  siteTourTarget = null;
  tour.hidden = true;
  tour.setAttribute("aria-hidden", "true");
  $("#startTourBtn").focus();
}

function init() {
  $("#startTourBtn").onclick = startSiteTour;
  $("#siteTourClose").onclick = closeSiteTour;
  $("#siteTourNext").onclick = closeSiteTour;
  window.addEventListener("keydown", (e) => {
    const tour = $("#siteTour");
    if (tour.hidden) return;
    if (e.key === "Escape") {
      closeSiteTour();
    } else if (e.key === "Tab") {
      const buttons = [...tour.querySelectorAll("button:not(:disabled)")];
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (!tour.contains(document.activeElement)) {
        e.preventDefault();
        $("#siteTourNext").focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
  window.addEventListener("resize", positionSiteTourCard);

  /* Real-Time Live 3D Model Plaque Username Preview */
  const unameInput = $("#uname");
  if (unameInput) {
    unameInput.addEventListener("input", (e) => {
      const val = e.target.value.trim().replace(/^@/, "");
      if (val) {
        window.currentUser = val;
        currentUser = val;
        if (window.updateModelBranding) {
          window.updateModelBranding(val, window.currentYear || "2026");
        }
      }
    });
  }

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

  /* Quick Actions: 3D Model Download, Social Card & Share Link */
  function openDownloadModal() {
    const modal = $("#downloadModal");
    if (!modal) return;
    const user = currentUser || window.currentUser || "octocat";
    const yr = currentYear || window.currentYear || "2026";
    const subtitle = $("#downloadModalSubtitle");
    if (subtitle) {
      subtitle.textContent = `@${user} • ${yr} Skyline Archive`;
    }
    modal.showModal();
  }
  window.openDownloadModal = openDownloadModal;

  const hudDlBtn = $("#downloadModelHudBtn");
  if (hudDlBtn) {
    hudDlBtn.onclick = () => openDownloadModal();
  }

  const btnStl = $("#exportStlBtn");
  if (btnStl) {
    btnStl.onclick = () => openDownloadModal();
  }

  const closeDlModal = $("#closeDownloadModal");
  if (closeDlModal) {
    closeDlModal.onclick = () => {
      const modal = $("#downloadModal");
      if (modal) modal.close();
    };
  }

  const dlModal = $("#downloadModal");
  if (dlModal) {
    dlModal.addEventListener("click", (e) => {
      const rect = dlModal.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        dlModal.close();
      }
    });
  }

  const dlGlbBtn = $("#dlGlbBtn");
  if (dlGlbBtn) {
    dlGlbBtn.onclick = () => {
      if (window.exportGLB) {
        exportGLB(currentUser || window.currentUser || "octocat", currentYear || window.currentYear || "2026");
      }
      $("#downloadModal")?.close();
    };
  }

  const dlStlBtn = $("#dlStlBtn");
  if (dlStlBtn) {
    dlStlBtn.onclick = () => {
      exportSTL(currentUser || window.currentUser || "octocat", currentYear || window.currentYear || "2026");
      $("#downloadModal")?.close();
    };
  }

  const dlObjBtn = $("#dlObjBtn");
  if (dlObjBtn) {
    dlObjBtn.onclick = () => {
      if (window.exportOBJ) {
        exportOBJ(currentUser || window.currentUser || "octocat", currentYear || window.currentYear || "2026");
      }
      $("#downloadModal")?.close();
    };
  }

  const dlPngBtn = $("#dlPngBtn");
  if (dlPngBtn) {
    dlPngBtn.onclick = () => {
      if (window.takeSnapshot) {
        takeSnapshot(currentUser || window.currentUser || "octocat", currentYear || window.currentYear || "2026");
      }
      $("#downloadModal")?.close();
    };
  }

  const btnCard = $("#exportCardBtn");
  if (btnCard) {
    btnCard.onclick = () => {
      exportSocialCard(currentUser || window.currentUser || "octocat", currentYear || window.currentYear || "2026");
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

  /* 3D Graphics Quality & Performance Buttons */
  document.querySelectorAll(".quality-btn").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.quality && window.setQuality) {
        setQuality(btn.dataset.quality);
      }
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

  /* README SVG Studio Controls & Tabs */
  [
    "#svgStyle",
    "#svgPal",
    "#svgBg",
    "#svgSpeed",
    "#svgHeader",
    "#svgRadius",
    "#svgTraffic",
    "#svgStars",
    "#svgShimmer",
  ].forEach((id) => {
    const el = $(id);
    if (el) el.onchange = refreshSvg;
  });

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

  const cpRawBtn = $("#cpRawSvgBtn");
  if (cpRawBtn) {
    cpRawBtn.onclick = copyRawSvg;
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
      openDownloadModal();
    } else if (e.key === "q" || e.key === "Q") {
      if (window.cycleQuality) cycleQuality();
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
let savedTheme = "dark";
try {
  savedTheme = localStorage.getItem("gitskyline-theme") || localStorage.getItem("atlas-theme") || "dark";
} catch (_) {}
night = (savedTheme === "dark");
applyThemeUI(savedTheme);

changed();
resize();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});

// Load a profile only when the URL names one; otherwise prompt for input.
const urlUser = new URLSearchParams(window.location.search).get("user");
if (urlUser && urlUser.trim()) doFetchUser(urlUser);
else $("#uname").focus();

let hasSeenTour = false;
try {
  hasSeenTour = localStorage.getItem("gitskyline-tour-seen") === "1";
} catch (_) {}
if (!hasSeenTour) {
  try {
    localStorage.setItem("gitskyline-tour-seen", "1");
  } catch (_) {}
  setTimeout(startSiteTour, 700);
}
