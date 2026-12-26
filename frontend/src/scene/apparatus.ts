import * as THREE from 'three';
import { LabMaterials } from './materials';
import { createLabelSprite } from './textures';
import { SlottedWeightDisc } from '../physics/meldePhysics';

export const LAB = {
  FLOOR_Y: -0.85,
  TABLE_TOP_Y: 0.0,
  TABLE_THICK: 0.06,
  TABLE_MIN_X: -1.55,
  TABLE_MAX_X: 1.05,
  TABLE_CENTER_X: -0.25,
  TABLE_WIDTH: 2.6,
  TABLE_DEPTH: 0.92,
  WALL_Z: -0.58,
  BATTERY_X: -1.16,
  BATTERY_Z: -0.05,
  PULLEY_X: 1.13,
  PULLEY_RADIUS: 0.048,
  THREAD_Y_TRANSVERSE: 0.58,
  THREAD_Y_LONGITUDINAL: 0.24,
  HOOK_ARM_LENGTH: 0.22,
  SCALE_Z: -0.115,
};

export function createContactShadowDisc(
  width: number,
  depth: number,
  materials: LabMaterials,
  opacity = 0.42
): THREE.Mesh {
  const mat = materials.contactShadow.clone();
  mat.opacity = opacity;
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.002;
  mesh.renderOrder = 1;
  return mesh;
}

export interface LabEnvironmentRig {
  group: THREE.Group;
  wallCarriage: THREE.Group;
  wallHeightBar: THREE.Mesh;
  wallMountAnchorEye: THREE.Mesh;
}

/**
 * Builds the university physics laboratory bench, steel legs, tiled floor,
 * plaster back wall, and sliding aluminum wall-mount track behind the apparatus.
 */
