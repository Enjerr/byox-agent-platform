import type { GuardrailViolation, LayerName, SourceFileInput } from './types.ts';

const FORBIDDEN_CORE_MODULES = new Set([
  'node:fs',
  'node:fs/promises',
  'fs',
  'fs/promises',
  'node:http',
  'http',
  'node:https',
  'https',
  'node:net',
  'net',
  'node:child_process',
  'child_process'
]);

export function classifyLayer(filePath: string): LayerName {
  const normalized = filePath.replace(/\\/g, '/');
  if (normalized.startsWith('src/core/') || normalized.includes('/src/core/')) {
    return 'core';
  }
  if (normalized.startsWith('src/adapters/') || normalized.includes('/src/adapters/')) {
    return 'adapters';
  }
  if (normalized.startsWith('src/ui/') || normalized.includes('/src/ui/')) {
    return 'ui';
  }
  if (normalized.startsWith('src/cli/') || normalized.includes('/src/cli/')) {
    return 'cli';
  }
  return 'other';
}

function extractImportSpecifiers(content: string): Array<{ specifier: string; line: number }> {
  const results: Array<{ specifier: string; line: number }> = [];
  const lines = content.split(/\r?\n/);
  const importRegex = /^\s*(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/;
  const sideEffectImportRegex = /^\s*import\s+['"]([^'"]+)['"]/;

  for (let i = 0; i < lines.length; i += 1) {
    const lineText = lines[i];
    const sideMatch = sideEffectImportRegex.exec(lineText);
    if (sideMatch) {
      results.push({ specifier: sideMatch[1], line: i + 1 });
      continue;
    }
    const match = importRegex.exec(lineText);
    if (match) {
      results.push({ specifier: match[1], line: i + 1 });
    }
  }
  return results;
}

function resolveRelativeTargetLayer(sourcePath: string, specifier: string): LayerName | null {
  if (!specifier.startsWith('.')) {
    return null;
  }
  const cleanSource = sourcePath.replace(/\\/g, '/');
  const sourceParts = cleanSource.split('/');
  sourceParts.pop();
  for (const part of specifier.split('/')) {
    if (part === '.' || part === '') {
      continue;
    }
    if (part === '..') {
      sourceParts.pop();
    } else {
      sourceParts.push(part);
    }
  }
  return classifyLayer(sourceParts.join('/'));
}

export function checkArchitectureBoundaries(files: SourceFileInput[]): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];

  for (const file of files) {
    const layer = classifyLayer(file.path);
    if (layer === 'other' || layer === 'cli') {
      continue;
    }
    const imports = extractImportSpecifiers(file.content);
    for (const entry of imports) {
      if (layer === 'core' && FORBIDDEN_CORE_MODULES.has(entry.specifier)) {
        violations.push({
          rule: 'strict-architecture-boundary',
          severity: 'error',
          file: file.path,
          line: entry.line,
          column: 1,
          message: `Core layer cannot import I/O module "${entry.specifier}".`
        });
        continue;
      }

      const targetLayer = resolveRelativeTargetLayer(file.path, entry.specifier);
      if (!targetLayer) {
        continue;
      }

      if (layer === 'core' && targetLayer !== 'core') {
        violations.push({
          rule: 'strict-architecture-boundary',
          severity: 'error',
          file: file.path,
          line: entry.line,
          column: 1,
          message: `Core layer cannot import from "${targetLayer}" (${entry.specifier}).`
        });
      } else if (layer === 'adapters' && (targetLayer === 'cli' || targetLayer === 'ui')) {
        violations.push({
          rule: 'strict-architecture-boundary',
          severity: 'error',
          file: file.path,
          line: entry.line,
          column: 1,
          message: `Adapters layer cannot import from "${targetLayer}" (${entry.specifier}).`
        });
      } else if (layer === 'ui' && targetLayer === 'cli') {
        violations.push({
          rule: 'strict-architecture-boundary',
          severity: 'error',
          file: file.path,
          line: entry.line,
          column: 1,
          message: `UI layer cannot import from "cli" (${entry.specifier}).`
        });
      }
    }
  }

  return violations;
}
