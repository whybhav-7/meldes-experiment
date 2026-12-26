import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PARAMS,
  FIXED_FORK_HZ,
  computeMeldeMetrics,
  computeTensionN,
  decomposeSlottedWeights,
  solveResonance,
} from './meldePhysics.js';

test('backend tension follows T = M * 9.81', () => {
  assert.ok(Math.abs(computeTensionN(100) - 0.981) < 1e-6);
});

test('backend keeps fork frequency fixed at 60 Hz', () => {
  assert.equal(computeMeldeMetrics(DEFAULT_PARAMS).frequencyHz, FIXED_FORK_HZ);
  assert.equal(FIXED_FORK_HZ, 60);
});

test('backend solveResonance produces resonant loops in both modes', () => {
  for (const mode of ['transverse', 'longitudinal'] as const) {
    const sol = solveResonance({ ...DEFAULT_PARAMS, mode }, 2);
    const metrics = computeMeldeMetrics({
      ...DEFAULT_PARAMS,
      mode,
      lengthMeters: sol.lengthMeters,
      massGrams: sol.massGrams,
    });
    assert.equal(metrics.isResonance, true);
    assert.equal(metrics.nearestLoops, 2);
  }
});

test('backend decomposeSlottedWeights returns accurate weight discs', () => {
  const discs = decomposeSlottedWeights(80);
  assert.equal(discs.reduce((acc, d) => acc + d.massGrams, 0), 70);
});
