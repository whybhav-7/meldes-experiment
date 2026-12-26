export type MeldeMode = 'transverse' | 'longitudinal';
export type ThreadMaterialId = 'cotton' | 'silk' | 'nylon';
export type CameraPresetId = 'bench' | 'side' | 'fork' | 'pulley';

export interface ThreadMaterial {
  id: ThreadMaterialId;
  label: string;
  linearDensityKgPerM: number; // μ in kg/m
  hexColor: number;
  sheenHex: number;
  description: string;
}

export const GRAVITY = 9.81; // m/s²

/**
 * Variable frequency range for the electrically maintained tuning fork (default 60 Hz).
 * Covers standard laboratory tuning forks and allows achieving 1–10 loops across all threads.
 */
export const DEFAULT_FORK_HZ = 60;
export const MIN_FORK_HZ = 30;
export const MAX_FORK_HZ = 180;

export const MIN_LOOPS = 1;
export const MAX_LOOPS = 10;

export const EXPERIMENT_AIM =
  'To determine the frequency of an electrically maintained tuning fork using transverse and longitudinal standing waves.';

export const MIN_LENGTH_M = 0.5;
export const MAX_LENGTH_M = 1.5;

export const HANGER_MASS_G = 10;
export const MIN_MASS_G = 10;
export const MAX_MASS_G = 200;

export const RESONANCE_TOLERANCE = 0.085;

export const THREAD_MATERIALS: Record<ThreadMaterialId, ThreadMaterial> = {
  cotton: {
    id: 'cotton',
    label: 'Cotton Thread',
    linearDensityKgPerM: 3.0e-4,
    hexColor: 0xf4ead0,
    sheenHex: 0xfde68a,
    description: 'Braided ivory laboratory cord',
  },
  silk: {
    id: 'silk',
    label: 'Silk Thread',
    linearDensityKgPerM: 1.5e-4,
    hexColor: 0xf8fafc,
    sheenHex: 0xbae6fd,
    description: 'Ultra-fine low-mass white filament',
  },
  nylon: {
    id: 'nylon',
    label: 'Nylon Cord',
    linearDensityKgPerM: 5.5e-4,
    hexColor: 0xfacc15,
    sheenHex: 0xfef08a,
    description: 'Heavy braided amber monofilament',
  },
};

export interface MeldeParams {
  powerOn: boolean;
  mode: MeldeMode;
  lengthMeters: number;
  massGrams: number;
  frequencyHz: number;
  materialId: ThreadMaterialId;
  supplyVoltage: number; // 2V to 12V selector on battery eliminator
}

export interface MeldeMetrics {
  frequencyHz: number;
  tensionN: number;
  linearDensity: number;
  waveSpeedMs: number;
  exactLoops: number;
  nearestLoops: number;
  detuning: number;
  resonanceGain: number; // 0..1 smooth peak centered on integer p
  isResonance: boolean;
  wavelengthCm: number;
  loopLengthCm: number;
  nodePositionsCm: number[];
  antinodePositionsCm: number[];
  modeFactor: number; // 2 for transverse, 1 for longitudinal
}

export interface SlottedWeightDisc {
  massGrams: 50 | 20 | 10;
  color: 'brass' | 'steel' | 'copper';
  heightM: number;
  radiusM: number;
}

export function clampFrequencyHz(freq: number): number {
  if (!Number.isFinite(freq)) return DEFAULT_FORK_HZ;
  return Math.max(MIN_FORK_HZ, Math.min(MAX_FORK_HZ, freq));
}

export function computeTensionN(massGrams: number): number {
  const clampedG = Math.max(MIN_MASS_G, Math.min(MAX_MASS_G, massGrams));
  return (clampedG / 1000) * GRAVITY;
}

