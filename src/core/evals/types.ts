import type { SourceFileInput } from '../guardrails/types.ts';

export interface EvalTask {
  id: string;
  title: string;
  description: string;
  targetRepo: string;
  requiredRules: string[];
}

export interface SkillDocument {
  version: number;
  title: string;
  rules: string[];
  rawMarkdown: string;
}

export interface ExecutorRunResult {
  workerId: string;
  taskId: string;
  generatedFiles: SourceFileInput[];
  featureMapJson: string;
}

export interface EvaluationScore {
  workerId: string;
  taskId: string;
  score: number;
  passed: boolean;
  violationCount: number;
  missingRuleDiagnoses: string[];
}

export interface EvalIterationReport {
  iteration: number;
  skillVersion: number;
  meanScore: number;
  passRate: number;
  evaluations: EvaluationScore[];
  skillPatchesApplied: string[];
}

export interface EvalPipelineReport {
  targetThreshold: number;
  converged: boolean;
  initialScore: number;
  finalScore: number;
  iterations: EvalIterationReport[];
  optimizedSkillMarkdown: string;
}
