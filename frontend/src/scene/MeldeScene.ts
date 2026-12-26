import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPresetId,
  MeldeMetrics,
  MeldeParams,
  THREAD_MATERIALS,
  computeMeldeMetrics,
  decomposeSlottedWeights,
  evaluateWaveSample,
} from '../physics/meldePhysics';
import {
  LAB,
  BatteryEliminatorRig,
  LabEnvironmentRig,
  MeterScaleRig,
  PulleyRig,
  TuningForkRig,
  WeightHangerRig,
  buildBatteryEliminator,
  buildLabEnvironment,
  buildMeterScale,
  buildPulleyAssembly,
  buildTuningForkAssembly,
  buildWeightHanger,
} from './apparatus';
import { LabMaterials, createLabMaterials } from './materials';
import { createLabelSprite, updateBrassPlaqueTexture } from './textures';

export interface SceneCallbacks {
  onCaliperReadout?: (text: string | null) => void;
}

const WAVE_SEGMENTS = 200;
const ARC_SEGMENTS = 14;
const TOTAL_STRING_POINTS = WAVE_SEGMENTS + 1 + ARC_SEGMENTS + 2;

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  bench: { pos: [0.3, 0.96, 3.42], target: [0.22, 0.14, -0.05] },
  side: { pos: [0.58, 0.88, 1.88], target: [0.58, 0.44, -0.04] },
  fork: { pos: [-0.12, 0.62, 1.12], target: [0.06, 0.34, -0.02] },
  pulley: { pos: [1.82, 0.14, 1.46], target: [1.14, -0.14, 0.0] },
};

