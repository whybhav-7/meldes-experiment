import type { MeldeParams } from '../physics/meldePhysics';

const rawBase = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

/**
 * Normalized backend API base URL (no trailing slash).
 * Empty string means same-origin "/api" (used in AI Studio preview and Vite dev proxy).
 */
export const API_BASE_URL = rawBase.trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export interface AutoTuneResponse {
  solution: {
    lengthMeters: number;
    massGrams: number;
    frequencyHz?: number;
    loops: number;
  };
}

/**
 * Checks backend availability quietly (also wakes Render free-tier services on page load).
 */
export async function checkBackendHealth(signal?: AbortSignal): Promise<boolean> {
  try {
    const res = await fetch(apiUrl('/api/health'), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal,
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Requests an authoritative resonance solution from the Express backend API.
 * Returns null if the backend is temporarily unreachable so the simulation stays responsive.
 */
export async function requestAutoTune(
  params: MeldeParams,
  targetLoops?: number
): Promise<AutoTuneResponse | null> {
  try {
    const res = await fetch(apiUrl('/api/auto-tune'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        powerOn: params.powerOn,
        mode: params.mode,
        lengthMeters: params.lengthMeters,
        massGrams: params.massGrams,
        frequencyHz: params.frequencyHz,
        materialId: params.materialId,
        supplyVoltage: params.supplyVoltage,
        ...(targetLoops !== undefined ? { targetLoops } : {}),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AutoTuneResponse;
    if (
      !data?.solution ||
      typeof data.solution.lengthMeters !== 'number' ||
      typeof data.solution.massGrams !== 'number'
    ) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}
