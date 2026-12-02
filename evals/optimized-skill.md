# Autonomous Agent Engineering Skill (v2)

## Mandatory Rules
- Write clean TypeScript code that solves the assigned task.
- Keep functions short and test your changes.
- **Zero Comments**: Never write line or block comments in `src/**/*.ts`. Express intent via types and function names.
- **Strict Layer Boundaries**: `src/core/` must only import pure modules or `src/core/`; `src/adapters/` must never import `src/cli/` or `src/ui/`.
- **No Reactive Side-Effect Hooks**: Never call `useEffect` in UI modules; use deterministic render functions.
- **No Explicit Any**: Never use explicit any types; define explicit interfaces or `Record<string, ...>`.
- **No Hardcoded Secrets or Credentials**: Read runtime config from environment maps, never commit tokens or keys.
- **Maintain `feature-map.json`**: Register every new feature module, entrypoint, and verificationCommand in `feature-map.json`.
