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
    navigator.clipboard
      .writeText(url)
      .then(() => {
        showToast(`Copied shareable link: ${url}`);
      })
      .catch(() => {
        showToast(`Share URL: ${url}`);
      });
  } else {
    showToast(`Share URL: ${url}`);
  }
}
window.copyShareLink = copyShareLink;

function applyThemeUI(theme) {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem("gitskyline-theme", theme);
  } catch (_) {}

  const themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.setAttribute(
      "title",
      isLight ? "Switch to Dark Mode (T)" : "Switch to Light Mode (T)",
    );
    themeBtn.setAttribute(
      "aria-label",
      isLight ? "Switch to Dark Mode" : "Switch to Light Mode",
    );

    const icon = $("#themeBtnIcon");
    if (icon) {
      if (isLight) {
        icon.innerHTML = `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>`;
      } else {
        icon.innerHTML = `<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line>`;
      }
    }
    const text = $("#themeBtnText");
    if (text) {
      text.textContent = isLight ? "Dark Mode" : "Light Mode";
    }
  }

  if (window.applyTime) {
    applyTime();
  }

  if (window.drawEd) {
    drawEd();
  }

  if (window.refreshSvg) {
    refreshSvg();
  }
}
window.applyThemeUI = applyThemeUI;

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  night = next === "dark";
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
  const left = Math.max(
    16,
    Math.min(
      innerWidth - cardRect.width - 16,
      rect.left + rect.width / 2 - cardRect.width / 2,
    ),
  );
  const below = rect.bottom + cardRect.height + 20 <= innerHeight;
  const top = below
    ? rect.bottom + 12
    : Math.max(16, rect.top - cardRect.height - 12);
  card.style.left = `${left}px`;
  card.style.top = `${top}px`;
  card.dataset.placement = below ? "below" : "above";
  card.style.setProperty(
    "--tour-arrow-left",
    `${Math.max(16, Math.min(cardRect.width - 16, rect.left + rect.width / 2 - left))}px`,
  );
}

