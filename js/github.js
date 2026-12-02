function showCityLoader(username, stepText, progressPercent = 25) {
  const loader = $("#cityLoader");
  if (!loader) return;
  const sub = $("#loaderSubText");
  const bar = $("#loaderProgressBar");
  const meta = $("#loaderMetaText");
  if (sub)
    sub.textContent =
      stepText || `Querying GitHub activity graph for @${username}...`;
  if (bar) bar.style.width = `${progressPercent}%`;
  if (meta && username)
    meta.innerHTML = `Synthesizing <strong>@${escapeHtml(username)}</strong> &bull; Procedural 3D Skyline`;
  loader.classList.remove("error");
  loader.classList.add("active");
}

function updateCityLoader(stepText, progressPercent) {
  const sub = $("#loaderSubText");
  const bar = $("#loaderProgressBar");
  if (sub && stepText) sub.textContent = stepText;
  if (bar && progressPercent != null) bar.style.width = `${progressPercent}%`;
}

function hideCityLoader() {
  const loader = $("#cityLoader");
  if (!loader) return;
  const bar = $("#loaderProgressBar");
  if (bar) bar.style.width = "100%";
  setTimeout(() => {
    loader.classList.remove("active");
  }, 240);
}

function showCityLoaderError(username, errorMsg) {
  const loader = $("#cityLoader");
  if (!loader) return;
  loader.classList.add("active", "error");
  const sub = $("#loaderSubText");
  const meta = $("#loaderMetaText");
  if (sub)
    sub.textContent =
      errorMsg || `Could not fetch GitHub activity for @${username}`;
  if (meta) {
    const retry = document.createElement("button");
    retry.className = "btn btn-sm";
    retry.textContent = "Retry";
    retry.addEventListener("click", () => doFetchUser(username));

    const demo = document.createElement("button");
    demo.className = "btn btn-sm";
    demo.style.marginLeft = "6px";
    demo.textContent = "Load Demo City";
    demo.addEventListener("click", () => doFetchUser("octocat"));

    meta.replaceChildren(retry, demo);
  }
}

