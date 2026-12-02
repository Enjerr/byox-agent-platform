import assert from 'node:assert/strict';
import test from 'node:test';
import { auditSourceFiles } from '../src/core/guardrails/index.ts';

test('guardrails pass on clean modular core and adapter files', () => {
  const report = auditSourceFiles({
    repoName: 'sample-repo',
    sourceFiles: [
      {
        path: 'src/core/math.ts',
        content: "import { createHash } from 'node:crypto';\nexport function digest(v: string): string {\n  return createHash('sha256').update(v).digest('hex');\n}\n"
      },
      {
        path: 'src/adapters/store.ts',
        content: "import { digest } from '../core/math.ts';\nexport function store(v: string): string {\n  return digest(v);\n}\n"
      }
    ],
    allRepoFiles: [
      { path: 'src/core/math.ts', content: '' },
      { path: 'src/adapters/store.ts', content: '' }
    ],
    featureMapJson: JSON.stringify({
      repo: 'sample-repo',
      verificationCommand: 'node --test',
      features: [{ id: 'math', name: 'Math', module: 'src/core/math.ts', entrypoint: 'digest', tests: 'tests/core.test.ts' }]
    })
  });

  assert.equal(report.passed, true);
  assert.equal(report.totalViolations, 0);
});

test('guardrails detect comments, useEffect, explicit any, core->cli imports, and leaked secrets', () => {
  const fakeAwsKey = ['AKIA', '1234567890ABCDEF'].join('');
  const fakeGithub = ['ghp_', 'AbCdEfGhIjKlMnOpQrStUvWxYz1234'].join('');

  const report = auditSourceFiles({
    repoName: 'broken-repo',
    sourceFiles: [
      {
        path: 'src/core/bad.ts',
        content: [
          '// comment violation',
          "import { run } from '../cli/index.ts';",
          "import { readFileSync } from 'node:fs';",
          'export function bad(x: any): void {',
          '  useEffect(() => { console.log(x, run, readFileSync); });',
          '}'
        ].join('\n')
      }
    ],
    allRepoFiles: [
      {
        path: 'src/core/bad.ts',
        content: `const a = "${fakeAwsKey}";\nconst g = "${fakeGithub}";\n`
      },
      {
        path: '.env',
        content: 'PORT=3000\n'
      }
    ],
    featureMapJson: null
  });

  assert.equal(report.passed, false);
  const rules = new Set(report.checks.flatMap((c) => c.violations.map((v) => v.rule)));
  assert.ok(rules.has('no-comments'));
  assert.ok(rules.has('strict-architecture-boundary'));
  assert.ok(rules.has('no-use-effect'));
  assert.ok(rules.has('no-explicit-any'));
  assert.ok(rules.has('no-console-in-core'));
  assert.ok(rules.has('no-secrets'));
  assert.ok(rules.has('no-secret-files'));
  assert.ok(rules.has('feature-map-required'));
});

test('no-comments scanner ignores // and /* inside strings and regexes', () => {
  const report = auditSourceFiles({
    repoName: 'url-repo',
    sourceFiles: [
      {
        path: 'src/core/urls.ts',
        content: [
          'export function buildUrl(): string {',
          '  const base = "https://example.com/a/*b*/";',
          '  const pattern = /^https:\\/\\/example\\.com/;',
          '  return base + String(pattern.test(base));',
          '}'
        ].join('\n')
      }
    ],
    allRepoFiles: [{ path: 'src/core/urls.ts', content: '' }],
    featureMapJson: JSON.stringify({
      repo: 'url-repo',
      verificationCommand: 'node --test',
      features: [{ id: 'urls', name: 'Urls', module: 'src/core/urls.ts', entrypoint: 'buildUrl', tests: 'tests/core.test.ts' }]
    })
  });

  assert.equal(report.passed, true);
});