function showSiteTour() {
  siteTourHighlight?.classList.remove("site-tour-highlight");
  siteTourTarget = $("#uname");
  if (!siteTourTarget) return closeSiteTour();

  siteTourTarget.scrollIntoView({
    behavior: "smooth",
    block: "center",
    inline: "nearest",
  });
  siteTourHighlight =
    siteTourTarget.closest(".dev-search-bar") || siteTourTarget;
  siteTourHighlight.classList.add("site-tour-highlight");
  $("#siteTourTitle").textContent = "Enter a GitHub username";
  $("#siteTourText").textContent =
    "Type a username here, then select Sync to load its contribution skyline.";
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

  const mobileControls = $("#mobileControls");
  if (mobileControls) {
    const compactLayout = window.matchMedia("(max-width: 768px)");
    const updateControlsLayout = () => {
      mobileControls.open = !compactLayout.matches;
    };
    updateControlsLayout();
    if (compactLayout.addEventListener) {
      compactLayout.addEventListener("change", updateControlsLayout);
    } else {
      compactLayout.addListener(updateControlsLayout);
    }
  }

  const yearTabs = $("#yearTabs");
  if (yearTabs) {
    yearTabs.onclick = (e) => {
      const btn = e.target.closest(".year-tab-btn");
      if (btn && btn.dataset.year) {
        setYear(btn.dataset.year);
        showToast(
          `Viewing: ${btn.dataset.year === "last" ? "Last 12 Months" : btn.dataset.year}`,
        );
      }
    };
  }

  function openDownloadModal() {
    const modal = $("#downloadModal");
    if (!modal) return;
    if (!allYearsData) {
      showToast("Sync a profile before exporting.");
      return;
    }
    const user = currentUser || window.currentUser;
    const yr = currentYear || window.currentYear;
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
        exportGLB(
          currentUser || window.currentUser || "octocat",
          currentYear || window.currentYear || "2026",
        );
      }
      $("#downloadModal")?.close();
    };
  }

  const dlStlBtn = $("#dlStlBtn");
  if (dlStlBtn) {
    dlStlBtn.onclick = () => {
      exportSTL(
        currentUser || window.currentUser || "octocat",
        currentYear || window.currentYear || "2026",
      );
      $("#downloadModal")?.close();
    };
  }

  const dlObjBtn = $("#dlObjBtn");
  if (dlObjBtn) {
    dlObjBtn.onclick = () => {
      if (window.exportOBJ) {
        exportOBJ(
          currentUser || window.currentUser || "octocat",
          currentYear || window.currentYear || "2026",
        );
      }
      $("#downloadModal")?.close();
    };
  }

  const dlPngBtn = $("#dlPngBtn");
  if (dlPngBtn) {
    dlPngBtn.onclick = () => {
      if (window.takeSnapshot) {
        takeSnapshot(
          currentUser || window.currentUser || "octocat",
          currentYear || window.currentYear || "2026",
        );
      }
      $("#downloadModal")?.close();
    };
  }

  const btnCard = $("#exportCardBtn");
  if (btnCard) {
    btnCard.onclick = () => {
      if (!allYearsData) {
        showToast("Sync a profile before exporting.");
        return;
      }
      exportSocialCard(
        currentUser || window.currentUser,
        currentYear || window.currentYear,
      );
    };
  }

  const btnShare = $("#shareCityBtn");
  if (btnShare) {
    btnShare.onclick = () => {
      copyShareLink();
    };
  }

  const camIso = $("#camIso");
  if (camIso) camIso.onclick = () => setCameraPreset("iso");
  const camTop = $("#camTop");
  if (camTop) camTop.onclick = () => setCameraPreset("top");
  const camStreet = $("#camStreet");
  if (camStreet) camStreet.onclick = () => setCameraPreset("street");
  const camTour = $("#camTour");
  if (camTour) camTour.onclick = () => setCameraPreset("tour");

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
          streak: "Filtered: Longest continuous coding streak",
        };
        showToast(labels[chip.dataset.filter] || "Filter updated");
      }
    };
  }

  document.querySelectorAll(".height-btn").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.scale) setHeightScale(btn.dataset.scale);
    };
  });

  document.querySelectorAll(".quality-btn").forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.quality && window.setQuality) {
        setQuality(btn.dataset.quality);
      }
    };
  });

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
  if (orbitBtn) {
    orbitBtn.onclick = () => {
      if (
        !orbit &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        showToast("Auto-Orbit is disabled while reduced motion is enabled.");
        return;
      }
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
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showToast("Replay is disabled while reduced motion is enabled.");
        return;
      }
      reveal = 0;
      showToast("Replaying city growth wave...");
    };
  }

  const snapBtn = $("#snapshotBtn");
  if (snapBtn) snapBtn.onclick = takeSnapshot;
  const fsBtn = $("#fsBtn");
  if (fsBtn) fsBtn.onclick = toggleFullscreen;

  const themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.onclick = toggleTheme;
  }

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
      if (!allYearsData) {
        showToast("Sync a profile to generate embed code.");
        return;
      }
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

  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select, [contenteditable=true]"))
      return;

    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const focusedTab = e.target.closest(".year-tab-btn");
      if (!focusedTab) return;

      const tabs = Array.from(document.querySelectorAll(".year-tab-btn"));
      const idx = tabs.indexOf(focusedTab);
      if (idx < 0 || !tabs.length) return;
      const nextIdx =
        e.key === "ArrowRight"
          ? (idx + 1) % tabs.length
          : (idx - 1 + tabs.length) % tabs.length;
      e.preventDefault();
      tabs[nextIdx].focus();
      tabs[nextIdx].click();
      return;
    }

    if (e.target.closest("button, a, [role=button]")) return;

    if (e.code === "Space") {
      e.preventDefault();
      const b = $("#orbitBtn");
      if (b) b.click();
    } else if (e.key === "t" || e.key === "T") {
      toggleTheme();
    } else if (e.key === "1") {
      const b = $("#camIso");
      if (b) b.click();
    } else if (e.key === "2") {
      const b = $("#camTop");
      if (b) b.click();
    } else if (e.key === "3") {
      const b = $("#camStreet");
      if (b) b.click();
    } else if (e.key === "d" || e.key === "D") {
      const b = $("#todBtn");
      if (b) b.click();
    } else if (e.key === "r" || e.key === "R") {
      const b = $("#replayBtn");
      if (b) b.click();
    } else if (e.key === "s" || e.key === "S") {
      takeSnapshot();
    } else if (e.key === "f" || e.key === "F") {
      toggleFullscreen();
    } else if (e.key === "e" || e.key === "E") {
      openDownloadModal();
    } else if (e.key === "q" || e.key === "Q") {
      if (window.cycleQuality) cycleQuality();
    } else if (e.key === "?") {
      if (modal) modal.showModal();
    }
  });

  renderMonthLabels();
}

init();

let savedTheme = "dark";
try {
  savedTheme =
    localStorage.getItem("gitskyline-theme") ||
    localStorage.getItem("atlas-theme") ||
    "dark";
} catch (_) {}
night = savedTheme === "dark";
applyThemeUI(savedTheme);

changed();
resize();
requestAnimationFrame((t) => {
  last = t;
  frame(t);
});

const urlUser = new URLSearchParams(window.location.search).get("user");
if (urlUser && urlUser.trim()) doFetchUser(urlUser);
