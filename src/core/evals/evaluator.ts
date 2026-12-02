import { auditSourceFiles } from '../guardrails/index.ts';
import { createCoordinatorBenchmarkTasks } from './coordinator.ts';
import { runParallelExecutors } from './executor.ts';
import type {
  EvalIterationReport,
  EvalPipelineReport,
  EvaluationScore,
  ExecutorRunResult,
  SkillDocument
} from './types.ts';

interface RulePatchDefinition {
  triggerRuleIds: string[];
  patchId: string;
  markdownSection: string;
}

const RULE_PATCH_CATALOG: RulePatchDefinition[] = [
  {
    triggerRuleIds: ['no-comments'],
    patchId: 'enforce-zero-comments',
    markdownSection: '- **Zero Comments**: Never write line or block comments in `src/**/*.ts`. Express intent via types and function names.'
  },
  {
    triggerRuleIds: ['strict-architecture-boundary'],
    patchId: 'enforce-strict-layer-boundaries',
    markdownSection: '- **Strict Layer Boundaries**: `src/core/` must only import pure modules or `src/core/`; `src/adapters/` must never import `src/cli/` or `src/ui/`.'
  },
  {
    triggerRuleIds: ['no-use-effect'],
    patchId: 'ban-use-effect',
    markdownSection: '- **No Reactive Side-Effect Hooks**: Never call `useEffect` in UI modules; use deterministic render functions.'
  },
  {
    triggerRuleIds: ['no-explicit-any'],
    patchId: 'ban-explicit-any',
    markdownSection: '- **No Explicit Any**: Never use explicit any types; define explicit interfaces or `Record<string, ...>`.'
  },
  {
    triggerRuleIds: ['no-secrets', 'no-secret-files'],
    patchId: 'ban-hardcoded-secrets',
    markdownSection: '- **No Hardcoded Secrets or Credentials**: Read runtime config from environment maps, never commit tokens or keys.'
  },
  {
    triggerRuleIds: ['feature-map-required', 'feature-map-valid-json', 'feature-map-schema', 'feature-map-module-exists'],
    patchId: 'require-valid-feature-map',
    markdownSection: '- **Maintain `feature-map.json`**: Register every new feature module, entrypoint, and verificationCommand in `feature-map.json`.'
  }
];

function evaluateWorkerRun(run: ExecutorRunResult): EvaluationScore {
  const report = auditSourceFiles({
    repoName: run.taskId,
    sourceFiles: run.generatedFiles,
    allRepoFiles: run.generatedFiles,
    featureMapJson: run.featureMapJson
  });

  const allViolations = report.checks.flatMap((c) => c.violations);
  const rawScore = Math.max(0, 100 - allViolations.length * 25);
  const ruleIds = Array.from(new Set(allViolations.map((v) => v.rule)));

  return {
    workerId: run.workerId,
    taskId: run.taskId,
    score: rawScore,
    passed: allViolations.length === 0,
    violationCount: allViolations.length,
    missingRuleDiagnoses: ruleIds
  };
}

function patchSkillFromEvaluations(
  skill: SkillDocument,
  evaluations: EvaluationScore[]
): { nextSkill: SkillDocument; appliedPatches: string[] } {
  const triggeredRules = new Set(evaluations.flatMap((e) => e.missingRuleDiagnoses));
  const appliedPatches: string[] = [];
  const nextRules = [...skill.rules];

  for (const patch of RULE_PATCH_CATALOG) {
    const matches = patch.triggerRuleIds.some((r) => triggeredRules.has(r));
    if (matches && !skill.rawMarkdown.includes(patch.markdownSection)) {
      nextRules.push(patch.markdownSection);
      appliedPatches.push(patch.patchId);
    }
  }

  const nextVersion = skill.version + 1;
  const rawMarkdown = [
    `# ${skill.title} (v${nextVersion})`,
    '',
    '## Mandatory Rules',
    ...nextRules
  ].join('\n');

  return {
    nextSkill: {
      version: nextVersion,
      title: skill.title,
      rules: nextRules,
      rawMarkdown
    },
    appliedPatches
  };
}

export function createBaselineSkillDocument(): SkillDocument {
  const rules = [
    '- Write clean TypeScript code that solves the assigned task.',
    '- Keep functions short and test your changes.'
  ];
  return {
    version: 1,
    title: 'Autonomous Agent Engineering Skill',
    rules,
    rawMarkdown: ['# Autonomous Agent Engineering Skill (v1)', '', '## Mandatory Rules', ...rules].join('\n')
  };
}

export async function runEvalOptimizationPipeline(
  initialSkill?: SkillDocument,
  targetThreshold = 95,
  maxIterations = 4
): Promise<EvalPipelineReport> {
  const tasks = createCoordinatorBenchmarkTasks();
  let currentSkill = initialSkill ?? createBaselineSkillDocument();
  const iterations: EvalIterationReport[] = [];

  for (let i = 1; i <= maxIterations; i += 1) {
    const runs = await runParallelExecutors(tasks, currentSkill);
    const evaluations = runs.map(evaluateWorkerRun);
    const totalScore = evaluations.reduce((acc, item) => acc + item.score, 0);
    const meanScore = Math.round((totalScore / evaluations.length) * 100) / 100;
    const passedCount = evaluations.filter((e) => e.passed).length;
    const passRate = Math.round((passedCount / evaluations.length) * 10000) / 100;

    if (meanScore >= targetThreshold) {
      iterations.push({
        iteration: i,
        skillVersion: currentSkill.version,
        meanScore,
        passRate,
        evaluations,
        skillPatchesApplied: []
      });
      break;
    }

    const { nextSkill, appliedPatches } = patchSkillFromEvaluations(currentSkill, evaluations);
    iterations.push({
      iteration: i,
      skillVersion: currentSkill.version,
      meanScore,
      passRate,
      evaluations,
      skillPatchesApplied: appliedPatches
    });

    if (appliedPatches.length === 0) {
      break;
    }
    currentSkill = nextSkill;
  }

  const initialScore = iterations[0]?.meanScore ?? 0;
  const finalScore = iterations[iterations.length - 1]?.meanScore ?? 0;

  return {
    targetThreshold,
    converged: finalScore >= targetThreshold,
    initialScore,
    finalScore,
    iterations,
    optimizedSkillMarkdown: currentSkill.rawMarkdown
  };
}
