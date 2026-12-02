import assert from 'node:assert/strict';
import test from 'node:test';
import { createBaselineSkillDocument, runEvalOptimizationPipeline } from '../src/core/evals/evaluator.ts';

test('agent evals pipeline starts below threshold on baseline skill and auto-optimizes to >= 95', async () => {
  const baseline = createBaselineSkillDocument();
  const report = await runEvalOptimizationPipeline(baseline, 95, 4);

  assert.equal(report.converged, true);
  assert.ok(report.initialScore < 95, `Expected baseline score < 95, got ${report.initialScore}`);
  assert.ok(report.finalScore >= 95, `Expected optimized score >= 95, got ${report.finalScore}`);
  assert.ok(report.iterations.length >= 2);
  assert.ok(report.iterations[0].skillPatchesApplied.length > 0);
  assert.ok(report.optimizedSkillMarkdown.includes('Zero Comments'));
  assert.ok(report.optimizedSkillMarkdown.includes('Strict Layer Boundaries'));
});