export function buildLabEnvironment(materials: LabMaterials): LabEnvironmentRig {
  const group = new THREE.Group();

  // Wide terrazzo laboratory floor
  const floorGeo = new THREE.PlaneGeometry(14, 14);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, materials.labFloor);
  floor.position.y = LAB.FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  // Back plaster laboratory wall
  const wallGeo = new THREE.PlaneGeometry(12, 3.8);
  const wall = new THREE.Mesh(wallGeo, materials.labWall);
  wall.position.set(0, LAB.FLOOR_Y + 1.9, LAB.WALL_Z);
  wall.receiveShadow = true;
  group.add(wall);

  // Baseboard trim along floor/wall junction
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(12, 0.11, 0.03), materials.darkSteel);
  baseboard.position.set(0, LAB.FLOOR_Y + 0.055, LAB.WALL_Z + 0.015);
  group.add(baseboard);

  // Oak butcher-block tabletop (top surface strictly at y = 0.00)
  const tabletop = new THREE.Mesh(
    new THREE.BoxGeometry(LAB.TABLE_WIDTH, LAB.TABLE_THICK, LAB.TABLE_DEPTH),
    materials.woodBench
  );
  tabletop.position.set(LAB.TABLE_CENTER_X, -LAB.TABLE_THICK / 2, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  group.add(tabletop);

  // Chamfered front edge trim molding
  const edgeTrim = new THREE.Mesh(
    new THREE.BoxGeometry(LAB.TABLE_WIDTH + 0.008, 0.018, 0.012),
    materials.woodApron
  );
  edgeTrim.position.set(LAB.TABLE_CENTER_X, -LAB.TABLE_THICK + 0.009, LAB.TABLE_DEPTH / 2 + 0.004);
  group.add(edgeTrim);

  // Sturdy wooden apron frame under tabletop
  const apronH = 0.085;
  const apronY = -LAB.TABLE_THICK - apronH / 2;
  const apronFront = new THREE.Mesh(new THREE.BoxGeometry(LAB.TABLE_WIDTH - 0.16, apronH, 0.035), materials.woodApron);
  apronFront.position.set(LAB.TABLE_CENTER_X, apronY, LAB.TABLE_DEPTH / 2 - 0.075);
  apronFront.castShadow = true;
  group.add(apronFront);

  const apronBack = apronFront.clone();
  apronBack.position.z = -LAB.TABLE_DEPTH / 2 + 0.075;
  group.add(apronBack);

  const apronSideGeo = new THREE.BoxGeometry(0.035, apronH, LAB.TABLE_DEPTH - 0.15);
  const apronLeft = new THREE.Mesh(apronSideGeo, materials.woodApron);
  apronLeft.position.set(LAB.TABLE_MIN_X + 0.09, apronY, 0);
  group.add(apronLeft);
  const apronRight = apronLeft.clone();
  apronRight.position.x = LAB.TABLE_MAX_X - 0.09;
  group.add(apronRight);

  // Four stout steel-tube laboratory legs grounded at FLOOR_Y
  const legH = Math.abs(LAB.FLOOR_Y) - LAB.TABLE_THICK;
  const legGeo = new THREE.BoxGeometry(0.068, legH, 0.068);
  const footGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.022, 16);
  const legPositions: [number, number][] = [
    [LAB.TABLE_MIN_X + 0.11, -LAB.TABLE_DEPTH / 2 + 0.1],
    [LAB.TABLE_MIN_X + 0.11, LAB.TABLE_DEPTH / 2 - 0.1],
    [LAB.TABLE_MAX_X - 0.11, -LAB.TABLE_DEPTH / 2 + 0.1],
    [LAB.TABLE_MAX_X - 0.11, LAB.TABLE_DEPTH / 2 - 0.1],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, materials.castIron);
    leg.position.set(lx, -LAB.TABLE_THICK - legH / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);

    const foot = new THREE.Mesh(footGeo, materials.rubberFoot);
    foot.position.set(lx, LAB.FLOOR_Y + 0.011, lz);
    group.add(foot);
  }

  // Subtle floor contact shadow beneath bench
  const tableShadow = createContactShadowDisc(LAB.TABLE_WIDTH + 0.65, LAB.TABLE_DEPTH + 0.75, materials, 0.55);
  tableShadow.position.set(LAB.TABLE_CENTER_X, LAB.FLOOR_Y + 0.004, 0);
  group.add(tableShadow);

  // Lower horizontal stretcher bar connecting front/back legs
  const stretcherBack = new THREE.Mesh(
    new THREE.BoxGeometry(LAB.TABLE_WIDTH - 0.22, 0.036, 0.036),
    materials.darkSteel
  );
  stretcherBack.position.set(LAB.TABLE_CENTER_X, LAB.FLOOR_Y + 0.22, -LAB.TABLE_DEPTH / 2 + 0.1);
  group.add(stretcherBack);

  // Recessed tabletop optical track strip guiding the tuning fork carriage
  const railBase = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.008, 0.24), materials.darkSteel);
  railBase.position.set(0.21, 0.004, 0);
  railBase.receiveShadow = true;
  group.add(railBase);

  for (const rz of [-0.095, 0.095]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.76, 12), materials.chrome);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0.21, 0.011, rz);
    group.add(bar);
  }

  // Wall-mounted vertical aluminum extrusion standards framing the full bench apparatus cleanly
  const wallStandardGeo = new THREE.BoxGeometry(0.044, 1.12, 0.032);
  for (const sx of [-0.82, 1.18]) {
    const std = new THREE.Mesh(wallStandardGeo, materials.darkSteel);
    std.position.set(sx, 0.42, LAB.WALL_Z + 0.02);
    std.castShadow = true;
    std.receiveShadow = true;
    group.add(std);

    // Wall anchor flange plates
    for (const fy of [-0.06, 0.92]) {
      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.048, 0.012), materials.castIron);
      flange.position.set(sx, fy, LAB.WALL_Z + 0.008);
      group.add(flange);
    }
  }

  // Sliding horizontal wall-mount height bar aligned behind the meter stick (keeps wave backdrop clean!)
  const wallCarriage = new THREE.Group();
  wallCarriage.position.set(0.18, LAB.THREAD_Y_TRANSVERSE - 0.085, LAB.WALL_Z + 0.042);

  const wallHeightBar = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.034, 0.028), materials.darkSteel);
  wallHeightBar.castShadow = true;
  wallCarriage.add(wallHeightBar);

  // Brass locking collars at both vertical wall standards
  for (const cx of [-1.0, 1.0]) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.062, 0.052), materials.brass);
    collar.position.set(cx, 0, -0.008);
    collar.castShadow = true;
    wallCarriage.add(collar);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 14), materials.castIron);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(cx, 0, 0.028);
    wallCarriage.add(knob);
  }

  // Wall-mount eye-bolt anchor bolted flush on the front face of the sliding wall height bar
  const wallMountAnchorEye = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0038, 10, 18), materials.brass);
  wallMountAnchorEye.position.set(-0.2, 0.0, 0.018);
  wallCarriage.add(wallMountAnchorEye);

  group.add(wallCarriage);

  // Framed university laboratory slate board displaying the Aim of the Experiment
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0.18, 0.99, LAB.WALL_Z + 0.022);
  const boardW = 1.62;
  const boardH = 0.405;
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), materials.aimBoard);
  boardFace.position.z = 0.016;
  boardGroup.add(boardFace);

  // Warm oak frame around the slate board
  const frameT = 0.026;
  const frameD = 0.032;
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(boardW + frameT * 2, frameT, frameD), materials.woodApron);
  topFrame.position.set(0, boardH / 2 + frameT / 2, 0.004);
  topFrame.castShadow = true;
  boardGroup.add(topFrame);
  const botFrame = topFrame.clone();
  botFrame.position.y = -boardH / 2 - frameT / 2;
  boardGroup.add(botFrame);

  const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(frameT, boardH, frameD), materials.woodApron);
  leftFrame.position.set(-boardW / 2 - frameT / 2, 0, 0.004);
  boardGroup.add(leftFrame);
  const rightFrame = leftFrame.clone();
  rightFrame.position.x = boardW / 2 + frameT / 2;
  boardGroup.add(rightFrame);

  // Chalk ledge accent under the framed board
  const chalkLedge = new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.72, 0.012, 0.044), materials.brass);
  chalkLedge.position.set(0, -boardH / 2 - frameT + 0.006, 0.022);
  boardGroup.add(chalkLedge);

  group.add(boardGroup);

  return { group, wallCarriage, wallHeightBar, wallMountAnchorEye };
}