// Scratch reusable vectors (zero GC allocations inside render loop)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -LAB.SCALE_Z);
const _rayHit = new THREE.Vector3();
const _mouse = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MeldeSceneController {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private materials: LabMaterials;
  private isSoftwareGl: boolean;

  private envRig: LabEnvironmentRig;
  private batteryRig: BatteryEliminatorRig;
  private forkRig: TuningForkRig;
  private pulleyRig: PulleyRig;
  private hangerRig: WeightHangerRig;
  private scaleRig: MeterScaleRig;

  // Dynamic wires
  private redWireMesh: THREE.Mesh;
  private blackWireMesh: THREE.Mesh;
  private lastWireForkX = NaN;
  private lastWireBlend = NaN;

  // Dynamic wave thread, envelope & persistence fan
  private threadTubePositions: Float32Array;
  private threadRibbonGeo: THREE.BufferGeometry;
  private threadRibbonMesh: THREE.Mesh;
  private staticThreadLineGeo: THREE.BufferGeometry;
  private staticThreadLine: THREE.Line;
  private envTopGeo: THREE.BufferGeometry;
  private envBotGeo: THREE.BufferGeometry;
  private envTopLine: THREE.Line;
  private envBotLine: THREE.Line;
  private envFanGeo: THREE.BufferGeometry;
  private envFanMesh: THREE.Mesh;
  private envCrossFanGeo: THREE.BufferGeometry;
  private envCrossFanMesh: THREE.Mesh;
  private stringWrapGeo: THREE.BufferGeometry;
  private stringWrapLine: THREE.Line;

  // Pre-allocated node & antinode markers
  private nodeSpheres: THREE.Mesh[] = [];
  private nodeSprites: THREE.Sprite[] = [];
  private antinodeMarkers: THREE.Mesh[] = [];
  private antinodeSprites: THREE.Sprite[] = [];

  // Animation & state
  private params: MeldeParams;
  private metrics: MeldeMetrics;
  private showScale = true;
  private modeBlend = 0; // 0 = transverse (vertical), 1 = longitudinal (horizontal)
  private currentForkX = 0.12;
  private currentThreadY = LAB.THREAD_Y_TRANSVERSE;
  private currentHangerY = -0.34;
  private wavePhase = 0;
  private pulleyAngle = 0;

  private cameraTransitioning = false;
  private activePreset: CameraPresetId = 'bench';

  // Raycasting for draggable meter stick calipers
  private raycaster = new THREE.Raycaster();
  private draggingCaliperIdx: number | null = null;
  private customCaliperCm = new Map<number, number>();

  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;
  private onResizeBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;
  private envTexture: THREE.Texture | null = null;
  private sparkTime = 0;

  constructor(container: HTMLElement, initialParams: MeldeParams, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.params = { ...initialParams };
    this.metrics = computeMeldeMetrics(this.params);
    this.modeBlend = this.params.mode === 'transverse' ? 0 : 1;
    this.currentThreadY = this.params.mode === 'transverse' ? LAB.THREAD_Y_TRANSVERSE : LAB.THREAD_Y_LONGITUDINAL;
    this.currentForkX = LAB.PULLEY_X - this.params.lengthMeters;

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'melde-canvas');
    container.appendChild(this.renderer.domElement);

    // Scene & atmospheric laboratory backdrop
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161d26);
    this.scene.fog = new THREE.FogExp2(0x161d26, 0.11);

    // Procedural studio environment reflection map (makes steel, chrome, brass pop!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 30);
    const preset = CAMERA_PRESETS.bench;
    this.camera.position.set(...preset.pos);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...preset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 0.45;
    this.controls.maxDistance = 6.2;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.addEventListener('start', () => {
      this.cameraTransitioning = false;
    });
    this.controls.update();

    // Balanced warm/cool 3-point laboratory lighting rig
    const hemiLight = new THREE.HemisphereLight(0xb8d4f0, 0x3b2c1f, 0.85);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.8);
    keyLight.position.set(1.8, 3.2, 2.4);
    keyLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 10;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 1.8;
      keyLight.shadow.camera.bottom = -1.8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    rimLight.position.set(-2.2, 1.8, -1.6);
    this.scene.add(rimLight);

    const benchFill = new THREE.PointLight(0xffedd5, 0.65, 5, 1.5);
    benchFill.position.set(-0.2, 1.15, 0.9);
    this.scene.add(benchFill);

    // Materials & textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.materials = createLabMaterials(maxAniso);

    // Build all composite 3D apparatus
    this.envRig = buildLabEnvironment(this.materials);
    this.scene.add(this.envRig.group);

    this.batteryRig = buildBatteryEliminator(this.materials);
    this.scene.add(this.batteryRig.group);

    this.forkRig = buildTuningForkAssembly(this.materials);
    this.scene.add(this.forkRig.carriage);

    this.pulleyRig = buildPulleyAssembly(this.materials);
    this.scene.add(this.pulleyRig.group);

    this.hangerRig = buildWeightHanger(this.materials);
    this.scene.add(this.hangerRig.group);

    this.scaleRig = buildMeterScale(this.materials);
    this.scene.add(this.scaleRig.group);

    // Connecting insulated wires (initial placeholder geometry replaced immediately in sync)
    this.redWireMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.materials.redWire);
    this.redWireMesh.castShadow = true;
    this.scene.add(this.redWireMesh);

    this.blackWireMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.materials.blackWire);
    this.blackWireMesh.castShadow = true;
    this.scene.add(this.blackWireMesh);

    // High-contrast volumetric braided vibrating thread (quad-ribbon billboarded slightly thick so it reads crisply at any distance!)
    const ribbonVertCount = (WAVE_SEGMENTS + 1) * 2;
    this.threadTubePositions = new Float32Array(ribbonVertCount * 3);
    const ribbonIndices: number[] = [];
    for (let i = 0; i < WAVE_SEGMENTS; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, c, b, b, c, d);
    }
    this.threadRibbonGeo = new THREE.BufferGeometry();
    this.threadRibbonGeo.setAttribute('position', new THREE.BufferAttribute(this.threadTubePositions, 3));
    this.threadRibbonGeo.setIndex(ribbonIndices);

    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      side: THREE.DoubleSide,
    });
    this.threadRibbonMesh = new THREE.Mesh(this.threadRibbonGeo, ribbonMat);
    this.threadRibbonMesh.renderOrder = 6;
    this.scene.add(this.threadRibbonMesh);

    // Crisp core center line (never vanishes edge-on)
    this.staticThreadLineGeo = new THREE.BufferGeometry();
    this.staticThreadLineGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((WAVE_SEGMENTS + 1) * 3), 3)
    );
    this.staticThreadLine = new THREE.Line(
      this.staticThreadLineGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    this.staticThreadLine.renderOrder = 7;
    this.scene.add(this.staticThreadLine);

    // Persistence-of-vision envelope curves (upper & lower luminous ghost trails)
    this.envTopGeo = new THREE.BufferGeometry();
    this.envTopGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((WAVE_SEGMENTS + 1) * 3), 3));
    this.envTopLine = new THREE.Line(
      this.envTopGeo,
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.72 })
    );
    this.envTopLine.renderOrder = 4;
    this.scene.add(this.envTopLine);

    this.envBotGeo = new THREE.BufferGeometry();
    this.envBotGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((WAVE_SEGMENTS + 1) * 3), 3));
    this.envBotLine = new THREE.Line(
      this.envBotGeo,
      new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.72 })
    );
    this.envBotLine.renderOrder = 4;
    this.scene.add(this.envBotLine);

    // Translucent persistence-of-vision standing wave fan in primary oscillation plane
    const fanPos = new Float32Array((WAVE_SEGMENTS + 1) * 2 * 3);
    this.envFanGeo = new THREE.BufferGeometry();
    this.envFanGeo.setAttribute('position', new THREE.BufferAttribute(fanPos, 3));
    this.envFanGeo.setIndex(ribbonIndices);
    this.envFanMesh = new THREE.Mesh(this.envFanGeo, this.materials.threadGlowMat);
    this.envFanMesh.renderOrder = 3;
    this.scene.add(this.envFanMesh);

    // Subtle orthogonal persistence halo so transverse Z-loops remain readable from front side view too!
    const crossFanPos = new Float32Array((WAVE_SEGMENTS + 1) * 2 * 3);
    this.envCrossFanGeo = new THREE.BufferGeometry();
    this.envCrossFanGeo.setAttribute('position', new THREE.BufferAttribute(crossFanPos, 3));
    this.envCrossFanGeo.setIndex(ribbonIndices);
    const crossFanMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.envCrossFanMesh = new THREE.Mesh(this.envCrossFanGeo, crossFanMat);
    this.envCrossFanMesh.renderOrder = 2;
    this.scene.add(this.envCrossFanMesh);

    // Pulley wrap arc + vertical drop thread down to weight hanger
    this.stringWrapGeo = new THREE.BufferGeometry();
    this.stringWrapGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 2) * 3), 3)
    );
    this.stringWrapLine = new THREE.Line(
      this.stringWrapGeo,
      new THREE.LineBasicMaterial({ color: 0xf4ead0 })
    );
    this.stringWrapLine.renderOrder = 6;
    this.scene.add(this.stringWrapLine);

    // Pre-allocate Node & Antinode marker pools (supports up to 10 loops -> 11 nodes)
    const nodeGeo = new THREE.SphereGeometry(0.0115, 16, 16);
    const antiGeo = new THREE.OctahedronGeometry(0.0085, 0);
    for (let i = 0; i < 11; i++) {
      const s = new THREE.Mesh(nodeGeo, this.materials.nodeRed);
      s.visible = false;
      s.renderOrder = 10;
      this.scene.add(s);
      this.nodeSpheres.push(s);

      const sp = createLabelSprite(`N${i}`, {
        bg: 'rgba(15, 23, 42, 0.92)',
        fg: '#fecaca',
        border: 'rgba(239, 68, 68, 0.88)',
        fontSize: 36,
        scaleY: 0.052,
      });
      sp.visible = false;
      this.scene.add(sp);
      this.nodeSprites.push(sp);
    }

    for (let i = 0; i < 10; i++) {
      const a = new THREE.Mesh(antiGeo, this.materials.antinodeCyan);
      a.visible = false;
      a.renderOrder = 9;
      this.scene.add(a);
      this.antinodeMarkers.push(a);

      const asp = createLabelSprite(`A${i + 1}`, {
        bg: 'rgba(12, 22, 34, 0.88)',
        fg: '#bae6fd',
        border: 'rgba(56, 189, 248, 0.7)',
        fontSize: 24,
        scaleY: 0.04,
      });
      asp.visible = false;
      this.scene.add(asp);
      this.antinodeSprites.push(asp);
    }

    // Apply initial visual configuration
    this.applyThreadMaterialColor();
    this.hangerRig.setWeights(decomposeSlottedWeights(this.params.massGrams));
    this.syncKinematicsAndWires(true);
    this.updateStandingWaveGeometry(0);
    this.updateMarkersAndCalipers();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.onResizeBound = this.handleResize.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.onContextRestoredBound = () => {
      this.startLoop();
    };

    window.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.lastTimestamp = performance.now();
    this.startLoop();
  }

  public setParams(next: MeldeParams): void {
    const modeChanged = next.mode !== this.params.mode;
    const matChanged = next.materialId !== this.params.materialId;
    const massChanged = next.massGrams !== this.params.massGrams;
    const freqChanged = next.frequencyHz !== this.params.frequencyHz;
    const lengthChanged = next.lengthMeters !== this.params.lengthMeters;

    this.params = { ...next };
    this.metrics = computeMeldeMetrics(this.params);

    if (modeChanged || lengthChanged || freqChanged) {
      this.customCaliperCm.clear();
      this.callbacks.onCaliperReadout?.(null);
    }

    if (freqChanged) {
      updateBrassPlaqueTexture(
        this.materials.forkPlaque.map,
        `f = ${Math.round(this.metrics.frequencyHz)} Hz`,
        'TUNING FORK'
      );
    }

    if (matChanged) {
      this.applyThreadMaterialColor();
    }
    if (massChanged) {
      this.hangerRig.setWeights(decomposeSlottedWeights(this.params.massGrams));
    }
  }

  public setShowScale(show: boolean): void {
    this.showScale = show;
    this.scaleRig.group.visible = show;
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    this.activePreset = presetId;
    this.cameraTransitioning = true;
  }

  private applyThreadMaterialColor(): void {
    const mat = THREAD_MATERIALS[this.params.materialId];
    (this.threadRibbonMesh.material as THREE.MeshBasicMaterial).color.setHex(mat.hexColor);
    (this.staticThreadLine.material as THREE.LineBasicMaterial).color.setHex(mat.hexColor);
    (this.stringWrapLine.material as THREE.LineBasicMaterial).color.setHex(mat.hexColor);
    (this.envTopLine.material as THREE.LineBasicMaterial).color.setHex(mat.sheenHex);
    (this.envBotLine.material as THREE.LineBasicMaterial).color.setHex(mat.sheenHex);
    this.materials.threadGlowMat.color.setHex(mat.sheenHex);
    (this.envCrossFanMesh.material as THREE.MeshBasicMaterial).color.setHex(mat.sheenHex);
  }

  private getPresetTarget(id: CameraPresetId): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const base = CAMERA_PRESETS[id];
    if (id === 'side') {
      const midX = this.currentForkX + this.params.lengthMeters * 0.5;
      _camGoalPos.set(midX + 0.06, this.currentThreadY + 0.42, 1.72);
      _camGoalTarget.set(midX + 0.06, this.currentThreadY - 0.04, -0.04);
    } else if (id === 'fork') {
      const centerX = this.currentForkX - (this.modeBlend > 0.5 ? 0.14 : 0.02);
      _camGoalPos.set(centerX - 0.1, this.currentThreadY + 0.12, 1.12);
      _camGoalTarget.set(centerX + 0.08, this.currentThreadY - 0.12, -0.02);
    } else if (id === 'pulley') {
      _camGoalPos.set(1.82, Math.max(0.06, this.currentThreadY - 0.34), 1.46);
      _camGoalTarget.set(1.12, this.currentThreadY - 0.48, 0.0);
    } else {
      _camGoalPos.set(base.pos[0], base.pos[1], base.pos[2]);
      _camGoalTarget.set(base.target[0], base.target[1], base.target[2]);
    }
    return { pos: _camGoalPos, target: _camGoalTarget };
  }

  private syncKinematicsAndWires(force = false): void {
    // Smooth fork height & 90° tilt!
    const targetThreadY = this.modeBlend <= 0.5
      ? THREE.MathUtils.lerp(LAB.THREAD_Y_TRANSVERSE, LAB.THREAD_Y_LONGITUDINAL, this.modeBlend)
      : THREE.MathUtils.lerp(LAB.THREAD_Y_TRANSVERSE, LAB.THREAD_Y_LONGITUDINAL, this.modeBlend);
    this.currentThreadY = targetThreadY;

    // Position fork carriage along optical bench track
    this.forkRig.carriage.position.x = this.currentForkX;

    // Exact pivot rotation keeping driving prong hook pin STRICTLY locked at (forkHookX, threadY, 0)!
    const angle = -this.modeBlend * (Math.PI / 2); // 0 = vertical upright (+Y), -90° = horizontal (+X)
    const sinA = Math.sin(-angle);
    const cosA = Math.cos(-angle);
    const pivotLocalX = -sinA * LAB.HOOK_ARM_LENGTH;
    const pivotLocalY = this.currentThreadY - cosA * LAB.HOOK_ARM_LENGTH;

    this.forkRig.forkPivot.rotation.z = angle;
    this.forkRig.forkPivot.position.set(pivotLocalX, pivotLocalY, 0);

    // Update telescoping cast-iron vertical pillar anchored DIRECTLY to the fork stem socket!
    const stemOffset = -0.02;
    const stemLocalX = pivotLocalX + sinA * stemOffset;
    const stemLocalY = pivotLocalY + cosA * stemOffset;
    const pillarBottom = 0.068;
    const pillarTop = Math.max(pillarBottom + 0.04, stemLocalY);
    const pillarH = pillarTop - pillarBottom;
    this.forkRig.telescopingPillar.scale.set(1, pillarH, 1);
    this.forkRig.telescopingPillar.position.set(stemLocalX, pillarBottom + pillarH / 2, -0.032);
    this.forkRig.pillarCollar.position.set(stemLocalX, pillarTop - 0.014, -0.032);

    // Wall-mount bar elevates cleanly behind the meter stick (keeps the wave backdrop crisp dark slate!)
    const barY = this.currentThreadY - 0.085;
    this.envRig.wallCarriage.position.y = barY;
    this.envRig.wallMountAnchorEye.position.set(this.currentForkX + stemLocalX - 0.18, 0.0, 0.018);

    // Rear horizontal brace arm connecting fork brass collar straight back to wall height bar
    this.forkRig.wallBraceArm.position.set(stemLocalX, barY, LAB.WALL_Z / 2 + 0.02);

    // Fine wall-mount reference anchor cord tying fork brass collar straight to the wall-bar eye-bolt
    const tieAttr = this.forkRig.wallTieThread.geometry.attributes.position as THREE.BufferAttribute;
    tieAttr.setXYZ(0, stemLocalX, pillarTop - 0.014, -0.045);
    tieAttr.setXYZ(1, stemLocalX, barY, LAB.WALL_Z + 0.06);
    tieAttr.needsUpdate = true;

    // Pulley wheel & telescoping rod adjust seamlessly to threadY
    const pulleyCenterY = this.currentThreadY - LAB.PULLEY_RADIUS;
    this.pulleyRig.pulleyHead.position.y = pulleyCenterY;
    const rodBottom = 0.03;
    const rodTop = Math.max(rodBottom + 0.06, pulleyCenterY - 0.02);
    const rodH = rodTop - rodBottom;
    this.pulleyRig.telescopingRod.scale.set(1, rodH, 1);
    this.pulleyRig.telescopingRod.position.y = rodBottom + rodH / 2;

    // Weight hanger subtle elastic stretch based on hanging mass
    const stretch = ((this.params.massGrams - 10) / 190) * 0.04;
    this.currentHangerY = -0.25 - stretch;
    this.hangerRig.group.position.y = this.currentHangerY;

    // Position Floating 3D Meter Stick right behind & just below the vibrating thread
    this.scaleRig.group.position.set(this.currentForkX, this.currentThreadY - 0.085, LAB.SCALE_Z);
    this.scaleRig.group.visible = this.showScale;

    // Battery Eliminator visual state
    this.batteryRig.ledMesh.material = this.params.powerOn ? this.materials.ledOn : this.materials.ledOff;
    this.batteryRig.toggleLever.rotation.x = this.params.powerOn ? Math.PI / 2 - 0.45 : Math.PI / 2 + 0.45;
    // Rotate voltage selector knob (2V..12V)
    const vNorm = (Math.max(2, Math.min(12, this.params.supplyVoltage)) - 2) / 10;
    this.batteryRig.voltageKnob.rotation.z = THREE.MathUtils.degToRad(125 - vNorm * 250);

    // Rebuild connecting wires ONLY when carriage X or mode changed
    if (
      force ||
      Math.abs(this.currentForkX - this.lastWireForkX) > 0.002 ||
      Math.abs(this.modeBlend - this.lastWireBlend) > 0.002
    ) {
      this.rebuildConnectingWires();
      this.lastWireForkX = this.currentForkX;
      this.lastWireBlend = this.modeBlend;
    }
  }

  private rebuildConnectingWires(): void {
    const startRed = this.batteryRig.posTerminalWorldOffset;
    const startBlk = this.batteryRig.negTerminalWorldOffset;

    const endRed = _v0.copy(this.forkRig.posTermLocal).add(this.forkRig.carriage.position);
    endRed.y += 0.024;
    const endBlk = _v1.copy(this.forkRig.negTermLocal).add(this.forkRig.carriage.position);
    endBlk.y += 0.024;

    const midX = (startRed.x + endRed.x) * 0.5;
    const redCurve = new THREE.CatmullRomCurve3([
      startRed.clone(),
      new THREE.Vector3(startRed.x + 0.09, 0.032, startRed.z + 0.09),
      new THREE.Vector3(midX, 0.012, 0.14),
      new THREE.Vector3(endRed.x - 0.08, 0.036, 0.09),
      endRed.clone(),
    ]);

    const blkCurve = new THREE.CatmullRomCurve3([
      startBlk.clone(),
      new THREE.Vector3(startBlk.x + 0.08, 0.03, startBlk.z + 0.02),
      new THREE.Vector3(midX - 0.04, 0.012, -0.05),
      new THREE.Vector3(endBlk.x - 0.09, 0.034, -0.075),
      endBlk.clone(),
    ]);

    this.redWireMesh.geometry.dispose();
    this.redWireMesh.geometry = new THREE.TubeGeometry(redCurve, 28, 0.0048, 8, false);

    this.blackWireMesh.geometry.dispose();
    this.blackWireMesh.geometry = new THREE.TubeGeometry(blkCurve, 28, 0.0048, 8, false);
  }

  private updateStandingWaveGeometry(phase: number): void {
    const startX = this.currentForkX;
    const L = this.params.lengthMeters;
    const y0 = this.currentThreadY;

    // In Transverse mode (modeBlend -> 0), oscillation is perpendicular to thread along Z!
    // In Longitudinal mode (modeBlend -> 1), parametric standing wave oscillates vertically along Y!
    const zWeight = 1 - this.modeBlend;
    const yWeight = this.modeBlend;

    const ribbonHalf = 0.0024;
    const rPos = this.threadRibbonGeo.attributes.position as THREE.BufferAttribute;
    const sPos = this.staticThreadLineGeo.attributes.position as THREE.BufferAttribute;
    const tPos = this.envTopGeo.attributes.position as THREE.BufferAttribute;
    const bPos = this.envBotGeo.attributes.position as THREE.BufferAttribute;
    const fPos = this.envFanGeo.attributes.position as THREE.BufferAttribute;
    const cfPos = this.envCrossFanGeo.attributes.position as THREE.BufferAttribute;

    const sagMax = this.params.powerOn ? 0 : 0.0025; // tiny realistic sag when switched off

    for (let i = 0; i <= WAVE_SEGMENTS; i++) {
      const u = i / WAVE_SEGMENTS;
      const x = startX + u * L;
      const sag = -4 * u * (1 - u) * sagMax;
      const { displacement, envelope } = evaluateWaveSample(
        u,
        phase,
        this.metrics,
        this.params.powerOn,
        this.params.supplyVoltage
      );

      const py = y0 + sag + displacement * yWeight;
      const pz = displacement * zWeight;

      // Primary string core line
      sPos.setXYZ(i, x, py, pz);

      // Ribbed string thickness
      const ry = ribbonHalf * (yWeight > 0.5 ? 0.5 : 1);
      const rz = ribbonHalf * (yWeight > 0.5 ? 1 : 0.5);
      rPos.setXYZ(i * 2, x, py + ry, pz + rz);
      rPos.setXYZ(i * 2 + 1, x, py - ry, pz - rz);

      // Persistence-of-vision upper & lower envelope curves
      tPos.setXYZ(i, x, y0 + sag + envelope * yWeight, envelope * zWeight);
      bPos.setXYZ(i, x, y0 + sag - envelope * yWeight, -envelope * zWeight);

      // Primary translucent persistence fan
      fPos.setXYZ(i * 2, x, y0 + sag + envelope * yWeight, envelope * zWeight);
      fPos.setXYZ(i * 2 + 1, x, y0 + sag - envelope * yWeight, -envelope * zWeight);

      // Cross-plane subtle volumetric halo so Z-plane loops also read cleanly from front side view!
      cfPos.setXYZ(i * 2, x, y0 + sag + envelope * 0.78, 0);
      cfPos.setXYZ(i * 2 + 1, x, y0 + sag - envelope * 0.78, 0);
    }

    rPos.needsUpdate = true;
    sPos.needsUpdate = true;
    tPos.needsUpdate = true;
    bPos.needsUpdate = true;
    fPos.needsUpdate = true;
    cfPos.needsUpdate = true;

    const showEnv = this.params.powerOn;
    this.envTopLine.visible = showEnv;
    this.envBotLine.visible = showEnv;
    this.envFanMesh.visible = showEnv;
    this.envCrossFanMesh.visible = showEnv && zWeight > 0.15;

    // Update envelope opacity cleanly (crisp on resonance, faint & messy off resonance)
    this.materials.threadGlowMat.opacity = this.metrics.isResonance ? 0.34 : 0.16;
    (this.envTopLine.material as THREE.LineBasicMaterial).opacity = this.metrics.isResonance ? 0.78 : 0.32;
    (this.envBotLine.material as THREE.LineBasicMaterial).opacity = this.metrics.isResonance ? 0.78 : 0.32;

    // Pulley wrap arc (from top contact θ = π/2 cleanly over right side θ = 0) + vertical drop to weight hanger
    const wrapAttr = this.stringWrapGeo.attributes.position as THREE.BufferAttribute;
    const pulleyCenterY = y0 - LAB.PULLEY_RADIUS;
    for (let i = 0; i <= ARC_SEGMENTS; i++) {
      const theta = Math.PI / 2 - (i / ARC_SEGMENTS) * (Math.PI / 2);
      const ax = LAB.PULLEY_X + Math.cos(theta) * LAB.PULLEY_RADIUS;
      const ay = pulleyCenterY + Math.sin(theta) * LAB.PULLEY_RADIUS;
      wrapAttr.setXYZ(i, ax, ay, 0);
    }
    const dropX = LAB.PULLEY_X + LAB.PULLEY_RADIUS;
    const hangerTopY = this.currentHangerY + this.hangerRig.hookTopLocalY;
    wrapAttr.setXYZ(ARC_SEGMENTS + 1, dropX, hangerTopY, 0);
    wrapAttr.needsUpdate = true;
  }

  private updateMarkersAndCalipers(): void {
    const startX = this.currentForkX;
    const y0 = this.currentThreadY;
    const isRes = this.params.powerOn && this.metrics.isResonance;
    const nodes = this.metrics.nodePositionsCm;
    const antis = this.metrics.antinodePositionsCm;

    // Nodes: show all clean nodes on resonance; show only N0 and End pulley node when off-resonance/off
    const denseLoops = isRes && nodes.length > 7; // p >= 7
    const nodeScaleY = denseLoops ? 0.046 : 0.052;
    const antiScaleY = denseLoops ? 0.036 : 0.042;
    const aspect = 256 / 84;

    for (let i = 0; i < this.nodeSpheres.length; i++) {
      const s = this.nodeSpheres[i];
      const sp = this.nodeSprites[i];
      const shouldShow = isRes
        ? i < nodes.length
        : i === 0 || i === 1;

      if (!shouldShow) {
        s.visible = false;
        sp.visible = false;
        continue;
      }

      const posCm = isRes ? nodes[i] : i === 0 ? 0 : this.params.lengthMeters * 100;
      const wx = startX + posCm / 100;
      s.visible = true;
      s.position.set(wx, y0, 0);
      s.scale.setScalar(denseLoops ? 0.82 : 1);

      sp.visible = true;
      sp.scale.set(nodeScaleY * aspect, nodeScaleY, 1);
      const staggerY = denseLoops && i % 2 === 1 ? 0.122 : 0.072;
      sp.position.set(wx, y0 + staggerY, 0);
      const text = isRes ? `N${i}` : i === 0 ? 'N0' : 'END';
      sp.userData.updateLabel(text, isRes ? 'rgba(239, 68, 68, 0.9)' : 'rgba(245, 158, 11, 0.7)');
    }

    // Antinodes: subtle cyan markers only when resonance is achieved
    for (let i = 0; i < this.antinodeMarkers.length; i++) {
      const a = this.antinodeMarkers[i];
      const asp = this.antinodeSprites[i];
      if (!isRes || i >= antis.length) {
        a.visible = false;
        asp.visible = false;
        continue;
      }
      const wx = startX + antis[i] / 100;
      a.visible = true;
      a.scale.setScalar(denseLoops ? 0.74 : 1);
      a.position.set(wx, y0 + (this.modeBlend > 0.5 ? 0.056 : 0.036), this.modeBlend < 0.5 ? 0.036 : 0);

      // For very dense loop counts (p >= 8), keep every antinode diamond visible
      // and hide alternating A labels so the wave stays crystal clear.
      const showAntiLabel = !isRes || antis.length <= 7 || i % 2 === 0;
      asp.visible = showAntiLabel;
      if (showAntiLabel) {
        asp.scale.set(antiScaleY * aspect, antiScaleY, 1);
        asp.position.set(wx, y0 - 0.038, 0.026);
        asp.userData.updateLabel(`A${i + 1}`);
      }
    }

    // Meter stick sliding node caliper pointers (always draggable; stagger labels when dense)
    for (let i = 0; i < this.scaleRig.calipers.length; i++) {
      const cal = this.scaleRig.calipers[i];
      if (!this.showScale || i >= (isRes ? nodes.length : 2)) {
        cal.group.visible = false;
        continue;
      }
      const defaultCm = isRes ? nodes[i] : i === 0 ? 0 : this.params.lengthMeters * 100;
      const cm = this.customCaliperCm.has(i) ? this.customCaliperCm.get(i)! : defaultCm;
      cal.positionCm = cm;
      cal.group.visible = true;
      cal.group.position.set(cm / 100, 0, 0);

      const compactCalLabel = isRes && nodes.length > 6;
      const showCalLabel =
        cal.isDragging || !compactCalLabel || i === 0 || i === nodes.length - 1 || i % 2 === 0;
      cal.label.visible = showCalLabel;
      if (showCalLabel) {
        const calScaleY = compactCalLabel ? 0.044 : 0.05;
        cal.label.scale.set(calScaleY * aspect, calScaleY, 1);
        cal.label.position.y =
          compactCalLabel && i % 2 === 0 && i !== 0 ? -0.094 : -0.068;
        cal.label.userData.updateLabel(
          isRes
            ? compactCalLabel && !cal.isDragging
              ? `${cm.toFixed(0)} cm`
              : `N${i} · ${cm.toFixed(1)} cm`
            : `${cm.toFixed(1)} cm`,
          cal.isDragging ? 'rgba(56, 189, 248, 0.95)' : 'rgba(248, 113, 113, 0.85)'
        );
      }
    }

    // Loop length L/p dimension bracket between N0 and N1
    const showBracket = this.showScale && isRes && nodes.length >= 2;
    this.scaleRig.loopBracketGroup.visible = showBracket;
    if (showBracket) {
      const spanM = (nodes[1] - nodes[0]) / 100;
      const attr = this.scaleRig.loopBracketLine.geometry.attributes.position as THREE.BufferAttribute;
      attr.setXYZ(0, 0, -0.05, 0.02);
      attr.setXYZ(1, 0, -0.145, 0.02);
      attr.setXYZ(2, spanM, -0.145, 0.02);
      attr.setXYZ(3, spanM, -0.05, 0.02);
      attr.needsUpdate = true;

      this.scaleRig.loopBracketLabel.position.set(Math.max(spanM / 2, 0.085), -0.185, 0.026);
      this.scaleRig.loopBracketLabel.userData.updateLabel(`L/p = ${this.metrics.loopLengthCm.toFixed(1)} cm`);
    }
  }

  private updateForkVibrationAndSparks(dt: number): void {
    const powered = this.params.powerOn;
    const vibAmp = powered ? 0.0022 : 0;
    const s = Math.sin(this.wavePhase * (this.modeBlend > 0.5 ? 2 : 1));

    // Prongs visibly buzz in opposition along Z
    this.forkRig.frontProng.position.z = s * vibAmp;
    this.forkRig.backProng.position.z = -0.064 - s * vibAmp;
    this.forkRig.interrupterLeaf.rotation.z = powered ? s * 0.14 : 0;

    // Electric contact spark particles at interrupter screw
    const sparkAttr = this.forkRig.sparkPoints.geometry.attributes.position as THREE.BufferAttribute;
    this.forkRig.sparkPoints.visible = powered;
    if (powered) {
      this.sparkTime += dt;
      const flicker = 0.55 + 0.45 * Math.sin(this.sparkTime * 48) * Math.cos(this.sparkTime * 29);
      this.forkRig.sparkLight.intensity = 0.35 + flicker * 0.55;
      for (let i = 0; i < sparkAttr.count; i++) {
        const a = (i / sparkAttr.count) * Math.PI * 2 + this.sparkTime * 11;
        const r = (0.004 + ((Math.sin(this.sparkTime * 37 + i * 2.1) + 1) * 0.5) * 0.015) * (0.7 + 0.3 * flicker);
        sparkAttr.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 1.7) * r * 0.6);
      }
      sparkAttr.needsUpdate = true;

      // Subtle grooved pulley oscillation micro-rotation
      this.pulleyAngle += Math.cos(this.wavePhase) * dt * (this.metrics.isResonance ? 0.55 : 0.15);
      this.pulleyRig.wheelMesh.rotation.z = this.pulleyAngle;
    } else {
      this.forkRig.sparkLight.intensity = 0;
    }
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(0.08, Math.max(0.001, rawDt));

    // Smooth mode elevation & 90° fork transition
    const targetBlend = this.params.mode === 'transverse' ? 0 : 1;
    const targetForkX = LAB.PULLEY_X - this.params.lengthMeters;

    this.modeBlend = THREE.MathUtils.damp(this.modeBlend, targetBlend, 6.2, dt);
    if (Math.abs(this.modeBlend - targetBlend) < 0.001) this.modeBlend = targetBlend;

    this.currentForkX = THREE.MathUtils.damp(this.currentForkX, targetForkX, 8.5, dt);
    if (Math.abs(this.currentForkX - targetForkX) < 0.0008) this.currentForkX = targetForkX;

    // Advance smooth stroboscopic visual wave phase scaled subtly by fork frequency
    if (this.params.powerOn) {
      const freqRate = Math.min(1.55, Math.max(0.75, Math.sqrt(this.metrics.frequencyHz / 60)));
      this.wavePhase += dt * 13.5 * freqRate;
    }

    this.syncKinematicsAndWires(false);
    this.updateStandingWaveGeometry(this.wavePhase);
    this.updateForkVibrationAndSparks(dt);
    this.updateMarkersAndCalipers();

    // Smooth damped camera preset transitions
    if (this.cameraTransitioning) {
      const { pos, target } = this.getPresetTarget(this.activePreset);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, pos.x, 5.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, pos.y, 5.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, pos.z, 5.2, dt);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, target.x, 5.2, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, target.y, 5.2, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, target.z, 5.2, dt);

      if (this.camera.position.distanceTo(pos) < 0.012 && this.controls.target.distanceTo(target) < 0.012) {
        this.cameraTransitioning = false;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.scheduleAfterDraw();
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private scheduleAfterDraw(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(() => this.tick(), 90);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(() => this.tick(), 85);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;
  }

  private updateMouseFromEvent(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (!this.showScale) return;
    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);
    const activeHits = this.scaleRig.calipers.filter((c) => c.group.visible).map((c) => c.hitMesh);
    const hits = this.raycaster.intersectObjects(activeHits, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.caliperIndex as number;
      this.draggingCaliperIdx = idx;
      this.scaleRig.calipers[idx].isDragging = true;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'ew-resize';
      e.stopPropagation();
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.showScale) return;
    this.updateMouseFromEvent(e);
    this.raycaster.setFromCamera(_mouse, this.camera);

    if (this.draggingCaliperIdx !== null) {
      if (this.raycaster.ray.intersectPlane(_rayPlane, _rayHit)) {
        let cm = THREE.MathUtils.clamp((_rayHit.x - this.currentForkX) * 100, 0, this.params.lengthMeters * 100);
        // Gentle magnetic snap to nearby active nodes
        if (this.metrics.isResonance) {
          for (const nodeCm of this.metrics.nodePositionsCm) {
            if (Math.abs(cm - nodeCm) < 2.2) {
              cm = nodeCm;
              break;
            }
          }
        }
        this.customCaliperCm.set(this.draggingCaliperIdx, cm);
        const loopInfo =
          this.draggingCaliperIdx > 0
            ? ` · Δx = ${Math.abs(cm - (this.customCaliperCm.get(0) ?? 0)).toFixed(1)} cm`
            : '';
        this.callbacks.onCaliperReadout?.(`Caliper N${this.draggingCaliperIdx}: x = ${cm.toFixed(1)} cm${loopInfo}`);
      }
      return;
    }

    // Light cursor hint when hovering calipers
    const activeHits = this.scaleRig.calipers.filter((c) => c.group.visible).map((c) => c.hitMesh);
    const hits = this.raycaster.intersectObjects(activeHits, false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'ew-resize' : 'grab';
  }

  private handlePointerUp(): void {
    if (this.draggingCaliperIdx !== null) {
      this.scaleRig.calipers[this.draggingCaliperIdx].isDragging = false;
      this.draggingCaliperIdx = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
    }
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.onResizeBound);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.controls.dispose();
    this.hangerRig.dispose();
    this.redWireMesh.geometry.dispose();
    this.blackWireMesh.geometry.dispose();
    this.threadRibbonGeo.dispose();
    this.staticThreadLineGeo.dispose();
    this.envTopGeo.dispose();
    this.envBotGeo.dispose();
    this.envFanGeo.dispose();
    this.envCrossFanGeo.dispose();
    this.stringWrapGeo.dispose();
    this.materials.dispose();
    this.envTexture?.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
