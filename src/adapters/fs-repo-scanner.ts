import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { FleetAuditReport, FleetRepoStatus, RepoTestSummary } from '../core/fleet/types.ts';
import { auditSourceFiles } from '../core/guardrails/index.ts';
import type { SourceFileInput } from '../core/guardrails/types.ts';

interface FleetRepoDescriptor {
  name: string;
  role: string;
  description: string;
}

const FLEET_MANIFEST: FleetRepoDescriptor[] = [
  {
    name: 'byox-git',
    role: 'Content-Addressable VCS',
    description: 'SHA-256 object store, zlib compression, LCS unified diff, branching & checkout.'
  },
  {
    name: 'byox-shell',
    role: 'Shell & Pipeline Engine',
    description: 'Tokenizer, AST parser, pipes, redirection, env interpolation & sandboxed FS.'
  },
  {
    name: 'byox-http',
    role: 'Raw TCP HTTP/1.1 Server',
    description: 'HTTP/1.1 parser/serializer, dynamic router, middleware chain over raw node:net.'
  },
  {
    name: 'byox-db',
    role: 'Embedded SQL & WAL DB',
    description: 'Mini-SQL parser, sorted primary-key index, atomic transactions & WAL crash recovery.'
  },
  {
    name: 'byox-lang',
    role: 'Language & AST Linter',
    description: 'Pratt parser, closure interpreter & static AST guardrail linter.'
  },
  {
    name: 'byox-agent-platform',
    role: 'Agent Infra & Curriculum',
    description: 'Hard Guardrails scanner, Coordinator-Executor-Evaluator Skill optimizer & Public CV.'
  }
];

function collectFilesRecursive(rootDir: string, currentDir: string, output: SourceFileInput[]): void {
  if (!existsSync(currentDir)) {
    return;
  }
  const entries = readdirSync(currentDir);
  for (const entry of entries) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'dist' || entry === 'playwright-report' || entry === 'test-results') {
      continue;
    }
    const fullPath = join(currentDir, entry);
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      collectFilesRecursive(rootDir, fullPath, output);
    } else if (stat.isFile()) {
      const relPath = relative(rootDir, fullPath).replace(/\\/g, '/');
      const isText = /\.(?:ts|js|mjs|json|md|yml|yaml|html|css|sh)$/.test(entry) || entry.startsWith('.env') || entry === '.cursorrules' || entry === 'pre-commit';
      if (isText && stat.size <= 512 * 1024) {
        output.push({
          path: relPath,
          content: readFileSync(fullPath, 'utf8')
        });
      }
    }
  }
}

