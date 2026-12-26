import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Power,
  Ruler,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  CameraPresetId,
  EXPERIMENT_AIM,
  MAX_FORK_HZ,
  MAX_LENGTH_M,
  MAX_MASS_G,
  MIN_FORK_HZ,
  MIN_LENGTH_M,
  MIN_MASS_G,
  MeldeMetrics,
  MeldeMode,
  MeldeParams,
  THREAD_MATERIALS,
  ThreadMaterialId,
} from '../physics/meldePhysics';

interface HudOverlayProps {
  params: MeldeParams;
  metrics: MeldeMetrics;
  showScale: boolean;
  cameraPreset: CameraPresetId;
  dockOpen: boolean;
  caliperReadout: string | null;
  onTogglePower: () => void;
  onSetMode: (mode: MeldeMode) => void;
  onSetLength: (lengthM: number) => void;
  onSetMass: (massG: number) => void;
  onSetFrequency: (hz: number) => void;
  onSetMaterial: (id: ThreadMaterialId) => void;
  onSetVoltage: (v: number) => void;
  onToggleScale: () => void;
  onSetCameraPreset: (id: CameraPresetId) => void;
  onAutoTune: (targetLoops?: number) => void;
  onToggleDock: () => void;
}

const CAMERA_LABELS: { id: CameraPresetId; label: string }[] = [
  { id: 'bench', label: 'Full Bench' },
  { id: 'side', label: 'Side Wave' },
  { id: 'fork', label: 'Tuning Fork' },
  { id: 'pulley', label: 'Pulley & Weights' },
];

const MATERIAL_ORDER: ThreadMaterialId[] = ['cotton', 'silk', 'nylon'];

