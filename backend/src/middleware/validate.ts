import {
  DEFAULT_PARAMS,
  MAX_FORK_HZ,
  MAX_LENGTH_M,
  MAX_LOOPS,
  MAX_MASS_G,
  MIN_FORK_HZ,
  MIN_LENGTH_M,
  MIN_LOOPS,
  MIN_MASS_G,
  THREAD_MATERIALS,
  type MeldeMode,
  type MeldeParams,
  type ThreadMaterialId,
} from '../physics/meldePhysics.js';

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const VALID_MODES = new Set<MeldeMode>(['transverse', 'longitudinal']);
const VALID_MATERIALS = new Set<ThreadMaterialId>(
  Object.keys(THREAD_MATERIALS) as ThreadMaterialId[]
);

function asFiniteNumber(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return value;
}

export function validateMeldeParams(body: unknown): ValidationResult<MeldeParams> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const raw = body as Record<string, unknown>;

  const powerOn = raw.powerOn === undefined ? DEFAULT_PARAMS.powerOn : raw.powerOn;
  if (typeof powerOn !== 'boolean') {
    return { ok: false, error: 'powerOn must be a boolean.' };
  }

  const mode = raw.mode === undefined ? DEFAULT_PARAMS.mode : raw.mode;
  if (typeof mode !== 'string' || !VALID_MODES.has(mode as MeldeMode)) {
    return { ok: false, error: 'mode must be "transverse" or "longitudinal".' };
  }

  const lengthNum =
    raw.lengthMeters === undefined ? DEFAULT_PARAMS.lengthMeters : asFiniteNumber(raw.lengthMeters);
  if (lengthNum === null || lengthNum < MIN_LENGTH_M || lengthNum > MAX_LENGTH_M) {
    return {
      ok: false,
      error: `lengthMeters must be a number between ${MIN_LENGTH_M} and ${MAX_LENGTH_M}.`,
    };
  }

  const massNum =
    raw.massGrams === undefined ? DEFAULT_PARAMS.massGrams : asFiniteNumber(raw.massGrams);
  if (massNum === null || massNum < MIN_MASS_G || massNum > MAX_MASS_G) {
    return {
      ok: false,
      error: `massGrams must be a number between ${MIN_MASS_G} and ${MAX_MASS_G}.`,
    };
  }

  const freqNum =
    raw.frequencyHz === undefined ? DEFAULT_PARAMS.frequencyHz : asFiniteNumber(raw.frequencyHz);
  if (freqNum === null || freqNum < MIN_FORK_HZ || freqNum > MAX_FORK_HZ) {
    return {
      ok: false,
      error: `frequencyHz must be a number between ${MIN_FORK_HZ} and ${MAX_FORK_HZ}.`,
    };
  }

  const materialId = raw.materialId === undefined ? DEFAULT_PARAMS.materialId : raw.materialId;
  if (typeof materialId !== 'string' || !VALID_MATERIALS.has(materialId as ThreadMaterialId)) {
    return { ok: false, error: 'materialId must be "cotton", "silk", or "nylon".' };
  }

  const voltageNum =
    raw.supplyVoltage === undefined
      ? DEFAULT_PARAMS.supplyVoltage
      : asFiniteNumber(raw.supplyVoltage);
  if (voltageNum === null || voltageNum < 2 || voltageNum > 12) {
    return { ok: false, error: 'supplyVoltage must be a number between 2 and 12.' };
  }

  return {
    ok: true,
    value: {
      powerOn,
      mode: mode as MeldeMode,
      lengthMeters: lengthNum,
      massGrams: Math.round(massNum),
      frequencyHz: Math.round(freqNum),
      materialId: materialId as ThreadMaterialId,
      supplyVoltage: voltageNum,
    },
  };
}

export function validateTargetLoops(value: unknown): ValidationResult<number | undefined> {
  if (value === undefined || value === null) {
    return { ok: true, value: undefined };
  }
  const num = asFiniteNumber(value);
  if (num === null || !Number.isInteger(num) || num < MIN_LOOPS || num > MAX_LOOPS) {
    return { ok: false, error: `targetLoops must be an integer between ${MIN_LOOPS} and ${MAX_LOOPS}.` };
  }
  return { ok: true, value: num };
}