export interface BatteryEliminatorRig {
  group: THREE.Group;
  toggleLever: THREE.Mesh;
  ledMesh: THREE.Mesh;
  voltageKnob: THREE.Group;
  posTerminalWorldOffset: THREE.Vector3;
  negTerminalWorldOffset: THREE.Vector3;
}

/**
 * Builds the metal DC Battery Eliminator power supply on the left side of the bench.
 */
export function buildBatteryEliminator(materials: LabMaterials): BatteryEliminatorRig {
  const group = new THREE.Group();
  group.position.set(LAB.BATTERY_X, 0, LAB.BATTERY_Z);

  const w = 0.36;
  const h = 0.21;
  const d = 0.25;
  const footH = 0.016;

  // Contact shadow disc
  const shadow = createContactShadowDisc(w + 0.14, d + 0.14, materials, 0.45);
  group.add(shadow);

  // 4 rubber feet sitting flush on y = 0.00
  const footGeo = new THREE.CylinderGeometry(0.018, 0.021, footH, 14);
  for (const fx of [-w / 2 + 0.04, w / 2 - 0.04]) {
    for (const fz of [-d / 2 + 0.04, d / 2 - 0.04]) {
      const foot = new THREE.Mesh(footGeo, materials.rubberFoot);
      foot.position.set(fx, footH / 2, fz);
      group.add(foot);
    }
  }

  // Primary metal enclosure
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials.powerBoxBody);
  body.position.set(0, footH + h / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Top vented steel lid overhang
  const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.012, 0.016, d + 0.01), materials.darkSteel);
  lid.position.set(0, footH + h + 0.006, 0);
  lid.castShadow = true;
  group.add(lid);

  // Recessed silkscreened front faceplate
  const faceW = w - 0.022;
  const faceH = h - 0.022;
  const faceplate = new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceH), materials.powerFaceplate);
  faceplate.position.set(0, footH + h / 2, d / 2 + 0.0018);
  group.add(faceplate);

  // Front bezel perimeter strips
  const bezelZ = d / 2 + 0.004;
  const topBezel = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, 0.01), materials.chrome);
  topBezel.position.set(0, footH + h - 0.005, bezelZ);
  group.add(topBezel);
  const botBezel = topBezel.clone();
  botBezel.position.y = footH + 0.005;
  group.add(botBezel);

  // Toggle power switch on left (matches faceplate x ~ 148/1024)
  const swX = -faceW / 2 + (148 / 1024) * faceW;
  const swY = footH + h / 2 - (38 / 512) * faceH;
  const swNut = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 6), materials.chrome);
  swNut.rotation.x = Math.PI / 2;
  swNut.position.set(swX, swY, d / 2 + 0.005);
  group.add(swNut);

  const toggleLever = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.005, 0.032, 10), materials.chrome);
  toggleLever.position.set(swX, swY, d / 2 + 0.018);
  toggleLever.rotation.x = Math.PI / 2 - 0.45;
  group.add(toggleLever);

  // Glowing red power indicator LED (faceplate x ~ 268/1024)
  const ledX = -faceW / 2 + (268 / 1024) * faceW;
  const ledY = footH + h / 2 - (10 / 512) * faceH;
  const ledBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.008, 16), materials.chrome);
  ledBezel.rotation.x = Math.PI / 2;
  ledBezel.position.set(ledX, ledY, d / 2 + 0.004);
  group.add(ledBezel);

  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 14, 14), materials.ledOn);
  ledMesh.position.set(ledX, ledY, d / 2 + 0.008);
  group.add(ledMesh);

  // Rotary voltage selector knob (faceplate cx=515, cy=290)
  const knobX = -faceW / 2 + (515 / 1024) * faceW;
  const knobY = footH + h / 2 - ((290 - 256) / 512) * faceH;
  const voltageKnob = new THREE.Group();
  voltageKnob.position.set(knobX, knobY, d / 2 + 0.004);

  const knobSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.014, 24), materials.blackPlastic);
  knobSkirt.rotation.x = Math.PI / 2;
  knobSkirt.position.z = 0.007;
  voltageKnob.add(knobSkirt);

  const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.018, 16), materials.darkSteel);
  knobCap.rotation.x = Math.PI / 2;
  knobCap.position.z = 0.018;
  voltageKnob.add(knobCap);

  const knobPointer = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.022, 0.006), materials.brass);
  knobPointer.position.set(0, 0.01, 0.028);
  voltageKnob.add(knobPointer);
  group.add(voltageKnob);

  // Red (+) and Black (–) binding terminals (faceplate x=775, 895; y=330)
  const posX = -faceW / 2 + (775 / 1024) * faceW;
  const negX = -faceW / 2 + (895 / 1024) * faceW;
  const termY = footH + h / 2 - ((330 - 256) / 512) * faceH;

  const makePost = (x: number, plasticMat: THREE.Material) => {
    const postGroup = new THREE.Group();
    postGroup.position.set(x, termY, d / 2 + 0.003);
    const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 16), plasticMat);
    washer.rotation.x = Math.PI / 2;
    washer.position.z = 0.003;
    postGroup.add(washer);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.022, 12), materials.brass);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.014;
    postGroup.add(shaft);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.016, 12), plasticMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.026;
    postGroup.add(cap);
    return postGroup;
  };
  group.add(makePost(posX, materials.redPlastic));
  group.add(makePost(negX, materials.blackPlastic));

  // Brass carry handle on top lid
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.075, footH + h + 0.014, 0),
    new THREE.Vector3(-0.068, footH + h + 0.056, 0),
    new THREE.Vector3(0.068, footH + h + 0.056, 0),
    new THREE.Vector3(0.075, footH + h + 0.014, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 20, 0.007, 10, false), materials.chrome);
  handle.castShadow = true;
  group.add(handle);

  // Subtle side vent louvres
  for (let i = 0; i < 5; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.01, 0.14), materials.rubberFoot);
    vent.position.set(w / 2 + 0.001, footH + 0.065 + i * 0.024, 0);
    group.add(vent);
  }

  return {
    group,
    toggleLever,
    ledMesh,
    voltageKnob,
    posTerminalWorldOffset: new THREE.Vector3(LAB.BATTERY_X + posX, termY, LAB.BATTERY_Z + d / 2 + 0.028),
    negTerminalWorldOffset: new THREE.Vector3(LAB.BATTERY_X + negX, termY, LAB.BATTERY_Z + d / 2 + 0.028),
  };
}

