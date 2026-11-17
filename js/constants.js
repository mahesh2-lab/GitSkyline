/* ==========================================================================
   GitSkyline — Global Constants & Shared Config
   Strict Constraints: Zero Blue Colors, Zero Gradients, Zero Round Borders
   Authentic GitHub Primer Greens & Dark Obsidian Surfaces
   ========================================================================== */

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Safe Audio SFX dummy stub (audio SFX completely removed)
window.playSfx = () => {};

// Grid Dimensions (53 weeks × 7 days = 371 days)
const W = 53;
const D = 7;
const N = W * D;
const CNT = [0, 2, 5, 9, 14];

// Authentic GitHub Contribution Greens for Dark and Light Themes
const PAL_DARK = {
  city: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  galaxy: ["#161b22", "#21262d", "#30363d", "#8b949e", "#f0f6fc"],
  garden: ["#161b22", "#194d33", "#238636", "#2ea043", "#56d364"],
};

const PAL_LIGHT = {
  city: ["#ebedf0", "#9be9a8", "#40c463", "#30a14e", "#216e39"],
  galaxy: ["#ebedf0", "#d0d7de", "#8c959f", "#57606a", "#1f2328"],
  garden: ["#ebedf0", "#b4f0c0", "#40c463", "#238636", "#196c2e"],
};

function getActivePalette(m) {
  const isLight = document.documentElement.getAttribute("data-theme") === "light";
  const dict = isLight ? PAL_LIGHT : PAL_DARK;
  return dict[m] || dict.city;
}

// Default export compatibility
const PAL = new Proxy(PAL_DARK, {
  get(target, prop) {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const dict = isLight ? PAL_LIGHT : PAL_DARK;
    return dict[prop] || dict.city;
  }
});

// SVG Color Palettes (Theme Aware)
const SP = {
  city: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
  gh: ["#161b22", "#0e4429", "#006d32", "#26a641", "#39d353"],
};

// Building Level Names
const NM = [
  "Empty Lot / Park",
  "Residential Brownstone",
  "Commercial Complex",
  "Tech Office Tower",
  "High-Rise Megatower",
];

// Building Color Tokens (Three.js standard materials — strictly no blue)
const RES = [
  "#d8caa8",
  "#c8a58a",
  "#d8d5cf",
  "#e0d8c0",
  "#b8c8b0",
  "#c88a70",
];
const GLS = ["#1a241e", "#202e24", "#29382c", "#324436"];
const TWR = ["#d8d8d8", "#e0dcd0", "#b8b8b8"];
const ROOFS = ["#8a3d34", "#30363d", "#5a4030"];
const GRN = ["#0e4429", "#006d32", "#26a641", "#39d353"];
const CARC = [
  "#c0392b", // Red
  "#e8e8e8", // White
  "#21262d", // Dark charcoal
  "#f1c40f", // Taxi yellow
  "#238636", // GitHub green
  "#7f8c8d", // Silver
  "#111418", // Obsidian black
  "#d29922", // Warm amber
];

// GitHub API quartile levels
const LVN = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

// Safe HTML Escaping Helper
function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
window.escapeHtml = escapeHtml;

// Toast notification helper
let toastTimer;
function showToast(msg) {
  const t = $("#toast");
  if (!t) return;
  const cleanMsg = String(msg).replace(/^[✓✔]\s*/, "");
  t.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="#39d353" style="vertical-align:text-bottom; margin-right:6px;" aria-hidden="true"><path d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/></svg><span>${escapeHtml(cleanMsg)}</span>`;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove("show");
  }, 2200);
}
