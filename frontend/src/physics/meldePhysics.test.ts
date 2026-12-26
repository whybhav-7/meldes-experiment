import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FORK_HZ,
  DEFAULT_PARAMS,
  HANGER_MASS_G,
  MAX_FORK_HZ,
  MIN_FORK_HZ,
  computeMeldeMetrics,
  computeTensionN,
  decomposeSlottedWeights,
  evaluateWaveSample,
  solveResonance,
} from './meldePhysics';

test('tension follows T = M * 9.81', () => {
  assert.ok(Math.abs(computeTensionN(100) - 0.981) < 1e-6);
  assert.ok(Math.abs(computeTensionN(50) - 0.4905) < 1e-6);
});

test('fork frequency is variable and scales loop count proportionally', () => {
  const mBase = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: DEFAULT_FORK_HZ });
  const mDouble = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: DEFAULT_FORK_HZ * 2 });
  const mClampedLow = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: 5 });
  const mClampedHigh = computeMeldeMetrics({ ...DEFAULT_PARAMS, frequencyHz: 500 });

  assert.equal(mBase.frequencyHz, 60);
  assert.equal(mDouble.frequencyHz, 120);
  assert.ok(Math.abs(mDouble.exactLoops - mBase.exactLoops * 2) < 1e-6);
  assert.equal(mClampedLow.frequencyHz, MIN_FORK_HZ);
  assert.equal(mClampedHigh.frequencyHz, MAX_FORK_HZ);
});

test('default transverse state lands cleanly on 3-loop resonance', () => {
  const metrics = computeMeldeMetrics(DEFAULT_PARAMS);
  assert.equal(metrics.modeFactor, 2);
  assert.equal(metrics.nearestLoops, 3);
  assert.equal(metrics.isResonance, true);
  assert.equal(metrics.nodePositionsCm.length, 4);
  assert.equal(metrics.antinodePositionsCm.length, 3);
  assert.ok(Math.abs(metrics.wavelengthCm - (2 * DEFAULT_PARAMS.lengthMeters * 100) / 3) < 1e-4);
});

test('longitudinal mode produces exactly half the loop count of transverse mode for identical L, T, μ', () => {
  const trans = computeMeldeMetrics({ ...DEFAULT_PARAMS, mode: 'transverse' });
  const longi = computeMeldeMetrics({ ...DEFAULT_PARAMS, mode: 'longitudinal' });
  assert.ok(Math.abs(trans.exactLoops - 2 * longi.exactLoops) < 1e-6);
  assert.equal(longi.isResonance, false); // ~1.5 loops is off-resonance
});

test('evaluateWaveSample pins endpoints to zero and freezes when powered off', () => {
  const metrics = computeMeldeMetrics(DEFAULT_PARAMS);
  const off = evaluateWaveSample(0.5, 0.3, metrics, false);
  assert.equal(off.displacement, 0);
  assert.equal(off.envelope, 0);

  const n0 = evaluateWaveSample(0, 0.3, metrics, true);
  const np = evaluateWaveSample(1, 0.3, metrics, true);
  assert.ok(Math.abs(n0.displacement) < 1e-6);
  assert.ok(Math.abs(np.displacement) < 1e-6);

  const anti = evaluateWaveSample(1 / 6, 0, metrics, true);
  assert.ok(Math.abs(anti.displacement) > 0.03);
});

test('solveResonance hits every loop count 1..10 across all materials and both modes', () => {
  for (const materialId of ['cotton', 'silk', 'nylon'] as const) {
    for (const mode of ['transverse', 'longitudinal'] as const) {
      for (const target of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
        const sol = solveResonance({ ...DEFAULT_PARAMS, materialId, mode }, target);
        const metrics = computeMeldeMetrics({
          ...DEFAULT_PARAMS,
          materialId,
          mode,
          lengthMeters: sol.lengthMeters,
          massGrams: sol.massGrams,
          frequencyHz: sol.frequencyHz,
        });
        assert.equal(
          metrics.isResonance,
          true,
          `Expected resonance for ${materialId} ${mode} p=${target}, got exact=${metrics.exactLoops}`
        );
        assert.equal(metrics.nearestLoops, target);
      }
    }
  }
});

test('decomposeSlottedWeights sums exactly to total mass minus hanger mass', () => {
  for (const total of [10, 20, 50, 80, 120, 190, 200]) {
    const discs = decomposeSlottedWeights(total);
    const sum = discs.reduce((acc, d) => acc + d.massGrams, 0);
    assert.equal(sum, Math.floor((total - HANGER_MASS_G) / 10) * 10);
  }
});
