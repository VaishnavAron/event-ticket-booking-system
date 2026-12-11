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
4. Make the smallest change that passes the test, then run the regression suite. During the initial cycles, stop again after verifying GREEN and wait for the user's review.
5. Refactor only with green tests and rerun the regression suite after refactoring. Preserve the genuine sequence and never manufacture TDD history retrospectively.
6. Use a separate PostgreSQL test database. Never run destructive tests against development or production databases.
7. Create commits only with the user's authorization.

## AI use and submission

- For every AI-assisted commit, insert exactly two empty lines before the co-author trailer, following the assessment format. For Codex, use `Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>`. Use `git commit --cleanup=verbatim -F <message-file>` when authorized to preserve the spacing.
- Preserve every complete AI conversation in its original format. Put the original exports or permitted public share links under root `prompts/` for submission. Use a complete verbatim copy with the tool's name if it cannot export or save a conversation. Do not summarize, edit, or convert the histories. The assessment permits redacting credentials, personal information, and local paths.
- Include the required `My AI Usage` section in the final README. Describe tools used, how they were used, and reflect on their impact on the workflow.
- Never commit credentials, environment secrets, or generated dependencies.

## Feature-level execution mode

The initial supervised TDD learning cycles are complete.

When the user explicitly authorizes a feature from docs/BACKEND_TASKS.md, the agent may execute its individual Red-Green-Refactor cycles, run tests and create properly attributed commits without requesting approval after every cycle.

The authorization applies only to that feature.

Introduce distinct business behaviours in separate cycles. Group closely related input variations with parameterized tests when appropriate.

For each cycle:

1. Introduce the next behaviour through a test.
2. Verify genuine RED by running the new test and checking that the failure comes from the missing behaviour. If it already passes, report regression coverage and preserve the actual history.
3. Commit the failing test with the expected behaviour, expected and actual results, and actual passing and failing test counts.
4. Implement the minimum clean solution.
5. Run the full regression suite and verify GREEN. Preserve existing test assertions.
6. Commit the implementation with its important decisions and actual regression results.
7. Consider meaningful refactoring.
8. Verify and commit meaningful refactoring separately. Describe the structural problem and improvement, confirm observable behaviour is preserved, and record the full regression results.

Stop and ask for clarification if tests fail unexpectedly, infrastructure is broken, requirements are ambiguous, a significant architectural decision is required, or a security or data integrity concern is discovered.

Do not change the API contract, add major dependencies or introduce unnecessary abstractions without approval.

Give each commit a descriptive subject and a meaningful explanation. Use `git commit --cleanup=verbatim`, preserve exactly two empty lines before the AI co-author trailer, and verify the complete message from Git immediately after committing.

Update `docs/BACKEND_TASKS.md` as checklist items are verified. Leave unverified items unchecked. Commit roadmap progress separately from application TDD commits at the feature boundary.

At the feature boundary, review the feature for meaningful refactoring and stop. Report completed and pending checklist items, each RED, GREEN, and REFACTOR stage with actual test results, commit hashes and complete messages, files changed, technical decisions and reasoning, refactoring performed or deferred, final coverage, type checking and build results, and unresolved issues and technical debt.

Never claim that the user manually reviewed or executed work performed by the agent.
