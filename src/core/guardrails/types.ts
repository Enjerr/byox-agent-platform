export type LayerName = 'core' | 'adapters' | 'ui' | 'cli' | 'other';

export interface SourceFileInput {
  path: string;
  content: string;
}

export interface GuardrailViolation {
  rule: string;
  severity: 'error' | 'warning';
  file: string;
  line: number;
  column: number;
  message: string;
}

export interface GuardrailCheckResult {
  name: string;
  passed: boolean;
  violations: GuardrailViolation[];
}

export interface FeatureEntry {
  id: string;
  name: string;
  module: string;
  entrypoint: string;
  tests: string;
}

export interface FeatureMapDocument {
  repo: string;
  purpose: string;
  verificationCommand: string;
  uiRoutes: Array<{ path: string; description: string; selectors: string[] }>;
  features: FeatureEntry[];
}

export interface RepoAuditReport {
  repo: string;
  passed: boolean;
  filesScanned: number;
  checks: GuardrailCheckResult[];
  totalViolations: number;
}
