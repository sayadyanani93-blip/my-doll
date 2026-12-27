import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { Bone, Download, Images, Maximize2, PersonStanding, RefreshCw, Smile, SunMedium, ZoomIn, ZoomOut } from 'lucide-react';
import { OutfitState, START_OUTFIT } from '../data/dollCatalog';
import { DollBodyRig, buildDollBody } from '../three/dollBody';
import { Wardrobe3DResult, buildWardrobe3D } from '../three/wardrobe3d';
import { GlbDollRig, loadGlbBaseDoll, syncGlbOutfit } from '../three/gltfDollLoader';
import { RiggedDollBaseResult, buildRiggedDollBase, downloadDollBaseGlb } from '../three/dollGlbExporter';
import {
  createContactShadowTexture,
  createMarblePodiumTexture,
  createPolkaBoxTexture,
  createStudioBackdropTexture,
} from '../three/textures';

export interface DollStage3DHandle {
  capturePng: () => string | null;
}

export interface GlbLoadStatus {
  active: boolean;
  boneCount: number;
  missingBones: string[];
  equippedCount: number;
  error?: string;
}

interface DollStage3DProps {
  o: OutfitState;
  boxMode: boolean;
  glbAssets: Record<string, string>;
  onGlbStatus?: (status: GlbLoadStatus) => void;
  ref?: React.Ref<DollStage3DHandle>;
}

type CameraPreset =
  | 'ortho_front'
  | 'q3_front'
  | 'ortho_side'
  | 'q3_back'
  | 'ortho_back'
  | 'face';

const PERSPECTIVE_PRESETS: Record<'q3_front' | 'q3_back' | 'face', { pos: [number, number, number]; target: [number, number, number] }> = {
  q3_front: { pos: [2.35, 1.82, 5.25], target: [0, 1.56, 0] },
  q3_back: { pos: [-2.35, 1.82, -5.25], target: [0, 1.56, 0] },
  face: { pos: [0.16, 2.75, 1.65], target: [0, 2.72, 0] },
};

const ORTHO_PRESETS: Record<'ortho_front' | 'ortho_side' | 'ortho_back', { pos: [number, number, number]; target: [number, number, number] }> = {
  ortho_front: { pos: [0, 1.56, 6.0], target: [0, 1.56, 0] },
  ortho_side: { pos: [6.0, 1.56, 0], target: [0, 1.56, 0] },
  ortho_back: { pos: [0, 1.56, -6.0], target: [0, 1.56, 0] },
};

const BG_THEMES = [
  { sky: 0xf4f4f6, fog: 0xf4f4f6, podiumHex: '#f1eff3', rim: 0xffecd6, hemiSky: 0xffffff, hemiGround: 0xd9d4dc }, // 0 Studio (clean light model-sheet studio)
  { sky: 0xfbe5d4, fog: 0xfbe5d4, podiumHex: '#f5d99d', rim: 0xffe0a6, hemiSky: 0xfff8e6, hemiGround: 0xe3b1ce }, // 1 Palace
  { sky: 0xa6e0ff, fog: 0xbde8ff, podiumHex: '#f7d89d', rim: 0xfff0c4, hemiSky: 0xdff5ff, hemiGround: 0xeac088 }, // 2 Beach
  { sky: 0xd4f0ff, fog: 0xdbf4ff, podiumHex: '#a5db8f', rim: 0xffeec0, hemiSky: 0xe6f8ff, hemiGround: 0x76b064 }, // 3 Garden
  { sky: 0x1e1948, fog: 0x261f54, podiumHex: '#634d9e', rim: 0xc2b0ff, hemiSky: 0x8f7ee0, hemiGround: 0x261c4a }, // 4 Night
];

const ORTHO_FRUSTUM_HEIGHT = 4.45;

type PoseKey = 'idle' | 'wave' | 'fashion' | 'happy';

const POSE_OPTIONS: [PoseKey, string][] = [
  ['idle', 'Հանգիստ'],
  ['wave', 'Ողջույն'],
  ['fashion', 'Նորաձև'],
  ['happy', 'Ուրախ'],
];

type LightingPreset = 'studio' | 'sunset' | 'cool' | 'glamour';

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    label: string;
    keyColor: number;
    keyInt: number;
    keyPos: [number, number, number];
    fillColor: number;
    fillInt: number;
    rimColor: number;
    rimInt: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    envInt: number;
    exposure: number;
    podiumTint: number;
    fogColor: number;
    badgeClass: string;
  }
> = {
  studio: {
    label: 'Ստուդիա',
    keyColor: 0xfff5eb,
    keyInt: 2.35,
    keyPos: [3.2, 5.4, 4.2],
    fillColor: 0xe4eeff,
    fillInt: 0.62,
    rimColor: 0xffd7a8,
    rimInt: 1.45,
    hemiSky: 0xffffff,
    hemiGround: 0xd9d4dc,
    hemiInt: 0.72,
    envInt: 1.0,
    exposure: 1.08,
    podiumTint: 0xffffff,
    fogColor: 0xf4f4f6,
    badgeClass: 'bg-[#3c2147]/80 hover:bg-[#3c2147] text-white',
  },
  sunset: {
    label: 'Մայրամուտ',
    keyColor: 0xff9b52,
    keyInt: 3.15,
    keyPos: [5.0, 2.2, 3.0],
    fillColor: 0xb595ff,
    fillInt: 0.55,
    rimColor: 0xff5ea3,
    rimInt: 2.6,
    hemiSky: 0xffcfa6,
    hemiGround: 0x8f5b8a,
    hemiInt: 0.58,
    envInt: 0.62,
    exposure: 1.12,
    podiumTint: 0xffead6,
    fogColor: 0xf6cdb3,
    badgeClass: 'bg-[#d9693b] hover:bg-[#c5592d] text-white',
  },
  cool: {
    label: 'Սառը',
    keyColor: 0xd8eeff,
    keyInt: 2.75,
    keyPos: [2.6, 5.8, 4.4],
    fillColor: 0x7ac3ff,
    fillInt: 0.85,
    rimColor: 0x8e8cff,
    rimInt: 2.35,
    hemiSky: 0xd9f0ff,
    hemiGround: 0x6b84b8,
    hemiInt: 0.78,
    envInt: 0.78,
    exposure: 1.08,
    podiumTint: 0xe6f2ff,
    fogColor: 0xcce2f7,
    badgeClass: 'bg-[#2f7dc4] hover:bg-[#2469a8] text-white',
  },
  glamour: {
    label: 'Գլամուր',
    keyColor: 0xfff2e6,
    keyInt: 3.5,
    keyPos: [2.2, 5.2, 2.6],
    fillColor: 0xffa6d1,
    fillInt: 0.26,
    rimColor: 0xffc861,
    rimInt: 3.2,
    hemiSky: 0xd4b5ff,
    hemiGround: 0x2a1a40,
    hemiInt: 0.34,
    envInt: 0.42,
    exposure: 1.18,
    podiumTint: 0xf0dff2,
    fogColor: 0x351e4a,
    badgeClass: 'bg-[#b33c86] hover:bg-[#972e70] text-white',
  },
};

const LIGHTING_ORDER: LightingPreset[] = ['studio', 'sunset', 'cool', 'glamour'];

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