export function HudOverlay({
  params,
  metrics,
  showScale,
  cameraPreset,
  dockOpen,
  caliperReadout,
  onTogglePower,
  onSetMode,
  onSetLength,
  onSetMass,
  onSetFrequency,
  onSetMaterial,
  onSetVoltage,
  onToggleScale,
  onSetCameraPreset,
  onAutoTune,
  onToggleDock,
}: HudOverlayProps) {
  const formulaLabel =
    params.mode === 'transverse'
      ? 'f = (p / 2L) √(T / μ)'
      : 'f = (p / L) √(T / μ)';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: Minimal Title + Aim (Left) and Compact Live Lab Readings (Right) */}
      <div className="flex items-start justify-between gap-4">
        <header className="pointer-events-auto max-w-[308px] select-none">
          <h1 className="font-display text-lg font-semibold tracking-tight text-slate-50 sm:text-xl">
            Melde&apos;s Experiment
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-300/90">
            <span>{params.mode === 'transverse' ? 'Transverse · Vertical Fork' : 'Longitudinal · Horizontal Fork'}</span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono-num text-amber-300">f = {Math.round(params.frequencyHz)} Hz</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-slate-300/85">
            <span className="font-semibold text-amber-300/95">Aim:</span> {EXPERIMENT_AIM}
          </p>
          {caliperReadout && (
            <div className="mt-2 inline-block rounded-md border border-sky-400/35 bg-[#0b1017]/90 px-2.5 py-1 font-mono-num text-xs text-sky-200">
              {caliperReadout}
            </div>
          )}
        </header>

        {/* Live Lab Data & Readings Box (Compact, Single-Elevation, No backdrop-blur) */}
        <aside
          aria-label="Live Lab Readings"
          className="pointer-events-auto w-[258px] shrink-0 rounded-xl border border-white/12 bg-[#0b1017]/88 p-3.5 text-slate-100 shadow-[0_12px_32px_rgba(0,0,0,0.45)] sm:w-[276px]"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <span className="text-[11px] font-medium text-slate-300">Live Readings</span>
            <span className="font-mono-num text-[11px] text-slate-400">{formulaLabel}</span>
          </div>

          {/* Resonance Status Banner (Icon + Explicit Text, No Pulsing Dot) */}
          <div
            data-testid="resonance-status"
            className={`mt-2.5 flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              !params.powerOn
                ? 'border-slate-600/50 bg-slate-800/60 text-slate-300'
                : metrics.isResonance
                ? 'border-emerald-400/40 bg-emerald-950/60 text-emerald-300'
                : 'border-amber-400/40 bg-amber-950/55 text-amber-300'
            }`}
          >
            {!params.powerOn ? (
              <Power className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            ) : metrics.isResonance ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
            )}
            <span className="truncate">
              {!params.powerOn
                ? 'Power off'
                : metrics.isResonance
                ? 'Resonance achieved'
                : 'Off resonance'}
            </span>
          </div>

          {/* Primary Numeric Readout Grid */}
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
            <div>
              <dt className="text-[11px] text-slate-400">Tension T</dt>
              <dd className="font-mono-num text-sm font-medium text-slate-50">
                {metrics.tensionN.toFixed(3)} N
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-400">Loops p</dt>
              <dd className="font-mono-num text-sm font-medium text-slate-50">
                {metrics.isResonance ? metrics.nearestLoops : metrics.exactLoops.toFixed(2)}
                {!metrics.isResonance && (
                  <span className="ml-1 text-[10px] text-amber-300">→{metrics.nearestLoops}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-400">Wavelength λ</dt>
              <dd className="font-mono-num text-sm font-medium text-slate-50">
                {metrics.wavelengthCm.toFixed(1)} cm
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-slate-400">Loop length L/p</dt>
              <dd className="font-mono-num text-sm font-medium text-slate-50">
                {metrics.loopLengthCm.toFixed(1)} cm
              </dd>
            </div>
          </dl>

          {/* Auto-tune to nearest or target loop count */}
          <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-2.5">
            <button
              type="button"
              onClick={() => onAutoTune()}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Auto-tune to nearest loop
            </button>
            <div className="flex items-start justify-between gap-2">
              <span className="pt-1 text-[11px] text-slate-400 shrink-0">Snap p:</span>
              <div className="grid grid-cols-5 gap-1" role="group" aria-label="Target loop count">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((p) => {
                  const active = params.powerOn && metrics.isResonance && metrics.nearestLoops === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => onAutoTune(p)}
                      aria-label={`Snap to ${p} ${p === 1 ? 'loop' : 'loops'}`}
                      aria-pressed={active}
                      className={`font-mono-num h-6 w-8 cursor-pointer rounded text-xs font-medium transition-colors ${
                        active
                          ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Unified Collapsible Control Dock (Zero Mid-Screen Occlusion) */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleDock}
          aria-expanded={dockOpen}
          className="pointer-events-auto mb-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0b1017]/90 px-3 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:bg-[#131b26] hover:text-white"
        >
          <SlidersHorizontal className="h-3 w-3 text-amber-400" aria-hidden="true" />
          <span>{dockOpen ? 'Hide controls' : 'Show controls'}</span>
          {dockOpen ? (
            <ChevronDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3 w-3 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {dockOpen && (
          <section
            aria-label="Experiment Controls"
            className="pointer-events-auto w-full max-w-[1220px] rounded-xl border border-white/12 bg-[#0b1017]/90 px-4 py-3 shadow-[0_14px_40px_rgba(0,0,0,0.52)]"
          >
            {/* Primary Row: Power, Mode, Length L, Mass M, Frequency f, Material */}
            <div className="dock-scroll flex flex-wrap items-center justify-between gap-x-4 gap-y-3 overflow-x-auto lg:flex-nowrap">
              {/* Power Toggle */}
              <button
                type="button"
                onClick={onTogglePower}
                aria-pressed={params.powerOn}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  params.powerOn
                    ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-white/15 bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                {params.powerOn ? 'Power ON' : 'Power OFF'}
              </button>

              {/* Mode Segmented Toggle */}
              <div
                role="group"
                aria-label="Tuning fork orientation mode"
                className="flex shrink-0 items-center rounded-lg border border-white/10 bg-slate-900/90 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSetMode('transverse')}
                  aria-pressed={params.mode === 'transverse'}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    params.mode === 'transverse'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Transverse
                </button>
                <button
                  type="button"
                  onClick={() => onSetMode('longitudinal')}
                  aria-pressed={params.mode === 'longitudinal'}
                  className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    params.mode === 'longitudinal'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Longitudinal
                </button>
              </div>

              {/* Vibrating Length L Slider */}
              <div className="flex min-w-[158px] flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="length-slider" className="text-slate-300">
                    Length L
                  </label>
                  <span className="font-mono-num text-amber-300">
                    {params.lengthMeters.toFixed(3)} m
                  </span>
                </div>
                <input
                  id="length-slider"
                  type="range"
                  className="lab-slider"
                  min={MIN_LENGTH_M}
                  max={MAX_LENGTH_M}
                  step={0.005}
                  value={params.lengthMeters}
                  onChange={(e) => onSetLength(parseFloat(e.target.value))}
                />
              </div>

              {/* Hanging Mass M Slider + Slotted Weight Quick Steps */}
              <div className="flex min-w-[180px] flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="mass-slider" className="text-slate-300">
                    Mass M
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-num text-amber-300">{params.massGrams} g</span>
                    <button
                      type="button"
                      onClick={() => onSetMass(Math.max(MIN_MASS_G, params.massGrams - 10))}
                      aria-label="Remove 10 grams"
                      className="h-4 w-5 cursor-pointer rounded bg-slate-800 text-[10px] text-slate-300 hover:bg-slate-700"
                    >
                      –
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetMass(Math.min(MAX_MASS_G, params.massGrams + 10))}
                      aria-label="Add 10 grams"
                      className="h-4 w-5 cursor-pointer rounded bg-slate-800 text-[10px] text-slate-300 hover:bg-slate-700"
                    >
                      +
                    </button>
                  </div>
                </div>
                <input
                  id="mass-slider"
                  type="range"
                  className="lab-slider"
                  min={MIN_MASS_G}
                  max={MAX_MASS_G}
                  step={1}
                  value={params.massGrams}
                  onChange={(e) => onSetMass(parseInt(e.target.value, 10))}
                />
              </div>

              {/* Variable Tuning Fork Frequency f Slider */}
              <div className="flex min-w-[158px] flex-1 flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="frequency-slider" className="text-slate-300">
                    Frequency f
                  </label>
                  <span className="font-mono-num text-amber-300">
                    {Math.round(params.frequencyHz)} Hz
                  </span>
                </div>
                <input
                  id="frequency-slider"
                  type="range"
                  className="lab-slider"
                  min={MIN_FORK_HZ}
                  max={MAX_FORK_HZ}
                  step={1}
                  value={params.frequencyHz}
                  onChange={(e) => onSetFrequency(parseInt(e.target.value, 10))}
                />
              </div>

              {/* Thread Linear Mass Density Material Selector */}
              <div className="flex shrink-0 flex-col gap-1">
                <label htmlFor="material-select" className="text-[11px] text-slate-300">
                  Thread (μ)
                </label>
                <select
                  id="material-select"
                  value={params.materialId}
                  onChange={(e) => onSetMaterial(e.target.value as ThreadMaterialId)}
                  className="cursor-pointer rounded-lg border border-white/12 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {MATERIAL_ORDER.map((id) => {
                    const m = THREAD_MATERIALS[id];
                    return (
                      <option key={id} value={id}>
                        {m.label} ({(m.linearDensityKgPerM * 1e4).toFixed(1)}×10⁻⁴)
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Secondary Row: Voltage Knob, 3D Meter Scale Toggle, and Camera Presets */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
              <div className="flex flex-wrap items-center gap-3">
                {/* 3D Meter Scale Toggle */}
                <button
                  type="button"
                  onClick={onToggleScale}
                  aria-pressed={showScale}
                  className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    showScale
                      ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                      : 'border-white/12 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                  3D Meter Scale
                </button>

                {/* DC Supply Voltage selector (adjusts vibration amplitude) */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">DC Supply:</span>
                  {[4, 6, 8, 10, 12].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onSetVoltage(v)}
                      aria-label={`Set supply voltage to ${v} volts`}
                      aria-pressed={params.supplyVoltage === v}
                      className={`font-mono-num cursor-pointer rounded px-1.5 py-0.5 text-[11px] transition-colors ${
                        params.supplyVoltage === v
                          ? 'bg-slate-200 font-semibold text-slate-950'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {v}V
                    </button>
                  ))}
                </div>
              </div>

              {/* Camera Presets */}
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Camera presets">
                <Camera className="mr-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {CAMERA_LABELS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onSetCameraPreset(cam.id)}
                    aria-pressed={cameraPreset === cam.id}
                    className={`cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                      cameraPreset === cam.id
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
