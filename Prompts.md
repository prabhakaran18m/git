# Prompts.md

## 1. Fetching User Profile & Chaining `repos_url`
**Prompt:** How do I fetch a GitHub user's profile with `fetch()` and then get their top 5 latest repositories without hardcoding a second URL?

**Solved:** Used `async/await` with `https://api.github.com/users/{username}`, then passed `user.repos_url` into `fetchUserRepositories()` with `sort=updated&direction=desc&per_page=100`, sorted by `updated_at`, and sliced the top 5.

---

## 2. Handling 404, Rate Limits & Network Errors
**Prompt:** Why doesn't `fetch()` go to the `catch` block when I search a fake username? How do I show "User Not Found" cleanly?

**Solved:** `fetch()` only rejects on network failures, not HTTP status codes. Added `if (!response.ok)` checks in `createApiError()` to throw custom messages for `404` (User Not Found), `403` (Rate Limit Exceeded), and generic errors.

---

## 3. Formatting GitHub ISO Dates
**Prompt:** The API returns dates like `2023-01-25T12:00:00Z`. How do I format them into `25 Jan 2023`?

**Solved:** Created `formatDate()` using `new Date()` and `Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })`, with a fallback for invalid or missing dates.

---

## 4. Loading Spinner & Error Box Not Hiding
**Prompt:** After fetching a profile, the "Searching GitHub profile..." spinner and empty error box stay visible. Why isn't `hidden = true` working?

**Solved:** `.state-card` had `display: flex`, which overrode the browser's default `[hidden]` rule. Added `[hidden] { display: none !important; }` in `style.css`.

---

## 5. Battle Mode & Star Calculation
**Prompt:** How do I fetch two users at once and calculate their total stars when the user profile API doesn't include it?

**Solved:** Used `Promise.all()` to fetch both user profiles in parallel, then `Promise.all()` again on their `repos_url` endpoints, and summed `stargazers_count` with `Array.reduce()`.

---

## 6. Theme, Fonts & Layout Width
**Prompt:** Change the theme to `#ffcc68`, white, and black, invert black and white, update the fonts, and reduce the extra space on the left and right.

**Solved:** Switched to a `#ffffff` background, `#000000` text, and `#ffcc68` accent, changed fonts to `Space Grotesk` and `IBM Plex Mono`, and widened `.app-shell` to `1360px`.

---
