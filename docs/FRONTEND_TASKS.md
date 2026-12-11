# Frontend development roadmap

Status: planning only. No implementation or commits authorized by this document alone.

**Mandatory human control:** Antigravity never stages, commits, amends, resets, stashes or changes branches. The user alone runs Git staging and commits. This frontend-specific restriction overrides any broader automation permission in root AGENTS.md. Stop at each review gate below; silence is not approval.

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

## 5. Strict TDD workflow — user-controlled review gates

F0 is infrastructure: configure tools, minimal shell and passing smoke test. Do not fabricate RED. Stop for user inspection before any functional work. No Git writes by Antigravity, even during F0.

For every functional scenario:
1. User authorizes exactly one scenario. Explain intended behaviour, affected files and expected failure before editing. Ask if a contract, dependency, design or security decision is unclear; do not silently choose or expand scope.
2. RED: write exactly one new test. A minimal renderable shell is allowed if needed; do not implement target behaviour. Run only the focused test to verify an intended assertion failure, not a setup/import error. Show test code, changed paths, exact command and actual expected/received output. STOP. User reviews, independently runs the test and manually commits RED. Wait for explicit GREEN authorization.
3. GREEN: implement the smallest clean change. Do not weaken the test. Run affected suites, show implementation diff summary and actual results. STOP. User independently verifies and manually commits GREEN. Wait for authorization before refactoring or the next test.
4. REFACTOR: explain whether a meaningful improvement exists. If none, say so. If approved, change structure without changing behaviour, rerun affected suites and stop for manual review and commit.
5. If a new test passes as written, report it as regression coverage and stop for the user's commit; never manufacture a failure.
6. At feature boundary run full frontend suite and typecheck; run full suite also for shared auth/API changes. Build at F0 and feature milestones; coverage at final acceptance. Report actual results and checklist evidence. User approves any roadmap update and commits it. Stop before next feature.

Only the user may explicitly change this review cadence later. No assumptions about manual verification, approval, Git history or completion. If Codex is editing backend, do not touch backend, root configuration or shared docs. Never run real mutation requests in automated frontend tests. MSW must reject unexpected HTTP requests; use isolated fixtures, accessible queries, user-event and deterministic time. Visual styling is manually verified, not tested by CSS class assertions. Do not claim browser testing unless actually performed.

## 6. Feature checklist (proposed focused scenarios, not a hard cap)
Functional test checkboxes in F1–F6 are separate scenarios; do not batch failures. F0 and F7 are infrastructure/manual acceptance checklists, not forced RED cycles. Implement all required behaviour even where manual acceptance covers secondary cases.

### F0 — Scaffold (authorize separately)
- [ ] Vite React TS, Tailwind, routing and test infrastructure; smoke test passes.
- [ ] Environment example, scripts dev/test/test:coverage/typecheck/build; no secrets; no backend edits.

### F1 — Auth and route access
- [ ] Registration submits valid credentials and navigates to login on success.
- [ ] Login stores session and navigates to home on success.
- [ ] Invalid credentials show error without creating a session.
- [ ] Unauthenticated protected route redirects to login.
- [ ] Internal navigation and back navigation preserve the authenticated session.
- [ ] Logout clears session and prevents protected access.
- [ ] Protected API 401 clears session and redirects to login without a loop.
Implement labeled forms, validation, logout, role-aware navigation, loading/error states. Public landing shell may show login CTA; events are protected. Manual verify registration errors, refresh requiring login, and 403 preserving the session.

### F2 — Upcoming events and home
- [ ] Authenticated home loads and renders upcoming event cards from API.
- [ ] Empty results display useful empty state.
Implement responsive shell, original visual styling, card details, category images and booking links. Every card has a Book action disabled for sold-out or started events; the detail page must enforce the same eligibility. Use licensed/original local images with fallback and alt text; do not commit third-party reference screenshots as application assets. Manual verify loading/network error/retry.

### F3 — Search, filters and location
- [ ] Submitting search and selected filters sends correct encoded query and renders returned results.
- [ ] Reset clears filters and reloads upcoming list.
Implement all seven parameters, city selector, category tabs and date shortcuts, clear/reset, empty/error states. Manual verify each filter and combinations, invalid ranges and URL navigation.

