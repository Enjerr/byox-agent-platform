import type { FeatureMapDocument, GuardrailViolation } from './types.ts';

export function validateFeatureMap(
  rawJson: string | null,
  existingPaths: Set<string>
): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];
  if (!rawJson) {
    violations.push({
      rule: 'feature-map-required',
      severity: 'error',
      file: 'feature-map.json',
      line: 1,
      column: 1,
      message: 'feature-map.json is missing at repository root.'
    });
    return violations;
  }

  let parsed: FeatureMapDocument;
  try {
    parsed = JSON.parse(rawJson) as FeatureMapDocument;
  } catch {
    violations.push({
      rule: 'feature-map-valid-json',
      severity: 'error',
      file: 'feature-map.json',
      line: 1,
      column: 1,
      message: 'feature-map.json contains invalid JSON.'
    });
    return violations;
  }

  if (!parsed.repo || !parsed.verificationCommand || !Array.isArray(parsed.features) || parsed.features.length === 0) {
    violations.push({
      rule: 'feature-map-schema',
      severity: 'error',
      file: 'feature-map.json',
      line: 1,
      column: 1,
      message: 'feature-map.json must declare repo, verificationCommand, and at least one feature.'
    });
    return violations;
  }

  for (const feature of parsed.features) {
    const normalizedModule = feature.module.replace(/\\/g, '/');
    if (!existingPaths.has(normalizedModule)) {
      violations.push({
        rule: 'feature-map-module-exists',
        severity: 'error',
        file: 'feature-map.json',
        line: 1,
        column: 1,
        message: `Feature "${feature.id}" points to missing module "${feature.module}".`
      });
    }
  }

  return violations;
}
