# Autonomous Agent Platform — Operating Skill

## Mandatory Workflow (Do Not Skip)
1. **Read `FEATURE_MAP.md` & `feature-map.json` first** to locate the exact module, UI route, and verification command before editing any code.
2. **Respect Strict Layer Boundaries**:
   - `src/core/` MUST only import from `src/core/` or pure Node built-ins (`node:crypto`, `node:zlib`, `node:path`). Never import `adapters`, `cli`, `ui`, `node:fs`, `node:http`, `node:net`, or `node:child_process`.
   - `src/adapters/` MUST only import `src/core/`, `src/adapters/`, and I/O built-ins. Never import `src/cli/` or `src/ui/`.
   - `src/ui/` MUST NOT import `src/cli/`.
3. **Zero Comments in `src/`**: Never write `//` or `/* */` comments in `src/**/*.ts`. Use clear symbol names and strict TypeScript types instead.
4. **Banned Patterns**: Never use `useEffect`, `: any`, `as any`, `eval(`, `new Function`, `@ts-ignore`, `@ts-nocheck`, `eslint-disable`, or `console.log` inside `src/core/`.
5. **No Secrets**: Never commit API keys, private keys, `.env` files, or credentials.
6. **Mandatory Feedback Loop**: Before marking any task complete, run `node --test tests/*.test.ts` and `node scripts/run-guardrails.ts` (including live UI verification), and update `FEATURE_MAP.md` / `feature-map.json` if a feature or route changed.
