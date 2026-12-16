# AGENTS.md

Guidance for AI agents and humans working in this repository. Keep it accurate: verify facts in the repo before changing this file.

## Stack
- Node.js 22, NestJS 11, TypeScript 5 (strict, `nodenext`), Jest 30 + ts-jest, ESLint 9 + Prettier.
- LangChain/LangGraph for LLM orchestration, Qdrant for vectors, PostgreSQL (`pg`) for persistence, MCP SDK for the Model Context Protocol server.
- Zod validates the environment (`src/config/env.validation.ts`); DTOs use class-validator.
- Docker (multi-stage `Dockerfile`) and Docker Compose for local dependencies.

## Commands
| Command | Purpose |
|:---|:---|
| `npm run start:dev` | Run in watch mode |
| `npm run build` | Compile to `dist/` |
| `npm test` | Unit tests (`test/unit`) |
| `npm run test:e2e` | End-to-end tests (`test/e2e`) |
| `npm run test:cov` | Unit tests with coverage thresholds |
| `npm run lint` | ESLint with auto-fix |
| `npm run lint:check` | ESLint without changes (use in CI/verification) |
| `npm run format` | Prettier on `src/` and `test/` |
| `docker compose up -d postgres qdrant` | Start local dependencies |

## Structure
- `src/` modules: `agents`, `ai`, `auth`, `common`, `config`, `database`, `health`, `llm`, `mcp`, `rag`.
- `test/unit/**` mirrors the `src/` path; `test/e2e/` holds e2e specs and `test/fixtures/` shared fixtures.
- `test/setup-unit.ts` silences the Nest `Logger`; e2e bootstraps via `test/e2e/support/create-e2e-app.ts` with deterministic mocks (no external services needed).

## Architecture
- Modular NestJS: controllers translate HTTP only; services own use cases and business rules.
- Depend on abstractions (interfaces + DI tokens), not concrete SDKs or adapters. Providers (LLM, vector store, repositories) are swappable implementations.
- Configuration flows through `ConfigService`; never read `process.env` directly outside the validation layer.
- No Prisma: the database layer uses the `pg` driver and its own repositories.

## Code standards
- Never declare constants, interfaces or types inside implementation files. Use the module `constants/` folder and one exported symbol per file, named after the file (`to-public-error-message.ts`).
- No hardcoded values: read configuration through `ConfigService`/`.env` and update `.env.example` whenever a variable is added.
- Never use `any` or unsafe `as` casts. Prefer `unknown` plus narrowing.
- Code, names and comments in English. Keep domain terms already established in the repo.

## Errors, logs and validation
- Reuse `ErrorHandlerService` (`src/common/services`), `HttpExceptionFilter` (`src/common/filters`) and `ExternalProviderException` (`src/common/exceptions`); do not create ad-hoc error handling.
- Validate every external input: DTOs with class-validator for HTTP payloads, Zod for environment and structured LLM output.
- Never log secrets, tokens or personal data. SQL details and stack traces stay in logs, not in responses.

## Testing
- Before finishing any task, add or update unit tests under `test/unit/`, then run `npm test` and `npm run lint:check`.
- Cover the happy path, business rules, edge values, errors and dependency failures. Thresholds: 100% lines/statements/functions, 85% branches.
- Mock external dependencies with typed mocks (`jest.Mocked<T>`); no real network, database or LLM calls in unit tests.
- E2E specs exercise the full `AppModule` with mocked infrastructure; keep them deterministic.

## CI/CD
- `.github/workflows/ci.yml` runs on pushes to `main`/`develop`, tags `v*` and PRs, with three jobs: `quality` (lint + build), `test` (unit with coverage artifact + e2e) and `docker` (image build; pushes to GHCR only outside PRs).
- Keep the pipeline green: fix lint and tests locally before pushing.

## Skills
Project skills live in `.opencode/skills/` and are loaded on demand:
- `senior-code-reviewer`: review and coding standards.
- `unit-test-generator`: unit test suites.
- `adr-architect`: architecture decision records.
- `db-performance-tuner`: PostgreSQL query and index tuning.
- `agent-rules-architect`: maintain this file.

## Forbidden
- Never commit secrets or edit `.env`. Only `.env.example` is versioned.
- Never put business rules in controllers.
- Never commit `node_modules`, `dist/`, `coverage/` or local agent state under `.opencode/` (only `skills/` is versioned there).
