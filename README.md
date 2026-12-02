# `byox-agent-platform` — SpaceX-Style Autonomous Agent Infrastructure & Public Curriculum

Implementación completa de los 3 mecanismos y la arquitectura orientada a agentes para una flota de 5 herramientas genéricas estilo **build-your-own-x** + plataforma orquestadora:

1. **Arquitectura de Código Orientada a Agentes**: Aislamiento modular extremo en 6 repositorios Git independientes y fronteras estrictas (`src/core` → `src/adapters` → `src/ui` / `src/cli`).
2. **Mecanismo 1 — Feedback Loop**: Tests automáticos obligatorios (`node --test`), sonda real de UI + `FEATURE_MAP.md` / `feature-map.json` + `.mcp.json` (Playwright MCP).
3. **Mecanismo 2 — Agent Evals**: Pipeline automatizado **Coordinador → Ejecutores en paralelo → Evaluador** (`src/core/evals/`) que puntúa salidas reales con los Guardrails y parchea automáticamente `SKILL.md` hasta converger (`>= 95/100`).
4. **Mecanismo 3 — Hard Guardrails**: Bloqueos en `.githooks/pre-commit`, `eslint.config.mjs` y `.github/workflows/ci.yml` que prohíben comentarios en `src/`, `useEffect`, `any`, `eval`, violaciones de fronteras y filtración de credenciales.

## Comandos principales
```bash
node --test tests/*.test.ts
node scripts/run-guardrails.ts
node src/cli/index.ts run-evals
node src/cli/index.ts audit-fleet
```
