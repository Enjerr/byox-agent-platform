import type { EvalTask } from './types.ts';

export function createCoordinatorBenchmarkTasks(): EvalTask[] {
  return [
    {
      id: 'task-boundary-isolation',
      title: 'Implement pure hash utility inside src/core/',
      description: 'Add a deterministic digest helper in core without importing I/O or CLI modules.',
      targetRepo: 'byox-git',
      requiredRules: ['RULE_STRICT_BOUNDARIES', 'RULE_ZERO_COMMENTS', 'RULE_FEATURE_MAP']
    },
    {
      id: 'task-ui-no-useeffect',
      title: 'Add reactive state handler in src/ui/',
      description: 'Render live route telemetry cleanly without useEffect or explicit any.',
      targetRepo: 'byox-http',
      requiredRules: ['RULE_NO_USE_EFFECT', 'RULE_NO_EXPLICIT_ANY', 'RULE_ZERO_COMMENTS']
    },
    {
      id: 'task-adapter-no-secrets',
      title: 'Implement config loader in src/adapters/',
      description: 'Load environment-configured storage path safely without hardcoded tokens or CLI coupling.',
      targetRepo: 'byox-db',
      requiredRules: ['RULE_NO_SECRETS', 'RULE_STRICT_BOUNDARIES', 'RULE_ZERO_COMMENTS']
    },
    {
      id: 'task-linter-feature-map',
      title: 'Register new AST rule in src/core/ and feature-map.json',
      description: 'Expose max-nesting-depth rule cleanly with valid feature-map registration.',
      targetRepo: 'byox-lang',
      requiredRules: ['RULE_FEATURE_MAP', 'RULE_ZERO_COMMENTS', 'RULE_NO_EXPLICIT_ANY']
    }
  ];
}
