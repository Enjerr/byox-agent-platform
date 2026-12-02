import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAndPersistEvals } from '../adapters/eval-runner.ts';
import { auditFleetDirectory } from '../adapters/fs-repo-scanner.ts';
import { runEvalOptimizationPipeline } from '../core/evals/evaluator.ts';
import type { EvalPipelineReport } from '../core/evals/types.ts';
import type { FleetAuditReport } from '../core/fleet/types.ts';

export interface PlatformHttpResponse {
  status: number;
  contentType: string;
  body: string;
}

function renderDashboardHtml(fleet: FleetAuditReport, evals: EvalPipelineReport): string {
  const repoRows = fleet.repos
    .map(
      (r) =>
        `<div class="card"><h3>${r.name}</h3><p>${r.role}</p><p>Guardrails: ${r.audit.passed ? 'PASS' : 'FAIL'} | Tests: ${r.tests.passedTests}/${r.tests.totalTests}</p></div>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>BYOX Autonomous Agent Platform</title>
<style>
  body { font-family: system-ui, sans-serif; background: #0b1020; color: #e2e8f0; margin: 0; padding: 24px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; margin-top: 16px; }
  .card { background: #141c33; border: 1px solid #263459; border-radius: 10px; padding: 16px; }
  button { background: #38bdf8; color: #09111e; border: 0; padding: 10px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
  <h1>BYOX Autonomous Agent Infrastructure</h1>
  <p>Repositories audited: ${fleet.totalRepos} | Passing: ${fleet.passingRepos} | Eval score: ${evals.initialScore} -> ${evals.finalScore}</p>
  <button id="run-eval-btn" type="button">Run Agent Evals Pipeline</button>
  <div id="evals-chart" class="card" style="margin-top:16px;">Iterations: ${evals.iterations.length} | Converged: ${String(evals.converged)}</div>
  <div id="fleet-grid" class="grid">${repoRows}</div>
  <script>
    document.getElementById('run-eval-btn').addEventListener('click', async () => {
      const res = await fetch('/api/run-eval', { method: 'POST' });
      const data = await res.json();
      document.getElementById('evals-chart').textContent = 'Score: ' + data.initialScore + ' -> ' + data.finalScore + ' (Converged: ' + data.converged + ')';
    });
  </script>
</body>
</html>`;
}

export async function createPlatformDispatcher(
  repoRoot: string
): Promise<(method: string, rawUrl: string) => Promise<PlatformHttpResponse>> {
  const workspaceRoot = dirname(repoRoot);
  let cachedFleet = auditFleetDirectory(workspaceRoot, false);
  let cachedEvals = await runEvalOptimizationPipeline();

  return async (method: string, rawUrl: string): Promise<PlatformHttpResponse> => {
    const url = rawUrl.split('?')[0];
    if (method === 'GET' && url === '/') {
      return {
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: renderDashboardHtml(cachedFleet, cachedEvals)
      };
    }
    if (method === 'GET' && url === '/api/fleet') {
      cachedFleet = auditFleetDirectory(workspaceRoot, false);
      return {
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(cachedFleet)
      };
    }
    if (method === 'GET' && url === '/api/evals') {
      return {
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(cachedEvals)
      };
    }
    if (method === 'POST' && url === '/api/run-eval') {
      cachedEvals = await runAndPersistEvals(repoRoot);
      return {
        status: 200,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(cachedEvals)
      };
    }
    return {
      status: 404,
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify({ error: 'Not Found' })
    };
  };
}

export async function createPlatformServer(repoRoot: string): Promise<Server> {
  const dispatch = await createPlatformDispatcher(repoRoot);
  return createServer((req: IncomingMessage, res: ServerResponse) => {
    void dispatch(req.method ?? 'GET', req.url ?? '/')
      .then((result) => {
        res.writeHead(result.status, { 'content-type': result.contentType });
        res.end(result.body);
      })
      .catch((err: unknown) => {
        res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: String(err) }));
      });
  });
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(currentFile)) {
  const repoRoot = resolve(dirname(currentFile), '../..');
  createPlatformServer(repoRoot)
    .then((server) => {
      server.listen(4300, '127.0.0.1');
    })
    .catch((err: unknown) => {
      process.stderr.write(String(err) + '\n');
      process.exitCode = 1;
    });
}
