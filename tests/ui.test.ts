import assert from 'node:assert/strict';
import test from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPlatformDispatcher } from '../src/ui/server.ts';

test('platform UI serves dashboard, fleet report, evals report, and triggers live eval run', async () => {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dispatch = await createPlatformDispatcher(repoRoot);

  const home = await dispatch('GET', '/');
  assert.equal(home.status, 200);
  assert.ok(home.body.includes('id="fleet-grid"'));
  assert.ok(home.body.includes('id="run-eval-btn"'));

  const fleetRes = await dispatch('GET', '/api/fleet');
  assert.equal(fleetRes.status, 200);
  const fleetJson = JSON.parse(fleetRes.body) as { totalRepos: number };
  assert.ok(fleetJson.totalRepos >= 1);

  const evalsRes = await dispatch('GET', '/api/evals');
  assert.equal(evalsRes.status, 200);
  const evalsJson = JSON.parse(evalsRes.body) as { converged: boolean };
  assert.equal(evalsJson.converged, true);

  const runEvalRes = await dispatch('POST', '/api/run-eval');
  assert.equal(runEvalRes.status, 200);
  const runEvalJson = JSON.parse(runEvalRes.body) as { converged: boolean; finalScore: number };
  assert.equal(runEvalJson.converged, true);
  assert.ok(runEvalJson.finalScore >= 95);
});
