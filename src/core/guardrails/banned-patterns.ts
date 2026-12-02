import { classifyLayer } from './boundaries.ts';
import type { GuardrailViolation, SourceFileInput } from './types.ts';

interface PatternSpec {
  rule: string;
  regex: RegExp;
  message: string;
  coreOnly?: boolean;
}

const BANNED_PATTERNS: PatternSpec[] = [
  {
    rule: 'no-use-effect',
    regex: new RegExp(['\\buse', 'Effect\\s*\\('].join('')),
    message: 'useEffect is prohibited to prevent reactive state loops.'
  },
  {
    rule: 'no-explicit-any',
    regex: new RegExp(['(?:', ':\\s*any\\b', '|', '\\bas\\s+any\\b', '|', '<any>', ')'].join('')),
    message: 'Explicit any type weakens static contracts.'
  },
  {
    rule: 'no-dynamic-eval',
    regex: new RegExp(['\\b(?:', 'eval\\s*\\(', '|', 'new\\s+Function\\s*\\(', ')'].join('')),
    message: 'Dynamic eval/Function execution is prohibited.'
  },
  {
    rule: 'no-suppression',
    regex: new RegExp(['@(?:', 'ts-ignore', '|', 'ts-nocheck', ')|', 'eslint-', 'disable'].join('')),
    message: 'Linter or compiler suppressions are prohibited.'
  },
  {
    rule: 'no-console-in-core',
    regex: /\bconsole\.(?:log|warn|error|debug)\s*\(/,
    message: 'Direct console output is forbidden inside src/core/.',
    coreOnly: true
  }
];

function stripStringsForPatternCheck(lineText: string): string {
  return lineText
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/`(?:\\.|[^`\\])*`/g, '``');
}

export function checkBannedPatterns(files: SourceFileInput[]): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];

  for (const file of files) {
    const layer = classifyLayer(file.path);
    const lines = file.content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i += 1) {
      const rawLine = lines[i];
      const sanitizedLine = stripStringsForPatternCheck(rawLine);
      for (const spec of BANNED_PATTERNS) {
        if (spec.coreOnly && layer !== 'core') {
          continue;
        }
        const targetText = spec.rule === 'no-suppression' ? rawLine : sanitizedLine;
        const match = spec.regex.exec(targetText);
        if (match) {
          violations.push({
            rule: spec.rule,
            severity: 'error',
            file: file.path,
            line: i + 1,
            column: match.index + 1,
            message: spec.message
          });
        }
      }
    }
  }

  return violations;
}