function parseNodeTestTap(output: string, durationMs: number, passed: boolean): RepoTestSummary {
  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;

  const testsMatch = /(?:^|\n)[#ℹ]\s*tests\s+(\d+)/.exec(output);
  const passMatch = /(?:^|\n)[#ℹ]\s*pass\s+(\d+)/.exec(output);
  const failMatch = /(?:^|\n)[#ℹ]\s*fail\s+(\d+)/.exec(output);

  if (testsMatch) {
    totalTests = Number(testsMatch[1]);
  }
  if (passMatch) {
    passedTests = Number(passMatch[1]);
  }
  if (failMatch) {
    failedTests = Number(failMatch[1]);
  }

  return {
    passed,
    totalTests,
    passedTests,
    failedTests,
    durationMs
  };
}

function runRepoTests(repoDir: string): RepoTestSummary {
  const testsDir = join(repoDir, 'tests');
  if (!existsSync(testsDir)) {
    return { passed: false, totalTests: 0, passedTests: 0, failedTests: 0, durationMs: 0 };
  }
  const testFiles = readdirSync(testsDir)
    .filter((f) => f.endsWith('.test.ts'))
    .map((f) => join('tests', f));

  if (testFiles.length === 0) {
    return { passed: false, totalTests: 0, passedTests: 0, failedTests: 0, durationMs: 0 };
  }

  const start = Date.now();
  try {
    const stdout = execFileSync(process.execPath, ['--test', '--test-reporter=tap', ...testFiles], {
      cwd: repoDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return parseNodeTestTap(stdout, Date.now() - start, true);
  } catch (err) {
    const message = err instanceof Error && 'stdout' in err ? String((err as { stdout?: string }).stdout ?? '') : '';
    return parseNodeTestTap(message, Date.now() - start, false);
  }
}

export function auditSingleRepo(repoDir: string, descriptor: FleetRepoDescriptor): FleetRepoStatus {
  const allFiles: SourceFileInput[] = [];
  collectFilesRecursive(repoDir, repoDir, allFiles);

  const sourceFiles = allFiles.filter((f) => f.path.startsWith('src/') && f.path.endsWith('.ts'));
  const featureMapEntry = allFiles.find((f) => f.path === 'feature-map.json');

  const audit = auditSourceFiles({
    repoName: descriptor.name,
    sourceFiles,
    allRepoFiles: allFiles,
    featureMapJson: featureMapEntry ? featureMapEntry.content : null
  });

  const tests = runRepoTests(repoDir);

  return {
    name: descriptor.name,
    role: descriptor.role,
    description: descriptor.description,
    repoUrlSlug: descriptor.name,
    audit,
    tests,
    hasPreCommitHook: existsSync(join(repoDir, '.githooks', 'pre-commit')),
    hasCiWorkflow: existsSync(join(repoDir, '.github', 'workflows', 'ci.yml')),
    hasMcpConfig: existsSync(join(repoDir, '.mcp.json')),
    hasFeatureMap: existsSync(join(repoDir, 'FEATURE_MAP.md')) && existsSync(join(repoDir, 'feature-map.json'))
  };
}

export function auditFleetDirectory(workspaceRoot: string, includeTests = true): FleetAuditReport {
  const repos: FleetRepoStatus[] = [];
  for (const descriptor of FLEET_MANIFEST) {
    const repoDir = join(workspaceRoot, descriptor.name);
    if (!existsSync(repoDir)) {
      continue;
    }
    if (includeTests) {
      repos.push(auditSingleRepo(repoDir, descriptor));
    } else {
      const allFiles: SourceFileInput[] = [];
      collectFilesRecursive(repoDir, repoDir, allFiles);
      const sourceFiles = allFiles.filter((f) => f.path.startsWith('src/') && f.path.endsWith('.ts'));
      const featureMapEntry = allFiles.find((f) => f.path === 'feature-map.json');
      const audit = auditSourceFiles({
        repoName: descriptor.name,
        sourceFiles,
        allRepoFiles: allFiles,
        featureMapJson: featureMapEntry ? featureMapEntry.content : null
      });
      repos.push({
        name: descriptor.name,
        role: descriptor.role,
        description: descriptor.description,
        repoUrlSlug: descriptor.name,
        audit,
        tests: { passed: true, totalTests: 0, passedTests: 0, failedTests: 0, durationMs: 0 },
        hasPreCommitHook: existsSync(join(repoDir, '.githooks', 'pre-commit')),
        hasCiWorkflow: existsSync(join(repoDir, '.github', 'workflows', 'ci.yml')),
        hasMcpConfig: existsSync(join(repoDir, '.mcp.json')),
        hasFeatureMap: existsSync(join(repoDir, 'FEATURE_MAP.md')) && existsSync(join(repoDir, 'feature-map.json'))
      });
    }
  }

  const passingRepos = repos.filter((r) => r.audit.passed && r.tests.passed).length;
  const totalTestsPassing = repos.reduce((sum, r) => sum + r.tests.passedTests, 0);
  const totalViolations = repos.reduce((sum, r) => sum + r.audit.totalViolations, 0);

  return {
    generatedAt: new Date().toISOString(),
    totalRepos: repos.length,
    passingRepos,
    totalTestsPassing,
    totalViolations,
    repos
  };
}
