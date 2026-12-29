# GitRena — GitHub Profile Explorer & Battle Arena

GitRena is a responsive web application that connects directly to the official GitHub REST API to explore developer profiles, inspect their latest public repositories, and compare two developers head-to-head in Battle Mode.

## Live Demo

- **Live URL:** [https://git-rosy-sigma.vercel.app/]([https://your-live-url.com](https://git-rosy-sigma.vercel.app/))

## Screenshot

![GitRena Screenshot](./screenshot.png)

## Features

- **Explore Mode (Profile & Repositories)**
  - Search any public GitHub username with Enter-key support and input validation.
  - Real-time loading indicator (`Searching GitHub profile...`) and duplicate-request prevention.
  - Displays avatar, full name, `@username`, bio, formatted join date (`25 Jan 2023`), location, clickable portfolio URL, public repositories count, followers, following, and external GitHub profile link.
  - Fetches public repositories dynamically from the user's `repos_url` and displays the top 5 most recently updated repositories with description, language, stars, forks, and last updated date.
  - Dedicated error handling for `404 User Not Found`, `403 Rate Limit Exceeded`, network errors, and empty repository lists.
- **Battle Mode (Battle Arena)**
  - Compare two GitHub developers simultaneously using `Promise.all()`.
  - Aggregates total repository stars via `Array.prototype.reduce()`.
  - Side-by-side comparison cards with clear Winner (emerald), Loser (red), and Draw (neutral) states.

## Technologies

- **HTML5** (semantic markup, accessible ARIA attributes)
- **CSS3** (custom properties, Flexbox, CSS Grid, responsive breakpoints)
- **Vanilla JavaScript (ES6+)** (native `fetch()`, `async/await`, `try/catch`, `Promise.all()`, `Intl.DateTimeFormat`, `Array.map/sort/reduce`)
- **Official GitHub REST API** (`https://api.github.com`)

## How to Run

No build step or package manager is required.

1. Open `index.html` directly in any modern web browser, **or**
2. Serve the folder locally with a static server (for example, `npx serve .` or VS Code Live Server).

## GitHub API Integration

- **User Profile:** `GET https://api.github.com/users/{username}`
- **User Repositories:** `GET {user.repos_url}?sort=updated&direction=desc&per_page=100`
- **Battle Mode:** Parallel `Promise.all()` requests for both user profiles, followed by parallel `Promise.all()` requests for both users' repositories.

> **Note:** Unauthenticated GitHub REST API requests are rate-limited to 60 requests per hour per IP address.

## Application Architecture

- `index.html` — Semantic layout for the top navigation, Explore Mode, and Battle Mode.
- `style.css` — Dark-first theme, responsive grid/flex layouts, and state styling.
- `script.js` — Modular IIFE organized into:
  - **Utility functions:** `formatDate()`, `formatNumber()`, `validateUsername()`, `normalizeBlogUrl()`, `escapeHtml()`, `createApiError()`
  - **API functions:** `fetchGitHubUser()`, `fetchUserRepositories()`, `fetchBattleData()`
  - **Rendering functions:** `renderProfile()`, `renderRepositories()`, `renderBattleResults()`, `renderLoading()`, `renderError()`
  - **Event handlers:** `handleProfileSearch()`, `handleBattleComparison()`, `switchMode()`