export interface TuningForkRig {
  carriage: THREE.Group;
  forkPivot: THREE.Group;
  telescopingPillar: THREE.Mesh;
  pillarCollar: THREE.Group;
  wallBraceArm: THREE.Mesh;
  wallTieThread: THREE.Line;
  frontProng: THREE.Mesh;
  backProng: THREE.Mesh;
  interrupterLeaf: THREE.Mesh;
  sparkPoints: THREE.Points;
  sparkLight: THREE.PointLight;
  posTermLocal: THREE.Vector3;
  negTermLocal: THREE.Vector3;
  hookLocalInPivot: THREE.Vector3;
}

/**
 * Builds the Electrically Maintained Tuning Fork mounted on a sliding cast-iron carriage
 * with telescoping vertical stand & wall-mount brace.
 *
 * Local invariant:
 * - In Transverse mode (modeBlend = 0), fork stands vertically upright, prongs point UP (+Y),
 *   spaced along Z so oscillation is perpendicular to the horizontal X-axis thread.
 * - In Longitudinal mode (modeBlend = 1), fork lowers and tilts 90° so prongs point +X
 *   along the thread.
 * - Driving prong tip hook ALWAYS resolves to carriage-local (0, threadY, 0)!
 */
export function buildTuningForkAssembly(materials: LabMaterials): TuningForkRig {
  const carriage = new THREE.Group();
  carriage.position.set(0.12, 0, 0);

  // Soft contact shadow directly under base
  const shadow = createContactShadowDisc(0.36, 0.32, materials, 0.48);
  carriage.add(shadow);

  // 4 rubber/brass leveling feet resting flush on tabletop y = 0.00
  const footGeo = new THREE.CylinderGeometry(0.016, 0.02, 0.014, 14);
  for (const fx of [-0.25, 0.09]) {
    for (const fz of [-0.085, 0.085]) {
      const foot = new THREE.Mesh(footGeo, materials.brass);
      foot.position.set(fx, 0.007, fz);
      carriage.add(foot);
    }
  }

  // Heavy beveled cast-iron carriage base spanning both upright and horizontal fork stem positions
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.044, 0.22), materials.castIron);
  basePlate.position.set(-0.08, 0.036, 0);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  carriage.add(basePlate);

  // Upper stepped plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.024, 0.15), materials.darkSteel);
  plinth.position.set(-0.08, 0.07, 0);
  plinth.castShadow = true;
  carriage.add(plinth);

  // Engraved brass nameplate displaying live tuning fork frequency f
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.04), materials.forkPlaque);
  plaque.position.set(-0.08, 0.036, 0.1112);
  carriage.add(plaque);

  // Left-side binding posts (connect red & black wires from Battery Eliminator)
  const posTermLocal = new THREE.Vector3(-0.265, 0.076, 0.046);
  const negTermLocal = new THREE.Vector3(-0.265, 0.076, -0.046);
  const addBindingPost = (pos: THREE.Vector3, plasticMat: THREE.Material) => {
    const post = new THREE.Group();
    post.position.copy(pos);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.02, 10), materials.brass);
    stem.position.y = 0.005;
    post.add(stem);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.01, 0.016, 12), plasticMat);
    cap.position.y = 0.02;
    post.add(cap);
    carriage.add(post);
  };
  addBindingPost(posTermLocal, materials.redPlastic);
  addBindingPost(negTermLocal, materials.blackPlastic);

  // Telescoping cast-iron vertical pillar (connects base to forkPivot stem)
  const telescopingPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 1, 18), materials.darkSteel);
  telescopingPillar.position.set(0, 0.2, 0);
  telescopingPillar.castShadow = true;
  carriage.add(telescopingPillar);

  // Machined brass locking collar & thumb screw on top of telescoping pillar
  const pillarCollar = new THREE.Group();
  pillarCollar.position.set(0, 0.26, 0);
  const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.042, 20), materials.brass);
  collarRing.castShadow = true;
  pillarCollar.add(collarRing);
  const lockScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.038, 10), materials.chrome);
  lockScrew.rotation.x = Math.PI / 2;
  lockScrew.position.set(0, 0, 0.035);
  pillarCollar.add(lockScrew);
  const lockKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14), materials.castIron);
  lockKnob.rotation.x = Math.PI / 2;
  lockKnob.position.set(0, 0, 0.056);
  pillarCollar.add(lockKnob);
  carriage.add(pillarCollar);

  // Rear horizontal wall-mount stabilizer brace arm connecting fork collar to wall track
  const wallBraceArm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0075, 0.0075, Math.abs(LAB.WALL_Z) - 0.04, 12),
    materials.darkSteel
  );
  wallBraceArm.rotation.x = Math.PI / 2;
  wallBraceArm.position.set(0, LAB.THREAD_Y_TRANSVERSE - 0.085, LAB.WALL_Z / 2);
  wallBraceArm.castShadow = true;
  carriage.add(wallBraceArm);

  // Fine wall-mount reference anchor thread tying the elevated collar to the wall track eyelet
  const tieGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, LAB.THREAD_Y_TRANSVERSE, 0),
    new THREE.Vector3(0, LAB.THREAD_Y_TRANSVERSE, LAB.WALL_Z + 0.07),
  ]);
  const tieMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.65 });
  const wallTieThread = new THREE.Line(tieGeo, tieMat);
  carriage.add(wallTieThread);

  // Fork Head Pivot:
  // Offset internally so the driving FRONT prong rests at local z = 0.00 (exact string line!)
  const forkPivot = new THREE.Group();
  carriage.add(forkPivot);

  const forkCenterZ = -0.032; // shifts U-fork slightly back so front prong sits at z = 0

  // Brass stem socket inside pivot hub
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.068, 16), materials.brushedSteel);
  stem.position.set(0, -0.024, forkCenterZ);
  stem.castShadow = true;
  forkPivot.add(stem);

  // Curved steel U-yoke joining the two prongs
  const yokeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.046, forkCenterZ + 0.032), // front prong root (z = 0)
    new THREE.Vector3(0, 0.006, forkCenterZ + 0.022),
    new THREE.Vector3(0, -0.002, forkCenterZ),
    new THREE.Vector3(0, 0.006, forkCenterZ - 0.022),
    new THREE.Vector3(0, 0.046, forkCenterZ - 0.032), // back prong root
  ]);
  const yoke = new THREE.Mesh(new THREE.TubeGeometry(yokeCurve, 22, 0.0115, 12, false), materials.brushedSteel);
  yoke.castShadow = true;
  forkPivot.add(yoke);

  // Two sleek steel prongs (vertical along +Y in Transverse, rotated +X in Longitudinal!)
  const prongLen = 0.2;
  const prongGeo = new THREE.BoxGeometry(0.019, prongLen, 0.0115);

  const frontProng = new THREE.Mesh(prongGeo, materials.brushedSteel);
  frontProng.position.set(0, 0.046 + prongLen / 2, 0); // z = 0!
  frontProng.castShadow = true;
  forkPivot.add(frontProng);

  const backProng = new THREE.Mesh(prongGeo, materials.brushedSteel);
  backProng.position.set(0, 0.046 + prongLen / 2, forkCenterZ - 0.032);
  backProng.castShadow = true;
  forkPivot.add(backProng);

  // Brass thread hook pin mounted cleanly on the front driving prong tip at local (0, 0.22, 0)
  const hookLocalInPivot = new THREE.Vector3(0, LAB.HOOK_ARM_LENGTH, 0);
  const hookEye = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0022, 10, 16), materials.brass);
  hookEye.position.copy(hookLocalInPivot);
  forkPivot.add(hookEye);

  // Central electromagnet coil mounted between the two prongs
  const coilGroup = new THREE.Group();
  coilGroup.position.set(0, 0.115, forkCenterZ);

  const coilCore = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.052, 14), materials.darkSteel);
  coilCore.rotation.x = Math.PI / 2;
  coilGroup.add(coilCore);

  const coilWinding = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.038, 22), materials.copperCoil);
  coilWinding.rotation.x = Math.PI / 2;
  coilWinding.castShadow = true;
  coilGroup.add(coilWinding);

  // Bobbin cheek flanges
  for (const bz of [-0.02, 0.02]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.0035, 22), materials.brass);
    flange.rotation.x = Math.PI / 2;
    flange.position.z = bz;
    coilGroup.add(flange);
  }
  forkPivot.add(coilGroup);

  // Interrupter contact screw bracket & vibrating leaf beside the front prong
  const interrupterBracket = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.064, 0.014), materials.brass);
  interrupterBracket.position.set(-0.026, 0.118, 0.02);
  forkPivot.add(interrupterBracket);

  const contactScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.044, 12), materials.brass);
  contactScrew.rotation.z = Math.PI / 2;
  contactScrew.position.set(-0.022, 0.145, 0.018);
  forkPivot.add(contactScrew);

  const screwHead = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 12), materials.brass);
  screwHead.rotation.z = Math.PI / 2;
  screwHead.position.set(-0.046, 0.145, 0.018);
  forkPivot.add(screwHead);

  const interrupterLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.038, 0.009), materials.copperWire);
  interrupterLeaf.position.set(-0.009, 0.132, 0.014);
  forkPivot.add(interrupterLeaf);

  // Spark particle emitter at the interrupter contact point
  const sparkCount = 12;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0x93c5fd,
    size: 0.018,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.position.set(-0.007, 0.145, 0.018);
  forkPivot.add(sparkPoints);

  const sparkLight = new THREE.PointLight(0x60a5fa, 0, 0.35, 2);
  sparkLight.position.set(-0.012, 0.145, 0.03);
  forkPivot.add(sparkLight);

  return {
    carriage,
    forkPivot,
    telescopingPillar,
    pillarCollar,
    wallBraceArm,
    wallTieThread,
    frontProng,
    backProng,
    interrupterLeaf,
    sparkPoints,
    sparkLight,
    posTermLocal,
    negTermLocal,
    hookLocalInPivot,
  };
}

