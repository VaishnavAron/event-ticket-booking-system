# Frontend development roadmap

Status: F0, F1, F2, F3 and F4 complete and independently verified. Remaining work requires explicit feature authorization. This document alone does not authorize implementation or commits.

**Feature-level human control:** After explicit authorization of a frontend feature, Antigravity may execute individual TDD cycles and create properly attributed commits within that feature. The user approves requirements and architecture, independently verifies the feature and approves the next feature. No simultaneous Git writers; no destructive Git operations or shared-file edits. F0 and the first supervised F1 cycle retain their actual manual history.

## 1. Sources and scope
Read the assessment PDF, current root AGENTS.md, docs/API_CONTRACT.md and docs/BACKEND_TASKS.md. The assessment takes precedence. Verify the current local contract against backend implementation before integration; the planning copy may be older than the code. Ask before changing contracts or backend files. Work only on the authorized feature and stage only frontend-related paths. Do not initialize a nested Git repository.

Required: React SPA using HTML5, CSS3 and Tailwind; registration/login; upcoming events; search and filters; quantity booking with sold-out/past protection; own bookings and eligible cancellation; admin create/update/delete/add seats; responsive, visually appealing UX. No payment, seat map, past-event catalog or public event API required.

## 2. Stack and architecture
React, TypeScript, Vite, Tailwind CSS, React Router, Lucide React; selected shadcn/ui primitives only if useful. Native fetch with a shared API client; React Context for auth, URL search parameters for filters, local state for forms and quantities. Vitest, jsdom, React Testing Library, jest-dom, user-event and MSW for HTTP mocks. Use compatible stable dependencies; explain any additions. Avoid Redux and extra abstractions unless justified.

Suggested structure (evolve, do not generate all files at once):

```text
frontend/
  public/images/
  src/
    app/                  # router, providers, application shell
    features/
      auth/               # login, register, auth context, route guard, API
      events/             # home, event card/grid, filters, event API
      bookings/           # event detail/booking, quantity, history, API
      admin/              # admin guard, event form/table, inventory dialog
    components/layout/    # navbar, footer, responsive shell
    components/ui/        # reusable accessible primitives
    lib/                  # API client, date/money formatters
    types/                # shared contract types as needed
    test/                 # setup, mock handlers and fixtures
    main.tsx
    index.css
  .env.example
```

