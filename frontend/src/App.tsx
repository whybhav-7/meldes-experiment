import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { checkBackendHealth, requestAutoTune } from './config/api';
import {
  CameraPresetId,
  DEFAULT_PARAMS,
  MeldeMode,
  MeldeParams,
  ThreadMaterialId,
  computeMeldeMetrics,
  solveResonance,
} from './physics/meldePhysics';
import { MeldeSceneController } from './scene/MeldeScene';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<MeldeSceneController | null>(null);

  const [params, setParams] = useState<MeldeParams>(DEFAULT_PARAMS);
  const [showScale, setShowScale] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('bench');
  const [dockOpen, setDockOpen] = useState(true);
  const [caliperReadout, setCaliperReadout] = useState<string | null>(null);

  const metrics = useMemo(() => computeMeldeMetrics(params), [params]);

  // Mount Three.js scene exactly once; store live updates through controller ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = new MeldeSceneController(mount, DEFAULT_PARAMS, {
      onCaliperReadout: (text) => setCaliperReadout(text),
    });
    controllerRef.current = controller;

    // Quietly ping backend health endpoint (also wakes Render free-tier services)
    const ac = new AbortController();
    void checkBackendHealth(ac.signal);

    return () => {
      ac.abort();
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Push parameter updates smoothly without rebuilding the WebGL scene
  useEffect(() => {
    controllerRef.current?.setParams(params);
  }, [params]);

  useEffect(() => {
    controllerRef.current?.setShowScale(showScale);
  }, [showScale]);

  // Expose live state attributes on body for deterministic testing
  useEffect(() => {
    document.body.dataset.power = params.powerOn ? 'on' : 'off';
    document.body.dataset.mode = params.mode;
    document.body.dataset.resonance = String(metrics.isResonance);
    document.body.dataset.loops = String(metrics.nearestLoops);
    document.body.dataset.length = params.lengthMeters.toFixed(3);
    document.body.dataset.mass = String(params.massGrams);
    document.body.dataset.frequency = String(Math.round(params.frequencyHz));
    document.body.dataset.scale = showScale ? 'on' : 'off';
    document.body.dataset.camera = cameraPreset;
  }, [params, metrics, showScale, cameraPreset]);

  // Keyboard shortcut 'H' to toggle control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTogglePower = useCallback(() => {
    setParams((p) => ({ ...p, powerOn: !p.powerOn }));
  }, []);

  const handleSetMode = useCallback((mode: MeldeMode) => {
    setParams((p) => ({ ...p, mode }));
  }, []);

  const handleSetLength = useCallback((lengthMeters: number) => {
    setParams((p) => ({ ...p, lengthMeters }));
  }, []);

  const handleSetMass = useCallback((massGrams: number) => {
    setParams((p) => ({ ...p, massGrams }));
  }, []);

  const handleSetFrequency = useCallback((frequencyHz: number) => {
    setParams((p) => ({ ...p, frequencyHz }));
  }, []);

  const handleSetMaterial = useCallback((materialId: ThreadMaterialId) => {
    setParams((p) => ({ ...p, materialId }));
  }, []);

  const handleSetVoltage = useCallback((supplyVoltage: number) => {
    setParams((p) => ({ ...p, supplyVoltage }));
  }, []);

  const handleToggleScale = useCallback(() => {
    setShowScale((prev) => !prev);
  }, []);

  const handleSetCameraPreset = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  }, []);

  const paramsRef = useRef<MeldeParams>(params);
  paramsRef.current = params;

  const handleAutoTune = useCallback((targetLoops?: number) => {
    const snapshot = paramsRef.current;
    // Apply instant local resonance solution so the 3D string snaps without latency
    const localSol = solveResonance(snapshot, targetLoops);
    setParams((p) => ({
      ...p,
      powerOn: true,
      lengthMeters: localSol.lengthMeters,
      massGrams: localSol.massGrams,
      frequencyHz: localSol.frequencyHz,
    }));

    // Verify with the backend solver API when connected
    void requestAutoTune(snapshot, targetLoops).then((remote) => {
      if (!remote) return;
      setParams((p) => {
        if (p.mode !== snapshot.mode || p.materialId !== snapshot.materialId) {
          return p;
        }
        return {
          ...p,
          powerOn: true,
          lengthMeters: remote.solution.lengthMeters,
          massGrams: remote.solution.massGrams,
          frequencyHz: remote.solution.frequencyHz ?? p.frequencyHz,
        };
      });
    });
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockOpen((prev) => !prev);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e131a]">
      {/* Isolated dedicated WebGL mount container (never re-rendered by HUD state changes) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Interactive 3D Melde's Experiment laboratory bench"
      />

      <HudOverlay
        params={params}
        metrics={metrics}
        showScale={showScale}
        cameraPreset={cameraPreset}
        dockOpen={dockOpen}
        caliperReadout={caliperReadout}
        onTogglePower={handleTogglePower}
        onSetMode={handleSetMode}
        onSetLength={handleSetLength}
        onSetMass={handleSetMass}
        onSetFrequency={handleSetFrequency}
        onSetMaterial={handleSetMaterial}
        onSetVoltage={handleSetVoltage}
        onToggleScale={handleToggleScale}
        onSetCameraPreset={handleSetCameraPreset}
        onAutoTune={handleAutoTune}
        onToggleDock={handleToggleDock}
      />
    </main>
  );
}
