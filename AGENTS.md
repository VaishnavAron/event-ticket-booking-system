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