Colocate tests with features. Keep pages responsible for composition, components for presentation/interaction, API modules for HTTP. No direct Neon access from browser. Use VITE_API_BASE_URL (origin, e.g. http://localhost:3000 if that is actual backend port); append /api paths once. Never expose DB credentials or JWT signing secret. Verify actual port and CORS with backend owner.

## 3. Design direction
Use supplied Eventbrite and BookMyShow screenshots as visual references, not copied code, logos or branding. Approved brand: EventManager. Use orange, pink-red, white and neutral backgrounds with accessible contrast. Use Eventbrite discovery and event-detail banner/booking panel references, and BookMyShow ticket quantity dialog references. No maps, payment, seat maps or invented event metadata. Eventbrite-inspired airy light discovery page, prominent search, rounded cards with image, category, title, date, venue, INR price and availability. BookMyShow-inspired detail page: large poster/banner, dark contrasting hero, clear title/date/venue/category, prominent Book button, quantity dialog and total; no payment or invented fees. Use original/licensed local category images initially; admin image upload or imageUrl is deferred pending explicit backend approval. Do not send unsupported fields.

Desktop navbar: first row logo/home, My Bookings, admin link for admins, login/register or profile/logout; second row prominent search, location and filters. Mobile: compact header, stacked search/location, filter drawer, one-column cards and usable touch targets. Categories and All upcoming/Today/This weekend tabs use actual date filters, not completed events. Today/weekend use local calendar boundaries converted to timezone-aware timestamps; backend still excludes started events. Location selector uses All locations plus configured seeded cities embedded consistently in venue strings; map to venue filter. If both city and venue are selected, avoid silently pretending the single venue parameter supports independent filters: use a combined venue input or explain the limitation. Show Top Cities from the approved seed-city list and Top Events from actual upcoming event results (not invented popularity rankings). Suggestions are available after login; public landing must not call protected APIs. No location endpoint or geolocation. Use loading, empty, error and retry states, accessible labels, focus management, keyboard navigation and contrast. Do not copy screenshots pixel-for-pixel.

## 4. API integration map
Use current docs/API_CONTRACT.md as canonical; below is the planning snapshot. Protected requests send Authorization: Bearer token. JSON bodies use Content-Type application/json. Handle 204 without parsing JSON. Error envelope error.code/message/details; handle network failures and 401/403 appropriately. Do not treat client role checks as security. Never log tokens/passwords. Keep JWT and user in a globally mounted AuthProvider above route changes, in memory only. No localStorage, sessionStorage, cookies or token in URL. Use React Router Link/navigate for internal navigation. Refresh or closing tab requires login; document this deliberate limitation. Clear session on logout or protected API 401; do not clear on 403 or login credential failure. Avoid unsafe HTML, never log secrets, use HTTPS in deployment. Backend remains authoritative. Login 401 must show credential error, not a redirect loop.

| UI | Method and path | Body / result |
|---|---|---|
| Register | POST /api/auth/register | email,password -> 201 {user}; then login |
| Login | POST /api/auth/login | email,password -> 200 {accessToken,user} |
| Home/admin list | GET /api/events | {events:[]} upcoming only |
| Search | GET /api/events/search | name,venue,category,startsFrom,startsTo,minPrice,maxPrice -> {events:[]} |
| Create | POST /api/events | eventCode,name,venue,category,startsAt,ticketPrice,availableSeats -> {event} |
| Edit | PUT /api/events/:id | same editable fields excluding availableSeats and id -> {event} |
| Delete | DELETE /api/events/:id | no body -> 204; conflict 409 |
| Add seats | POST /api/events/:id/add-seats | {seats:positive integer} -> {event} |
| Book | POST /api/events/:id/book | {tickets:positive integer} -> 201 {booking} |
| History | GET /api/bookings/me | {bookings:[]} |
| Cancel | POST /api/bookings/:id/cancel | no body -> {booking} |

Event: id,eventCode,name,venue,category,startsAt,ticketPrice,availableSeats. IDs strings; prices decimal strings; timestamps RFC3339 with timezone. Booking: id,userId,event summary (id,name,startsAt),tickets,totalPrice,bookedAt,status CONFIRMED/CANCELLED. Verify final booking response against backend before integration. Search combines filters with AND; name/venue substring, category exact case-insensitive, inclusive date/price bounds. Encode URLSearchParams; omit blank filters. Display INR; calculate preview using integer paise, server total authoritative. Date input local -> ISO. Booking detail route /events/:id uses selected event and fetches upcoming list on direct navigation; no invented GET by ID. Show unavailable if not found. Admin list also limited to upcoming events by existing contract. Refresh inventory after booking/add seats/cancellation; prevent duplicate submits and show server conflict errors.

## 5. Strict TDD workflow — feature-level review gates

F0 was infrastructure, not a forced RED cycle. The first F1 scenario was supervised. Before continuing, inspect actual Git history and status; do not repeat or recreate completed commits. If the first GREEN is uncommitted, stop for user verification and commit before autonomous execution.

For each explicitly authorized feature:
1. Record starting HEAD and inspect status/index. Confirm exclusive Git write access and approved scenarios. Ask before changing requirements, architecture, dependencies or contracts.
2. RED: introduce exactly one new test case, including parameterized cases. Multiple assertions may describe one coherent outcome. Run the focused test; verify exactly one intended behavioural failure, not setup/import/compilation failure. Commit test-only changes with expected/actual result and counts before implementation.
3. GREEN: implement the smallest clean solution without weakening existing assertions. Run affected suites; run the full suite for shared auth, routing, API or cross-feature changes. Commit implementation only after passing checks.
4. REFACTOR: consider concrete readability, duplication and responsibility improvements after GREEN. Small behaviour-preserving changes are authorized; significant changes require approval. Rerun affected suites and commit separately.
5. If a test already passes, retain it as regression coverage with truthful test commit; never manufacture RED.
6. At feature boundary run full suite, typecheck, build and coverage. Report scenario evidence, actual counts, RED/GREEN/refactor hashes, changed paths, decisions, deferred coverage and blockers. Propose roadmap updates; user independently verifies and commits shared documentation. Stop before next feature.

Stop on unexpected failures, infrastructure issues, scope conflicts, security concerns or interrupted execution. Preserve work and report exact state. Never claim user verification unless it happened. Never run real mutation requests in automated frontend tests. MSW must reject unexpected HTTP requests; verify expected requests and use isolated fixtures, accessible queries, user-event and deterministic time. Visual styling is manually verified, not tested by CSS class assertions. Do not claim browser testing unless actually performed.

## 6. Feature checklist (proposed focused scenarios, not a hard cap)
Functional test checkboxes in F1–F6 are separate scenarios; do not batch failures. F0 and F7 are infrastructure/manual acceptance checklists, not forced RED cycles. Implement all required behaviour even where manual acceptance covers secondary cases.

### F0 — Scaffold (authorize separately)
- [x] Vite React TS, Tailwind, routing and test infrastructure; smoke test passes.
- [x] Environment example, scripts dev/test/test:coverage/typecheck/build; no secrets; no backend edits.

### F1 — Auth and route access

Approved product decisions: homepage `/`, `/login` and `/register` are public. Guests can navigate the public shell and discovery interface, but must sign in to access actual event data, booking, My Bookings or admin functionality. Do not fetch protected APIs as a guest. Authenticated homepage loads real events in F2. Proposed protected routes are `/events`, `/events/:id`, `/my-bookings`, `/admin` (ADMIN only); introduce routes when needed.

AuthProvider stays above route changes; user and token live together in memory, with derived authentication status. Use local form state and React Router navigation state for the requested internal destination. Registration redirects to login with success feedback, never automatically signs in. Login returns to the originally requested safe internal protected destination or homepage. Preserve query parameters when appropriate; reject external, protocol-relative and unsafe redirect destinations. Logout clears session and returns to public homepage. Refresh/remount requires login again for protected functionality. No persistent token storage. Backend enforces authorization.

Shared native-fetch client handles base URL, JSON/204, structured errors and Bearer tokens for protected requests. Protected 401 clears the relevant session and redirects to login without loops; login INVALID_CREDENTIALS and 403 do not trigger session clearing. Avoid stale requests clearing a newer session. Keep feature API modules separate from UI. No real event or booking feature implementation in F1.

- [x] F1.01 Guest opens My Bookings: redirect to /login and show Sign in. Verified in commits `1a2bb40` / `06f3451`.
- [x] F1.02 Guest opens homepage: remain on public homepage without protected requests.
- [x] F1.03 Guest navigates to login: accessible email/password form.
- [x] F1.04 Guest navigates to registration: accessible registration form.
- [x] F1.05 Invalid registration input: validation feedback, no submission.
- [x] F1.06 Valid registration: correct email/password request, redirect to login with success feedback.
- [x] F1.07 Duplicate registration: meaningful error, no session.
- [x] F1.08 Invalid login input: validation feedback, no submission.
- [x] F1.09 Valid login: correct request, in-memory session, homepage destination.
- [x] F1.10 Login after protected redirect: return to requested safe internal page.
- [x] F1.11 Incorrect credentials: error, remain unauthenticated.
- [x] F1.12 SPA navigation preserves session and permits protected access.
- [x] F1.13 Protected API request sends correct Bearer token.
- [x] F1.14 Logout clears session, returns home and prevents protected access.
- [x] F1.15 Protected API 401 clears session and redirects to login without loop.
- [x] F1.16 Application remount does not restore previous session.
- [x] F1.17 Network failure displays recoverable error.
- [x] F1.18 Pending submission prevents duplicate requests.

Use one new test case at a time; split scenarios when needed, never force a failure. Test API client behaviour with MSW and focused harnesses where real feature pages are not yet implemented. Validate against current contract (email trim/lowercase, password minimum eight characters and maximum 72 UTF-8 bytes; never trim password). Verify 403 preserves session, unsafe return destinations fall back to home, back navigation, both forms' loading/error states and role-aware navigation. Admin route authorization belongs to F6. Record any deferred secondary coverage explicitly.

### F2 — Upcoming events and home
- [x] Authenticated home loads and renders upcoming event cards from API.
- [x] Empty results display useful empty state.

Independent verification: 22 tests passed across 6 files in 6.79 seconds; typecheck passed; production build passed in 970ms; coverage 89.71% statements, 79.16% branches, 93.02% functions, 89.71% lines; guest homepage visually inspected and approved; authenticated live API verification remains pending.

Implement public guest discovery shell with sign-in CTA and no protected API requests; authenticated home shows actual events. Implement responsive shell, original visual styling, card details, category images and booking links. Every card has a Book action disabled for sold-out or started events; the detail page must enforce the same eligibility. Use licensed/original local images with fallback and alt text; do not commit third-party reference screenshots as application assets. Manual verify loading/network error/retry.

### F3 — Search, filters and location
- [x] F3.01 — Searching by event name sends the correctly encoded query and renders returned results.
- [x] F3.02 — Combined category, location, date and price filters send the correct query parameters and render matching results.
- [x] F3.03 — Invalid or reversed filter ranges display validation feedback without submitting an API request.
- [x] F3.04 — Reset clears all filters and reloads upcoming events.

Independent verification: 35 tests passed across 7 files in 16.69 seconds; typecheck passed; production build passed in 854ms; coverage 89.68% statements, 82.73% branches, 88.54% functions, 89.55% lines; live browser verification of F3 passed.
- Price normalization (`1` → `1.00`, `10.5` → `10.50`) and exact `BigInt` paise range validation without float precision loss.
- Pre-fetch validation of URL-derived filters including rollover calendar dates (`2027-02-30`).
- Local calendar date display in `EventFilterBar` for `Today` / `This weekend` shortcuts.
- Display of backend `ApiError.details` field-level validation messages.
- Browser back/forward history preservation for navbar search and location changes.
- Option B collapsible `EventFilterBar` behind `Filters` toggle with active count badge and visible `Reset`.
- Unicode code-point password length (`Array.from`) and backend-aligned email regex (`sam..user@example.com` rejected).

Verification evidence (agent-run): 35 tests passed across 7 files (`17.25s`), `tsc --noEmit` passed, `vite build` passed (`1.38s`), coverage `89.68%` statements / `82.73%` branches / `88.54%` functions / `89.55%` lines; live backend (`http://localhost:3000`) verified `POST /api/auth/register` (`201`), `POST /api/auth/login` (`200`), `GET /api/events` (`200`, 10 events), `GET /api/events/search` (`200`, combined `minPrice=1.00&maxPrice=900.00`), and `400 VALIDATION_ERROR` on `?minPrice=1`.

Implement all seven parameters, city selector, category tabs and date shortcuts, clear/reset, empty/error states. Manual verify each filter and combinations, invalid ranges and URL navigation.

### F4 — Booking detail and quantity
- [x] F4.01 — Sold-out events cannot be booked.
- [x] F4.02 — Events that have already started cannot be booked.
- [x] F4.03 — Selecting a valid ticket quantity submits the correct booking request and displays server-confirmed booking details.
- [x] F4.04 — An insufficient-inventory conflict displays meaningful feedback, refreshes availability and does not display false booking success.
- [x] F4.05 — Invalid quantities, including zero, negative, fractional and quantities exceeding available seats, are rejected without submitting a booking request.
- [x] F4.06 — Repeated clicks while a booking request is pending do not create duplicate booking requests.
- [x] F4.07 — After successfully booking all available tickets, navigating away and returning through browser Back must retrieve fresh inventory, display Sold out and prevent another booking attempt.
- [x] F4.08 — When an insufficient-inventory conflict refreshes availability to zero, the open booking dialog must disable confirmation and prevent further booking requests.

Independent verification: 43 tests passed across 8 files (coverage run in 26.11 seconds); typecheck passed; production build passed in 699ms; coverage 88.78% statements, 82.09% branches, 87.28% functions, 88.61% lines; live booking, browser Back navigation and simultaneous two-window inventory conflict verification passed; stale inventory defect resolved.

Implement detail route, quantity bounds, price preview, loading and duplicate-submit protection. Manual verify quantity limits, direct navigation and mobile dialog.

### F5 — My bookings and cancellation
- [x] F5.01 — Fetch and display the authenticated user's booking history, including confirmed and cancelled bookings, event information, ticket quantity, booking reference, booking date and historical total price.
- [x] F5.02 — Cancelled bookings and bookings for events that have already started cannot be cancelled.
- [x] F5.03 — Confirming an eligible cancellation submits the correct API request and updates the booking status using the server response while preserving historical booking details and total price.
- [x] F5.04 — Display a useful empty state with a Browse events action when the user has no bookings.
- [x] F5.05 — Handle cancellation conflicts, display meaningful feedback, refresh authoritative booking history and avoid false cancellation success.
- [x] F5.06 — Prevent duplicate cancellation requests while a cancellation request is pending.

Independent verification: 49 tests passed across 9 files; coverage execution completed in 24.14 seconds; production build passed in 710ms; coverage 87.99% statements, 80.85% branches, 86.76% functions, 87.79% lines; manual browser verification passed.

Implement confirmation, error handling, empty state, refresh availability and preserve historical total. On conflict keep server-authoritative status and refetch. Verify both started and cancelled buttons are disabled.

### F6 — Admin management
- [x] F6.01 — A non-admin user cannot access the admin dashboard through navigation or direct URL entry and cannot initiate admin API mutations.
- [x] F6.02 — An authenticated admin can access the dashboard and retrieve and display the event management list.
- [x] F6.03 — Creating a valid event submits the correct API payload and displays the server-created event.
- [x] F6.04 — Invalid event form inputs are rejected without submitting a mutation, and backend field-level validation errors are displayed meaningfully.
- [x] F6.05 — Editing an existing event submits the correct editable fields, preserves event identity and does not overwrite available inventory.
- [x] F6.06 — Confirming event deletion calls the correct endpoint and removes the event from the displayed list after server success.
- [x] F6.07 — Event mutation conflicts, including duplicate event codes and deletion of events with existing bookings, display meaningful feedback without falsely reporting success or corrupting the displayed list.
- [x] F6.08 — Adding seats validates positive integer quantities, submits the correct payload and updates inventory using the authoritative server response.

Independent verification: 57 tests passed across 10 files; typecheck passed; production build passed. Manual admin verification was largely successful, including deletion conflict for events with booking history; clean browser deletion of an event without bookings remains to be explicitly verified.

Implement reusable create/edit form, field errors, duplicate code and deletion conflict messages, admin table, loading/empty states. Manual verify invalid input and API failures. No image upload in required scope.

### F7 — Integration and acceptance
- [x] Verify all 11 endpoints with actual local backend and isolated development fixtures (not production test mutations).
- [ ] Verify auth, search, booking, cancellation and admin flows in browser (including clean deletion of an event without bookings and F7 category/city dropdowns); no console errors.
- [ ] Check mobile (~375px), tablet (~768px), desktop (~1440px), keyboard and focus; no horizontal overflow.
- [x] Run full frontend tests, coverage, typecheck, build; record actual results and meaningful uncovered branches (59 tests across 10 files; 87.42% statements, 81.26% branches, 91.54% functions, 87.23% lines; build 1.25s).
- [ ] Capture final screenshots; document setup and test commands, AI usage and any limitations. Coordinate root README with backend owner.
- [ ] Deployment/CI only after authorization; configure API URL/CORS and SPA route fallback; no secrets in frontend.

Independent F7 verification reported by Vaishnav: 59 tests passed across 10 files and type checking passed. The production build took 719 ms. Coverage was 87.52% statements, 81.39% branches, 91.54% functions and 87.34% lines. Vaishnav accepted the frontend after manual review. Antigravity verified all 11 endpoints against the real local backend. Hosted verification remains pending.

### F8 — Minimal authentication session persistence
- [x] F8.01 — Persist login session in `sessionStorage` (never `localStorage`), restore valid `USER` and `ADMIN` sessions across same-tab reloads, reload fresh event availability on `/admin`, and clear storage on logout.
- [x] F8.02 — Safely discard and clear expired, malformed, or corrupted `sessionStorage` authentication state.
- [x] F8.03 — Clear restored `sessionStorage` state when a protected API returns HTTP `401`.

Verification: 61 tests passed across 10 files (26.98s); typecheck passed; production build succeeded in 1.07s; coverage 87.47% statements, 81.74% branches, 91.81% functions, 87.29% lines. Live browser verification against `http://localhost:5173` and `http://localhost:3000` confirmed admin login, `/admin` same-tab reload with fresh `GET /api/events`, second-tab isolation, and logout cleanup with zero console errors.

Security trade-off: Storing the JWT and user profile in `sessionStorage` scopes persistence to the current browser tab (automatically cleared when the tab closes and not shared across tabs or persisted like `localStorage`), while still exposing the token to JavaScript execution in that origin if an XSS vulnerability existed. Backend APIs remain the authoritative source of authentication and authorization.

### F9 — Event descriptions and shared footer
- [x] F9.01–F9.04 — Add optional `description` textarea to `EventFormDialog`, validate plain text / NUL / 2,000 Unicode code points, trim on create, prepopulate on edit, and clear with `null`.
- [x] F9.05–F9.06 — Render saved `description` as plain text under `About this event` on `EventDetailPage` and omit the section gracefully when `description` is `null`.
- [x] F9.07 — Add minimal responsive shared `Footer` component with EventManager branding, functional navigation links, and copyright text while preserving the mobile sticky booking CTA.

Verification: `npm run test:coverage` passed 66 tests across 10 files in 45.12s (87.52% statements, 82.24% branches, 91.89% functions, 87.35% lines); `npm run typecheck` passed; `npm run build` succeeded in 1.17s. Live backend CRUD (`create`, `edit`, `clear`, `delete` `204`) and live browser verification (`1440x900` desktop and `375x812` mobile) passed with zero console errors and no horizontal overflow.

## 7. Git and AI handoff
Follow latest root AGENTS.md; do not overwrite it. Antigravity may stage and commit only within an explicitly authorized feature. Before any commit, ensure Codex is paused and the index contains only intended files; do not unstage or alter someone else's work. Record starting HEAD and inspect staged diff. No reset, amend, rebase, stash, branch switch, force push, destructive cleanup or push without explicit approval. Use actual paths, not git add . or git add -A. Preserve all history. Use descriptive messages and actual verification results, never invented hashes or claims of manual execution.

PowerShell examples from repository root (replace example paths and counts with actual verified values; authorized agent or user runs these):

```powershell
git status --short
git add -- frontend/src/features/auth/LoginPage.test.tsx
git diff --cached --stat
git diff --cached
git commit --cleanup=verbatim -m "test: define successful login behaviour`n`nVerified the intended assertion failure before implementation.`n`n`nCo-authored-by: Google Antigravity <AI@users.noreply.github.com>"
git --no-pager log -1 --format=%B
```

GREEN example (stage actual implementation files separately, including any necessary new files):

```powershell
git add -- frontend/src/features/auth/LoginPage.tsx
git diff --cached --stat
git diff --cached
git commit --cleanup=verbatim -m "feat: establish authentication after successful login`n`nImplement the login behaviour and verify affected tests.`n`n`nCo-authored-by: Google Antigravity <AI@users.noreply.github.com>"
git --no-pager log -1 --format=%B
```

Use chore: for scaffold, refactor: for behaviour-preserving changes, docs: for roadmap, and test: for already-passing regression coverage (say it passed as written). Exactly two empty lines before AI trailers; three PowerShell newline escapes after body produce that spacing. Attribute every actual AI tool contributing to a commit, including ChatGPT for planning where applicable. Preserve complete original AI histories under root prompts/ per assessment, redacting only permitted details. Never claim manual verification unless actually performed. Report commands, observed results, changed files, decisions, debt and pending checklist items at every gate. Agent reports verified hashes for its commits; user supplies hashes for manual commits. Do not modify shared roadmap while Codex is active.

## 8. Historical first Antigravity authorization (F0 completed; do not repeat)

Read the assessment, current AGENTS.md, API_CONTRACT.md, BACKEND_TASKS.md, this roadmap and supplied screenshots. First inspect frontend directory and report proposed scaffold, dependencies, scripts, port/API configuration and any conflicts. Ask for approval before edits if there is ambiguity or existing work. Once user authorizes scaffold, create only frontend infrastructure and a minimal passing smoke test; no auth, homepage or future feature implementation. Run test, typecheck and build; show actual results and changed paths. Stop. Do not stage or commit anything. User reviews and commits F0 manually when Codex is paused.

## 9. Final scope guard

Mandatory frontend functionality and responsive UX precede extras. No backend schema/API changes, image uploads, persistent token storage, public event endpoints, payment, maps, past-event catalog, or deployment/CI work without separate approval. Verify real API contract before integration, including final cancellation response. Report any mismatch or missing requirement instead of inventing a workaround. Coordinate backend security/CORS, seed data, README, screenshots, test reports and AI exports before submission. Do not expose demo admin credentials or secrets in public artifacts.
