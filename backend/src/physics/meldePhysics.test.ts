import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FORK_HZ,
  DEFAULT_PARAMS,
  computeMeldeMetrics,
  computeTensionN,
  decomposeSlottedWeights,
  solveResonance,
} from './meldePhysics.js';

test('backend tension follows T = M * 9.81', () => {
  assert.ok(Math.abs(computeTensionN(100) - 0.981) < 1e-6);
});

test('backend supports variable fork frequency', () => {
  const m60 = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: DEFAULT_FORK_HZ });
  const m120 = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: 120 });
  assert.equal(m60.frequencyHz, 60);
  assert.equal(m120.frequencyHz, 120);
  assert.ok(Math.abs(m120.exactLoops - m60.exactLoops * 2) < 1e-6);
});

test('backend solveResonance produces resonant loops 1..10 in both modes', () => {
  for (const mode of ['transverse', 'longitudinal'] as const) {
    for (const target of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      const sol = solveResonance({ ...DEFAULT_PARAMS, mode }, target);
      const metrics = computeMeldeMetrics({
        ...DEFAULT_PARAMS,
        mode,
        lengthMeters: sol.lengthMeters,
        massGrams: sol.massGrams,
        frequencyHz: sol.frequencyHz,
      });
      assert.equal(metrics.isResonance, true, `Failed ${mode} p=${target}: exact=${metrics.exactLoops}`);
      assert.equal(metrics.nearestLoops, target);
    }
  }
});

test('backend decomposeSlottedWeights returns accurate weight discs', () => {
  const discs = decomposeSlottedWeights(80);
  assert.equal(discs.reduce((acc, d) => acc + d.massGrams, 0), 70);
});
