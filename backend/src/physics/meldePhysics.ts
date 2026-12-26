export type MeldeMode = 'transverse' | 'longitudinal';
export type ThreadMaterialId = 'cotton' | 'silk' | 'nylon';

export interface ThreadMaterial {
  id: ThreadMaterialId;
  label: string;
  linearDensityKgPerM: number;
  hexColor: number;
  sheenHex: number;
  description: string;
}

export const GRAVITY = 9.81;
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
  supplyVoltage: number;
}

export interface MeldeMetrics {
  frequencyHz: number;
  tensionN: number;
  linearDensity: number;
  waveSpeedMs: number;
  exactLoops: number;
  nearestLoops: number;
  detuning: number;
  resonanceGain: number;
  isResonance: boolean;
  wavelengthCm: number;
  loopLengthCm: number;
  nodePositionsCm: number[];
  antinodePositionsCm: number[];
  modeFactor: number;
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

export function solveResonance(
  params: MeldeParams,
  targetLoops?: number
): { lengthMeters: number; massGrams: number; frequencyHz: number; loops: number } {
  const material = THREAD_MATERIALS[params.materialId];
  const modeFactor = params.mode === 'transverse' ? 2 : 1;
  const freq = clampFrequencyHz(params.frequencyHz);
  const current = computeMeldeMetrics({ ...params, frequencyHz: freq });
  const desiredP = Math.max(MIN_LOOPS, Math.min(MAX_LOOPS, targetLoops ?? current.nearestLoops));

  const solvedL = (desiredP * current.waveSpeedMs) / (modeFactor * freq);
  if (solvedL >= MIN_LENGTH_M && solvedL <= MAX_LENGTH_M) {
    return {
      lengthMeters: Math.round(solvedL * 1000) / 1000,
      massGrams: params.massGrams,
      frequencyHz: freq,
      loops: desiredP,
    };
  }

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
