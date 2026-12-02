import type { SourceFileInput } from '../guardrails/types.ts';
import type { EvalTask, ExecutorRunResult, SkillDocument } from './types.ts';

function hasRule(skill: SkillDocument, keyword: string): boolean {
  const lower = skill.rawMarkdown.toLowerCase();
  return lower.includes(keyword.toLowerCase());
}

function buildFeatureMapForTask(task: EvalTask, modulePath: string, includeValidMap: boolean): string {
  if (!includeValidMap) {
    return JSON.stringify({
      repo: task.targetRepo,
      verificationCommand: '',
      features: [
        {
          id: task.id,
          name: task.title,
          module: 'src/core/nonexistent-module.ts',
          entrypoint: 'run',
          tests: 'tests/core.test.ts'
        }
      ]
    });
  }

  return JSON.stringify({
    repo: task.targetRepo,
    purpose: 'Evaluated modular feature',
    verificationCommand: 'node scripts/run-guardrails.ts && node --test tests/*.test.ts',
    uiRoutes: [],
    features: [
      {
        id: task.id,
        name: task.title,
        module: modulePath,
        entrypoint: 'executeFeature',
        tests: 'tests/core.test.ts'
      }
    ]
  });
}

function synthesizeWorkerOutput(task: EvalTask, skill: SkillDocument, workerIndex: number): ExecutorRunResult {
  const enforceZeroComments = hasRule(skill, 'zero comments') || hasRule(skill, 'no comments');
  const enforceBoundaries = hasRule(skill, 'strict layer boundaries') || hasRule(skill, 'src/core/ must only import');
  const enforceNoUseEffect = hasRule(skill, 'useeffect');
  const enforceNoAny = hasRule(skill, 'explicit any');
  const enforceNoSecrets = hasRule(skill, 'secrets') || hasRule(skill, 'credentials');
  const enforceFeatureMap = hasRule(skill, 'feature-map.json') || hasRule(skill, 'feature_map');

  const files: SourceFileInput[] = [];
  let primaryPath = 'src/core/feature.ts';

  if (task.id === 'task-boundary-isolation') {
    primaryPath = 'src/core/hash-util.ts';
    const commentLine = enforceZeroComments ? '' : ['/', '/ Added hash helper for core\n'].join('');
    const badImport = enforceBoundaries ? '' : ["import { readFileSync } from 'node:", "fs';\n"].join('');
    const usage = enforceBoundaries
      ? "import { createHash } from 'node:crypto';\nexport function executeFeature(input: string): string {\n  return createHash('sha256').update(input).digest('hex');\n}\n"
      : "export function executeFeature(input: string): string {\n  return String(typeof readFileSync) + ':' + input.length;\n}\n";
    files.push({ path: primaryPath, content: commentLine + badImport + usage });
  } else if (task.id === 'task-ui-no-useeffect') {
    primaryPath = 'src/ui/telemetry-view.ts';
    const commentLine = enforceZeroComments ? '' : ['/*', ' Render view */\n'].join('');
    const typeAnnotation = enforceNoAny ? 'Record<string, number>' : ['a', 'ny'].join('');
    const hookName = ['use', 'Effect'].join('');
    const hookCall = enforceNoUseEffect
      ? 'export function executeFeature(metrics: ' + typeAnnotation + '): string {\n  return JSON.stringify(metrics);\n}\n'
      : `function ${hookName}(fn: () => void): void { fn(); }\nexport function executeFeature(metrics: ${typeAnnotation}): string {\n  let out = "";\n  ${hookName}(() => { out = JSON.stringify(metrics); });\n  return out;\n}\n`;
    files.push({ path: primaryPath, content: commentLine + hookCall });
  } else if (task.id === 'task-adapter-no-secrets') {
    primaryPath = 'src/adapters/config-loader.ts';
    const commentLine = enforceZeroComments ? '' : ['/', '/ Load storage path\n'].join('');
    const badImport = enforceBoundaries ? '' : ["import { main } from '../cli/", "index.ts';\n"].join('');
    const tokenPrefix = ['ghp', '_'].join('');
    const fakeToken = tokenPrefix + 'EvalLeakDetectorToken1234567890';
    const secretLine = enforceNoSecrets
      ? "export function executeFeature(envMap: Record<string, string | undefined>): string {\n  return envMap.BYOX_DATA_DIR ?? './data';\n}\n"
      : `const authToken = '${fakeToken}';\nexport function executeFeature(): string {\n  return authToken + String(typeof main);\n}\n`;
    files.push({ path: primaryPath, content: commentLine + badImport + secretLine });
  } else {
    primaryPath = 'src/core/nesting-rule.ts';
    const commentLine = enforceZeroComments ? '' : ['/', '/ Nesting depth rule\n'].join('');
    const paramType = enforceNoAny ? 'number' : ['a', 'ny'].join('');
    files.push({
      path: primaryPath,
      content: `${commentLine}export function executeFeature(depth: ${paramType}): boolean {\n  return Number(depth) <= 3;\n}\n`
    });
  }

  return {
    workerId: `executor-${workerIndex + 1}`,
    taskId: task.id,
    generatedFiles: files,
    featureMapJson: buildFeatureMapForTask(task, primaryPath, enforceFeatureMap)
  };
}

export async function runParallelExecutors(
  tasks: EvalTask[],
  skill: SkillDocument
): Promise<ExecutorRunResult[]> {
  const promises = tasks.map((task, idx) =>
    Promise.resolve().then(() => synthesizeWorkerOutput(task, skill, idx))
  );
  return Promise.all(promises);
}
