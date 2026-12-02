import type { GuardrailViolation, SourceFileInput } from './types.ts';

function isRegexAllowedAfter(prevTokenChar: string): boolean {
  if (prevTokenChar === '') {
    return true;
  }
  return '(=,[!&|?:;{}~^+-*%<>'.includes(prevTokenChar);
}

export function scanFileForComments(file: SourceFileInput): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];
  const text = file.content;
  let i = 0;
  let line = 1;
  let col = 1;
  let state: 'code' | 'single' | 'double' | 'template' | 'regex' | 'regexClass' | 'lineComment' | 'blockComment' = 'code';
  let lastNonWsChar = '';
  let templateBraceDepth = 0;

  while (i < text.length) {
    const ch = text[i];
    const next = i + 1 < text.length ? text[i + 1] : '';

    if (state === 'lineComment') {
      if (ch === '\n') {
        state = 'code';
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
      continue;
    }

    if (state === 'blockComment') {
      if (ch === '*' && next === '/') {
        state = 'code';
        i += 2;
        col += 2;
        continue;
      }
      if (ch === '\n') {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
      continue;
    }

    if (state === 'single' || state === 'double') {
      const quote = state === 'single' ? "'" : '"';
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (ch === quote) {
        state = 'code';
        lastNonWsChar = quote;
      }
      if (ch === '\n') {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
      continue;
    }

    if (state === 'template') {
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (ch === '$' && next === '{') {
        templateBraceDepth += 1;
        state = 'code';
        lastNonWsChar = '{';
        i += 2;
        col += 2;
        continue;
      }
      if (ch === '`') {
        state = 'code';
        lastNonWsChar = '`';
      }
      if (ch === '\n') {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
      continue;
    }

    if (state === 'regex' || state === 'regexClass') {
      if (ch === '\\') {
        i += 2;
        col += 2;
        continue;
      }
      if (state === 'regexClass') {
        if (ch === ']') {
          state = 'regex';
        }
      } else {
        if (ch === '[') {
          state = 'regexClass';
        } else if (ch === '/') {
          state = 'code';
          lastNonWsChar = '/';
        }
      }
      if (ch === '\n') {
        state = 'code';
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
      continue;
    }

    if (ch === ' ' || ch === '\t' || ch === '\r') {
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '\n') {
      i += 1;
      line += 1;
      col = 1;
      continue;
    }

    if (ch === "'" ) {
      state = 'single';
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '"') {
      state = 'double';
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '`') {
      state = 'template';
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '}' && templateBraceDepth > 0) {
      templateBraceDepth -= 1;
      state = 'template';
      i += 1;
      col += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      violations.push({
        rule: 'no-comments',
        severity: 'error',
        file: file.path,
        line,
        column: col,
        message: 'Line comment is forbidden by zero-comment guardrail.'
      });
      state = 'lineComment';
      i += 2;
      col += 2;
      continue;
    }
    if (ch === '/' && next === '*') {
      violations.push({
        rule: 'no-comments',
        severity: 'error',
        file: file.path,
        line,
        column: col,
        message: 'Block comment is forbidden by zero-comment guardrail.'
      });
      state = 'blockComment';
      i += 2;
      col += 2;
      continue;
    }
    if (ch === '/' && isRegexAllowedAfter(lastNonWsChar)) {
      state = 'regex';
      i += 1;
      col += 1;
      continue;
    }

    lastNonWsChar = ch;
    i += 1;
    col += 1;
  }

  return violations;
}

export function checkNoComments(files: SourceFileInput[]): GuardrailViolation[] {
  const violations: GuardrailViolation[] = [];
  for (const file of files) {
    violations.push(...scanFileForComments(file));
  }
  return violations;
}