export function computeMeldeMetrics(params: MeldeParams): MeldeMetrics {
  const material = THREAD_MATERIALS[params.materialId];
  const frequencyHz = clampFrequencyHz(params.frequencyHz);
  const tensionN = computeTensionN(params.massGrams);
  const linearDensity = material.linearDensityKgPerM;
  const waveSpeedMs = Math.sqrt(tensionN / linearDensity);

  // Transverse:   f = (p / (2 * L)) * sqrt(T / μ)  =>  p = (2 * L * f) / v
  // Longitudinal: f = (p / L) * sqrt(T / μ)        =>  p = (L * f) / v
  const modeFactor = params.mode === 'transverse' ? 2 : 1;
  const exactLoops = (modeFactor * params.lengthMeters * frequencyHz) / waveSpeedMs;
  const nearestLoops = Math.max(1, Math.round(exactLoops));
  const detuning = Math.abs(exactLoops - nearestLoops);

  const isResonance = detuning <= RESONANCE_TOLERANCE;
  const resonanceGain = Math.exp(-Math.pow(detuning / 0.145, 2));

  const effectiveP = Math.max(1, nearestLoops);
  const loopLengthCm = (params.lengthMeters * 100) / effectiveP;
  const wavelengthCm = 2 * loopLengthCm;

  const nodePositionsCm: number[] = [];
  for (let i = 0; i <= effectiveP; i++) {
    nodePositionsCm.push((i / effectiveP) * params.lengthMeters * 100);
  }

  const antinodePositionsCm: number[] = [];
  for (let i = 0; i < effectiveP; i++) {
    antinodePositionsCm.push(((i + 0.5) / effectiveP) * params.lengthMeters * 100);
  }

  return {
    frequencyHz,
    tensionN,
    linearDensity,
    waveSpeedMs,
    exactLoops,
    nearestLoops,
    detuning,
    resonanceGain,
    isResonance,
    wavelengthCm,
    loopLengthCm,
    nodePositionsCm,
    antinodePositionsCm,
    modeFactor,
  };
}

/**
 * Computes the string transverse displacement at normalized position u in [0, 1]
 * and visual animation phase in radians.
 */
export function evaluateWaveSample(
  u: number,
  phase: number,
  metrics: MeldeMetrics,
  powerOn: boolean,
  supplyVoltage = 6
): { displacement: number; envelope: number } {
  if (!powerOn) {
    return { displacement: 0, envelope: 0 };
  }

  const voltageScale = 0.72 + ((Math.max(2, Math.min(12, supplyVoltage)) - 2) / 10) * 0.4;
  // Slightly larger loops for low harmonic numbers, refined for higher loop counts
  const loopScale = Math.min(1.08, 0.042 + 0.032 / Math.sqrt(Math.max(1, metrics.nearestLoops)));
  const maxResonantAmp = Math.min(0.068, loopScale * voltageScale);

  const windowFade = Math.sin(Math.PI * u); // strictly pins endpoints to zero visually
  const envBase = Math.max(0.18, metrics.resonanceGain);

  if (metrics.isResonance) {
    const spatial = Math.sin(metrics.nearestLoops * Math.PI * u);
    const envelope = Math.abs(spatial) * maxResonantAmp * (0.72 + 0.28 * metrics.resonanceGain);
    const displacement = spatial * maxResonantAmp * (0.72 + 0.28 * metrics.resonanceGain) * Math.cos(phase);
    return { displacement, envelope };
  }

  // Off-resonance: damped, beating, messy non-stationary vibration
  const offAmp = Math.min(maxResonantAmp * 0.85, (0.011 + 0.028 * envBase) * voltageScale);
  const modeA = Math.sin(metrics.exactLoops * Math.PI * u) * Math.cos(phase);
  const modeB = Math.sin((metrics.exactLoops + 0.47) * Math.PI * u) * Math.cos(phase * 1.43 + 0.9);
  const modeC = Math.sin((metrics.exactLoops * 1.62 + 0.3) * Math.PI * u) * Math.sin(phase * 0.71 + 0.4);
  const mixed = (0.55 * modeA + 0.32 * modeB + 0.13 * modeC) * windowFade;
  const envelope =
    offAmp *
    (0.45 + 0.55 * Math.abs(Math.sin(metrics.exactLoops * Math.PI * u))) *
    (0.75 + 0.25 * windowFade);

  return { displacement: mixed * offAmp * 1.15, envelope };
}

/**
 * Finds exact vibrating length L, hanging mass M, and (when needed for extreme
 * loop counts such as 7–10 loops) adjusted fork frequency f to achieve clean
 * resonance with a target integer number of loops `p` in [1, 10].
 */