export interface PulleyRig {
  group: THREE.Group;
  telescopingRod: THREE.Mesh;
  pulleyHead: THREE.Group;
  wheelMesh: THREE.Group;
}

/**
 * Builds the G-Clamp fastened to the right edge of the bench holding a
 * telescoping vertical steel rod and smoothly rotating grooved pulley wheel.
 */
export function buildPulleyAssembly(materials: LabMaterials): PulleyRig {
  const group = new THREE.Group();
  // Anchored right at the table right edge x = 1.05
  group.position.set(LAB.TABLE_MAX_X, 0, 0);

  // Cast-iron G-clamp gripping top and bottom of tabletop (thickness = 0.06)
  const clampTop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.022, 0.065), materials.castIron);
  clampTop.position.set(-0.025, 0.011, 0);
  clampTop.castShadow = true;
  group.add(clampTop);

  const clampSpine = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.16, 0.065), materials.castIron);
  clampSpine.position.set(0.022, -0.058, 0);
  clampSpine.castShadow = true;
  group.add(clampSpine);

  const clampBottom = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.024, 0.065), materials.castIron);
  clampBottom.position.set(-0.025, -0.128, 0);
  clampBottom.castShadow = true;
  group.add(clampBottom);

  // Threaded vertical tightening screw & tommy bar under clamp
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 12), materials.chrome);
  screw.position.set(-0.045, -0.11, 0);
  group.add(screw);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 16), materials.brass);
  pad.position.set(-0.045, -0.064, 0);
  group.add(pad);

  const tommyBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.09, 10), materials.chrome);
  tommyBar.rotation.z = Math.PI / 2;
  tommyBar.position.set(-0.045, -0.162, 0);
  group.add(tommyBar);

  // Boss socket holding vertical rod
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.048, 16), materials.brass);
  boss.position.set(0.026, 0.036, 0);
  group.add(boss);

  // Telescoping vertical steel rod extending up to pulley center
  const telescopingRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 1, 14), materials.chrome);
  telescopingRod.position.set(0.026, 0.25, 0);
  telescopingRod.castShadow = true;
  group.add(telescopingRod);

  // Pulley yoke & grooved wheel centered at world x = LAB.PULLEY_X (local x = 0.08)
  const pulleyHead = new THREE.Group();
  pulleyHead.position.set(LAB.PULLEY_X - LAB.TABLE_MAX_X, LAB.THREAD_Y_TRANSVERSE - LAB.PULLEY_RADIUS, 0);

  // Horizontal offset bracket connecting vertical rod (local 0.026) to wheel hub (local 0.08)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.04), materials.darkSteel);
  arm.position.set(-0.034, -0.042, 0);
  pulleyHead.add(arm);

  // Left & right fork yoke arms holding pulley axle
  for (const yz of [-0.019, 0.019]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.064, 0.007), materials.darkSteel);
    cheek.position.set(0, -0.022, yz);
    cheek.castShadow = true;
    pulleyHead.add(cheek);
  }

  // Axle pin
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.052, 12), materials.chrome);
  axle.rotation.x = Math.PI / 2;
  pulleyHead.add(axle);

  // Rotating grooved brass pulley wheel via LatheGeometry
  const wheelMesh = new THREE.Group();
  const rOut = LAB.PULLEY_RADIUS + 0.008;
  const rGroove = LAB.PULLEY_RADIUS;
  const lathePts = [
    new THREE.Vector2(0.009, -0.012),
    new THREE.Vector2(rOut, -0.012),
    new THREE.Vector2(rOut, -0.0065),
    new THREE.Vector2(rGroove, -0.002),
    new THREE.Vector2(rGroove, 0.002),
    new THREE.Vector2(rOut, 0.0065),
    new THREE.Vector2(rOut, 0.012),
    new THREE.Vector2(0.009, 0.012),
  ];
  const wheelGeo = new THREE.LatheGeometry(lathePts, 36);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelBody = new THREE.Mesh(wheelGeo, materials.brass);
  wheelBody.castShadow = true;
  wheelMesh.add(wheelBody);

  // Subtle spoke indicator holes / bolts so rotation reads immediately
  const spokeDotGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 10);
  spokeDotGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const dot = new THREE.Mesh(spokeDotGeo, materials.castIron);
    dot.position.set(Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0);
    wheelMesh.add(dot);
  }

  pulleyHead.add(wheelMesh);
  group.add(pulleyHead);

  return { group, telescopingRod, pulleyHead, wheelMesh };
}

