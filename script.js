(() => {
  "use strict";

  const GITHUB_API_BASE = "https://api.github.com";

  // Application state (scoped inside IIFE to avoid polluting global scope)
  const state = {
    mode: "explore",
    isSearchingProfile: false,
    isComparingBattle: false,
    lastSearchedUser: "",
    lastBattlePair: ""
  };

  // DOM References
  const dom = {
    tabExplore: document.getElementById("tab-explore"),
    tabBattle: document.getElementById("tab-battle"),
    viewExplore: document.getElementById("view-explore"),
    viewBattle: document.getElementById("view-battle"),

    exploreForm: document.getElementById("explore-form"),
    exploreInput: document.getElementById("explore-input"),
    exploreSubmit: document.getElementById("explore-submit"),
    exploreValidation: document.getElementById("explore-validation"),
    exploreLoading: document.getElementById("explore-loading"),
    exploreError: document.getElementById("explore-error"),
    exploreResults: document.getElementById("explore-results"),
    profileCard: document.getElementById("profile-card"),

    reposBadge: document.getElementById("repos-badge"),
    reposLoading: document.getElementById("repos-loading"),
    reposError: document.getElementById("repos-error"),
    reposEmpty: document.getElementById("repos-empty"),
    reposList: document.getElementById("repos-list"),

    battleForm: document.getElementById("battle-form"),
    battleInput1: document.getElementById("battle-input-1"),
    battleInput2: document.getElementById("battle-input-2"),
    battleSubmit: document.getElementById("battle-submit"),
    battleValidation: document.getElementById("battle-validation"),
    battleLoading: document.getElementById("battle-loading"),
    battleError: document.getElementById("battle-error"),
    battleResults: document.getElementById("battle-results"),
    battleSummary: document.getElementById("battle-summary"),
    battleArena: document.getElementById("battle-arena")
  };

  

  
  function formatDate(isoDate) {
    if (!isoDate) return "Unknown date";
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return "Unknown date";

    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(parsed);
  }

  
  function formatNumber(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return "0";
    return new Intl.NumberFormat("en-US").format(num);
  }

  
  function validateUsername(raw) {
    const username = raw.trim();
    if (!username) {
      return { valid: false, username: "", message: "Please enter a GitHub username." };
    }
    const githubUsernamePattern = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
    if (!githubUsernamePattern.test(username)) {
      return {
        valid: false,
        username,
        message: "Invalid GitHub username format. Use letters, numbers, or single hyphens."
      };
    }
    return { valid: true, username, message: "" };
  }

  
  function normalizeBlogUrl(url) {
    if (!url || !url.trim()) return "";
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }

  
  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  
  function createApiError(response, contextLabel = "GitHub") {
    if (response.status === 404) {
      const err = new Error("User Not Found");
      err.code = 404;
      err.detail = `No GitHub account matched "${contextLabel}". Check the spelling and try again.`;
      return err;
    }
    if (response.status === 403) {
      const err = new Error("API Rate Limit Exceeded");
      err.code = 403;
      err.detail =
        "GitHub's unauthenticated API rate limit (60 requests/hour) may have been exceeded. Please wait a bit and try again.";
      return err;
    }
    const err = new Error(`GitHub API Error (${response.status})`);
    err.code = response.status;
    err.detail = "Unable to retrieve data from GitHub right now. Please try again later.";
    return err;
  }

  

  
  async function fetchGitHubUser(username) {
    const response = await fetch(`${GITHUB_API_BASE}/users/${encodeURIComponent(username)}`);
    if (!response.ok) {
      throw createApiError(response, username);
    }
    return response.json();
  }

  
  async function fetchUserRepositories(reposUrl) {
    const url = new URL(reposUrl);
    url.searchParams.set("sort", "updated");
    url.searchParams.set("direction", "desc");
    url.searchParams.set("per_page", "100");

    const response = await fetch(url.toString());
    if (!response.ok) {
      throw createApiError(response, "repositories");
    }
    return response.json();
  }

  
  async function fetchBattleData(username1, username2) {
    // Fetch both user profiles simultaneously
    const [user1Response, user2Response] = await Promise.all([
      fetch(`${GITHUB_API_BASE}/users/${encodeURIComponent(username1)}`),
      fetch(`${GITHUB_API_BASE}/users/${encodeURIComponent(username2)}`)
    ]);

    if (!user1Response.ok) {
      throw createApiError(user1Response, username1);
    }
    if (!user2Response.ok) {
      throw createApiError(user2Response, username2);
    }

    const [user1, user2] = await Promise.all([user1Response.json(), user2Response.json()]);

    // Fetch both users' repositories simultaneously using their repos_url
    const reposUrl1 = `${user1.repos_url}?sort=updated&direction=desc&per_page=100`;
    const reposUrl2 = `${user2.repos_url}?sort=updated&direction=desc&per_page=100`;

    const [repos1Response, repos2Response] = await Promise.all([
      fetch(reposUrl1),
      fetch(reposUrl2)
    ]);

    if (!repos1Response.ok) {
      throw createApiError(repos1Response, `${username1} repositories`);
    }
    if (!repos2Response.ok) {
      throw createApiError(repos2Response, `${username2} repositories`);
    }

    const [repos1, repos2] = await Promise.all([repos1Response.json(), repos2Response.json()]);

    // Calculate total stars across public repositories using Array.reduce()
    const totalStars1 = repos1.reduce((total, repo) => total + (repo.stargazers_count || 0), 0);
    const totalStars2 = repos2.reduce((total, repo) => total + (repo.stargazers_count || 0), 0);

    return [
      { user: user1, repos: repos1, totalStars: totalStars1 },
      { user: user2, repos: repos2, totalStars: totalStars2 }
    ];
  }

  

  
  function renderLoading(target, isLoading) {
    if (target === "explore") {
      dom.exploreLoading.hidden = !isLoading;
      dom.exploreSubmit.disabled = isLoading;
      dom.exploreSubmit.querySelector(".btn-label").textContent = isLoading ? "Searching..." : "Search";
    } else if (target === "repos") {
      dom.reposLoading.hidden = !isLoading;
    } else if (target === "battle") {
      dom.battleLoading.hidden = !isLoading;
      dom.battleSubmit.disabled = isLoading;
      dom.battleSubmit.querySelector(".btn-label").textContent = isLoading
        ? "Comparing..."
        : "Compare Developers";
    }
  }

  
  function renderError(container, error, onRetry = null) {
    const isNetwork = error instanceof TypeError || error.name === "TypeError";
    const title = isNetwork ? "Network Error" : error.message || "Something went wrong";
    const detail = isNetwork
      ? "Unable to reach GitHub's servers. Check your internet connection and try again."
      : error.detail || "An unexpected error occurred while communicating with GitHub.";

    container.innerHTML = `
      <p class="error-title">${escapeHtml(title)}</p>
      <p class="error-desc">${escapeHtml(detail)}</p>
      ${onRetry ? '<button type="button" class="btn-secondary retry-btn">Try Again</button>' : ""}
    `;
    container.hidden = false;

    if (onRetry) {
      const retryBtn = container.querySelector(".retry-btn");
      if (retryBtn) {
        retryBtn.addEventListener("click", onRetry, { once: true });
      }
    }
  }

  
  function renderProfile(user) {
    const displayName = user.name ? escapeHtml(user.name) : escapeHtml(user.login);
    const bioHtml = user.bio
      ? `<p class="profile-bio">${escapeHtml(user.bio)}</p>`
      : `<p class="profile-bio is-muted">This developer has not added a bio yet.</p>`;

    const blogUrl = normalizeBlogUrl(user.blog);
    const locationItem = user.location
      ? `
        <span class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span>${escapeHtml(user.location)}</span>
        </span>
      `
      : "";

    const blogItem = blogUrl
      ? `
        <span class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
          </svg>
          <a href="${escapeHtml(blogUrl)}" class="meta-link" target="_blank" rel="noopener noreferrer">${escapeHtml(user.blog)}</a>
        </span>
      `
      : "";

    dom.profileCard.innerHTML = `
      <div class="profile-top">
        <img
          src="${escapeHtml(user.avatar_url)}"
          alt="${escapeHtml(user.login)}'s GitHub avatar"
          class="profile-avatar"
        />
        <div class="profile-identity">
          <div class="profile-name-row">
            <h2 class="profile-name">${displayName}</h2>
            <span class="profile-joined">Joined ${escapeHtml(formatDate(user.created_at))}</span>
          </div>
          <a
            href="${escapeHtml(user.html_url)}"
            class="profile-login"
            target="_blank"
            rel="noopener noreferrer"
          >@${escapeHtml(user.login)}</a>
          ${bioHtml}
        </div>
      </div>

      <div class="profile-stats">
        <div class="stat-item">
          <span class="stat-label">Public Repos</span>
          <span class="stat-value">${formatNumber(user.public_repos)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Followers</span>
          <span class="stat-value">${formatNumber(user.followers)}</span>
        </div>
        <div class="stat-item">
          <span class="stat-label">Following</span>
          <span class="stat-value">${formatNumber(user.following)}</span>
        </div>
      </div>

      <div class="profile-meta">
        ${locationItem}
        ${blogItem}
        <a
          href="${escapeHtml(user.html_url)}"
          class="profile-ext-link"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>View on GitHub</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </a>
      </div>
    `;
  }

  
  function renderRepositories(repositories) {
    dom.reposError.hidden = true;
    dom.reposEmpty.hidden = true;
    dom.reposList.innerHTML = "";

    if (!Array.isArray(repositories) || repositories.length === 0) {
      dom.reposBadge.hidden = true;
      dom.reposEmpty.hidden = false;
      return;
    }

    // Sort by updated_at descending and take the top 5
    const latestFive = [...repositories]
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, 5);

    dom.reposBadge.textContent = `Showing ${latestFive.length} of ${formatNumber(repositories.length)}`;
    dom.reposBadge.hidden = false;

    dom.reposList.innerHTML = latestFive
      .map((repo) => {
        const descHtml = repo.description
          ? `<p class="repo-desc">${escapeHtml(repo.description)}</p>`
          : `<p class="repo-desc is-muted">No description provided.</p>`;

        const languageHtml = repo.language
          ? `<span class="repo-stat"><span class="lang-dot" aria-hidden="true"></span>${escapeHtml(repo.language)}</span>`
          : "";

        return `
          <article class="repo-card">
            <div class="repo-top">
              <a
                href="${escapeHtml(repo.html_url)}"
                class="repo-name"
                target="_blank"
                rel="noopener noreferrer"
              >${escapeHtml(repo.name)}</a>
              <span class="repo-updated">Updated ${escapeHtml(formatDate(repo.updated_at))}</span>
            </div>
            ${descHtml}
            <div class="repo-footer">
              ${languageHtml}
              <span class="repo-stat" title="Stars">★ ${formatNumber(repo.stargazers_count)}</span>
              <span class="repo-stat" title="Forks">⑂ ${formatNumber(repo.forks_count)}</span>
            </div>
          </article>
        `;
      })
      .join("");
  }

  
  function renderBattleResults(devA, devB) {
    let outcomeA = "draw";
    let outcomeB = "draw";
    let verdictText = `Draw! Both developers have ${formatNumber(devA.totalStars)} stars.`;
    let isDraw = true;

    if (devA.totalStars > devB.totalStars) {
      outcomeA = "winner";
      outcomeB = "loser";
      verdictText = `Winner: ${devA.user.login} (+${formatNumber(devA.totalStars - devB.totalStars)} stars)`;
      isDraw = false;
    } else if (devB.totalStars > devA.totalStars) {
      outcomeA = "loser";
      outcomeB = "winner";
      verdictText = `Winner: ${devB.user.login} (+${formatNumber(devB.totalStars - devA.totalStars)} stars)`;
      isDraw = false;
    }

    dom.battleSummary.innerHTML = `
      <div class="summary-scores">
        <span>${escapeHtml(devA.user.login)}: <strong>${formatNumber(devA.totalStars)} Stars</strong></span>
        <span>${escapeHtml(devB.user.login)}: <strong>${formatNumber(devB.totalStars)} Stars</strong></span>
      </div>
      <div class="summary-verdict ${isDraw ? "is-draw" : ""}">${escapeHtml(verdictText)}</div>
    `;

    const cards = [
      { data: devA, outcome: outcomeA },
      { data: devB, outcome: outcomeB }
    ];

    dom.battleArena.innerHTML = cards
      .map(({ data, outcome }) => {
        const { user, totalStars } = data;
        const badgeLabel = outcome === "winner" ? "Winner" : outcome === "loser" ? "Loser" : "Draw";
        const displayName = user.name ? escapeHtml(user.name) : escapeHtml(user.login);

        return `
          <article class="battle-card is-${outcome}">
            <div class="battle-card-head">
              <div class="battle-user">
                <img
                  src="${escapeHtml(user.avatar_url)}"
                  alt="${escapeHtml(user.login)}'s GitHub avatar"
                  class="battle-avatar"
                />
                <div style="min-width: 0;">
                  <h2 class="battle-name">${displayName}</h2>
                  <a
                    href="${escapeHtml(user.html_url)}"
                    class="battle-login"
                    target="_blank"
                    rel="noopener noreferrer"
                  >@${escapeHtml(user.login)}</a>
                </div>
              </div>
              <span class="outcome-badge ${outcome}">${badgeLabel}</span>
            </div>

            <div class="battle-metrics">
              <div class="stat-item">
                <span class="stat-label">Total Stars</span>
                <span class="stat-value">${formatNumber(totalStars)}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Public Repos</span>
                <span class="stat-value">${formatNumber(user.public_repos)}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Followers</span>
                <span class="stat-value">${formatNumber(user.followers)}</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    dom.battleResults.hidden = false;
  }

  

  
  function switchMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;

    const isExplore = mode === "explore";
    dom.tabExplore.classList.toggle("is-active", isExplore);
    dom.tabExplore.setAttribute("aria-selected", String(isExplore));
    dom.tabBattle.classList.toggle("is-active", !isExplore);
    dom.tabBattle.setAttribute("aria-selected", String(!isExplore));

    dom.viewExplore.hidden = !isExplore;
    dom.viewExplore.classList.toggle("is-active", isExplore);
    dom.viewBattle.hidden = isExplore;
    dom.viewBattle.classList.toggle("is-active", !isExplore);
  }

  
  async function handleProfileSearch(event, forceRetry = false) {
    if (event) event.preventDefault();
    if (state.isSearchingProfile) return;

    const check = validateUsername(dom.exploreInput.value);
    if (!check.valid) {
      dom.exploreValidation.textContent = check.message;
      dom.exploreValidation.hidden = false;
      return;
    }

    dom.exploreValidation.hidden = true;

    // Prevent unnecessary duplicate requests for the same username
    if (!forceRetry && check.username.toLowerCase() === state.lastSearchedUser && !dom.exploreResults.hidden) {
      return;
    }

    state.isSearchingProfile = true;
    dom.exploreError.hidden = true;
    dom.exploreResults.hidden = true;
    renderLoading("explore", true);

    try {
      const user = await fetchGitHubUser(check.username);
      state.lastSearchedUser = check.username.toLowerCase();

      renderProfile(user);
      dom.exploreResults.hidden = false;
      renderLoading("explore", false);

      // Fetch repositories separately using user.repos_url
      renderLoading("repos", true);
      dom.reposError.hidden = true;
      dom.reposEmpty.hidden = true;
      dom.reposList.innerHTML = "";

      try {
        const repositories = await fetchUserRepositories(user.repos_url);
        renderRepositories(repositories);
      } catch (repoError) {
        renderError(dom.reposError, repoError, () => handleProfileSearch(null, true));
      } finally {
        renderLoading("repos", false);
      }
    } catch (error) {
      renderLoading("explore", false);
      renderError(dom.exploreError, error, () => handleProfileSearch(null, true));
    } finally {
      state.isSearchingProfile = false;
    }
  }

  
  async function handleBattleComparison(event, forceRetry = false) {
    if (event) event.preventDefault();
    if (state.isComparingBattle) return;

    const check1 = validateUsername(dom.battleInput1.value);
    const check2 = validateUsername(dom.battleInput2.value);

    if (!check1.valid) {
      dom.battleValidation.textContent = `Developer A: ${check1.message}`;
      dom.battleValidation.hidden = false;
      return;
    }
    if (!check2.valid) {
      dom.battleValidation.textContent = `Developer B: ${check2.message}`;
      dom.battleValidation.hidden = false;
      return;
    }
    if (check1.username.toLowerCase() === check2.username.toLowerCase()) {
      dom.battleValidation.textContent = "Please enter two different GitHub usernames to battle.";
      dom.battleValidation.hidden = false;
      return;
    }

    dom.battleValidation.hidden = true;

    const pairKey = `${check1.username.toLowerCase()}::${check2.username.toLowerCase()}`;
    if (!forceRetry && pairKey === state.lastBattlePair && !dom.battleResults.hidden) {
      return;
    }

    state.isComparingBattle = true;
    dom.battleError.hidden = true;
    dom.battleResults.hidden = true;
    renderLoading("battle", true);

    try {
      const [devA, devB] = await fetchBattleData(check1.username, check2.username);
      state.lastBattlePair = pairKey;
      renderBattleResults(devA, devB);
    } catch (error) {
      renderError(dom.battleError, error, () => handleBattleComparison(null, true));
    } finally {
      renderLoading("battle", false);
      state.isComparingBattle = false;
    }
  }

  

  dom.tabExplore.addEventListener("click", () => switchMode("explore"));
  dom.tabBattle.addEventListener("click", () => switchMode("battle"));

  dom.exploreForm.addEventListener("submit", (e) => handleProfileSearch(e));
  dom.battleForm.addEventListener("submit", (e) => handleBattleComparison(e));
})();
