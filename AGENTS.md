# AGENTS.md

## Stack
- NestJS + TypeScript, Jest, ESLint, Prettier, Docker Compose. [Confirmar versões no package.json]

## Structure
- `src/` modules: agents, ai, app, common, config, database, llm, mcp, rag. [Confirmar]
- Unit tests live in `test/unit/**`, mirroring the `src/` path. E2E tests live in `test/e2e/`.

## Architecture
- Keep business rules out of controllers; controllers only translate requests and responses. [Confirmar camadas e direção das dependências]

## Code standards
- Never declare constants, interfaces or types inside implementation files. Use the `constants/` folder and one exported symbol per file.
- No hardcoded values: read configuration through ConfigService/.env and update `.env.example` whenever a variable is added.
- Never use `any` or unsafe `as` casts.
- Code, names and comments in English.

## Errors, logs and validation
- Reuse the existing ErrorHandlerService, ExternalProviderException and HttpExceptionFilter in `src/common`; do not create ad-hoc error handling. [Confirmar caminhos]
- Validate every external input (DTOs with class-validator or Zod). [Confirmar]
- Never log secrets or personal data.

## Testing
- Before finishing any task, add or update unit tests under `test/unit/`, then run `npm test` and `npm run lint`. [Confirmar scripts]

## Skills
- Review and standards: `senior-code-reviewer`. Tests: `unit-test-generator`. Decisions: `adr-architect`. Database: `db-performance-tuner`.

## Forbidden
- Never commit secrets or edit `.env`.
- Never put business rules in controllers.