# Feature Map — `byox-agent-platform`

Structured navigation map for autonomous agents and browser/UI reproduction.

## Architecture Layers
- `src/core/guardrails/` — Pure static boundary, zero-comment, banned-pattern, secret, and feature-map validator.
- `src/core/evals/` — Pure Coordinator, Parallel Executors, and Evaluator Skill auto-optimizer.
- `src/core/fleet/` — Fleet manifest types and scoring aggregators.
- `src/adapters/` — Filesystem repository scanner and eval report persistence.
- `src/ui/server.ts` — Live Web Dashboard for Fleet Guardrails & Agent Evals.
- `src/cli/index.ts` — CLI commands: `audit-fleet`, `run-evals`, `verify-ui`.
- `docs/` — Public GitHub Pages Interactive Curriculum (`docs/index.html`, `docs/profile.json`).

## Interactive UI Routes & Selectors
1. `GET /` — Renders the Fleet & Evals Telemetry Dashboard (`#fleet-grid`, `#evals-chart`, `#run-eval-btn`).
2. `GET /api/fleet` — Returns JSON audit report for all 6 BYOX repositories.
3. `GET /api/evals` — Returns JSON Agent Evals optimization iterations.
4. `POST /api/run-eval` — Triggers a fresh Coordinator → Parallel Executors → Evaluator cycle.

## Verification & Reproduction Commands
- Run all guardrails + live UI probe: `node scripts/run-guardrails.ts`
- Run unit & integration tests: `node --test tests/*.test.ts`
- Audit all 6 sibling repos: `node src/cli/index.ts audit-fleet`
- Run Agent Evals auto-optimizer: `node src/cli/index.ts run-evals`