export interface WeightHangerRig {
  group: THREE.Group;
  discContainer: THREE.Group;
  hookTopLocalY: number;
  setWeights: (discs: SlottedWeightDisc[]) => void;
  dispose: () => void;
}

/**
 * Builds a brass weight hanger suspended from the vertical thread drop,
 * dynamically stacking slotted beveled brass/steel/copper discs.
 */
export function buildWeightHanger(materials: LabMaterials): WeightHangerRig {
  const group = new THREE.Group();
  const dropX = LAB.PULLEY_X + LAB.PULLEY_RADIUS;
  group.position.set(dropX, -0.25, 0);

  // Top hook eyelet
  const hookTopLocalY = 0.145;
  const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0024, 10, 18), materials.brass);
  hookRing.position.y = hookTopLocalY - 0.01;
  group.add(hookRing);

  // Central vertical brass spindle rod
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.135, 12), materials.brass);
  rod.position.y = 0.068;
  group.add(rod);

  // Hanger permanent base disc (10 g)
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.012, 24), materials.brass);
  baseDisc.position.y = 0.006;
  baseDisc.castShadow = true;
  group.add(baseDisc);

  const discContainer = new THREE.Group();
  discContainer.position.y = 0.013;
  group.add(discContainer);

  // Build radial-slotted disc shape helper
  const discGeos = new Map<string, THREE.ExtrudeGeometry>();
  const getSlottedGeo = (radius: number, height: number): THREE.ExtrudeGeometry => {
    const key = `${radius}_${height}`;
    const existing = discGeos.get(key);
    if (existing) return existing;

    const slotHalf = 0.0055;
    const shape = new THREE.Shape();
    const startAngle = Math.asin(slotHalf / radius);
    shape.absarc(0, 0, radius, startAngle, Math.PI * 2 - startAngle, false);
    shape.lineTo(0, -slotHalf);
    shape.lineTo(0, slotHalf);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.0012,
      bevelSize: 0.001,
      bevelSegments: 2,
      curveSegments: 24,
    });
    geo.rotateX(-Math.PI / 2);
    discGeos.set(key, geo);
    return geo;
  };

  let lastSignature = '';

  const setWeights = (discs: SlottedWeightDisc[]) => {
    const sig = discs.map((d) => d.massGrams).join(',');
    if (sig === lastSignature) return;
    lastSignature = sig;

    while (discContainer.children.length > 0) {
      discContainer.remove(discContainer.children[0]);
    }

    let y = 0;
    discs.forEach((disc, idx) => {
      const mat =
        disc.color === 'brass'
          ? materials.brass
          : disc.color === 'steel'
          ? materials.brushedSteel
          : materials.copperWire;
      const mesh = new THREE.Mesh(getSlottedGeo(disc.radiusM, disc.heightM - 0.002), mat);
      mesh.position.y = y;
      // Rotate slot angle slightly so individual discs read distinctly
      mesh.rotation.y = (idx % 2 === 0 ? 0.35 : -0.35) + idx * 0.08;
      mesh.castShadow = true;
      discContainer.add(mesh);
      y += disc.heightM;
    });
  };

  return {
    group,
    discContainer,
    hookTopLocalY,
    setWeights,
    dispose: () => {
      discGeos.forEach((g) => g.dispose());
    },
  };
}

