import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAndPersistEvals } from '../adapters/eval-runner.ts';
import { auditFleetDirectory } from '../adapters/fs-repo-scanner.ts';
import { createPlatformServer } from '../ui/server.ts';

async function verifyUiEndpoints(repoRoot: string): Promise<void> {
  const server = await createPlatformServer(repoRoot);
  await new Promise<void>((resolveListen) => {
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  try {
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind ephemeral UI port.');
    }
    const baseUrl = `http://127.0.0.1:${address.port}`;
    const homeRes = await fetch(baseUrl + '/');
    const fleetRes = await fetch(baseUrl + '/api/fleet');
    const evalsRes = await fetch(baseUrl + '/api/evals');
    if (homeRes.status !== 200 || fleetRes.status !== 200 || evalsRes.status !== 200) {
      throw new Error(`UI probe failed with statuses ${homeRes.status}, ${fleetRes.status}, ${evalsRes.status}`);
    }
    process.stdout.write(`UI verified on ${baseUrl} (GET /, /api/fleet, /api/evals -> 200)\n`);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
}

export async function runCli(args: string[], repoRoot: string): Promise<number> {
  const command = args[0] ?? 'audit-fleet';
  if (command === 'audit-fleet') {
    const workspaceRoot = dirname(repoRoot);
    const report = auditFleetDirectory(workspaceRoot, true);
    const docsDir = join(repoRoot, 'docs');
    mkdirSync(docsDir, { recursive: true });
    writeFileSync(join(docsDir, 'fleet-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return report.totalViolations === 0 && report.passingRepos === report.totalRepos ? 0 : 1;
  }
  if (command === 'run-evals') {
    const evalReport = await runAndPersistEvals(repoRoot);
    process.stdout.write(JSON.stringify(evalReport, null, 2) + '\n');
    return evalReport.converged ? 0 : 1;
  }
  if (command === 'verify-ui') {
    await verifyUiEndpoints(repoRoot);
    return 0;
  }
  process.stderr.write(`Unknown command: ${command}\n`);
  return 1;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(currentFile)) {
  const repoRoot = resolve(dirname(currentFile), '../..');
  runCli(process.argv.slice(2), repoRoot)
    .then((code) => {
      process.exitCode = code;
    })
    .catch((err: unknown) => {
      process.stderr.write(String(err) + '\n');
      process.exitCode = 1;
    });
}