### F4 — Booking detail and quantity
- [ ] Sold-out event cannot be booked.
- [ ] Started event cannot be booked.
- [ ] Valid quantity selection submits correct tickets and shows server confirmation.
- [ ] Server inventory conflict displays error and refreshes availability without false success.
Implement detail route, quantity bounds, price preview, loading and duplicate-submit protection. Manual verify quantity limits, direct navigation and mobile dialog.

### F5 — My bookings and cancellation
- [ ] History displays returned confirmed and cancelled records with stored total.
- [ ] Ineligible booking cannot be cancelled (test one representative case; manually verify started and cancelled).
- [ ] Eligible cancellation calls API and updates status from server.
Implement confirmation, error handling, empty state, refresh availability and preserve historical total. On conflict keep server-authoritative status and refetch. Verify both started and cancelled buttons are disabled.

### F6 — Admin management
- [ ] Non-admin cannot access admin page.
- [ ] Create form sends required fields and updates list.
- [ ] Edit form sends editable fields without inventory overwrite.
- [ ] Delete confirmation calls API and removes event on 204.
- [ ] Add seats submits positive integer and displays returned inventory.
Implement reusable create/edit form, field errors, duplicate code and deletion conflict messages, admin table, loading/empty states. Manual verify invalid input and API failures. No image upload in required scope.

### F7 — Integration and acceptance
- [ ] Verify all 11 endpoints with actual local backend and isolated development fixtures (not production test mutations).
- [ ] Verify auth, search, booking, cancellation and admin flows in browser; no console errors.
- [ ] Check mobile (~375px), tablet (~768px), desktop (~1440px), keyboard and focus; no horizontal overflow.
- [ ] Run full frontend tests, coverage, typecheck, build; record actual results and meaningful uncovered branches.
- [ ] Capture final screenshots; document setup and test commands, AI usage and any limitations. Coordinate root README with backend owner.
- [ ] Deployment/CI only after authorization; configure API URL/CORS and SPA route fallback; no secrets in frontend.

## 7. Git and AI handoff
Follow latest root AGENTS.md; do not overwrite it. The user alone stages and commits. Antigravity may suggest exact commands and read-only Git inspection, never execute Git writes. Before any manual commit, ensure Codex is paused and the index contains only intended files; do not unstage or alter someone else's work. Use actual paths, not git add . or git add -A. Preserve all history. Use descriptive messages and actual verification results, never invented hashes or claims of manual execution.

PowerShell examples from repository root (replace example paths and counts with actual verified values; user runs these, not Antigravity):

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

Use chore: for scaffold, refactor: for behaviour-preserving changes, docs: for roadmap, and test: for already-passing regression coverage (say it passed as written). Exactly two empty lines before AI trailers; three PowerShell newline escapes after body produce that spacing. Attribute every actual AI tool contributing to a commit, including ChatGPT for planning where applicable. Preserve complete original AI histories under root prompts/ per assessment, redacting only permitted details. Never claim manual verification unless actually performed. Report commands, observed results, changed files, decisions, debt and pending checklist items at every gate. User supplies commit hashes after manual commits. Do not modify shared roadmap while Codex is active.

## 8. First Antigravity authorization (F0 only)

Read the assessment, current AGENTS.md, API_CONTRACT.md, BACKEND_TASKS.md, this roadmap and supplied screenshots. First inspect frontend directory and report proposed scaffold, dependencies, scripts, port/API configuration and any conflicts. Ask for approval before edits if there is ambiguity or existing work. Once user authorizes scaffold, create only frontend infrastructure and a minimal passing smoke test; no auth, homepage or future feature implementation. Run test, typecheck and build; show actual results and changed paths. Stop. Do not stage or commit anything. User reviews and commits F0 manually when Codex is paused.

## 9. Final scope guard

Mandatory frontend functionality and responsive UX precede extras. No backend schema/API changes, image uploads, persistent token storage, public event endpoints, payment, maps, past-event catalog, or deployment/CI work without separate approval. Verify real API contract before integration, including final cancellation response. Report any mismatch or missing requirement instead of inventing a workaround. Coordinate backend security/CORS, seed data, README, screenshots, test reports and AI exports before submission. Do not expose demo admin credentials or secrets in public artifacts.
