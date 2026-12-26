import * as THREE from 'three';
import {
  createAimBoardTexture,
  createBraidedThreadTexture,
  createBrassPlaqueTexture,
  createBrushedMetalTexture,
  createCastIronBumpTexture,
  createContactShadowTexture,
  createLabFloorTexture,
  createLabWallTexture,
  createMeterStickTexture,
  createOakWoodTextures,
  createPowerSupplyFaceplateTexture,
} from './textures';

export interface LabMaterials {
  woodBench: THREE.MeshStandardMaterial;
  woodApron: THREE.MeshStandardMaterial;
  labWall: THREE.MeshStandardMaterial;
  labFloor: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copperWire: THREE.MeshStandardMaterial;
  copperCoil: THREE.MeshStandardMaterial;
  rubberFoot: THREE.MeshStandardMaterial;
  powerBoxBody: THREE.MeshStandardMaterial;
  powerFaceplate: THREE.MeshStandardMaterial;
  redPlastic: THREE.MeshStandardMaterial;
  blackPlastic: THREE.MeshStandardMaterial;
  redWire: THREE.MeshStandardMaterial;
  blackWire: THREE.MeshStandardMaterial;
  ledOff: THREE.MeshStandardMaterial;
  ledOn: THREE.MeshStandardMaterial;
  meterWood: THREE.MeshStandardMaterial;
  forkPlaque: THREE.MeshStandardMaterial;
  aimBoard: THREE.MeshStandardMaterial;
  wallTrackAlum: THREE.MeshStandardMaterial;
  threadMat: THREE.MeshStandardMaterial;
  threadGlowMat: THREE.MeshBasicMaterial;
  nodeRed: THREE.MeshStandardMaterial;
  antinodeCyan: THREE.MeshStandardMaterial;
  caliperBrass: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createLabMaterials(maxAnisotropy: number): LabMaterials {
  const oak = createOakWoodTextures(maxAnisotropy);
  const ironBump = createCastIronBumpTexture(maxAnisotropy);
  const brushed = createBrushedMetalTexture(maxAnisotropy);
  const wallTex = createLabWallTexture(maxAnisotropy);
  const floorTex = createLabFloorTexture(maxAnisotropy);
  const faceplateTex = createPowerSupplyFaceplateTexture(maxAnisotropy);
  const meterTex = createMeterStickTexture(maxAnisotropy);
  const plaqueTex = createBrassPlaqueTexture('f = 60 Hz', 'TUNING FORK', maxAnisotropy);
  const aimBoardTex = createAimBoardTexture(maxAnisotropy);
  const threadTex = createBraidedThreadTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();

  const textures: THREE.Texture[] = [
    oak.map,
    oak.bumpMap,
    oak.roughnessMap,
    ironBump,
    brushed,
    wallTex,
    floorTex,
    faceplateTex,
    meterTex,
    plaqueTex,
    aimBoardTex,
    threadTex,
    shadowTex,
  ];

  const woodBench = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: oak.map,
    bumpMap: oak.bumpMap,
    bumpScale: 0.004,
    roughnessMap: oak.roughnessMap,
    roughness: 0.72,
    metalness: 0.0,
  });

  const woodApron = new THREE.MeshStandardMaterial({
    color: 0x3b2819,
    roughness: 0.78,
    metalness: 0.0,
  });

  const labWall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallTex,
    roughness: 0.92,
    metalness: 0.0,
  });

  const labFloor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex,
    roughness: 0.85,
    metalness: 0.05,
  });

  const castIron = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    bumpMap: ironBump,
    bumpScale: 0.0045,
    roughness: 0.76,
    metalness: 0.55,
  });

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x3b4451,
    roughness: 0.42,
    metalness: 0.82,
  });

  const brushedSteel = new THREE.MeshPhysicalMaterial({
    color: 0x8e9aab,
    bumpMap: brushed,
    bumpScale: 0.0022,
    roughness: 0.3,
    metalness: 0.9,
    anisotropy: 0.65,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.98,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: 0xd4a648,
    roughness: 0.28,
    metalness: 0.88,
  });

  const copperWire = new THREE.MeshStandardMaterial({
    color: 0xb86535,
    roughness: 0.34,
    metalness: 0.86,
  });

  const copperCoil = new THREE.MeshStandardMaterial({
    color: 0xa44a22,
    bumpMap: brushed,
    bumpScale: 0.003,
    roughness: 0.38,
    metalness: 0.78,
  });

  const rubberFoot = new THREE.MeshStandardMaterial({
    color: 0x15181c,
    roughness: 0.92,
    metalness: 0.02,
  });

  const powerBoxBody = new THREE.MeshStandardMaterial({
    color: 0x323d4d,
    bumpMap: ironBump,
    bumpScale: 0.0016,
    roughness: 0.58,
    metalness: 0.45,
  });

  const powerFaceplate = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: faceplateTex,
    roughness: 0.46,
    metalness: 0.32,
  });

  const redPlastic = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.36,
    metalness: 0.05,
  });

  const blackPlastic = new THREE.MeshStandardMaterial({
    color: 0x181c22,
    roughness: 0.42,
    metalness: 0.05,
  });

  const redWire = new THREE.MeshStandardMaterial({
    color: 0xc92a2a,
    roughness: 0.48,
    metalness: 0.05,
  });

  const blackWire = new THREE.MeshStandardMaterial({
    color: 0x1f242c,
    roughness: 0.52,
    metalness: 0.05,
  });

  const ledOff = new THREE.MeshStandardMaterial({
    color: 0x451212,
    emissive: 0x000000,
    roughness: 0.25,
    metalness: 0.1,
  });

  const ledOn = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xff2222,
    emissiveIntensity: 2.4,
    roughness: 0.18,
    metalness: 0.0,
  });

  const meterWood = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: meterTex,
    roughness: 0.58,
    metalness: 0.02,
  });

  const forkPlaque = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: plaqueTex,
    roughness: 0.34,
    metalness: 0.65,
  });

  const aimBoard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: aimBoardTex,
    roughness: 0.86,
    metalness: 0.04,
  });

  const wallTrackAlum = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    bumpMap: brushed,
    bumpScale: 0.001,
    roughness: 0.36,
    metalness: 0.85,
  });

  const threadMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    map: threadTex,
    emissive: 0x6b4e16,
    emissiveIntensity: 0.25,
    roughness: 0.65,
    metalness: 0.0,
  });

  const threadGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfde68a,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const nodeRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.45,
    roughness: 0.22,
    metalness: 0.05,
  });

  const antinodeCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.9,
    roughness: 0.26,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });

  const caliperBrass = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.8,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const materials: THREE.Material[] = [
    woodBench,
    woodApron,
    labWall,
    labFloor,
    castIron,
    darkSteel,
    brushedSteel,
    chrome,
    brass,
    copperWire,
    copperCoil,
    rubberFoot,
    powerBoxBody,
    powerFaceplate,
    redPlastic,
    blackPlastic,
    redWire,
    blackWire,
    ledOff,
    ledOn,
    meterWood,
    forkPlaque,
    aimBoard,
    wallTrackAlum,
    threadMat,
    threadGlowMat,
    nodeRed,
    antinodeCyan,
    caliperBrass,
    contactShadow,
  ];

  return {
    woodBench,
    woodApron,
    labWall,
    labFloor,
    castIron,
    darkSteel,
    brushedSteel,
    chrome,
    brass,
    copperWire,
    copperCoil,
    rubberFoot,
    powerBoxBody,
    powerFaceplate,
    redPlastic,
    blackPlastic,
    redWire,
    blackWire,
    ledOff,
    ledOn,
    meterWood,
    forkPlaque,
    aimBoard,
    wallTrackAlum,
    threadMat,
    threadGlowMat,
    nodeRed,
    antinodeCyan,
    caliperBrass,
    contactShadow,
    dispose: () => {
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