export function solveResonance(
  params: MeldeParams,
  targetLoops?: number
): { lengthMeters: number; massGrams: number; frequencyHz: number; loops: number } {
  const material = THREAD_MATERIALS[params.materialId];
  const modeFactor = params.mode === 'transverse' ? 2 : 1;
  const freq = clampFrequencyHz(params.frequencyHz);
  const current = computeMeldeMetrics({ ...params, frequencyHz: freq });
  const desiredP = Math.max(MIN_LOOPS, Math.min(MAX_LOOPS, targetLoops ?? current.nearestLoops));

  // 1. Prefer keeping mass & frequency fixed and solving for length L:
  //    L = (p * sqrt(T / μ)) / (modeFactor * f)
  const solvedL = (desiredP * current.waveSpeedMs) / (modeFactor * freq);
  if (solvedL >= MIN_LENGTH_M && solvedL <= MAX_LENGTH_M) {
    return {
      lengthMeters: Math.round(solvedL * 1000) / 1000,
      massGrams: params.massGrams,
      frequencyHz: freq,
      loops: desiredP,
    };
  }

  // 2. Otherwise keep frequency fixed, solve for integer hanging mass M near current L,
  //    and fine-tune L to absorb 1 g rounding cleanly.
  const requiredV = (modeFactor * freq * params.lengthMeters) / desiredP;
  const solvedMassG = (material.linearDensityKgPerM * requiredV * requiredV * 1000) / GRAVITY;
  if (solvedMassG >= MIN_MASS_G && solvedMassG <= MAX_MASS_G) {
    const snappedMass = Math.round(solvedMassG);
    const roundedV = Math.sqrt(((snappedMass / 1000) * GRAVITY) / material.linearDensityKgPerM);
    const refinedL = (desiredP * roundedV) / (modeFactor * freq);
    if (refinedL >= MIN_LENGTH_M && refinedL <= MAX_LENGTH_M) {
      return {
        lengthMeters: Math.round(refinedL * 1000) / 1000,
        massGrams: snappedMass,
        frequencyHz: freq,
        loops: desiredP,
      };
    }
  }

  // 3. Try a comfortable bench length for this loop count at current frequency
  const bestL = desiredP <= 2 ? 1.2 : desiredP >= 7 ? 1.38 : 1.05;
  const reqV2 = (modeFactor * freq * bestL) / desiredP;
  const rawMass2 = (material.linearDensityKgPerM * reqV2 * reqV2 * 1000) / GRAVITY;
  if (rawMass2 >= MIN_MASS_G && rawMass2 <= MAX_MASS_G) {
    const snappedMass = Math.round(rawMass2);
    const v2 = Math.sqrt(((snappedMass / 1000) * GRAVITY) / material.linearDensityKgPerM);
    const refinedL = Math.max(
      MIN_LENGTH_M,
      Math.min(MAX_LENGTH_M, (desiredP * v2) / (modeFactor * freq))
    );
    return {
      lengthMeters: Math.round(refinedL * 1000) / 1000,
      massGrams: snappedMass,
      frequencyHz: freq,
      loops: desiredP,
    };
  }

  // 4. For high/low loop extremes outside mass bounds at the current frequency,
  //    tune fork frequency within [MIN_FORK_HZ, MAX_FORK_HZ] so exact resonance is guaranteed.
  const clampedMass = Math.max(MIN_MASS_G, Math.min(MAX_MASS_G, Math.round(rawMass2)));
  const clampedV = Math.sqrt(((clampedMass / 1000) * GRAVITY) / material.linearDensityKgPerM);
  const anchorL = rawMass2 < MIN_MASS_G ? MAX_LENGTH_M : MIN_LENGTH_M;
  const requiredFreq = (desiredP * clampedV) / (modeFactor * anchorL);
  const solvedFreq = Math.max(MIN_FORK_HZ, Math.min(MAX_FORK_HZ, Math.round(requiredFreq)));
  const finalL = Math.max(
    MIN_LENGTH_M,
    Math.min(MAX_LENGTH_M, (desiredP * clampedV) / (modeFactor * solvedFreq))
  );

  return {
    lengthMeters: Math.round(finalL * 1000) / 1000,
    massGrams: clampedMass,
    frequencyHz: solvedFreq,
    loops: desiredP,
  };
}

/**
 * Breaks the hanging mass above the 10g hanger base into realistic slotted weight discs.
 */
export function decomposeSlottedWeights(totalMassGrams: number): SlottedWeightDisc[] {
  let remaining = Math.max(0, Math.round(totalMassGrams) - HANGER_MASS_G);
  const discs: SlottedWeightDisc[] = [];

  while (remaining >= 50) {
    discs.push({ massGrams: 50, color: 'brass', heightM: 0.017, radiusM: 0.036 });
    remaining -= 50;
  }
  while (remaining >= 20) {
    discs.push({ massGrams: 20, color: 'steel', heightM: 0.011, radiusM: 0.031 });
    remaining -= 20;
  }
  while (remaining >= 10) {
    discs.push({ massGrams: 10, color: 'copper', heightM: 0.008, radiusM: 0.027 });
    remaining -= 10;
  }
  return discs;
}

export const DEFAULT_PARAMS: MeldeParams = {
  powerOn: true,
  mode: 'transverse',
  lengthMeters: 1.01,
  massGrams: 50,
  frequencyHz: DEFAULT_FORK_HZ,
  materialId: 'cotton',
  supplyVoltage: 8,
};
