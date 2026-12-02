import { checkArchitectureBoundaries } from './boundaries.ts';
import { checkBannedPatterns } from './banned-patterns.ts';
import { validateFeatureMap } from './feature-map.ts';
import { checkNoComments } from './no-comments.ts';
import { checkSecrets } from './secrets.ts';
import type { GuardrailCheckResult, RepoAuditReport, SourceFileInput } from './types.ts';

export interface AuditInput {
  repoName: string;
  sourceFiles: SourceFileInput[];
  allRepoFiles: SourceFileInput[];
  featureMapJson: string | null;
}

export function auditSourceFiles(input: AuditInput): RepoAuditReport {
  const existingPaths = new Set(input.allRepoFiles.map((f) => f.path.replace(/\\/g, '/')));

  const checks: GuardrailCheckResult[] = [
    {
      name: 'architecture-boundaries',
      passed: false,
      violations: checkArchitectureBoundaries(input.sourceFiles)
    },
    {
      name: 'zero-comments',
      passed: false,
      violations: checkNoComments(input.sourceFiles)
    },
    {
      name: 'banned-patterns',
      passed: false,
      violations: checkBannedPatterns(input.sourceFiles)
    },
    {
      name: 'secret-scan',
      passed: false,
      violations: checkSecrets(input.allRepoFiles)
    },
    {
      name: 'feature-map-contract',
      passed: false,
      violations: validateFeatureMap(input.featureMapJson, existingPaths)
    }
  ];

  let totalViolations = 0;
  for (const check of checks) {
    check.passed = check.violations.length === 0;
    totalViolations += check.violations.length;
  }

  return {
    repo: input.repoName,
    passed: totalViolations === 0,
    filesScanned: input.allRepoFiles.length,
    checks,
    totalViolations
  };
}
