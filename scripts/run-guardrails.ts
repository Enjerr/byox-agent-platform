import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditSourceFiles } from '../src/core/guardrails/index.ts';
import type { SourceFileInput } from '../src/core/guardrails/types.ts';
import { createPlatformDispatcher } from '../src/ui/server.ts';

function collectFiles(rootDir: string, currentDir: string, acc: SourceFileInput[]): void {
  if (!existsSync(currentDir)) {
    return;
  }
  for (const entry of readdirSync(currentDir)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'dist') {
      continue;
    }
    const full = join(currentDir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectFiles(rootDir, full, acc);
    } else if (stat.isFile() && stat.size <= 512 * 1024) {
      const rel = relative(rootDir, full).replace(/\\/g, '/');
      if (/\.(?:ts|js|mjs|json|md|yml|yaml|html|css|sh)$/.test(entry) || entry === '.cursorrules' || entry === 'pre-commit') {
        acc.push({ path: rel, content: readFileSync(full, 'utf8') });
      }
    }
  }
}

async function verifyUi(repoRoot: string): Promise<void> {
  const dispatch = await createPlatformDispatcher(repoRoot);
  const home = await dispatch('GET', '/');
  const fleet = await dispatch('GET', '/api/fleet');
  const evals = await dispatch('GET', '/api/evals');
  if (home.status !== 200 || fleet.status !== 200 || evals.status !== 200) {
    throw new Error(`UI verification failed with statuses ${home.status}, ${fleet.status}, ${evals.status}`);
  }
  if (!home.body.includes('id="fleet-grid"') || !home.body.includes('id="run-eval-btn"')) {
    throw new Error('UI HTML missing required feature-map selectors.');
  }
}

async function main(): Promise<void> {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const allRepoFiles: SourceFileInput[] = [];
  collectFiles(repoRoot, repoRoot, allRepoFiles);
  const sourceFiles = allRepoFiles.filter((f) => f.path.startsWith('src/') && f.path.endsWith('.ts'));
  const featureMapFile = allRepoFiles.find((f) => f.path === 'feature-map.json');

  const report = auditSourceFiles({
    repoName: 'byox-agent-platform',
    sourceFiles,
    allRepoFiles,
    featureMapJson: featureMapFile ? featureMapFile.content : null
  });

  if (!report.passed) {
    process.stderr.write(`Guardrail failure in ${report.repo}:\n`);
    for (const check of report.checks) {
      for (const v of check.violations) {
        process.stderr.write(`  [${v.rule}] ${v.file}:${v.line}:${v.column} ${v.message}\n`);
      }
    }
    process.exitCode = 1;
    return;
  }

  await verifyUi(repoRoot);
  process.stdout.write(`Guardrails PASSED (${report.filesScanned} files scanned, 0 violations, UI endpoints verified).\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(String(err) + '\n');
  process.exitCode = 1;
});