async function doFetchUser(userOverride) {
  const input = $("#uname");
  const user = (userOverride ?? input.value).trim().replace(/^@/, "");
  if (!user) {
    input.focus();
    showToast("Enter a GitHub username first");
    return;
  }
  input.value = user;
  const msg = $("#impmsg");
  const btn = $("#fetchBtn");
  const origText = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<svg class="spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" stroke-opacity=".25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg> <span>Syncing...</span>`;
  }
  if (msg) {
    msg.className = "dev-sync-badge loading active";
    msg.innerHTML = `<svg class="spin" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10" stroke-opacity=".25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg> <span>Querying GitHub activity graph for <strong>@${escapeHtml(user)}</strong>...</span>`;
  }

  showCityLoader(
    user,
    "Querying GitHub activity graph (53 weeks × 7 days)...",
    20,
  );

  try {
    let data;
    const isDemoUser = user.toLowerCase() === "octocat";
    if (isDemoUser) {
      data = generateDemoContributions();
    } else {
      const response = await fetch(
        `https://github-contributions-api.jogruber.de/v4/${encodeURIComponent(user)}`,
      );
      if (!response.ok) {
        if (response.status === 403 || response.status === 429) {
          throw new Error(
            `The contribution service denied the request (HTTP ${response.status}). Retry shortly or load the sample city.`,
          );
        }
        if (response.status === 404) {
          throw new Error(
            `No public contribution data was found for @${user}. Check the username or load the sample city.`,
          );
        }
        throw new Error(
          `The contribution service returned HTTP ${response.status}. Retry or load the sample city.`,
        );
      }

      data = await response.json();
      if (
        !data ||
        !data.total ||
        typeof data.total !== "object" ||
        Array.isArray(data.total) ||
        !Array.isArray(data.contributions)
      ) {
        throw new Error(
          "The contribution service returned unexpected data. Retry or load the sample city.",
        );
      }
    }

    currentUser = user;
    window.currentUser = user;
    $(".getting-started")?.remove();
    if (window.updateModelBranding) {
      window.updateModelBranding(
        user,
        currentYear || window.currentYear || "2026",
      );
    }

    if (window.history && window.history.replaceState) {
      try {
        const url = new URL(window.location);
        url.searchParams.set("user", user);
        window.history.replaceState({}, "", url);
      } catch (_) {}
    }

    allYearsData = data;
    window.allYearsData = allYearsData;
    userProfile = null;
    const profileCard = $("#userProfileCard");
    if (profileCard) profileCard.style.display = "none";
    const reposSection = $("#reposSection");
    if (reposSection) reposSection.style.display = "none";

    updateCityLoader("Analyzing commit velocity & longest streaks...", 55);

    try {
      const profileRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(user)}`,
      );
      if (profileRes.ok) {
        userProfile = await profileRes.json();
        renderUserProfileCard(userProfile);
      }
    } catch (_) {}

    try {
      const reposRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(user)}/repos?sort=updated&per_page=4`,
      );
      if (reposRes.ok) {
        const repos = await reposRes.json();
        renderUserRepos(repos);
      }
    } catch (_) {}

    updateCityLoader("Constructing 3D procedural voxel skyline...", 85);

    renderYearTabs(data.total);

    const urlYear = new URLSearchParams(window.location.search).get("year");
    const availableYears = Object.keys(data.total || {}).sort(
      (a, b) => +b - +a,
    );
    const currentCalYear = String(new Date().getFullYear());
    const mostRecentActiveYear = availableYears.find(
      (y) => (data.total[y] || 0) > 0,
    );

    let targetYear;
    if (urlYear && (availableYears.includes(urlYear) || urlYear === "last")) {
      targetYear = urlYear;
    } else if (data.total && data.total[currentCalYear] > 0) {
      targetYear = currentCalYear;
    } else if (mostRecentActiveYear) {
      targetYear = mostRecentActiveYear;
    } else {
      targetYear = availableYears[0] || "last";
    }
    setYear(targetYear);

    if (msg) {
      msg.className = isDemoUser ? "dev-sync-badge active" : "dev-sync-badge";
      msg.textContent = isDemoUser
        ? "Sample contributions — not fetched from GitHub."
        : "";
    }
    showToast(
      isDemoUser
        ? "Showing sample contributions for @octocat."
        : `Loaded @${user}'s contribution graph!`,
    );
    hideCityLoader();
  } catch (err) {
    const errorMessage =
      err instanceof TypeError
        ? "Unable to reach the contribution service. Check your connection and retry, or load the sample city."
        : err instanceof Error
          ? err.message
          : "The contribution data could not be loaded.";
    const previousProfileMessage =
      allYearsData && currentUser
        ? ` The previous skyline for @${currentUser} remains displayed.`
        : "";
    const errorDetails = `${errorMessage}${previousProfileMessage}`;
    if (msg) {
      msg.className = "dev-sync-badge error active";
      msg.innerHTML = `<strong>Unable to load real contributions:</strong> ${escapeHtml(errorDetails)}`;
    }
    showCityLoaderError(user, errorDetails);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<span>Sync</span> <kbd class="dev-search-kbd">↵</kbd>`;
    }
  }
}

function renderYearTabs(totals) {
  const container = $("#yearTabs");
  if (!container) return;

  const years = Object.keys(totals || {}).sort((a, b) => +b - +a);
  let html = "";

  for (const yr of years) {
    const cnt = totals[yr] || 0;
    html += `
      <button type="button" class="year-tab-btn ${yr === currentYear ? "active" : ""}" data-year="${escapeHtml(yr)}" aria-pressed="${yr === currentYear}" title="${escapeHtml(yr)}: ${cnt.toLocaleString()} contributions">
        <span class="year-label">${escapeHtml(yr)}</span>
        <span class="year-count">${cnt.toLocaleString()}</span>
      </button>
    `;
  }

  html += `
    <button type="button" class="year-tab-btn ${currentYear === "last" ? "active" : ""}" data-year="last" aria-pressed="${currentYear === "last"}" title="Rolling last 12 months">
      <span class="year-label">Last 12M</span>
    </button>
  `;

  container.innerHTML = html;
}

function renderUserProfileCard(p) {
  const card = $("#userProfileCard");
  if (!card || !p) return;

  const avatar = $("#userAvatar");
  if (avatar) {
    avatar.src = p.avatar_url || "gitskyline-logo.svg";
    avatar.alt = p.avatar_url
      ? `${p.login || "User"}'s GitHub Avatar`
      : "GitSkyline profile placeholder";
  }

  const nameEl = $("#userName");
  if (nameEl) nameEl.textContent = p.name || p.login || "";

  const handleEl = $("#userHandle");
  if (handleEl) handleEl.textContent = p.login || "";

  const ghLink = $("#userGithubLink");
  if (ghLink) ghLink.href = p.html_url || `https://github.com/${p.login}`;

  const bioEl = $("#userBio");
  if (bioEl) {
    bioEl.textContent = p.bio || "GitHub Developer";
    bioEl.style.display = p.bio ? "block" : "none";
  }

  const chipsEl = $("#userMetaChips");
  if (chipsEl) {
    const chips = [];
    if (p.location) {
      chips.push(
        `<svg class="octicon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="m12.596 11.596-3.535 3.536a1.5 1.5 0 0 1-2.122 0l-3.535-3.536a6.5 6.5 0 1 1 9.192-9.192 6.5 6.5 0 0 1 0 9.192Zm-1.06-8.132a5 5 0 1 0-7.072 7.072L8 14.07l3.536-3.534a5 5 0 0 0 0-7.072ZM8 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z"/></svg><span>${escapeHtml(p.location)}</span>`,
      );
    }
    if (p.public_repos != null) {
      chips.push(
        `<svg class="octicon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25H12v2H5.25a.25.25 0 0 1-.25-.25Z"/></svg><span>${p.public_repos} Repos</span>`,
      );
    }
    if (p.followers != null) {
      chips.push(
        `<svg class="octicon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M2 5.5a3.5 3.5 0 1 1 5.898 2.549 5.508 5.508 0 0 1 3.034 4.084.75.75 0 1 1-1.482.235 4.002 4.002 0 0 0-7.898 0 .75.75 0 0 1-1.482-.236A5.507 5.507 0 0 1 3.102 8.05 3.493 3.493 0 0 1 2 5.5ZM11 4a3.001 3.001 0 0 1 2.22 5.018 5.01 5.01 0 0 1 2.56 3.012.75.75 0 0 1-1.492.38 3.51 3.51 0 0 0-2.008-2.433.75.75 0 0 1-.41-.973A1.5 1.5 0 1 0 9.4 6.309a.75.75 0 0 1-.995-.452A3.002 3.002 0 0 1 11 4ZM5.5 3.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg><span>${p.followers} Followers</span>`,
      );
    }
    if (p.blog) {
      const blogUrl = p.blog.startsWith("http") ? p.blog : `https://${p.blog}`;
      chips.push(
        `<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener" style="color:inherit; text-decoration:none; display:inline-flex; align-items:center; gap:4px;"><svg class="octicon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="m7.775 3.275 1.25-1.25a3.5 3.5 0 1 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018 1.998 1.998 0 0 0 2.83 0l2.5-2.5a2.002 2.002 0 0 0-2.83-2.83l-1.25 1.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042Zm-4.69 9.64a3.5 3.5 0 0 0 4.95 0l2.5-2.5a3.5 3.5 0 0 0-4.95-4.95l-1.25 1.25a.75.75 0 0 0 1.06 1.06l1.25-1.25a2 2 0 0 1 2.83 2.83l-2.5 2.5a2 2 0 0 1-2.83 0 .75.75 0 0 0-1.06 1.06Z"/></svg><span>${escapeHtml(p.blog.replace(/^https?:\/\//, ""))}</span></a>`,
      );
    }
    chipsEl.innerHTML = chips
      .map((c) => `<span class="user-meta-chip">${c}</span>`)
      .join("");
  }

  card.style.display = "flex";
}

