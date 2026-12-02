import type { RepoAuditReport } from '../guardrails/types.ts';

export interface RepoTestSummary {
  passed: boolean;
  totalTests: number;
  passedTests: number;
  failedTests: number;
  durationMs: number;
}

export interface FleetRepoStatus {
  name: string;
  role: string;
  description: string;
  repoUrlSlug: string;
  audit: RepoAuditReport;
  tests: RepoTestSummary;
  hasPreCommitHook: boolean;
  hasCiWorkflow: boolean;
  hasMcpConfig: boolean;
  hasFeatureMap: boolean;
}

export interface FleetAuditReport {
  generatedAt: string;
  totalRepos: number;
  passingRepos: number;
  totalTestsPassing: number;
  totalViolations: number;
  repos: FleetRepoStatus[];
}