function updateOrthoCamera(cam: THREE.OrthographicCamera, width: number, height: number, zoom = 1) {
  const aspect = Math.max(0.2, width / Math.max(1, height));
  const halfH = ORTHO_FRUSTUM_HEIGHT / zoom / 2;
  cam.left = -halfH * aspect;
  cam.right = halfH * aspect;
  cam.top = halfH;
  cam.bottom = -halfH;
  cam.updateProjectionMatrix();
}

export function DollStage3D({ o, boxMode, glbAssets, onGlbStatus, ref }: DollStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('q3_front');
  const [baseBodyOnly, setBaseBodyOnly] = useState(true);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [turntable, setTurntable] = useState(false);
  const [pose, setPose] = useState<PoseKey>('idle');
  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [exporting, setExporting] = useState(false);
  const [exportingSheet, setExportingSheet] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const outfitRef = useRef<OutfitState>(o);
  const outfitSignatureRef = useRef<string>(
    JSON.stringify({ d: o.dress, t: o.top, b: o.bottom, s: o.shoe, c: o.coat, g: o.bag, a: o.acc })
  );
  const boxModeRef = useRef<boolean>(boxMode);
  const glbAssetsRef = useRef<Record<string, string>>(glbAssets);
  const baseBodyOnlyRef = useRef<boolean>(baseBodyOnly);
  const showSkeletonRef = useRef<boolean>(showSkeleton);
  const turntableRef = useRef<boolean>(turntable);
  const poseRef = useRef<PoseKey>(pose);
  const lightingRef = useRef<LightingPreset>(lighting);
  const blinkTriggerRef = useRef<number>(0);
  const presetRef = useRef<CameraPreset>(preset);
  const orthoZoomRef = useRef<number>(1);
  const onGlbStatusRef = useRef(onGlbStatus);
  onGlbStatusRef.current = onGlbStatus;

  const isOrtho = preset === 'ortho_front' || preset === 'ortho_side' || preset === 'ortho_back';

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    controls: OrbitControls;
    dollAnchor: THREE.Group;
    envGroup: THREE.Group;
    boxGroup: THREE.Group;
    podiumGroup: THREE.Group;
    podiumMat: THREE.MeshPhysicalMaterial;
    podiumTex: THREE.CanvasTexture | null;
    backdropTex: THREE.CanvasTexture | null;
    hemi: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    contactPlane: THREE.Mesh;
    bodyRig: DollBodyRig | null;
    wardrobeRig: Wardrobe3DResult | null;
    riggedBase: RiggedDollBaseResult | null;
    skeletonHelper: THREE.SkeletonHelper | null;
    glbRig: GlbDollRig | null;
    loadedGlbBaseUrl: string | null;
    envDisposables: { dispose: () => void }[];
    targetPos: THREE.Vector3 | null;
    targetLook: THREE.Vector3 | null;
    maxAniso: number;
    rebuildToken: number;
    rebuildDoll: () => void;
    rebuildEnvironment: () => void;
  } | null>(null);

  const _vecGoal = useRef(new THREE.Vector3());
  const _tmpColor = useRef(new THREE.Color());
  const _tmpVec = useRef(new THREE.Vector3());

  useImperativeHandle(ref, () => ({
    capturePng: () => {
      const s = sceneRefs.current;
      if (!s) return null;
      const cur = presetRef.current;
      const ortho = cur === 'ortho_front' || cur === 'ortho_side' || cur === 'ortho_back';
      if (!ortho) s.controls.update();
      s.renderer.render(s.scene, ortho ? s.orthoCam : s.perspCam);
      try {
        return s.renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    },
  }));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(BG_THEMES[0].fog, 9.5, 24);

    // Studio PBR environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const perspCam = new THREE.PerspectiveCamera(35, width / height, 0.1, 60);
    perspCam.position.set(...PERSPECTIVE_PRESETS.q3_front.pos);

    const orthoCam = new THREE.OrthographicCamera(-2, 2, 2, -2, 0.1, 40);
    updateOrthoCamera(orthoCam, width, height);
    orthoCam.position.set(...ORTHO_PRESETS.ortho_front.pos);
    orthoCam.lookAt(...ORTHO_PRESETS.ortho_front.target);

    const controls = new OrbitControls(perspCam, renderer.domElement);
    controls.target.set(...PERSPECTIVE_PRESETS.q3_front.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 1.15;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = Math.PI * 0.16;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    const onControlsStart = () => {
      if (sceneRefs.current) {
        sceneRefs.current.targetPos = null;
        sceneRefs.current.targetLook = null;
      }
      if (turntableRef.current) {
        turntableRef.current = false;
        setTurntable(false);
      }
    };
    controls.addEventListener('start', onControlsStart);

    // Editorial 3-Point Warm/Cool Studio Lighting Rig
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd9abc6, 0.72);
    hemi.position.set(0, 12, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.35);
    keyLight.position.set(3.2, 5.4, 4.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 4.2;
    keyLight.shadow.camera.bottom = -0.8;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffd7a8, 1.45);
    rimLight.position.set(-3.0, 4.2, -3.4);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xe4eeff, 0.58);
    fillLight.position.set(-3.8, 2.0, 3.0);
    scene.add(fillLight);

    let rectLight: THREE.RectAreaLight | null = null;
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      rectLight = new THREE.RectAreaLight(0xfff4f8, 1.8, 4.4, 4.4);
      rectLight.position.set(2.4, 2.9, 3.6);
      rectLight.lookAt(0, 1.7, 0);
      scene.add(rectLight);
    }

    // Stepped Luxury Marble Podium with Rose-Gold Trim Rings (top flush at y=0)
    const podiumGroup = new THREE.Group();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const initPodiumTex = createMarblePodiumTexture(BG_THEMES[0].podiumHex, maxAniso);
    const podiumMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: initPodiumTex,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.68,
      clearcoatRoughness: 0.18,
    });
    const podiumGeo = new THREE.CylinderGeometry(1.16, 1.24, 0.16, 56);
    const podiumMesh = new THREE.Mesh(podiumGeo, podiumMat);
    podiumMesh.position.y = -0.08;
    podiumMesh.receiveShadow = true;
    podiumGroup.add(podiumMesh);

    const baseStepGeo = new THREE.CylinderGeometry(1.32, 1.42, 0.10, 56);
    const roseGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6b49d,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.45,
    });
    const baseStep = new THREE.Mesh(baseStepGeo, roseGoldMat);
    baseStep.position.y = -0.21;
    baseStep.receiveShadow = true;
    podiumGroup.add(baseStep);

    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf2c95c,
      metalness: 0.92,
      roughness: 0.18,
    });
    const trimGeo = new THREE.TorusGeometry(1.17, 0.02, 12, 64);
    const trimMesh = new THREE.Mesh(trimGeo, goldMat);
    trimMesh.rotation.x = Math.PI / 2;
    trimMesh.position.y = -0.005;
    podiumGroup.add(trimMesh);

    const innerBezelGeo = new THREE.TorusGeometry(0.92, 0.008, 10, 64);
    const innerBezel = new THREE.Mesh(innerBezelGeo, goldMat);
    innerBezel.rotation.x = Math.PI / 2;
    innerBezel.position.y = 0.002;
    podiumGroup.add(innerBezel);

    scene.add(podiumGroup);

    // Soft contact shadow directly under doll feet
    const contactTex = createContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.004;
    scene.add(contactPlane);

    const envGroup = new THREE.Group();
    scene.add(envGroup);

    // 3D Collector Gift Box Group
    const boxGroup = new THREE.Group();
    boxGroup.visible = boxModeRef.current;
    const polkaTex = createPolkaBoxTexture();
    const boxMat = new THREE.MeshPhysicalMaterial({ map: polkaTex, roughness: 0.52, sheen: 0.35 });
    const boxBackMat = new THREE.MeshStandardMaterial({ color: 0xffeef6, roughness: 0.68 });
    const boxFrameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 3.65, 0.12), boxBackMat);
    backWall.position.set(0, 1.825, -0.78);
    backWall.receiveShadow = true;
    boxGroup.add(backWall);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.65, 1.38), boxMat);
      wall.position.set(side * 1.07, 1.825, -0.15);
      wall.castShadow = true;
      wall.receiveShadow = true;
      boxGroup.add(wall);
    }

    const boxBase = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.18, 1.48), boxMat);
    boxBase.position.set(0, -0.09, -0.12);
    boxBase.receiveShadow = true;
    boxGroup.add(boxBase);

    const boxTop = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.22, 1.48), boxMat);
    boxTop.position.set(0, 3.65, -0.12);
    boxTop.castShadow = true;
    boxGroup.add(boxTop);

    const frameBars: [number, number, number, number, number, number][] = [
      [0, 3.55, 0.54, 2.28, 0.12, 0.08],
      [0, 0.05, 0.54, 2.28, 0.12, 0.08],
      [-1.08, 1.8, 0.54, 0.12, 3.62, 0.08],
      [1.08, 1.8, 0.54, 0.12, 3.62, 0.08],
    ];
    for (const [x, y, z, w, h, d] of frameBars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxFrameMat);
      bar.position.set(x, y, z);
      boxGroup.add(bar);
    }

    const winGeo = new THREE.PlaneGeometry(2.04, 3.4);
    const winMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.12,
      roughness: 0.06,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const winMesh = new THREE.Mesh(winGeo, winMat);
    winMesh.position.set(0, 1.8, 0.56);
    winMesh.renderOrder = 10;
    boxGroup.add(winMesh);

    const bowMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0559b,
      roughness: 0.34,
      sheen: 0.85,
      sheenColor: new THREE.Color('#ffd6ea'),
    });
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 12, 22), bowMat);
      loop.position.set(side * 0.21, 3.84, 0.1);
      loop.scale.set(1.25, 0.72, 0.7);
      loop.rotation.z = side * -0.25;
      boxGroup.add(loop);
    }
    const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), bowMat);
    bowKnot.position.set(0, 3.82, 0.12);
    boxGroup.add(bowKnot);
    scene.add(boxGroup);

    const dollAnchor = new THREE.Group();
    scene.add(dollAnchor);

    const clearAllDollRigs = (state: NonNullable<typeof sceneRefs.current>) => {
      if (state.skeletonHelper) {
        state.scene.remove(state.skeletonHelper);
        state.skeletonHelper.dispose();
        state.skeletonHelper = null;
      }
      if (state.riggedBase) {
        state.dollAnchor.remove(state.riggedBase.root);
        state.riggedBase.dispose();
        state.riggedBase = null;
      }
      if (state.bodyRig) {
        state.dollAnchor.remove(state.bodyRig.root);
        state.bodyRig.dispose();
        state.bodyRig = null;
      }
      if (state.wardrobeRig) {
        state.wardrobeRig.floorGroup.removeFromParent();
        state.wardrobeRig.bodyGroup.removeFromParent();
        state.wardrobeRig.headGroup.removeFromParent();
        state.wardrobeRig.leftArmGroup.removeFromParent();
        state.wardrobeRig.rightArmGroup.removeFromParent();
        state.wardrobeRig.dispose();
        state.wardrobeRig = null;
      }
    };

    const clearGlb = (state: NonNullable<typeof sceneRefs.current>) => {
      if (state.skeletonHelper) {
        state.scene.remove(state.skeletonHelper);
        state.skeletonHelper.dispose();
        state.skeletonHelper = null;
      }
      if (state.glbRig) {
        state.dollAnchor.remove(state.glbRig.root);
        state.glbRig.dispose();
        state.glbRig = null;
        state.loadedGlbBaseUrl = null;
      }
    };

    const rebuildDoll = () => {
      const state = sceneRefs.current;
      if (!state) return;

      const token = ++state.rebuildToken;
      const baseGlbUrl = glbAssetsRef.current.doll_base;

      // Priority 1: Undressed Rigged Base Body Reference / Skeleton Inspection Mode
      if (baseBodyOnlyRef.current || showSkeletonRef.current) {
        if (!baseGlbUrl || baseBodyOnlyRef.current) {
          clearGlb(state);
          clearAllDollRigs(state);
          const rig = buildRiggedDollBase(outfitRef.current, state.maxAniso);
          state.riggedBase = rig;
          state.dollAnchor.add(rig.root);

          if (showSkeletonRef.current) {
            const helper = new THREE.SkeletonHelper(rig.bones.Root);
            state.scene.add(helper);
            state.skeletonHelper = helper;
          }

          onGlbStatusRef.current?.({
            active: false,
            boneCount: rig.boneCount,
            missingBones: [],
            equippedCount: 0,
          });
          return;
        }
      }

      // Priority 2: User-uploaded GLB base doll + modular clothing
      if (baseGlbUrl) {
        clearAllDollRigs(state);
        const ensureAndSync = async () => {
          try {
            if (!state.glbRig || state.loadedGlbBaseUrl !== baseGlbUrl) {
              clearGlb(state);
              const rig = await loadGlbBaseDoll(baseGlbUrl, state.maxAniso);
              if (state.rebuildToken !== token || !sceneRefs.current) {
                rig.dispose();
                return;
              }
              state.glbRig = rig;
              state.loadedGlbBaseUrl = baseGlbUrl;
              state.dollAnchor.add(rig.root);
            }
            const equipped = await syncGlbOutfit(
              state.glbRig,
              outfitRef.current,
              glbAssetsRef.current,
              state.maxAniso
            );
            if (state.rebuildToken !== token) return;
            if (showSkeletonRef.current && state.glbRig.bones.Root) {
              const helper = new THREE.SkeletonHelper(state.glbRig.bones.Root);
              state.scene.add(helper);
              state.skeletonHelper = helper;
            }
            onGlbStatusRef.current?.({
              active: true,
              boneCount: state.glbRig.boneCount,
              missingBones: state.glbRig.missingRecommendedBones,
              equippedCount: equipped.length,
            });
          } catch {
            if (state.rebuildToken !== token) return;
            clearGlb(state);
            onGlbStatusRef.current?.({
              active: false,
              boneCount: 0,
              missingBones: [],
              equippedCount: 0,
              error: 'doll_base.glb ֆայլը չհաջողվեց կարդալ։',
            });
            const bodyRig = buildDollBody(outfitRef.current, state.maxAniso);
            const wardrobeRig = buildWardrobe3D(outfitRef.current, state.maxAniso);
            bodyRig.root.add(wardrobeRig.floorGroup);
            bodyRig.upperBody.add(wardrobeRig.bodyGroup);
            bodyRig.headGroup.add(wardrobeRig.headGroup);
            wardrobeRig.leftArmGroup.position.set(-0.235, -2.21, 0.01);
            wardrobeRig.rightArmGroup.position.set(0.235, -2.21, 0.01);
            bodyRig.leftArmPivot.add(wardrobeRig.leftArmGroup);
            bodyRig.rightArmPivot.add(wardrobeRig.rightArmGroup);
            state.dollAnchor.add(bodyRig.root);
            state.bodyRig = bodyRig;
            state.wardrobeRig = wardrobeRig;
          }
        };
        void ensureAndSync();
        return;
      }

      // Priority 3: Built-in v2 Sculpted 3D Preview Doll + Couture Wardrobe
      clearGlb(state);
      clearAllDollRigs(state);
      const bodyRig = buildDollBody(outfitRef.current, state.maxAniso);
      const wardrobeRig = buildWardrobe3D(outfitRef.current, state.maxAniso);

      bodyRig.root.add(wardrobeRig.floorGroup);
      bodyRig.upperBody.add(wardrobeRig.bodyGroup);
      bodyRig.headGroup.add(wardrobeRig.headGroup);
      wardrobeRig.leftArmGroup.position.set(-0.235, -2.21, 0.01);
      wardrobeRig.rightArmGroup.position.set(0.235, -2.21, 0.01);
      bodyRig.leftArmPivot.add(wardrobeRig.leftArmGroup);
      bodyRig.rightArmPivot.add(wardrobeRig.rightArmGroup);

      state.dollAnchor.add(bodyRig.root);
      state.bodyRig = bodyRig;
      state.wardrobeRig = wardrobeRig;

      onGlbStatusRef.current?.({
        active: false,
        boneCount: 0,
        missingBones: [],
        equippedCount: 0,
      });
    };

    const rebuildEnvironment = () => {
      const state = sceneRefs.current;
      if (!state) return;
      for (const d of state.envDisposables) d.dispose();
      state.envDisposables = [];
      state.envGroup.clear();

      const look = outfitRef.current.look || START_OUTFIT.look;
      const bgIdx = look[5] || 0;
      const theme = BG_THEMES[bgIdx] ?? BG_THEMES[0];
      const lp = LIGHTING_PRESETS[lightingRef.current];

      // Photographic editorial cyclorama gradient backdrop (responds to lighting mood in Studio bg)
      state.backdropTex?.dispose();
      const newBackdrop = createStudioBackdropTexture(bgIdx, lightingRef.current);
      state.backdropTex = newBackdrop;
      state.scene.background = newBackdrop;

      if (state.scene.fog instanceof THREE.Fog) {
        state.scene.fog.color.setHex(bgIdx === 0 ? lp.fogColor : theme.fog);
      }

      // Marble podium texture update
      state.podiumTex?.dispose();
      const newPodTex = createMarblePodiumTexture(theme.podiumHex, state.maxAniso);
      state.podiumTex = newPodTex;
      state.podiumMat.map = newPodTex;
      state.podiumMat.color.setHex(lp.podiumTint);
      state.podiumMat.needsUpdate = true;

      // Apply active lighting mood immediately so clicks feel instant on every device
      state.hemi.color.setHex(bgIdx === 0 ? lp.hemiSky : theme.hemiSky);
      state.hemi.groundColor.setHex(bgIdx === 0 ? lp.hemiGround : theme.hemiGround);
      state.hemi.intensity = lp.hemiInt;
      state.keyLight.color.setHex(lp.keyColor);
      state.keyLight.intensity = lp.keyInt;
      state.keyLight.position.set(...lp.keyPos);
      state.fillLight.color.setHex(lp.fillColor);
      state.fillLight.intensity = lp.fillInt;
      state.rimLight.color.setHex(lp.rimColor);
      state.rimLight.intensity = lp.rimInt;
      state.scene.environmentIntensity = lp.envInt;
      state.renderer.toneMappingExposure = lp.exposure;

      state.podiumGroup.visible = !boxModeRef.current;
      state.boxGroup.visible = boxModeRef.current;

      const trackEnv = <T extends { dispose: () => void }>(item: T) => {
        state.envDisposables.push(item);
        return item;
      };

      if (boxModeRef.current) return;

      if (bgIdx === 1) {
        const colMat = trackEnv(new THREE.MeshPhysicalMaterial({ color: 0xfff5e4, roughness: 0.35, clearcoat: 0.3 }));
        const colGeo = trackEnv(new THREE.CylinderGeometry(0.16, 0.19, 4.6, 20));
        for (const x of [-2.4, -1.5, 1.5, 2.4]) {
          const col = new THREE.Mesh(colGeo, colMat);
          col.position.set(x, 2.1, -2.8);
          state.envGroup.add(col);
        }
        const archGeo = trackEnv(new THREE.TorusGeometry(1.5, 0.11, 12, 36, Math.PI));
        const arch = new THREE.Mesh(archGeo, colMat);
        arch.position.set(0, 3.2, -2.8);
        state.envGroup.add(arch);
      } else if (bgIdx === 2) {
        const seaGeo = trackEnv(new THREE.RingGeometry(1.5, 10, 48));
        const seaMat = trackEnv(new THREE.MeshStandardMaterial({ color: 0x4fc0d9, roughness: 0.25, metalness: 0.1 }));
        const sea = new THREE.Mesh(seaGeo, seaMat);
        sea.rotation.x = -Math.PI / 2;
        sea.position.y = -0.22;
        state.envGroup.add(sea);

        const sunGeo = trackEnv(new THREE.SphereGeometry(0.85, 24, 20));
        const sunMat = trackEnv(new THREE.MeshBasicMaterial({ color: 0xfff1a6 }));
        const sun = new THREE.Mesh(sunGeo, sunMat);
        sun.position.set(2.8, 3.4, -7.2);
        state.envGroup.add(sun);
      } else if (bgIdx === 3) {
        const hillMat = trackEnv(new THREE.MeshStandardMaterial({ color: 0x89ce6e, roughness: 0.9 }));
        const hillGeo = trackEnv(new THREE.SphereGeometry(2.6, 24, 16));
        for (const [x, z] of [[-2.6, -4.2], [2.8, -4.6]]) {
          const hill = new THREE.Mesh(hillGeo, hillMat);
          hill.scale.set(1.5, 0.45, 1);
          hill.position.set(x, -0.45, z);
          state.envGroup.add(hill);
        }
        const fGeo = trackEnv(new THREE.SphereGeometry(0.085, 10, 8));
        const colors = [0xff9fce, 0xffe27a, 0xffffff, 0xcab0f5];
        for (let i = 0; i < 16; i++) {
          const fMat = trackEnv(new THREE.MeshStandardMaterial({ color: colors[i % 4], roughness: 0.6 }));
          const fl = new THREE.Mesh(fGeo, fMat);
          const ang = (Math.PI * 2 * i) / 16;
          const r = 1.45 + (i % 3) * 0.28;
          fl.position.set(Math.cos(ang) * r, 0.04, Math.sin(ang) * r);
          state.envGroup.add(fl);
        }
      } else if (bgIdx === 4) {
        const moonGeo = trackEnv(new THREE.SphereGeometry(0.55, 24, 20));
        const moonMat = trackEnv(new THREE.MeshBasicMaterial({ color: 0xfff5c0 }));
        const moon = new THREE.Mesh(moonGeo, moonMat);
        moon.position.set(2.4, 3.6, -6.5);
        state.envGroup.add(moon);

        const starGeo = trackEnv(new THREE.OctahedronGeometry(0.05, 0));
        const starMat = trackEnv(new THREE.MeshBasicMaterial({ color: 0xfff2a8 }));
        const starCount = 42;
        const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < starCount; i++) {
          const a = i * 2.399;
          const rad = 3.2 + (i % 5) * 0.85;
          dummy.position.set(Math.cos(a) * rad, 0.8 + ((i * 0.73) % 3.8), -2.4 - (i % 4) * 1.1);
          dummy.scale.setScalar(0.6 + (i % 3) * 0.4);
          dummy.updateMatrix();
          stars.setMatrixAt(i, dummy.matrix);
        }
        stars.instanceMatrix.needsUpdate = true;
        stars.computeBoundingSphere();
        state.envGroup.add(stars);
      }
    };

    sceneRefs.current = {
      renderer,
      scene,
      perspCam,
      orthoCam,
      controls,
      dollAnchor,
      envGroup,
      boxGroup,
      podiumGroup,
      podiumMat,
      podiumTex: initPodiumTex,
      backdropTex: null,
      hemi,
      keyLight,
      fillLight,
      rimLight,
      contactPlane,
      bodyRig: null,
      wardrobeRig: null,
      riggedBase: null,
      skeletonHelper: null,
      glbRig: null,
      loadedGlbBaseUrl: null,
      envDisposables: [],
      targetPos: null,
      targetLook: null,
      maxAniso,
      rebuildToken: 0,
      rebuildDoll,
      rebuildEnvironment,
    };

    rebuildDoll();
    rebuildEnvironment();

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }

    const ro = new ResizeObserver(() => {
      if (!container || !sceneRefs.current) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      perspCam.aspect = w / h;
      perspCam.updateProjectionMatrix();
      updateOrthoCamera(orthoCam, w, h, orthoZoomRef.current);
      renderer.setSize(w, h, false);
    });
    ro.observe(container);
    renderer.setSize(width, height, false);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let nextBlinkAt = 2.8 + Math.random() * 2.2;
    let blinkStart = -10;
    let doubleBlinkPending = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      const s = sceneRefs.current;

      if (s) {
        const cur = presetRef.current;
        const ortho = cur === 'ortho_front' || cur === 'ortho_side' || cur === 'ortho_back';
        const curPose = ortho ? 'idle' : poseRef.current;

        // Smooth studio lighting mood transition (reusing scratch Color/Vector3)
        const lp = LIGHTING_PRESETS[lightingRef.current];
        const lRate = Math.min(1, dt * 8);
        s.keyLight.color.lerp(_tmpColor.current.setHex(lp.keyColor), lRate);
        s.keyLight.intensity = THREE.MathUtils.lerp(s.keyLight.intensity, lp.keyInt, lRate);
        s.keyLight.position.lerp(_tmpVec.current.set(...lp.keyPos), lRate);
        s.fillLight.color.lerp(_tmpColor.current.setHex(lp.fillColor), lRate);
        s.fillLight.intensity = THREE.MathUtils.lerp(s.fillLight.intensity, lp.fillInt, lRate);
        s.rimLight.color.lerp(_tmpColor.current.setHex(lp.rimColor), lRate);
        s.rimLight.intensity = THREE.MathUtils.lerp(s.rimLight.intensity, lp.rimInt, lRate);
        s.hemi.intensity = THREE.MathUtils.lerp(s.hemi.intensity, lp.hemiInt, lRate);
        s.scene.environmentIntensity = THREE.MathUtils.lerp(s.scene.environmentIntensity, lp.envInt, lRate);
        s.renderer.toneMappingExposure = THREE.MathUtils.lerp(
          s.renderer.toneMappingExposure,
          lp.exposure,
          lRate
        );

        // Automated natural eye blinking (+ manual B trigger)
        if (blinkTriggerRef.current > 0) {
          blinkTriggerRef.current = 0;
          blinkStart = elapsed;
        } else if (elapsed >= nextBlinkAt) {
          blinkStart = elapsed;
          if (doubleBlinkPending) {
            doubleBlinkPending = false;
            nextBlinkAt = elapsed + 3.4 + Math.random() * 2.4;
          } else if (Math.random() < 0.24) {
            doubleBlinkPending = true;
            nextBlinkAt = elapsed + 0.34;
          } else {
            nextBlinkAt = elapsed + 3.2 + Math.random() * 2.6;
          }
        }
        const blinkDur = 0.22;
        const bt = (elapsed - blinkStart) / blinkDur;
        const blinkVal =
          !ortho && bt >= 0 && bt <= 1 ? Math.sin(bt * Math.PI) : 0;

        // Smooth character pose & liveliness (frozen to exact neutral A-pose in orthographic views)
        const lerpPose = (curV: number, goal: number, rate = 6) =>
          THREE.MathUtils.lerp(curV, goal, Math.min(1, dt * rate));

        if (!ortho) {
          const breathe = Math.sin(elapsed * 1.9) * 0.011;
          const happyBounce = curPose === 'happy' ? Math.abs(Math.sin(elapsed * 4.4)) * 0.055 : 0;

          if (s.bodyRig) {
            const targetUpperY = curPose === 'happy' ? breathe + happyBounce : breathe;
            const targetUpperZ = curPose === 'fashion' ? 0.05 : 0;
            const targetUpperRotY =
              curPose === 'fashion'
                ? 0.2
                : curPose === 'wave'
                  ? -0.06
                  : Math.sin(elapsed * 0.6) * 0.02;
            const targetHeadY =
              curPose === 'fashion'
                ? -0.26 + Math.sin(elapsed * 0.7) * 0.03
                : curPose === 'wave'
                  ? 0.1 + Math.sin(elapsed * 1.5) * 0.05
                  : Math.sin(elapsed * 0.75) * 0.045;
            const targetHeadZ =
              curPose === 'wave'
                ? -0.08
                : curPose === 'happy'
                  ? Math.sin(elapsed * 2.2) * 0.075
                  : curPose === 'fashion'
                    ? -0.06
                    : Math.sin(elapsed * 0.55) * 0.02;
            const targetRArmZ =
              curPose === 'wave'
                ? -1.78 + Math.sin(elapsed * 6.0) * 0.2
                : curPose === 'happy'
                  ? -1.35 + Math.sin(elapsed * 4.4) * 0.12
                  : curPose === 'fashion'
                    ? -0.28
                    : -0.02 - Math.sin(elapsed * 1.4) * 0.015;
            const targetRArmX =
              curPose === 'wave'
                ? -0.22
                : curPose === 'fashion'
                  ? -0.18
                  : curPose === 'happy'
                    ? -0.1
                    : 0;
            const targetLArmZ =
              curPose === 'happy'
                ? 1.35 - Math.sin(elapsed * 4.4) * 0.12
                : curPose === 'fashion'
                  ? 0.36
                  : curPose === 'wave'
                    ? 0.06
                    : 0.02 + Math.sin(elapsed * 1.4) * 0.015;
            const targetLArmX =
              curPose === 'fashion'
                ? -0.22
                : curPose === 'happy'
                  ? -0.1
                  : 0;

            s.bodyRig.upperBody.position.y = lerpPose(s.bodyRig.upperBody.position.y, targetUpperY);
            s.bodyRig.upperBody.rotation.z = lerpPose(s.bodyRig.upperBody.rotation.z, targetUpperZ);
            s.bodyRig.upperBody.rotation.y = lerpPose(s.bodyRig.upperBody.rotation.y, targetUpperRotY);
            s.bodyRig.headGroup.rotation.y = lerpPose(s.bodyRig.headGroup.rotation.y, targetHeadY);
            s.bodyRig.headGroup.rotation.z = lerpPose(s.bodyRig.headGroup.rotation.z, targetHeadZ);
            s.bodyRig.rightArmPivot.rotation.z = lerpPose(s.bodyRig.rightArmPivot.rotation.z, targetRArmZ);
            s.bodyRig.rightArmPivot.rotation.x = lerpPose(s.bodyRig.rightArmPivot.rotation.x, targetRArmX);
            s.bodyRig.leftArmPivot.rotation.z = lerpPose(s.bodyRig.leftArmPivot.rotation.z, targetLArmZ);
            s.bodyRig.leftArmPivot.rotation.x = lerpPose(s.bodyRig.leftArmPivot.rotation.x, targetLArmX);

            // Natural eyelid blink animation
            s.bodyRig.upperLids.forEach((lid) => {
              lid.rotation.x = 0.2 + blinkVal * 0.74;
            });
            s.bodyRig.lashLines.forEach((lash) => {
              lash.position.y = -blinkVal * 0.032;
              lash.rotation.x = blinkVal * 0.58;
            });
          }

          // Full 32-bone skeletal poses in base-body mode
          if (s.riggedBase) {
            const b = s.riggedBase.bones;
            const rArmZ =
              curPose === 'wave'
                ? -2.02
                : curPose === 'happy'
                  ? -1.45 + Math.sin(elapsed * 4.4) * 0.12
                  : curPose === 'fashion'
                    ? -0.22
                    : 0;
            const rForeZ =
              curPose === 'wave'
                ? -0.45 + Math.sin(elapsed * 6.0) * 0.26
                : curPose === 'happy'
                  ? -0.55
                  : curPose === 'fashion'
                    ? 0.25
                    : 0;
            const lArmZ =
              curPose === 'happy'
                ? 1.45 - Math.sin(elapsed * 4.4) * 0.12
                : curPose === 'fashion'
                  ? 0.36
                  : 0;
            const lForeZ = curPose === 'happy' ? 0.55 : curPose === 'fashion' ? -0.92 : 0;
            const spineZ = curPose === 'fashion' ? -0.055 : 0;
            const spineY =
              curPose === 'fashion'
                ? 0.22
                : curPose === 'wave'
                  ? -0.06
                  : Math.sin(elapsed * 0.8) * 0.025;
            const headY =
              curPose === 'fashion'
                ? -0.26
                : curPose === 'wave'
                  ? 0.09
                  : Math.sin(elapsed * 0.75) * 0.045;
            const headZ =
              curPose === 'wave'
                ? -0.08
                : curPose === 'happy'
                  ? Math.sin(elapsed * 2.2) * 0.075
                  : curPose === 'fashion'
                    ? -0.05
                    : Math.sin(elapsed * 0.55) * 0.02;

            if (b.UpperArm_R) b.UpperArm_R.rotation.z = lerpPose(b.UpperArm_R.rotation.z, rArmZ);
            if (b.ForeArm_R) b.ForeArm_R.rotation.z = lerpPose(b.ForeArm_R.rotation.z, rForeZ);
            if (b.UpperArm_L) b.UpperArm_L.rotation.z = lerpPose(b.UpperArm_L.rotation.z, lArmZ);
            if (b.ForeArm_L) b.ForeArm_L.rotation.z = lerpPose(b.ForeArm_L.rotation.z, lForeZ);
            if (b.Spine) {
              b.Spine.rotation.z = lerpPose(b.Spine.rotation.z, spineZ);
              b.Spine.rotation.y = lerpPose(b.Spine.rotation.y, spineY);
            }
            if (b.Head) {
              b.Head.rotation.y = lerpPose(b.Head.rotation.y, headY);
              b.Head.rotation.z = lerpPose(b.Head.rotation.z, headZ);
            }
            if (b.Hips) {
              b.Hips.position.y = lerpPose(b.Hips.position.y, 1.5 + happyBounce + breathe * 0.5);
            }
          }

          if (s.glbRig?.headBone) {
            s.glbRig.headBone.rotation.y = Math.sin(elapsed * 0.75) * 0.045;
          }
          if (s.wardrobeRig?.wingsGroup) {
            const flap = Math.sin(elapsed * 3.2) * 0.14;
            s.wardrobeRig.wingsGroup.children.forEach((child) => {
              const side = Number(child.userData.side || 1);
              child.rotation.y = side * (0.26 + flap);
            });
          }

          // 360° Turntable auto-orbit
          s.controls.autoRotate = turntableRef.current;
          s.controls.autoRotateSpeed = 2.6;

          if (s.targetPos && s.targetLook) {
            s.perspCam.position.x = THREE.MathUtils.damp(s.perspCam.position.x, s.targetPos.x, 6, dt);
            s.perspCam.position.y = THREE.MathUtils.damp(s.perspCam.position.y, s.targetPos.y, 6, dt);
            s.perspCam.position.z = THREE.MathUtils.damp(s.perspCam.position.z, s.targetPos.z, 6, dt);
            s.controls.target.x = THREE.MathUtils.damp(s.controls.target.x, s.targetLook.x, 6, dt);
            s.controls.target.y = THREE.MathUtils.damp(s.controls.target.y, s.targetLook.y, 6, dt);
            s.controls.target.z = THREE.MathUtils.damp(s.controls.target.z, s.targetLook.z, 6, dt);

            _vecGoal.current.copy(s.perspCam.position).sub(s.targetPos);
            if (_vecGoal.current.lengthSq() < 0.001) {
              s.targetPos = null;
              s.targetLook = null;
            }
          }
          s.controls.update();
        } else {
          // Reset skeletal & body poses to clean neutral A-pose in orthographic reference views
          s.controls.autoRotate = false;
          if (s.bodyRig) {
            s.bodyRig.upperBody.position.y = 0;
            s.bodyRig.upperBody.rotation.set(0, 0, 0);
            s.bodyRig.headGroup.rotation.set(0, 0, 0);
            s.bodyRig.leftArmPivot.rotation.set(0, 0, 0);
            s.bodyRig.rightArmPivot.rotation.set(0, 0, 0);
            s.bodyRig.upperLids.forEach((lid) => {
              lid.rotation.x = 0.2;
            });
            s.bodyRig.lashLines.forEach((lash) => {
              lash.position.y = 0;
              lash.rotation.x = 0;
            });
          }
          if (s.riggedBase) {
            const b = s.riggedBase.bones;
            if (b.UpperArm_R) b.UpperArm_R.rotation.set(0, 0, 0);
            if (b.ForeArm_R) b.ForeArm_R.rotation.set(0, 0, 0);
            if (b.UpperArm_L) b.UpperArm_L.rotation.set(0, 0, 0);
            if (b.ForeArm_L) b.ForeArm_L.rotation.set(0, 0, 0);
            if (b.Spine) b.Spine.rotation.set(0, 0, 0);
            if (b.Head) b.Head.rotation.set(0, 0, 0);
            if (b.Hips) b.Hips.position.y = 1.5;
          }
        }

        s.renderer.render(s.scene, ortho ? s.orthoCam : s.perspCam);
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();

      const s = sceneRefs.current;
      if (s) {
        clearAllDollRigs(s);
        clearGlb(s);
        s.podiumTex?.dispose();
        s.backdropTex?.dispose();
        for (const d of s.envDisposables) d.dispose();
      }
      envRT.dispose();
      podiumGeo.dispose();
      podiumMat.dispose();
      baseStepGeo.dispose();
      roseGoldMat.dispose();
      goldMat.dispose();
      trimGeo.dispose();
      innerBezelGeo.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      contactTex.dispose();
      polkaTex.dispose();
      boxMat.dispose();
      boxBackMat.dispose();
      boxFrameMat.dispose();
      winGeo.dispose();
      winMat.dispose();
      bowMat.dispose();
      if (rectLight) scene.remove(rectLight);
      renderer.dispose();
      renderer.domElement.remove();
      sceneRefs.current = null;
    };
  }, []);

  useEffect(() => {
    const nextSig = JSON.stringify({
      d: o.dress,
      t: o.top,
      b: o.bottom,
      s: o.shoe,
      c: o.coat,
      g: o.bag,
      a: o.acc,
    });
    // Automatically dress the character when user clicks any clothing item
    if (nextSig !== outfitSignatureRef.current) {
      outfitSignatureRef.current = nextSig;
      if (baseBodyOnlyRef.current) {
        baseBodyOnlyRef.current = false;
        setBaseBodyOnly(false);
      }
    }
    outfitRef.current = o;
    boxModeRef.current = boxMode;
    glbAssetsRef.current = glbAssets;
    baseBodyOnlyRef.current = baseBodyOnly;
    showSkeletonRef.current = showSkeleton;
    sceneRefs.current?.rebuildDoll();
    sceneRefs.current?.rebuildEnvironment();
  }, [o, boxMode, glbAssets, baseBodyOnly, showSkeleton]);

  useEffect(() => {
    turntableRef.current = turntable;
    poseRef.current = pose;
    lightingRef.current = lighting;
    sceneRefs.current?.rebuildEnvironment();
  }, [turntable, pose, lighting]);

  // Keyboard shortcuts inspired by open-source 3D character studios (1-6, Space, R, B)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === '1') jumpPreset('ortho_front');
      else if (key === '2') jumpPreset('q3_front');
      else if (key === '3') jumpPreset('ortho_side');
      else if (key === '4') jumpPreset('q3_back');
      else if (key === '5') jumpPreset('ortho_back');
      else if (key === '6') jumpPreset('face');
      else if (key === 'r') handleResetZoom();
      else if (key === 'b') blinkTriggerRef.current = 1;
      else if (key === '+' || key === '=') handleZoom(0.78);
      else if (key === '-' || key === '_') handleZoom(1.28);
      else if (e.code === 'Space') {
        e.preventDefault();
        setTurntable((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleZoom = (factor: number) => {
    const s = sceneRefs.current;
    if (!s) return;
    const cur = presetRef.current;
    const ortho = cur === 'ortho_front' || cur === 'ortho_side' || cur === 'ortho_back';

    if (ortho) {
      orthoZoomRef.current = THREE.MathUtils.clamp(orthoZoomRef.current / factor, 0.6, 2.4);
      const size = new THREE.Vector2();
      s.renderer.getSize(size);
      updateOrthoCamera(s.orthoCam, size.x, size.y, orthoZoomRef.current);
      return;
    }

    const baseTarget = (s.targetLook ?? s.controls.target).clone();
    const basePos = (s.targetPos ?? s.perspCam.position).clone();
    const offset = basePos.sub(baseTarget);
    const currentDist = Math.max(0.01, offset.length());
    const nextDist = THREE.MathUtils.clamp(currentDist * factor, 1.15, 11.5);
    offset.setLength(nextDist);
    s.targetLook = baseTarget;
    s.targetPos = baseTarget.clone().add(offset);
  };

  const handleResetZoom = () => {
    orthoZoomRef.current = 1;
    const s = sceneRefs.current;
    if (s) {
      const size = new THREE.Vector2();
      s.renderer.getSize(size);
      updateOrthoCamera(s.orthoCam, size.x, size.y, 1);
    }
    jumpPreset(presetRef.current);
  };

  const jumpPreset = (next: CameraPreset) => {
    setPreset(next);
    presetRef.current = next;
    const s = sceneRefs.current;
    if (!s) return;

    if (next === 'ortho_front' || next === 'ortho_side' || next === 'ortho_back') {
      setTurntable(false);
      turntableRef.current = false;
      orthoZoomRef.current = 1;
      const size = new THREE.Vector2();
      s.renderer.getSize(size);
      updateOrthoCamera(s.orthoCam, size.x, size.y, 1);
      const cfg = ORTHO_PRESETS[next];
      s.orthoCam.position.set(...cfg.pos);
      s.orthoCam.lookAt(...cfg.target);
      s.targetPos = null;
      s.targetLook = null;
    } else {
      const cfg = PERSPECTIVE_PRESETS[next];
      s.targetPos = new THREE.Vector3(...cfg.pos);
      s.targetLook = new THREE.Vector3(...cfg.target);
    }
  };

  const handleCycleLighting = () => {
    setLighting((cur) => LIGHTING_ORDER[(LIGHTING_ORDER.indexOf(cur) + 1) % LIGHTING_ORDER.length]);
  };

  const handleExportGlb = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      await downloadDollBaseGlb(outfitRef.current);
    } finally {
      setExporting(false);
    }
  };

  // Exports a crisp 4-panel turnaround model sheet PNG (FRONT, 3/4, SIDE, BACK)
  const handleExportSheet = () => {
    const s = sceneRefs.current;
    if (!s || exportingSheet) return;
    setExportingSheet(true);
    try {
      const panelW = 360;
      const panelH = 540;
      const sheet = document.createElement('canvas');
      sheet.width = panelW * 4;
      sheet.height = panelH + 64;
      const ctx = sheet.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#f6f5f8';
      ctx.fillRect(0, 0, sheet.width, sheet.height);

      ctx.fillStyle = '#28162f';
      ctx.font = '700 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('I AM A DOLL — 3D ԿԵՐՊԱՐԻ ՇՐՋԱՊՏՈՒՅՏ ԹԵՐԹԻԿ (5.25H)', sheet.width / 2, 34);

      const savedPos = s.perspCam.position.clone();
      const savedTarget = s.controls.target.clone();
      const savedOrthoPos = s.orthoCam.position.clone();
      const savedSize = new THREE.Vector2();
      s.renderer.getSize(savedSize);

      const views: { label: string; isOrtho: boolean; pos: [number, number, number]; target: [number, number, number] }[] = [
        { label: 'ԱՌՋԵՎ', isOrtho: true, pos: ORTHO_PRESETS.ortho_front.pos, target: ORTHO_PRESETS.ortho_front.target },
        { label: '3/4 ԱՌՋԵՎ', isOrtho: false, pos: PERSPECTIVE_PRESETS.q3_front.pos, target: PERSPECTIVE_PRESETS.q3_front.target },
        { label: 'ԿՈՂՔ', isOrtho: true, pos: ORTHO_PRESETS.ortho_side.pos, target: ORTHO_PRESETS.ortho_side.target },
        { label: 'ՀԵՏԵՎ', isOrtho: true, pos: ORTHO_PRESETS.ortho_back.pos, target: ORTHO_PRESETS.ortho_back.target },
      ];

      updateOrthoCamera(s.orthoCam, panelW, panelH);
      s.perspCam.aspect = panelW / panelH;
      s.perspCam.updateProjectionMatrix();
      s.renderer.setSize(panelW, panelH, false);

      views.forEach((v, idx) => {
        if (v.isOrtho) {
          s.orthoCam.position.set(...v.pos);
          s.orthoCam.lookAt(...v.target);
          s.renderer.render(s.scene, s.orthoCam);
        } else {
          s.perspCam.position.set(...v.pos);
          s.perspCam.lookAt(...v.target);
          s.renderer.render(s.scene, s.perspCam);
        }
        ctx.drawImage(s.renderer.domElement, idx * panelW, 50, panelW, panelH);
        ctx.strokeStyle = 'rgba(60, 33, 71, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(idx * panelW, 50, panelW, panelH);
        ctx.fillStyle = '#3c2147';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(v.label, idx * panelW + panelW / 2, panelH + 40);
      });

      // Restore viewport
      s.renderer.setSize(savedSize.x, savedSize.y, false);
      s.perspCam.aspect = savedSize.x / Math.max(1, savedSize.y);
      s.perspCam.updateProjectionMatrix();
      s.perspCam.position.copy(savedPos);
      s.controls.target.copy(savedTarget);
      s.orthoCam.position.copy(savedOrthoPos);
      updateOrthoCamera(s.orthoCam, savedSize.x, savedSize.y, orthoZoomRef.current);
      s.controls.update();

      const a = document.createElement('a');
      a.href = sheet.toDataURL('image/png');
      a.download = 'iamadoll-modelsheet.png';
      a.click();
    } finally {
      setExportingSheet(false);
    }
  };

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-[var(--ink-muted)] bg-[var(--surface-soft)] rounded-2xl">
        3D դիտումը հասանելի չէ այս դիտարկիչում։ Խնդրում ենք անցնել 2D ռեժիմին։
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden rounded-[28px] border border-[var(--border)] bg-[#f4f4f6]">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Orthographic 5.25 head-length subtle proportion guide matching reference sheet */}
      {isOrtho && (
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between py-[6%] px-3 opacity-55">
          {[5.25, 4.5, 4, 3, 2, 1, 0].map((mark) => (
            <div key={mark} className="w-full border-t border-dashed border-[#3c2147]/35 flex justify-end">
              <span className="text-[10px] font-bold text-[#3c2147]/80 bg-white/75 px-1 rounded-sm -mt-2">
                {mark}H
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Top Bar: Mode Badge + Studio Actions (left) & Rig/Export Tools (right) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 flex flex-wrap items-start justify-between gap-2 z-20">
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <div className="pointer-events-none px-2.5 py-1 rounded-full bg-[#3c2147]/75 text-white text-[11px] font-semibold">
            {baseBodyOnly || showSkeleton
              ? 'Բազային մոդել · 32 ոսկոր · 5.25H'
              : glbAssets.doll_base
                ? 'GLB 3D մոդել · 360°'
                : '3D կերպար · 360°'}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setTurntable((v) => !v)}
              title="360° պտույտ (Space)"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                turntable ? 'bg-[#e0559b] text-white' : 'bg-[#3c2147]/75 text-white/95 hover:bg-[#3c2147]/90'
              }`}
            >
              <RefreshCw className={`w-3 h-3 ${turntable ? 'animate-spin' : ''}`} />
              Պտույտ
            </button>
            <button
              type="button"
              onClick={handleCycleLighting}
              title="Փոխել լուսավորության մթնոլորտը"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors shadow-sm ${LIGHTING_PRESETS[lighting].badgeClass}`}
            >
              <SunMedium className="w-3.5 h-3.5 text-[#ffd27a]" />
              {LIGHTING_PRESETS[lighting].label}
            </button>
            <button
              type="button"
              onClick={handleExportSheet}
              disabled={exportingSheet}
              title="Ներբեռնել 4-տեսք մոդելային թերթիկ (PNG)"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3c2147]/75 hover:bg-[#d9a23c] hover:text-[#28162f] text-white/95 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-60"
            >
              <Images className="w-3.5 h-3.5" />
              {exportingSheet ? '...' : 'Թերթիկ'}
            </button>
          </div>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => setBaseBodyOnly((v) => !v)}
            title="Ցուցադրել բազային մարմինը (մոխրագույն հավաքածու)"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              baseBodyOnly ? 'bg-[#e0559b] text-white' : 'bg-[#3c2147]/75 text-white/95 hover:bg-[#3c2147]/90'
            }`}
          >
            <PersonStanding className="w-3.5 h-3.5" />
            Մարմին
          </button>
          <button
            type="button"
            onClick={() => setShowSkeleton((v) => !v)}
            title="Ցուցադրել ոսկորների կմախքը"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
              showSkeleton ? 'bg-[#e0559b] text-white' : 'bg-[#3c2147]/75 text-white/95 hover:bg-[#3c2147]/90'
            }`}
          >
            <Bone className="w-3.5 h-3.5" />
            Կմախք
          </button>
          <button
            type="button"
            onClick={() => void handleExportGlb()}
            disabled={exporting}
            title="Արտահանել իրական .GLB ֆայլ կմախքով"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3c2147]/85 hover:bg-[#e0559b] text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? '...' : 'GLB'}
          </button>
        </div>
      </div>

      {/* Right-Edge Zoom Controls */}
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 p-1 rounded-full bg-[#3c2147]/80 z-10">
        <button
          type="button"
          onClick={() => handleZoom(0.78)}
          aria-label="Մոտեցնել"
          title="Մոտեցնել (+)"
          className="w-8 h-8 flex items-center justify-center rounded-full text-white/95 hover:bg-[#e0559b] cursor-pointer transition-colors"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(1.28)}
          aria-label="Հեռացնել"
          title="Հեռացնել (-)"
          className="w-8 h-8 flex items-center justify-center rounded-full text-white/95 hover:bg-[#e0559b] cursor-pointer transition-colors"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <div className="w-5 h-px bg-white/25 my-0.5" />
        <button
          type="button"
          onClick={handleResetZoom}
          aria-label="Վերականգնել մասշտաբը"
          title="Վերականգնել չափսը (R)"
          className="w-8 h-8 flex items-center justify-center rounded-full text-white/95 hover:bg-[#e0559b] cursor-pointer transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom Pose Strip (Perspective Views) + 5-Angle Turnaround Camera Bar */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-10 max-w-[96%]">
        {!isOrtho && (
          <div className="flex items-center gap-0.5 p-0.5 rounded-full bg-[#28162f]/72 text-white shadow-sm">
            <span className="pl-2 pr-1 text-[10px] font-semibold text-white/70 inline-flex items-center gap-1">
              <Smile className="w-3 h-3" />
            </span>
            {POSE_OPTIONS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPose(key)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  pose === key ? 'bg-[#e0559b] text-white' : 'text-white/85 hover:bg-white/15'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-0.5 p-1 rounded-full bg-[#3c2147]/82 text-white shadow-md overflow-x-auto max-w-full">
          {([
            ['ortho_front', 'Առջև', true],
            ['q3_front', '3/4', false],
            ['ortho_side', 'Կողք', true],
            ['q3_back', '3/4 Հետև', false],
            ['ortho_back', 'Հետև', true],
            ['face', 'Դեմք', false],
          ] as [CameraPreset, string, boolean][]).map(([key, label, isOrthoBtn]) => (
            <button
              key={key}
              type="button"
              onClick={() => jumpPreset(key)}
              title={isOrthoBtn ? 'Օրթոգրաֆիկ տեսք' : 'Պերսպեկտիվ տեսք'}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                preset === key
                  ? isOrthoBtn
                    ? 'bg-[#d9a23c] text-[#28162f]'
                    : 'bg-[#e0559b] text-white'
                  : 'text-white/90 hover:bg-white/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