export interface CaliperPointer {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  label: THREE.Sprite;
  positionCm: number;
  nodeIndex: number;
  isDragging: boolean;
}

export interface MeterScaleRig {
  group: THREE.Group;
  barMesh: THREE.Mesh;
  supportArms: THREE.Mesh[];
  calipers: CaliperPointer[];
  loopBracketGroup: THREE.Group;
  loopBracketLine: THREE.Line;
  loopBracketLabel: THREE.Sprite;
}

/**
 * Builds the toggleable Floating 3D Meter Stick (0 cm – 150 cm) mounted on
 * wall-track sliding brass arms, complete with draggable/snappable node calipers
 * and a live Loop Length (L/p) dimension bracket.
 */
export function buildMeterScale(materials: LabMaterials): MeterScaleRig {
  const group = new THREE.Group();

  // Boxwood meter stick body (1.50 m inner markings + 0.04 m total end margin)
  const stickLen = 1.54;
  const stickH = 0.072;
  const stickD = 0.016;
  const barMesh = new THREE.Mesh(
    new THREE.BoxGeometry(stickLen, stickH, stickD),
    [
      materials.brass,
      materials.brass,
      materials.woodApron,
      materials.woodApron,
      materials.meterWood, // +Z front graduation face
      materials.woodApron,
    ]
  );
  barMesh.position.set(0.75, 0, 0); // local x=0 aligns with 0 cm!
  barMesh.castShadow = true;
  barMesh.receiveShadow = true;
  group.add(barMesh);

  // Brass end caps
  for (const ex of [-0.02, 1.52]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.016, stickH + 0.004, stickD + 0.004), materials.brass);
    cap.position.set(ex, 0, 0);
    group.add(cap);
  }

  // Two rear horizontal dark-steel support arms anchoring meter stick back to wall rail
  const armLen = Math.abs(LAB.WALL_Z - LAB.SCALE_Z) - 0.045;
  const supportArms: THREE.Mesh[] = [];
  for (const ax of [0.16, 1.34]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, armLen, 10), materials.darkSteel);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(ax, -0.005, -armLen / 2 - stickD / 2);
    group.add(arm);
    supportArms.push(arm);
  }

  // Pool of 11 draggable/snappable node caliper pointers (N0..N10)
  const calipers: CaliperPointer[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const pointerLineMat = new THREE.LineBasicMaterial({ color: 0xf87171 });

  for (let i = 0; i < 11; i++) {
    const cGroup = new THREE.Group();
    // Brass saddle riding over the meter stick
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.016, stickH + 0.014, stickD + 0.012), materials.caliperBrass);
    cGroup.add(saddle);

    // Fine vertical hairline needle rising up toward the vibrating string node
    const pGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, stickH / 2 + 0.006, 0.01),
      new THREE.Vector3(0, stickH / 2 + 0.068, Math.abs(LAB.SCALE_Z)),
    ]);
    const needle = new THREE.Line(pGeo, pointerLineMat);
    cGroup.add(needle);

    // Small brass triangle pointer notch at top of scale edge
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.016, 4), materials.nodeRed);
    tip.position.set(0, stickH / 2 + 0.002, stickD / 2 + 0.006);
    tip.rotation.z = Math.PI;
    cGroup.add(tip);

    // Generous invisible drag target for smooth pointer raycasting
    const hitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.08), hitMat);
    hitMesh.position.set(0, 0.01, 0.03);
    hitMesh.userData.caliperIndex = i;
    cGroup.add(hitMesh);

    const label = createLabelSprite(`N${i}`, {
      bg: 'rgba(15, 23, 42, 0.94)',
      fg: '#f8fafc',
      border: 'rgba(248, 113, 113, 0.85)',
      fontSize: 30,
      scaleY: 0.052,
    });
    label.position.set(0, -stickH / 2 - 0.036, 0.024);
    cGroup.add(label);

    cGroup.visible = false;
    group.add(cGroup);
    calipers.push({
      group: cGroup,
      hitMesh,
      label,
      positionCm: 0,
      nodeIndex: i,
      isDragging: false,
    });
  }

  // Loop length (L/p) dimension bracket between N0 and N1
  const loopBracketGroup = new THREE.Group();
  const bGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -0.05, 0.02),
    new THREE.Vector3(0, -0.095, 0.02),
    new THREE.Vector3(0.3, -0.095, 0.02),
    new THREE.Vector3(0.3, -0.05, 0.02),
  ]);
  const bMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
  const loopBracketLine = new THREE.Line(bGeo, bMat);
  loopBracketGroup.add(loopBracketLine);

  const loopBracketLabel = createLabelSprite('L/p = 33.7 cm', {
    bg: 'rgba(15, 23, 42, 0.94)',
    fg: '#fde68a',
    border: 'rgba(251, 191, 36, 0.9)',
    fontSize: 28,
    scaleY: 0.052,
  });
  loopBracketLabel.position.set(0.15, -0.125, 0.028);
  loopBracketGroup.add(loopBracketLabel);
  group.add(loopBracketGroup);

  return { group, barMesh, supportArms, calipers, loopBracketGroup, loopBracketLine, loopBracketLabel };
}
