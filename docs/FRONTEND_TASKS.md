# Frontend development roadmap

Status: planning only. No implementation or commits authorized by this document alone.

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
Use supplied Eventbrite and BookMyShow screenshots as visual references, not copied code, logos or branding. Original brand and consistent palette; decide with user. Eventbrite-inspired airy light discovery page, prominent search, rounded cards with image, category, title, date, venue, INR price and availability. BookMyShow-inspired detail page: large poster/banner, dark contrasting hero, clear title/date/venue/category, prominent Book button, quantity dialog and total; no payment or invented fees. Use original/licensed local category images initially; admin image upload or imageUrl is deferred pending explicit backend approval. Do not send unsupported fields.

Desktop navbar: first row logo/home, My Bookings, admin link for admins, login/register or profile/logout; second row prominent search, location and filters. Mobile: compact header, stacked search/location, filter drawer, one-column cards and usable touch targets. Categories and All upcoming/Today/This weekend tabs use actual date filters, not completed events. Today/weekend use local calendar boundaries converted to timezone-aware timestamps; backend still excludes started events. Location selector uses All locations plus configured seeded cities embedded consistently in venue strings; map to venue filter. If both city and venue are selected, avoid silently pretending the single venue parameter supports independent filters: use a combined venue input or explain the limitation. No location endpoint or geolocation. Use loading, empty, error and retry states, accessible labels, focus management, keyboard navigation and contrast. Do not copy screenshots pixel-for-pixel.

## 4. API integration map
Use current docs/API_CONTRACT.md as canonical; below is the planning snapshot. Protected requests send Authorization: Bearer token. JSON bodies use Content-Type application/json. Handle 204 without parsing JSON. Error envelope error.code/message/details; handle network failures and 401/403 appropriately. Do not treat client role checks as security. Never log tokens/passwords. Keep token in memory initially (refresh requires login); persistent session is a separate decision, not a requirement. Login 401 must show credential error, not a redirect loop.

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

## 5. Strict TDD workflow
Phase 0 scaffold is infrastructure, not a fabricated feature RED. Set up test runner and a passing smoke test. For each subsequent scenario introduce exactly one test, run it and confirm intended assertion failure (not missing imports or compilation). Use a minimal renderable component shell if necessary; do not implement target behaviour before RED. Commit RED only after actual intended failure. Implement minimum clean behaviour, run affected suites and commit GREEN. Consider refactoring after each GREEN; separate commit only when meaningful. Already-passing tests are honest regression coverage, never force failure. Run full frontend suite at feature boundary or shared auth/API changes; typecheck and build at milestones. Mock HTTP with MSW, fail on unexpected requests; never use real production data or credentials in tests. Use accessible queries and user-event, not CSS classes or implementation internals. Use fixed time for time-sensitive tests. Manual visual review is separate from functional TDD. Keep reports concise and stop at each feature boundary.

## 6. Feature checklist (proposed focused scenarios, not a hard cap)
Each checkbox is a separate test scenario; do not batch failures. Implement all required behaviour even where manual acceptance covers secondary cases.

### F0 — Scaffold (authorize separately)
- [ ] Vite React TS, Tailwind, routing and test infrastructure; smoke test passes.
- [ ] Environment example, scripts dev/test/test:coverage/typecheck/build; no secrets; no backend edits.

### F1 — Auth and route access
- [ ] Registration submits valid credentials and navigates to login on success.
- [ ] Login stores session and navigates to home on success.
- [ ] Invalid credentials show error without creating a session.
- [ ] Unauthenticated protected route redirects to login.
Implement labeled forms, validation, logout, role-aware navigation, loading/error states. Public landing shell may show login CTA; events are protected. Manual verify registration errors and logout.

### F2 — Upcoming events and home
- [ ] Authenticated home loads and renders upcoming event cards from API.
- [ ] Empty results display useful empty state.
Implement responsive shell, original visual styling, card details, category images and booking links. Manual verify loading/network error/retry.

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
Implement confirmation, error handling, empty state, refresh availability and preserve historical total.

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
Follow latest root AGENTS.md; do not overwrite it. User authorizes each feature, including commits. Use descriptive test/feat/refactor/docs commits and actual verification results. Exactly two empty lines before each AI trailer; use git commit --cleanup=verbatim -F with a message file. For Antigravity-assisted work use `Co-authored-by: Google Antigravity <AI@users.noreply.github.com>` (identify actual tool used; add other AI attribution when applicable). Preserve complete original AI histories in root prompts/ per assessment; redact only permitted details. Do not claim manual review unless user actually performed it. Never stage unrelated backend changes. Check git status before and after. At each boundary report scenarios, RED/GREEN hashes, already-passing tests, test totals, changed files, decisions and pending issues; stop. If backend contract differs, report and ask rather than silently editing it.
