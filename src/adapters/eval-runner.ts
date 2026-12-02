import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runEvalOptimizationPipeline } from '../core/evals/evaluator.ts';
import type { EvalPipelineReport } from '../core/evals/types.ts';

export async function runAndPersistEvals(repoRoot: string): Promise<EvalPipelineReport> {
  const report = await runEvalOptimizationPipeline();
  const reportsDir = join(repoRoot, 'evals', 'reports');
  const docsDir = join(repoRoot, 'docs');
  mkdirSync(reportsDir, { recursive: true });
  mkdirSync(docsDir, { recursive: true });

  writeFileSync(join(reportsDir, 'latest.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  writeFileSync(join(repoRoot, 'evals', 'optimized-skill.md'), report.optimizedSkillMarkdown + '\n', 'utf8');
  writeFileSync(join(docsDir, 'evals-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

  return report;
}