function renderUserRepos(repos) {
  const container = $("#userReposList");
  const section = $("#reposSection");
  if (!container || !section) return;

  if (!repos || !repos.length) {
    section.style.display = "none";
    return;
  }

  const LANG_COLORS = {
    TypeScript: "#2ea043",
    JavaScript: "#f1e05a",
    Python: "#d29922",
    Kotlin: "#A97BFF",
    HTML: "#e34c26",
    CSS: "#563d7c",
    Rust: "#dea584",
    Go: "#39d353",
    C: "#555555",
    "C++": "#f34b7d",
  };

  let html = "";
  repos.forEach((r) => {
    const langColor = LANG_COLORS[r.language] || "#8b949e";
    const desc = r.description
      ? r.description.length > 55
        ? r.description.slice(0, 52) + "..."
        : r.description
      : "Public repository";
    html += `
      <div class="repo-card">
        <div class="repo-header-line">
          <a class="repo-name-link" href="${escapeHtml(r.html_url)}" target="_blank" rel="noopener">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
            <span>${escapeHtml(r.name)}</span>
          </a>
          <span class="repo-visibility">${r.private ? "Private" : "Public"}</span>
        </div>
        <p class="repo-desc">${escapeHtml(desc)}</p>
        <div class="repo-meta-line">
          ${r.language ? `<span class="repo-lang"><span class="lang-dot" style="background-color:${langColor};"></span>${escapeHtml(r.language)}</span>` : ""}
          ${r.stargazers_count > 0 ? `<span class="repo-stars"><svg class="octicon" viewBox="0 0 16 16" width="12" height="12" fill="currentColor" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg> <span>${r.stargazers_count}</span></span>` : ""}
          <span class="repo-updated">${escapeHtml(formatRelativeTime(r.updated_at))}</span>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
  section.style.display = "block";
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 864e5);
  if (days <= 0) return "today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

window.doFetchUser = doFetchUser;
window.renderYearTabs = renderYearTabs;
window.renderUserProfileCard = renderUserProfileCard;
window.renderUserRepos = renderUserRepos;
