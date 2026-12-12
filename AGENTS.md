# Event Ticket Booking System

Use the Incubyte assessment PDF as the source of truth. Read it in full before implementing requirements. Work only within the phase the user has authorized.

## Architecture and stack

- Build a modular monolith with auth, events, and bookings modules as those features are introduced. Keep HTTP controllers, business logic, and database access separate without adding layers before they are needed.
- Use Node.js, Express, TypeScript, PostgreSQL, and Prisma. Use Docker Compose locally, Jest and Supertest for testing, Zod for request validation, and JWT and bcrypt for authentication.
- Use React, Vite, and Tailwind CSS when the frontend is authorized. Use GitHub Actions when CI/CD is authorized.
- Keep TypeScript readable, explicit, and beginner-friendly. Avoid advanced generics, clever one-liners, and unnecessary abstractions. Apply SOLID principles pragmatically.
- Write original code. Do not copy code from existing projects or external repositories. Briefly explain important technical decisions, assumptions, and trade-offs.

## Test-driven development

1. Write a test before implementing each application behavior.
2. Run the test and confirm it fails for the intended reason. A setup or compilation error does not establish RED for application behavior.
3. During the initial cycles, stop after verifying RED and wait for the user's review before implementing the behavior.
4. Make the smallest change that passes the test, then run the affected test suites. During the initial cycles, stop again after verifying GREEN and wait for the user's review.
5. Refactor only with green tests and rerun the affected suites after refactoring. Preserve the genuine sequence and never manufacture TDD history retrospectively.
6. Use a separate PostgreSQL test database. Never run destructive tests against development or production databases.
7. Create commits only with the user's authorization.

## AI use and submission

- For every AI-assisted commit, insert exactly two empty lines before the co-author trailer, following the assessment format. For Codex, use `Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>`. Use `git commit --cleanup=verbatim -F <message-file>` when authorized to preserve the spacing.
- Preserve every complete AI conversation in its original format. Put the original exports or permitted public share links under root `prompts/` for submission. Use a complete verbatim copy with the tool's name if it cannot export or save a conversation. Do not summarize, edit, or convert the histories. The assessment permits redacting credentials, personal information, and local paths.
- Include the required `My AI Usage` section in the final README. Describe tools used, how they were used, and reflect on their impact on the workflow.
- Never commit credentials, environment secrets, or generated dependencies.

## Feature-level execution mode

The initial supervised backend and frontend TDD learning cycles are complete. Feature-level execution requires explicit authorization for each feature.

When the user explicitly authorizes a feature from docs/BACKEND_TASKS.md (Codex) or docs/FRONTEND_TASKS.md (Antigravity), the agent may execute its individual Red-Green-Refactor cycles, run tests and create properly attributed commits without requesting approval after every cycle.

The authorization applies only to that feature.

Use the reduced test scope in the roadmap. Introduce exactly one new test case at a time. Multiple assertions may verify one coherent outcome in that case. Apply this rule to parameterized tests as well. Preserve existing tests and implement all mandatory requirements. Record deferred test coverage without marking it complete.

For each cycle:

1. Introduce one test case for the next behaviour.
2. Run the new test and verify exactly one intended failure before committing RED. If it already passes, retain it as regression coverage and preserve the actual history.
3. Commit the failing test with the expected behaviour, expected and actual results, and actual passing and failing test counts.
4. Implement the minimum clean solution.
5. Run the affected test suites and verify GREEN. Preserve existing test assertions.
6. Commit the implementation with its important decisions and actual regression results.
7. Consider meaningful refactoring.
8. Run the affected suites and commit meaningful refactoring separately. Describe the structural problem and improvement, confirm observable behaviour is preserved, and record the actual results.

Run the full regression suite at every feature boundary and whenever a change affects shared middleware, authentication, database infrastructure, or multiple modules. Resolve any regression failures before proceeding. Keep command output to the relevant test summaries and diagnostics.

Stop and ask for clarification if tests fail unexpectedly, infrastructure is broken, requirements are ambiguous, a significant architectural decision is required, or a security or data integrity concern is discovered.

Do not change the API contract, add major dependencies or introduce unnecessary abstractions without approval.

Give each commit a descriptive subject and a meaningful explanation. Use `git commit --cleanup=verbatim`, preserve exactly two empty lines before the AI co-author trailer, and verify the complete message from Git immediately after committing.

For backend features, at the feature boundary, update `docs/BACKEND_TASKS.md` with verified items and commit it separately from application TDD commits. Run type checking. Run the build and coverage at the end of event management and final backend acceptance, or earlier when warranted.

Review the feature for meaningful refactoring and stop at the boundary. Keep the report short: completed cases, RED and GREEN hashes and actual counts, important decisions, deferred tests, and blockers. Report the checks actually run. Include full commit messages only when requested.

Never claim that the user manually reviewed or executed work performed by the agent.

## Frontend feature-level execution

- Follow the approved frontend roadmap. Antigravity may stage and commit individual RED, GREEN, already-passing regression tests and small behaviour-preserving refactors only within an explicitly authorized frontend feature. Manual review remains mandatory at feature boundaries.
- Before Git writes, confirm Codex is paused, record the starting HEAD, inspect status and index, and stop if unrelated staged changes or unexpected work exist. Stage explicit owned paths only; inspect staged diff and verify commit message and hash immediately. Never reset, amend, rebase, stash, switch branches, force push, clean or alter another agent's work without explicit approval.
- Use `Co-authored-by: Google Antigravity <AI@users.noreply.github.com>` for Antigravity and `Co-authored-by: ChatGPT <AI@users.noreply.github.com>` for ChatGPT contributions, as applicable. Preserve exactly two empty lines before trailers.
- Frontend tests use Vitest, React Testing Library and MSW, not live mutation requests. Run full frontend regression for shared auth, routing or API changes and at feature boundaries; also run typecheck, build and coverage at each frontend feature boundary.
- Before implementing or changing a frontend API call, compare `docs/API_CONTRACT.md` with the actual backend route, runtime schemas and response handling. Check required and optional fields, normalization, wire formats, limits, and status codes. If implementation and contract disagree, report the discrepancy and get approval before changing the contract.
- At each frontend feature boundary, independently verify the feature's API requests against the running local backend. Check representative success and validation or conflict responses using the payloads or queries the frontend actually sends. Keep this verification separate from MSW tests. Use authorized isolated development fixtures for mutations, never production data. Record actual requests and responses without secrets, and report any unavailable checks as pending.
- Stop for ambiguous requirements, unexpected failures, dependency additions, architectural changes, security concerns, or interrupted execution. Preserve the actual state and report the last completed commit and pending changes. Do not manufacture RED or weaken tests.
- At frontend feature boundaries report checklist evidence and proposed roadmap updates; the user reviews and commits shared documentation separately. Never edit backend or shared files during frontend implementation. Stop before the next feature.
