import * as THREE from 'three';
import { OutfitState, PALETTE } from '../data/dollCatalog';
import { DOLL_ANCHORS, getArmCurve } from './dollBody';
import { FabricPattern, createFabricMaps } from './textures';

export interface Wardrobe3DResult {
  bodyGroup: THREE.Group; // moves gently with torso breathing
  headGroup: THREE.Group; // moves with head
  leftArmGroup: THREE.Group; // moves with left shoulder pivot
  rightArmGroup: THREE.Group; // moves with right shoulder pivot
  floorGroup: THREE.Group; // shoes anchored flush at y=0
  wingsGroup: THREE.Group | null;
  dispose: () => void;
}

interface ArmGroups {
  left: THREE.Group;
  right: THREE.Group;
}

function track<T extends { dispose: () => void }>(list: { dispose: () => void }[], item: T): T {
  list.push(item);
  return item;
}

function makeFabricMat(
  hex: string,
  pattern: FabricPattern,
  disposables: { dispose: () => void }[],
  maxAnisotropy = 4,
  opts?: {
    repeatX?: number;
    repeatY?: number;
    roughness?: number;
    metalness?: number;
    sheen?: number;
    clearcoat?: number;
    bumpScale?: number;
    transparent?: boolean;
    opacity?: number;
  }
) {
  const { map, bumpMap } = createFabricMaps(
    hex,
    pattern,
    maxAnisotropy,
    opts?.repeatX ?? 3,
    opts?.repeatY ?? 2
  );
  track(disposables, map);
  track(disposables, bumpMap);

  const isSequin = pattern === 'sequin';
  const isDenim = pattern === 'denim';
  const isKnit = pattern === 'knit';
  const isLace = pattern === 'lace';

  const mat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: opts?.bumpScale ?? (isSequin ? 0.028 : isKnit ? 0.022 : isLace ? 0.016 : 0.011),
    roughness: opts?.roughness ?? (isSequin ? 0.22 : isDenim ? 0.86 : isKnit ? 0.84 : isLace ? 0.56 : 0.38),
    metalness: opts?.metalness ?? (isSequin ? 0.65 : 0.03),
    sheen: opts?.sheen ?? (isDenim ? 0.14 : isSequin ? 0.25 : 0.92),
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(hex).offsetHSL(0, 0, 0.28),
    clearcoat: opts?.clearcoat ?? (isSequin ? 0.72 : 0.14),
    clearcoatRoughness: isSequin ? 0.15 : 0.42,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    side: THREE.DoubleSide,
  });
  return track(disposables, mat);
}

function makeMetalMat(
  hex: string,
  disposables: { dispose: () => void }[],
  roughness = 0.18,
  metalness = 0.94
) {
  return track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      metalness,
      roughness,
      clearcoat: 0.45,
      clearcoatRoughness: 0.15,
    })
  );
}

function makeGemMat(hex: string, disposables: { dispose: () => void }[]) {
  return track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      roughness: 0.06,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: new THREE.Color(hex),
      emissiveIntensity: 0.16,
    })
  );
}

function makePearlMat(hex: string, disposables: { dispose: () => void }[]) {
  return track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.85,
      iridescenceIOR: 1.38,
    })
  );
}

function makeSatinRibbonMat(hex: string, disposables: { dispose: () => void }[]) {
  return track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      roughness: 0.28,
      metalness: 0.04,
      sheen: 0.95,
      sheenRoughness: 0.3,
      sheenColor: new THREE.Color('#ffffff'),
      clearcoat: 0.16,
      side: THREE.DoubleSide,
    })
  );
}

function makeFlatMat(
  hex: string,
  roughness: number,
  disposables: { dispose: () => void }[],
  metalness = 0
) {
  return track(
    disposables,
    new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness, metalness })
  );
}

/**
 * Generates a realistic 3D pleated/draped elliptical skirt or ballgown layer
 * with sinusoidal cloth folds and undulating hem thickness catching studio highlights.
 */
function createPleatedSkirtGeometry(
  topY: number,
  bottomY: number,
  topRx: number,
  topRz: number,
  botRx: number,
  botRz: number,
  pleats = 14,
  pleatDepth = 0.058,
  flarePow = 0.72,
  radialSegs = 72,
  heightSegs = 20
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs; // 0=top (waist), 1=bottom (hem)
    const y = THREE.MathUtils.lerp(topY, bottomY, v);
    const flare = Math.pow(v, flarePow);
    const rxBase = THREE.MathUtils.lerp(topRx, botRx, flare);
    const rzBase = THREE.MathUtils.lerp(topRz, botRz, flare);
    const waveAmp = pleatDepth * (0.16 + 0.84 * Math.sin(v * Math.PI * 0.68));

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const theta = u * Math.PI * 2;
      const fold =
        Math.sin(theta * pleats) * waveAmp +
        Math.sin(theta * pleats * 2 + 0.75) * waveAmp * 0.22;
      const rx = rxBase + fold;
      const rz = rzBase + fold * 0.9;
      const hemWave = v > 0.68 ? Math.sin(theta * pleats) * 0.022 * ((v - 0.68) / 0.32) : 0;

      positions.push(Math.cos(theta) * rx, y + hemWave, Math.sin(theta) * rz);
      uvs.push(u, 1 - v);
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = (iy + 1) * (radialSegs + 1) + ix;
      const c = (iy + 1) * (radialSegs + 1) + (ix + 1);
      const d = iy * (radialSegs + 1) + (ix + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an undulating 3D hem ruffle band wrapping around a skirt's bottom edge
 * so hems read as real thick stitched couture cloth rather than a paper-thin edge.
 */
function addHemRuffle(
  group: THREE.Group,
  y: number,
  rx: number,
  rz: number,
  pleats: number,
  pleatDepth: number,
  hex: string,
  disposables: { dispose: () => void }[],
  tubeRadius = 0.014
) {
  const pts: THREE.Vector3[] = [];
  const segs = 64;
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const fold =
      Math.sin(theta * pleats) * pleatDepth * 0.85 +
      Math.sin(theta * pleats * 2 + 0.75) * pleatDepth * 0.18;
    const hemWave = Math.sin(theta * pleats) * 0.022;
    pts.push(
      new THREE.Vector3(
        Math.cos(theta) * (rx + fold),
        y + hemWave,
        Math.sin(theta) * (rz + fold * 0.9)
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = track(disposables, new THREE.TubeGeometry(curve, 96, tubeRadius, 8, true));
  const mat = makeSatinRibbonMat(hex, disposables);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/**
 * Generates a delicate layered tulle petticoat under ballgowns and flared dresses.
 */
function addTullePetticoat(
  group: THREE.Group,
  topY: number,
  botY: number,
  botRx: number,
  botRz: number,
  hex: string,
  disposables: { dispose: () => void }[]
) {
  const tulleMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex),
      roughness: 0.65,
      sheen: 0.8,
      sheenColor: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  for (let layer = 0; layer < 2; layer++) {
    const scale = 0.88 - layer * 0.1;
    const yOff = -0.025 + layer * 0.025;
    const geo = track(
      disposables,
      createPleatedSkirtGeometry(
        topY,
        botY + yOff,
        0.18,
        0.14,
        botRx * scale,
        botRz * scale,
        22 + layer * 4,
        0.045,
        0.66,
        56,
        12
      )
    );
    const mesh = new THREE.Mesh(geo, tulleMat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

/**
 * Generates a sculpted fitted bodice wrapping cleanly around the straight natural youth torso
 * (no exaggerated adult hourglass or bust).
 */
function createBodiceGeometry(bottomY = 1.66, topY = 2.20, clearance = 0.025): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.184 + clearance, bottomY),
    new THREE.Vector2(0.188 + clearance, bottomY + 0.14),
    new THREE.Vector2(0.198 + clearance, bottomY + 0.28),
    new THREE.Vector2(0.214 + clearance, 2.08),
    new THREE.Vector2(0.224 + clearance, topY),
  ];
  const geo = new THREE.LatheGeometry(pts, 44);
  geo.scale(1.03, 1.0, 0.74);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Adds a delicate couture satin piping + optional pearl row along the bodice neckline.
 */
function addNecklineTrim(
  group: THREE.Group,
  y: number,
  hex: string,
  disposables: { dispose: () => void }[],
  withPearls = false
) {
  const rx = 0.242;
  const rz = 0.18;
  const pts: THREE.Vector3[] = [];
  const segs = 36;
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const front = Math.sin(theta);
    const dip = front > 0.1 ? -0.025 * Math.pow(front, 2.2) : 0;
    pts.push(
      new THREE.Vector3(
        Math.cos(theta) * rx,
        y + dip,
        Math.sin(theta) * rz
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const piping = new THREE.Mesh(
    track(disposables, new THREE.TubeGeometry(curve, 48, 0.009, 8, true)),
    makeSatinRibbonMat(hex, disposables)
  );
  group.add(piping);

  if (withPearls) {
    const pMat = makePearlMat('#fffafd', disposables);
    const pGeo = track(disposables, new THREE.SphereGeometry(0.011, 10, 8));
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const theta = Math.PI * 0.1 + t * Math.PI * 0.8;
      const front = Math.sin(theta);
      const dip = -0.025 * Math.pow(front, 2.2);
      const pearl = new THREE.Mesh(pGeo, pMat);
      pearl.position.set(
        Math.cos(theta) * (rx + 0.002),
        y + dip + 0.008,
        Math.sin(theta) * (rz + 0.006)
      );
      group.add(pearl);
    }
  }
}

function addSleeves(
  armGroups: ArmGroups,
  style: number,
  mat: THREE.Material,
  disposables: { dispose: () => void }[],
  cuffHex?: string
) {
  if (!style) return;
  for (const side of [-1, 1] as const) {
    const target = side === 1 ? armGroups.left : armGroups.right;
    const fullCurve = getArmCurve(side);
    const endT = style === 1 ? 0.36 : 0.88;
    const samplePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) samplePts.push(fullCurve.getPointAt((k / 6) * endT));
    const curve = new THREE.CatmullRomCurve3(samplePts);
    const radius = style === 1 ? 0.076 : 0.064;
    const tube = track(
      disposables,
      new THREE.TubeGeometry(curve, style === 1 ? 12 : 24, radius, 16, false)
    );
    const sleeve = new THREE.Mesh(tube, mat);
    sleeve.castShadow = true;
    sleeve.receiveShadow = true;
    target.add(sleeve);

    const cap = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.088, 18, 14)),
      mat
    );
    cap.position.set(side * 0.235, 2.215, -0.01);
    cap.scale.set(0.95, 0.9, 0.92);
    cap.castShadow = true;
    target.add(cap);

    if (cuffHex) {
      const endPt = curve.getPointAt(1);
      const tan = curve.getTangentAt(1);
      const cuff = new THREE.Mesh(
        track(disposables, new THREE.TorusGeometry(radius + 0.002, 0.011, 8, 22)),
        makeSatinRibbonMat(cuffHex, disposables)
      );
      cuff.position.copy(endPt);
      cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan.normalize());
      target.add(cuff);
    }
  }
}

function addBelt(
  group: THREE.Group,
  hex: string,
  y: number,
  rx: number,
  rz: number,
  disposables: { dispose: () => void }[],
  withBuckle = false,
  withBackBow = false
) {
  const mat = makeSatinRibbonMat(hex, disposables);
  const belt = new THREE.Mesh(
    track(disposables, new THREE.TorusGeometry(1, 0.145, 14, 42)),
    mat
  );
  belt.position.set(0, y, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(rx, rz, 0.17);
  belt.castShadow = true;
  group.add(belt);

  if (withBuckle) {
    const buckle = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(0.036, 0.0085, 10, 22)),
      makeMetalMat(PALETTE.gold, disposables)
    );
    buckle.position.set(0, y, rz + 0.018);
    group.add(buckle);
  }

  // Sculpted couture satin bow with trailing ribbons at the back (looks gorgeous at 360°!)
  if (withBackBow) {
    const bow = new THREE.Group();
    bow.position.set(0, y, -(rz + 0.025));

    for (const side of [-1, 1] as const) {
      const loop = new THREE.Mesh(
        track(disposables, new THREE.TorusGeometry(0.068, 0.024, 10, 22)),
        mat
      );
      loop.position.set(side * 0.072, 0.012, -0.016);
      loop.scale.set(1.25, 0.68, 0.65);
      loop.rotation.y = side * -0.25;
      loop.rotation.z = side * -0.18;
      loop.castShadow = true;
      bow.add(loop);

      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.018, -0.01, -0.015),
        new THREE.Vector3(side * 0.062, -0.16, -0.065),
        new THREE.Vector3(side * 0.095, -0.34, -0.135),
      ]);
      const tailGeo = track(
        disposables,
        new THREE.TubeGeometry(tailCurve, 14, 0.022, 8, false)
      );
      tailGeo.scale(1.25, 1.0, 0.35);
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.castShadow = true;
      bow.add(tail);
    }

    const knot = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.036, 14, 12)),
      mat
    );
    knot.scale.set(1.1, 0.9, 0.8);
    knot.position.set(0, 0.006, -0.02);
    bow.add(knot);

    group.add(bow);
  }
}

function addSparkleGems(
  group: THREE.Group,
  hex: string,
  topY: number,
  botY: number,
  topRx: number,
  botRx: number,
  count: number,
  disposables: { dispose: () => void }[]
) {
  const mat = makeGemMat(hex, disposables);
  const geo = track(disposables, new THREE.OctahedronGeometry(0.019, 0));
  for (let i = 0; i < count; i++) {
    const v = 0.14 + ((i * 0.618) % 0.76);
    const theta = (i * 2.399) % (Math.PI * 2);
    const y = THREE.MathUtils.lerp(topY, botY, v);
    const rx = THREE.MathUtils.lerp(topRx, botRx, Math.pow(v, 0.72)) + 0.032;
    const rz = rx * 0.87;
    const gem = new THREE.Mesh(geo, mat);
    gem.position.set(Math.cos(theta) * rx, y, Math.sin(theta) * rz);
    gem.rotation.set(i, i * 0.5, 0);
    group.add(gem);
  }
}

function addDress(
  group: THREE.Group,
  armGroups: ArmGroups,
  index: number,
  disposables: { dispose: () => void }[],
  maxAnisotropy: number
) {
  const specs: {
    c: string;
    pat: FabricPattern;
    botY: number;
    botRx: number;
    botRz: number;
    sleeve: number;
    belt: string;
    trim?: string;
    pleats?: number;
    depth?: number;
    tiered?: [string, string, string];
    petticoat?: string;
    backBow?: boolean;
    pearls?: boolean;
    mermaid?: boolean;
    furTrim?: boolean;
    gems?: string;
  }[] = [
    { c: PALETTE.pink, pat: 'satin_dot', botY: 0.78, botRx: 0.58, botRz: 0.50, sleeve: 1, belt: PALETTE.white, trim: '#ffe6f2', pleats: 14, backBow: true, pearls: true }, // 0 Վարդագույն երազ
    { c: PALETTE.lilac, pat: 'stars', botY: 0.18, botRx: 0.82, botRz: 0.74, sleeve: 1, belt: PALETTE.gold, trim: '#f2e4ff', pleats: 18, depth: 0.078, petticoat: '#f7eeff', backBow: true, pearls: true }, // 1 Արքայադուստր
    { c: PALETTE.sun, pat: 'stripe', botY: 0.96, botRx: 0.48, botRz: 0.40, sleeve: 0, belt: PALETTE.white, trim: '#fff6cc', pleats: 12, backBow: true }, // 2 Ամառային
    { c: PALETTE.mint, pat: 'silk', botY: 0.62, botRx: 0.50, botRz: 0.44, sleeve: 2, belt: PALETTE.white, trim: '#e6fff7', pleats: 12, backBow: true }, // 3 Անանուխ
    { c: PALETTE.red, pat: 'silk', botY: 0.22, botRx: 0.46, botRz: 0.40, sleeve: 0, belt: PALETTE.gold, trim: '#ffd6d6', pleats: 10, pearls: true }, // 4 Երեկոյան
    { c: PALETTE.sky, pat: 'satin_dot', botY: 0.84, botRx: 0.56, botRz: 0.48, sleeve: 2, belt: PALETTE.white, trim: '#e6f5ff', pleats: 14, backBow: true }, // 5 Երկնագույն
    { c: PALETTE.white, pat: 'lace', botY: 0.12, botRx: 0.84, botRz: 0.76, sleeve: 1, belt: PALETTE.gold, trim: '#ffffff', tiered: ['#ffffff', '#f5effe', '#fffafc'], petticoat: '#ffffff', backBow: true, pearls: true, gems: '#e4d8ff' }, // 6 Հարսանեկան
    { c: '#f58cc2', pat: 'silk', botY: 0.16, botRx: 0.82, botRz: 0.74, sleeve: 0, belt: '#ffffff', trim: '#ffe6f2', tiered: ['#ff9fce', '#f58cc2', '#e768af'], petticoat: '#ffd9ec', backBow: true, pearls: true, gems: '#ffe9a8' }, // 7 Պարահանդեսի
    { c: '#ff9fce', pat: 'silk', botY: 0.72, botRx: 0.70, botRz: 0.62, sleeve: 1, belt: '#a98be0', trim: '#ffeef7', tiered: ['#ff9fce', '#ffd66b', '#86d8ef'], petticoat: '#fff3fa', backBow: true }, // 8 Ծնունդի
    { c: '#e6d4ff', pat: 'lace', botY: 1.15, botRx: 0.70, botRz: 0.62, sleeve: 0, belt: PALETTE.pink, trim: '#ffffff', tiered: ['#f3e9ff', '#e4d0ff', '#d2b6f6'], petticoat: '#fff5ff', backBow: true, pearls: true }, // 9 Բալետային
    { c: '#2cb3ab', pat: 'sequin', botY: 0.12, botRx: 0.66, botRz: 0.56, sleeve: 0, belt: '#b8fff6', trim: '#d4fffa', mermaid: true, gems: '#c8fff6', pearls: true }, // 10 Ջրահարս
    { c: PALETTE.red, pat: 'silk', botY: 0.72, botRx: 0.64, botRz: 0.56, sleeve: 2, belt: PALETTE.dark, trim: '#ffffff', furTrim: true }, // 11 Ամանորյա
    { c: '#e9b949', pat: 'sequin', botY: 0.20, botRx: 0.66, botRz: 0.58, sleeve: 0, belt: '#fff6c9', trim: '#fff4c2', gems: '#fff8d4', pearls: true }, // 12 Ոսկե փայլ
    { c: '#2c2f6f', pat: 'stars', botY: 0.14, botRx: 0.80, botRz: 0.70, sleeve: 2, belt: '#cfd9ff', trim: '#c7d2ff', pleats: 16, petticoat: '#3a3f8f', backBow: true, pearls: true, gems: PALETTE.sun }, // 13 Աստղալից գիշեր
  ];

  const sp = specs[index] ?? specs[0];
  const mainMat = makeFabricMat(sp.c, sp.pat, disposables, maxAnisotropy);

  // Sculpted fitted bodice aligned to natural youth torso
  const bodiceGeo = track(disposables, createBodiceGeometry(1.66, 2.19, 0.025));
  const bodice = new THREE.Mesh(bodiceGeo, mainMat);
  bodice.castShadow = true;
  bodice.receiveShadow = true;
  group.add(bodice);

  // Couture neckline satin piping + optional pearls
  if (!sp.furTrim) {
    addNecklineTrim(group, 2.192, sp.trim ?? sp.belt, disposables, !!sp.pearls);
  }

  // Sleeves with matching cuffs
  addSleeves(armGroups, sp.sleeve, mainMat, disposables, sp.trim ?? sp.belt);

  // Inner airy tulle petticoat under ballgowns
  if (sp.petticoat) {
    addTullePetticoat(group, 1.68, sp.botY + 0.02, sp.botRx, sp.botRz, sp.petticoat, disposables);
  }

  // Skirt
  if (sp.mermaid) {
    const pts = [
      new THREE.Vector2(0.215, 1.70),
      new THREE.Vector2(0.258, 1.48),
      new THREE.Vector2(0.23, 1.16),
      new THREE.Vector2(0.195, 0.84),
      new THREE.Vector2(0.23, 0.58),
      new THREE.Vector2(0.43, 0.34),
      new THREE.Vector2(0.69, 0.10),
    ];
    const mGeo = new THREE.LatheGeometry(pts, 52);
    mGeo.scale(1.04, 1.0, 0.82);
    mGeo.computeVertexNormals();
    track(disposables, mGeo);
    const skirt = new THREE.Mesh(mGeo, mainMat);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    group.add(skirt);

    addHemRuffle(group, 0.10, 0.72, 0.56, 18, 0.028, sp.trim ?? '#d4fffa', disposables, 0.015);
  } else if (sp.tiered) {
    const levels = 3;
    const totalH = 1.70 - sp.botY;
    for (let i = 0; i < levels; i++) {
      const tTop = i / levels;
      const tBot = (i + 1) / levels;
      const yTop = 1.70 - tTop * totalH + (i > 0 ? 0.06 : 0);
      const yBot = 1.70 - tBot * totalH;
      const rTop = THREE.MathUtils.lerp(0.215, sp.botRx * 0.66, tTop);
      const rBot = THREE.MathUtils.lerp(0.40, sp.botRx, tBot);
      const tierPleats = 18 + i * 2;
      const tierDepth = 0.056 + i * 0.012;
      const tierMat = makeFabricMat(sp.tiered[i], sp.pat, disposables, maxAnisotropy, {
        repeatX: 4,
        repeatY: 2,
      });
      const tierGeo = track(
        disposables,
        createPleatedSkirtGeometry(yTop, yBot, rTop, rTop * 0.79, rBot, rBot * 0.89, tierPleats, tierDepth, 0.74)
      );
      const tierMesh = new THREE.Mesh(tierGeo, tierMat);
      tierMesh.castShadow = true;
      tierMesh.receiveShadow = true;
      group.add(tierMesh);

      addHemRuffle(group, yBot, rBot, rBot * 0.89, tierPleats, tierDepth, sp.trim ?? sp.tiered[i], disposables, 0.012);
    }
  } else {
    const pleats = sp.pleats ?? 14;
    const depth = sp.depth ?? 0.058;
    const skirtGeo = track(
      disposables,
      createPleatedSkirtGeometry(1.70, sp.botY, 0.215, 0.165, sp.botRx, sp.botRz, pleats, depth, 0.74)
    );
    const skirt = new THREE.Mesh(skirtGeo, mainMat);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    group.add(skirt);

    if (!sp.furTrim) {
      addHemRuffle(group, sp.botY, sp.botRx, sp.botRz, pleats, depth, sp.trim ?? sp.c, disposables, 0.014);
    }
  }

  // Waist belt + optional back satin bow & ribbons
  addBelt(group, sp.belt, 1.70, 0.218, 0.168, disposables, index === 11, !!sp.backBow);

  // Christmas white faux-fur collar & hem trim
  if (sp.furTrim) {
    const furMat = makeFlatMat('#ffffff', 0.96, disposables);
    const hemTrim = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(sp.botRx, 0.056, 14, 48)),
      furMat
    );
    hemTrim.position.set(0, sp.botY, 0);
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.scale.set(1.0, sp.botRz / sp.botRx, 1.0);
    hemTrim.castShadow = true;
    group.add(hemTrim);

    const collar = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(0.172, 0.038, 12, 32)),
      furMat
    );
    collar.position.set(0, 2.21, 0.012);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.24, 0.88, 1.0);
    collar.castShadow = true;
    group.add(collar);
  }

  if (sp.gems) {
    addSparkleGems(group, sp.gems, 1.64, sp.botY + 0.18, 0.25, sp.botRx - 0.06, 22, disposables);
  }
}

function addTop(
  group: THREE.Group,
  armGroups: ArmGroups,
  index: number,
  disposables: { dispose: () => void }[],
  maxAnisotropy: number
) {
  const specs: { c: string; pat: FabricPattern; sleeve: number; trim: string }[] = [
    { c: PALETTE.white, pat: 'silk', sleeve: 1, trim: '#f2e8f5' }, // Սպիտակ շապիկ
    { c: PALETTE.sky, pat: 'stripe', sleeve: 1, trim: '#ffffff' }, // Գծավոր
    { c: PALETTE.lilac, pat: 'stars', sleeve: 2, trim: '#efe6ff' }, // Աստղիկ
    { c: PALETTE.red, pat: 'satin_dot', sleeve: 0, trim: '#ffe6e6' }, // Կետավոր
    { c: PALETTE.mint, pat: 'knit', sleeve: 2, trim: '#e0fbf2' }, // Սվիտեր
  ];
  const sp = specs[index] ?? specs[0];
  const mat = makeFabricMat(sp.c, sp.pat, disposables, maxAnisotropy);
  const bodiceGeo = track(disposables, createBodiceGeometry(1.58, 2.20, 0.028));
  const mesh = new THREE.Mesh(bodiceGeo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Crisp collar trim (chunky ribbed band on knit sweater)
  if (index === 4) {
    const collar = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(0.165, 0.028, 12, 32)),
      makeFabricMat(sp.trim, 'knit', disposables, maxAnisotropy, { repeatX: 4, repeatY: 1 })
    );
    collar.position.set(0, 2.21, 0.01);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1.22, 0.85, 1.0);
    group.add(collar);
  } else {
    addNecklineTrim(group, 2.20, sp.trim, disposables, index === 2);
  }

  addSleeves(armGroups, sp.sleeve, mat, disposables, sp.trim);
}

function addBottom(
  group: THREE.Group,
  index: number,
  disposables: { dispose: () => void }[],
  maxAnisotropy: number
) {
  if (index === 0 || index === 1) {
    // Pleated skirts with hem ruffle & back bow
    const isDark = index === 1;
    const hex = isDark ? PALETTE.dark : PALETTE.pink;
    const botY = isDark ? 0.86 : 1.08;
    const botRx = isDark ? 0.50 : 0.48;
    const botRz = isDark ? 0.42 : 0.40;
    const mat = makeFabricMat(
      hex,
      isDark ? 'satin_dot' : 'silk',
      disposables,
      maxAnisotropy
    );
    const geo = track(
      disposables,
      createPleatedSkirtGeometry(1.64, botY, 0.215, 0.165, botRx, botRz, 14, 0.05, 0.65)
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    addHemRuffle(group, botY, botRx, botRz, 14, 0.05, isDark ? '#694078' : '#ffe3f0', disposables, 0.012);
    addBelt(group, PALETTE.dark, 1.64, 0.22, 0.168, disposables, false, !isDark);
    return;
  }

  // Pants / Shorts
  const specs: { c: string; pat: FabricPattern; botY: number; flare: number; cuff?: string }[] = [
    { c: PALETTE.denim, pat: 'denim', botY: 0.22, flare: 0.088, cuff: '#6089cc' }, // 2 Ջինս
    { c: PALETTE.sun, pat: 'silk', botY: 1.24, flare: 0.132, cuff: '#fff2b8' }, // 3 Շորտ
    { c: PALETTE.lilac, pat: 'silk', botY: 0.18, flare: 0.155, cuff: '#e8dcff' }, // 4 Լայն տաբատ
  ];
  const sp = specs[index - 2] ?? specs[0];
  const mat = makeFabricMat(sp.c, sp.pat, disposables, maxAnisotropy, { repeatX: 2, repeatY: 3 });

  // Pelvis / hip band fitted to natural youth hips
  const hipPts = [
    new THREE.Vector2(0.0, 1.32),
    new THREE.Vector2(0.205, 1.39),
    new THREE.Vector2(0.242, 1.50),
    new THREE.Vector2(0.232, 1.60),
    new THREE.Vector2(0.214, 1.68),
  ];
  const hipGeo = new THREE.LatheGeometry(hipPts, 36);
  hipGeo.scale(1.03, 1.0, 0.74);
  track(disposables, hipGeo);
  const hipMesh = new THREE.Mesh(hipGeo, mat);
  hipMesh.castShadow = true;
  hipMesh.receiveShadow = true;
  group.add(hipMesh);

  // Two sculpted legs with crisp hem cuffs
  const cuffMat = makeFlatMat(sp.cuff ?? sp.c, sp.pat === 'denim' ? 0.85 : 0.4, disposables);
  for (const side of [-1, 1] as const) {
    const legGeo = new THREE.CylinderGeometry(0.136, sp.flare, 1.46 - sp.botY, 26, 10);
    track(disposables, legGeo);
    const legMesh = new THREE.Mesh(legGeo, mat);
    legMesh.position.set(side * DOLL_ANCHORS.legX, (1.46 + sp.botY) / 2, 0);
    legMesh.scale.set(0.98, 1.0, 1.06);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    group.add(legMesh);

    const cuff = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(sp.flare + 0.002, 0.012, 8, 22)),
      cuffMat
    );
    cuff.position.set(side * DOLL_ANCHORS.legX, sp.botY + 0.015, 0);
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(0.98, 1.06, 1.0);
    group.add(cuff);
  }

  addBelt(group, PALETTE.white, 1.66, 0.216, 0.165, disposables, index === 2);
}

function addShoes(
  floorGroup: THREE.Group,
  index: number,
  disposables: { dispose: () => void }[]
) {
  const specs: { c: string; kind: 'flat' | 'strap' | 'sneak' | 'boot' }[] = [
    { c: PALETTE.pink, kind: 'flat' },
    { c: PALETTE.red, kind: 'strap' },
    { c: PALETTE.sky, kind: 'sneak' },
    { c: PALETTE.dark, kind: 'boot' },
  ];
  const sp = specs[index] ?? specs[0];
  const shoeMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(sp.c),
      roughness: sp.kind === 'sneak' ? 0.56 : 0.22,
      metalness: sp.kind === 'boot' ? 0.18 : 0.06,
      clearcoat: sp.kind === 'sneak' ? 0.16 : 0.85,
      clearcoatRoughness: 0.14,
    })
  );
  const soleMat = makeFlatMat(sp.kind === 'sneak' ? '#ffffff' : '#261729', 0.72, disposables);
  const goldMat = makeMetalMat(PALETTE.gold, disposables);

  for (const side of [-1, 1] as const) {
    const shoe = new THREE.Group();
    shoe.position.set(side * DOLL_ANCHORS.legX, 0, 0.04);

    // Sculpted flat sole sitting flush at y=0
    const sole = new THREE.Mesh(
      track(disposables, new THREE.CapsuleGeometry(0.063, 0.138, 10, 18)),
      soleMat
    );
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(0.95, 1.0, 0.34);
    sole.position.set(0, 0.022, 0.044);
    sole.castShadow = true;
    sole.receiveShadow = true;
    shoe.add(sole);

    // Glossy shoe upper
    const upper = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.069, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      shoeMat
    );
    upper.scale.set(0.96, 0.94, 1.74);
    upper.position.set(0, 0.032, 0.048);
    upper.castShadow = true;
    shoe.add(upper);

    if (sp.kind === 'boot') {
      const shaft = new THREE.Mesh(
        track(disposables, new THREE.CylinderGeometry(0.088, 0.072, 0.44, 24)),
        shoeMat
      );
      shaft.position.set(0, 0.255, -0.02);
      shaft.scale.set(0.96, 1.0, 1.08);
      shaft.castShadow = true;
      shoe.add(shaft);

      // Gold ankle buckle band on boot
      const band = new THREE.Mesh(
        track(disposables, new THREE.TorusGeometry(0.075, 0.008, 8, 22)),
        goldMat
      );
      band.position.set(0, 0.145, -0.015);
      band.rotation.x = Math.PI / 2;
      shoe.add(band);

      const topCuff = new THREE.Mesh(
        track(disposables, new THREE.TorusGeometry(0.088, 0.01, 8, 24)),
        goldMat
      );
      topCuff.position.set(0, 0.465, -0.02);
      topCuff.rotation.x = Math.PI / 2;
      topCuff.scale.set(0.96, 1.08, 1.0);
      shoe.add(topCuff);
    } else if (sp.kind === 'strap') {
      const strap = new THREE.Mesh(
        track(disposables, new THREE.TorusGeometry(0.065, 0.011, 8, 22)),
        shoeMat
      );
      strap.position.set(0, 0.095, 0.015);
      strap.rotation.x = Math.PI / 2.2;
      shoe.add(strap);

      const pearl = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(0.015, 12, 10)),
        makePearlMat('#fffafd', disposables)
      );
      pearl.position.set(side * 0.056, 0.095, 0.025);
      shoe.add(pearl);
    } else if (sp.kind === 'flat') {
      const bowMat = makeSatinRibbonMat('#ffffff', disposables);
      for (const s of [-1, 1] as const) {
        const loop = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.018, 0.006, 8, 16)),
          bowMat
        );
        loop.position.set(s * 0.019, 0.088, 0.112);
        loop.scale.set(1.2, 0.7, 0.8);
        shoe.add(loop);
      }
      const knot = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(0.01, 10, 8)),
        goldMat
      );
      knot.position.set(0, 0.088, 0.115);
      shoe.add(knot);
    } else if (sp.kind === 'sneak') {
      const cuff = new THREE.Mesh(
        track(disposables, new THREE.CylinderGeometry(0.068, 0.068, 0.082, 20)),
        shoeMat
      );
      cuff.position.set(0, 0.095, -0.01);
      shoe.add(cuff);

      const lace = new THREE.Mesh(
        track(disposables, new THREE.BoxGeometry(0.055, 0.012, 0.068)),
        makeFlatMat('#ffffff', 0.6, disposables)
      );
      lace.position.set(0, 0.092, 0.062);
      lace.rotation.x = 0.25;
      shoe.add(lace);
    }

    floorGroup.add(shoe);
  }
}

function addBag(
  group: THREE.Group,
  index: number,
  disposables: { dispose: () => void }[]
) {
  // Aligned cleanly beneath wide A-pose left hand (0.652, 1.40, 0.034)
  const bagGrp = new THREE.Group();
  bagGrp.position.set(0.722, 1.25, 0.044);

  const colors = [PALETTE.red, PALETTE.lilac, PALETTE.sun];
  const color = colors[index] ?? PALETTE.red;
  const leatherMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(color),
      roughness: 0.30,
      metalness: 0.06,
      clearcoat: 0.58,
      clearcoatRoughness: 0.2,
    })
  );
  const goldMat = makeMetalMat(PALETTE.gold, disposables);

  // Curved leather handle + gold connector rings
  const handle = new THREE.Mesh(
    track(disposables, new THREE.TorusGeometry(0.112, 0.013, 10, 24, Math.PI)),
    leatherMat
  );
  handle.position.set(0, 0.118, 0);
  bagGrp.add(handle);

  for (const s of [-1, 1] as const) {
    const ring = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(0.018, 0.005, 8, 16)),
      goldMat
    );
    ring.position.set(s * 0.108, 0.115, 0);
    bagGrp.add(ring);
  }

  if (index === 0) {
    // 3D beveled Heart bag
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.11);
    shape.bezierCurveTo(-0.15, -0.02, -0.16, 0.13, -0.075, 0.13);
    shape.bezierCurveTo(-0.025, 0.13, 0, 0.08, 0, 0.06);
    shape.bezierCurveTo(0, 0.08, 0.025, 0.13, 0.075, 0.13);
    shape.bezierCurveTo(0.16, 0.13, 0.15, -0.02, 0, -0.11);
    const geo = track(
      disposables,
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.082,
        bevelEnabled: true,
        bevelSize: 0.018,
        bevelThickness: 0.018,
        bevelSegments: 4,
      })
    );
    geo.center();
    const mesh = new THREE.Mesh(geo, leatherMat);
    mesh.castShadow = true;
    bagGrp.add(mesh);
  } else if (index === 1) {
    const mesh = new THREE.Mesh(
      track(disposables, new THREE.BoxGeometry(0.24, 0.20, 0.11)),
      leatherMat
    );
    mesh.castShadow = true;
    bagGrp.add(mesh);
  } else {
    const mesh = new THREE.Mesh(
      track(disposables, new THREE.CylinderGeometry(0.125, 0.125, 0.095, 30)),
      leatherMat
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.castShadow = true;
    bagGrp.add(mesh);
  }

  // Gold clasp
  const clasp = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.023, 14, 12)),
    goldMat
  );
  clasp.position.set(0, 0.02, 0.068);
  bagGrp.add(clasp);

  group.add(bagGrp);
}

function addCoat(
  group: THREE.Group,
  armGroups: ArmGroups,
  index: number,
  disposables: { dispose: () => void }[],
  maxAnisotropy: number
) {
  const specs: { c: string; pat: FabricPattern; botY: number; trim: string }[] = [
    { c: PALETTE.denim, pat: 'denim', botY: 1.56, trim: '#6b94d4' }, // Ջինսե բաճկոն
    { c: PALETTE.pink, pat: 'silk', botY: 1.42, trim: '#ffe6f2' }, // Վարդագույն ժակետ
    { c: PALETTE.lilac, pat: 'silk', botY: 0.88, trim: '#efe6ff' }, // Երկար վերարկու
  ];
  const sp = specs[index] ?? specs[0];
  const mat = makeFabricMat(sp.c, sp.pat, disposables, maxAnisotropy);

  const openPts = [
    new THREE.Vector2(0.246, 2.20),
    new THREE.Vector2(0.264, 2.02),
    new THREE.Vector2(0.252, 1.72),
    new THREE.Vector2(0.325, sp.botY),
  ];
  const coatGeo = new THREE.LatheGeometry(openPts, 38, 0.36, Math.PI * 2 - 0.72);
  coatGeo.scale(1.04, 1.0, 0.79);
  coatGeo.rotateY(Math.PI / 2);
  coatGeo.computeVertexNormals();
  track(disposables, coatGeo);

  const coatMesh = new THREE.Mesh(coatGeo, mat);
  coatMesh.castShadow = true;
  coatMesh.receiveShadow = true;
  group.add(coatMesh);

  addSleeves(armGroups, 2, mat, disposables, sp.trim);

  const collar = new THREE.Mesh(
    track(disposables, new THREE.TorusGeometry(0.18, 0.022, 10, 30, Math.PI * 1.45)),
    makeFlatMat(sp.trim, 0.65, disposables)
  );
  collar.position.set(0, 2.22, -0.01);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  group.add(collar);

  const goldMat = makeMetalMat(PALETTE.gold, disposables);
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.017, 10, 8)),
      goldMat
    );
    btn.position.set(-0.095, 1.98 - i * 0.14, 0.21);
    group.add(btn);
  }
  const pocketMat = makeFlatMat(sp.trim, 0.6, disposables);
  for (const s of [-1, 1] as const) {
    const flap = new THREE.Mesh(
      track(disposables, new THREE.BoxGeometry(0.088, 0.028, 0.018)),
      pocketMat
    );
    flap.position.set(s * 0.165, 1.84, 0.195);
    flap.rotation.y = s * 0.42;
    group.add(flap);
  }
}

function addAccessories(
  bodyGroup: THREE.Group,
  headGroup: THREE.Group,
  armGroups: ArmGroups,
  indices: number[],
  disposables: { dispose: () => void }[]
): THREE.Group | null {
  let wingsGroup: THREE.Group | null = null;
  const goldMat = makeMetalMat(PALETTE.gold, disposables);
  const silverMat = makeMetalMat('#e6ecff', disposables, 0.14, 0.94);

  const addCrownBase = (
    color: string,
    mat: THREE.Material,
    gemHex: string,
    points: number
  ) => {
    const grp = new THREE.Group();
    grp.position.set(0, 0.345, 0.03);
    grp.rotation.x = -0.14;

    const band = new THREE.Mesh(
      track(disposables, new THREE.TorusGeometry(0.205, 0.017, 10, 32, Math.PI * 1.4)),
      mat
    );
    band.rotation.x = Math.PI / 2;
    band.rotation.z = Math.PI * 0.8;
    grp.add(band);

    const gemMat = makeGemMat(gemHex, disposables);
    const pearlMat = makePearlMat('#fffafd', disposables);
    for (let i = 0; i < points; i++) {
      const ang = -0.85 + (1.7 * i) / Math.max(1, points - 1);
      const isCenter = Math.abs(ang) < 0.2;
      const h = isCenter ? 0.135 : 0.085;
      const spire = new THREE.Mesh(
        track(disposables, new THREE.ConeGeometry(0.03, h, 4)),
        mat
      );
      spire.position.set(Math.sin(ang) * 0.20, h / 2, Math.cos(ang) * 0.20);
      grp.add(spire);

      const dot = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(isCenter ? 0.024 : 0.016, 12, 10)),
        color === PALETTE.pink ? pearlMat : gemMat
      );
      dot.position.set(Math.sin(ang) * 0.205, h + 0.008, Math.cos(ang) * 0.205);
      grp.add(dot);
    }
    headGroup.add(grp);
  };

  for (const idx of indices) {
    switch (idx) {
      case 0: {
        // Ժապավեն (Satin side bow)
        const bowMat = makeSatinRibbonMat(PALETTE.pink, disposables);
        const bow = new THREE.Group();
        bow.position.set(0.22, 0.22, 0.12);
        bow.rotation.set(-0.2, 0.45, -0.35);
        for (const s of [-1, 1]) {
          const loop = new THREE.Mesh(
            track(disposables, new THREE.TorusGeometry(0.056, 0.022, 10, 20)),
            bowMat
          );
          loop.position.set(s * 0.056, 0, 0);
          loop.scale.set(1.2, 0.72, 0.6);
          bow.add(loop);
        }
        const knot = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.03, 12, 10)),
          makeGemMat(PALETTE.red, disposables)
        );
        bow.add(knot);
        headGroup.add(bow);
        break;
      }
      case 1:
        addCrownBase(PALETTE.gold, goldMat, PALETTE.red, 5);
        break;
      case 2: {
        // Ծաղիկ (Daisy clip)
        const flower = new THREE.Group();
        flower.position.set(-0.23, 0.17, 0.15);
        flower.rotation.y = -0.5;
        const pMat = makeFlatMat('#ffffff', 0.48, disposables);
        for (let k = 0; k < 5; k++) {
          const a = (Math.PI * 2 * k) / 5;
          const petal = new THREE.Mesh(
            track(disposables, new THREE.SphereGeometry(0.034, 12, 10)),
            pMat
          );
          petal.position.set(Math.cos(a) * 0.044, Math.sin(a) * 0.044, 0);
          petal.scale.set(1, 1, 0.45);
          flower.add(petal);
        }
        const center = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.028, 12, 10)),
          makeFlatMat(PALETTE.sun, 0.52, disposables)
        );
        flower.add(center);
        headGroup.add(flower);
        break;
      }
      case 3: {
        // Ակնոց (Round sunglasses)
        const glassMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: '#2c1e38',
            transparent: true,
            opacity: 0.55,
            roughness: 0.05,
            clearcoat: 1.0,
          })
        );
        const frameMat = makeMetalMat(PALETTE.dark, disposables, 0.3, 0.65);
        const glasses = new THREE.Group();
        glasses.position.set(0, 0.0, 0.305);
        for (const side of [-1, 1]) {
          const rim = new THREE.Mesh(
            track(disposables, new THREE.TorusGeometry(0.088, 0.009, 10, 24)),
            frameMat
          );
          rim.position.set(side * 0.118, 0, 0);
          glasses.add(rim);

          const lens = new THREE.Mesh(
            track(disposables, new THREE.CircleGeometry(0.084, 22)),
            glassMat
          );
          lens.position.set(side * 0.118, 0, -0.002);
          glasses.add(lens);
        }
        const bridge = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.008, 0.008, 0.062, 8)),
          frameMat
        );
        bridge.rotation.z = Math.PI / 2;
        glasses.add(bridge);
        headGroup.add(glasses);
        break;
      }
      case 4: {
        // Վզնոց (Gold chain + crystal pendant)
        const chain = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.118, 0.009, 10, 32)),
          goldMat
        );
        chain.position.set(0, 2.27, 0.025);
        chain.rotation.x = Math.PI / 2 + 0.35;
        bodyGroup.add(chain);

        const pendant = new THREE.Mesh(
          track(disposables, new THREE.OctahedronGeometry(0.032, 0)),
          makeGemMat(PALETTE.sky, disposables)
        );
        pendant.position.set(0, 2.18, 0.16);
        bodyGroup.add(pendant);
        break;
      }
      case 5: {
        // Ականջօղեր (Pearl drop earrings)
        const pearlMat = makePearlMat(PALETTE.pink, disposables);
        for (const side of [-1, 1]) {
          const stud = new THREE.Mesh(
            track(disposables, new THREE.SphereGeometry(0.016, 10, 8)),
            goldMat
          );
          stud.position.set(side * 0.332, -0.072, -0.02);
          headGroup.add(stud);

          const drop = new THREE.Mesh(
            track(disposables, new THREE.SphereGeometry(0.026, 14, 12)),
            pearlMat
          );
          drop.position.set(side * 0.332, -0.115, -0.02);
          headGroup.add(drop);
        }
        break;
      }
      case 6: {
        // Ապարանջան (Bracelet — aligned to wide A-pose right wrist)
        const br = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.044, 0.011, 10, 22)),
          goldMat
        );
        br.position.set(-0.616, 1.49, 0.026);
        br.rotation.set(Math.PI / 2, 0, -0.42);
        armGroups.right.add(br);
        const gem = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.018, 10, 8)),
          makeGemMat(PALETTE.mint, disposables)
        );
        gem.position.set(-0.659, 1.475, 0.026);
        armGroups.right.add(gem);
        break;
      }
      case 7: {
        // Գլխարկ (Wide-brim sky sunhat)
        const hatMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(PALETTE.sky),
            roughness: 0.62,
            sheen: 0.58,
          })
        );
        const hat = new THREE.Group();
        hat.position.set(0, 0.30, -0.01);
        hat.rotation.x = -0.12;
        const brim = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.46, 0.48, 0.024, 40)),
          hatMat
        );
        brim.castShadow = true;
        hat.add(brim);
        const crown = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.22, 0.26, 0.19, 32)),
          hatMat
        );
        crown.position.y = 0.09;
        crown.castShadow = true;
        hat.add(crown);
        const ribbon = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.25, 0.018, 10, 32)),
          makeSatinRibbonMat('#ffffff', disposables)
        );
        ribbon.rotation.x = Math.PI / 2;
        ribbon.position.y = 0.025;
        hat.add(ribbon);
        headGroup.add(hat);
        break;
      }
      case 8: {
        // Թևեր (Iridescent fairy wings)
        wingsGroup = new THREE.Group();
        wingsGroup.position.set(0, 2.08, -0.18);
        const wingMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#c8eeff'),
            transparent: true,
            opacity: 0.68,
            roughness: 0.14,
            metalness: 0.12,
            iridescence: 1.0,
            iridescenceIOR: 1.38,
            clearcoat: 1.0,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        for (const side of [-1, 1] as const) {
          const wShape = new THREE.Shape();
          wShape.moveTo(0, 0);
          wShape.bezierCurveTo(side * 0.48, 0.46, side * 0.85, 0.28, side * 0.68, -0.18);
          wShape.bezierCurveTo(side * 0.52, -0.26, side * 0.24, -0.18, 0, -0.08);
          wShape.moveTo(0, -0.12);
          wShape.bezierCurveTo(side * 0.46, -0.22, side * 0.58, -0.62, side * 0.28, -0.68);
          wShape.bezierCurveTo(side * 0.12, -0.62, side * 0.04, -0.35, 0, -0.12);

          const wGeo = track(disposables, new THREE.ShapeGeometry(wShape, 24));
          const wing = new THREE.Mesh(wGeo, wingMat);
          wing.rotation.y = side * 0.28;
          wing.userData.side = side;
          wingsGroup.add(wing);
        }
        bodyGroup.add(wingsGroup);
        break;
      }
      case 9: {
        // Կախարդական փայտիկ (Magic star wand — aligned to wide A-pose right hand)
        const wand = new THREE.Group();
        wand.position.set(-0.692, 1.51, 0.064);
        wand.rotation.set(0.22, 0, 0.45);
        const stick = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.012, 0.014, 0.68, 12)),
          makeMetalMat(PALETTE.lilac, disposables, 0.3, 0.5)
        );
        stick.position.y = 0.2;
        wand.add(stick);

        const starShape = new THREE.Shape();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 0.125 : 0.054;
          const a = (Math.PI * k) / 5 - Math.PI / 2;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (k === 0) starShape.moveTo(x, y);
          else starShape.lineTo(x, y);
        }
        starShape.closePath();
        const starGeo = track(
          disposables,
          new THREE.ExtrudeGeometry(starShape, {
            depth: 0.026,
            bevelEnabled: true,
            bevelSize: 0.008,
            bevelThickness: 0.008,
            bevelSegments: 3,
          })
        );
        starGeo.center();
        const star = new THREE.Mesh(starGeo, makeGemMat(PALETTE.gold, disposables));
        star.position.y = 0.56;
        wand.add(star);
        armGroups.right.add(wand);
        break;
      }
      case 10: {
        // Շարֆ (Cozy knit red scarf)
        const scarfMat = makeFabricMat(PALETTE.red, 'knit', disposables, 4, {
          repeatX: 4,
          repeatY: 1,
        });
        const wrap = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.118, 0.045, 12, 32)),
          scarfMat
        );
        wrap.position.set(0, 2.27, 0.01);
        wrap.rotation.x = Math.PI / 2;
        bodyGroup.add(wrap);

        const tail = new THREE.Mesh(
          track(disposables, new THREE.BoxGeometry(0.088, 0.44, 0.026)),
          scarfMat
        );
        tail.position.set(0.075, 2.04, 0.185);
        tail.rotation.z = 0.12;
        tail.rotation.x = -0.15;
        bodyGroup.add(tail);
        break;
      }
      case 11:
        addBelt(bodyGroup, PALETTE.dark, 1.70, 0.224, 0.174, disposables, true, false);
        break;
      case 12: {
        // Ականջակալ (Pink/Lilac headphones)
        const band = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.355, 0.024, 12, 30, Math.PI)),
          makeMetalMat(PALETTE.pink, disposables, 0.32, 0.3)
        );
        band.position.set(0, 0.05, 0);
        headGroup.add(band);

        const cupMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(PALETTE.lilac),
            roughness: 0.28,
            clearcoat: 0.55,
          })
        );
        for (const side of [-1, 1]) {
          const cup = new THREE.Mesh(
            track(disposables, new THREE.CylinderGeometry(0.098, 0.098, 0.058, 24)),
            cupMat
          );
          cup.position.set(side * 0.35, -0.02, 0);
          cup.rotation.z = Math.PI / 2;
          headGroup.add(cup);
        }
        break;
      }
      case 13: {
        // Ժամացույց (Wristwatch — aligned to wide A-pose left wrist)
        const strap = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.044, 0.011, 10, 22)),
          makeFlatMat(PALETTE.dark, 0.5, disposables)
        );
        strap.position.set(0.616, 1.49, 0.026);
        strap.rotation.set(Math.PI / 2, 0, 0.42);
        armGroups.left.add(strap);
        const dial = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.026, 0.026, 0.014, 20)),
          goldMat
        );
        dial.position.set(0.659, 1.475, 0.029);
        dial.rotation.z = Math.PI / 2;
        armGroups.left.add(dial);
        break;
      }
      case 14:
        addCrownBase('#e8e8f4', silverMat, '#ffffff', 5);
        break;
      case 15:
        addCrownBase(PALETTE.pink, makeMetalMat(PALETTE.pink, disposables, 0.25, 0.5), '#ffffff', 3);
        break;
      case 16: {
        // Ծաղկեպսակ (Floral wreath)
        const wreath = new THREE.Group();
        wreath.position.set(0, 0.28, 0.02);
        wreath.rotation.x = -0.18;
        const vine = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.305, 0.018, 10, 34)),
          makeFlatMat('#61b87c', 0.72, disposables)
        );
        vine.rotation.x = Math.PI / 2;
        wreath.add(vine);
        const bloomColors = [PALETTE.pink, PALETTE.sun, '#ffffff', PALETTE.lilac, PALETTE.pink];
        for (let k = 0; k < 5; k++) {
          const ang = -0.85 + (1.7 * k) / 4;
          const bloom = new THREE.Mesh(
            track(disposables, new THREE.SphereGeometry(0.04, 12, 10)),
            makeFlatMat(bloomColors[k], 0.48, disposables)
          );
          bloom.position.set(Math.sin(ang) * 0.31, 0.01, Math.cos(ang) * 0.31);
          wreath.add(bloom);
        }
        headGroup.add(wreath);
        break;
      }
      case 17:
        addCrownBase('#cfd9ff', silverMat, PALETTE.sun, 5);
        break;
      case 18: {
        // Բերետ (Chic Parisian wool beret)
        const woolMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(PALETTE.red),
            roughness: 0.88,
            sheen: 0.85,
            sheenRoughness: 0.65,
            sheenColor: new THREE.Color('#ff9eb0'),
          })
        );
        const beret = new THREE.Group();
        beret.position.set(0.055, 0.305, -0.025);
        beret.rotation.set(-0.22, 0.12, -0.24);
        const dome = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.32, 32, 22)),
          woolMat
        );
        dome.scale.set(1.16, 0.42, 1.08);
        dome.castShadow = true;
        beret.add(dome);
        const band = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.245, 0.028, 10, 32)),
          makeFlatMat('#a82e44', 0.85, disposables)
        );
        band.rotation.x = Math.PI / 2;
        band.position.y = -0.04;
        beret.add(band);
        const stem = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.014, 0.018, 0.065, 10)),
          woolMat
        );
        stem.position.set(0.02, 0.145, 0);
        stem.rotation.z = -0.2;
        beret.add(stem);
        headGroup.add(beret);
        break;
      }
      case 19: {
        // Չոկեր (Black velvet choker with gold heart/gem charm)
        const velvetMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#271c2e'),
            roughness: 0.9,
            sheen: 0.72,
            sheenColor: new THREE.Color('#7a5b8f'),
          })
        );
        const choker = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.072, 0.013, 10, 28)),
          velvetMat
        );
        choker.position.set(0, 2.365, 0.0);
        choker.rotation.x = Math.PI / 2;
        bodyGroup.add(choker);
        const clasp = new THREE.Mesh(
          track(disposables, new THREE.OctahedronGeometry(0.024, 0)),
          goldMat
        );
        clasp.position.set(0, 2.352, 0.088);
        bodyGroup.add(clasp);
        break;
      }
      case 20: {
        // Մարգարտյա վզնոց (Classic pearl strand necklace)
        const pearlMat = makePearlMat('#fff9fc', disposables);
        const count = 15;
        for (let k = 0; k < count; k++) {
          const ang = -1.25 + (2.5 * k) / (count - 1);
          const pearl = new THREE.Mesh(
            track(disposables, new THREE.SphereGeometry(0.017, 12, 10)),
            pearlMat
          );
          pearl.position.set(
            Math.sin(ang) * 0.118,
            2.26 - Math.cos(ang) * 0.055,
            Math.cos(ang) * 0.118 + 0.018
          );
          bodyGroup.add(pearl);
        }
        break;
      }
      case 21: {
        // Հովանոց (Pastel frilled parasol umbrella held in left hand)
        const paraGrp = new THREE.Group();
        paraGrp.position.set(0.657, 1.36, 0.059);
        paraGrp.rotation.set(-0.08, 0, -0.14);
        const shaft = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.011, 0.011, 1.56, 10)),
          goldMat
        );
        shaft.position.y = 0.72;
        shaft.castShadow = true;
        paraGrp.add(shaft);
        const handle = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.044, 0.012, 8, 18, Math.PI)),
          goldMat
        );
        handle.rotation.z = Math.PI;
        handle.position.set(0.044, -0.055, 0);
        paraGrp.add(handle);
        const canopyMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#ffbdd9'),
            roughness: 0.42,
            sheen: 0.65,
            sheenColor: new THREE.Color('#fff5f9'),
            side: THREE.DoubleSide,
          })
        );
        const canopy = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.56, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.36)),
          canopyMat
        );
        canopy.scale.set(1, 0.56, 1);
        canopy.position.y = 1.24;
        canopy.castShadow = true;
        paraGrp.add(canopy);
        const finial = new THREE.Mesh(
          track(disposables, new THREE.ConeGeometry(0.022, 0.11, 10)),
          goldMat
        );
        finial.position.y = 1.59;
        paraGrp.add(finial);
        armGroups.left.add(paraGrp);
        break;
      }
      case 22: {
        // Կատվի ականջներ (Cute plush cat-ear headband)
        const earOuterMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#342340'),
            roughness: 0.72,
            sheen: 0.78,
            sheenColor: new THREE.Color('#8e70a3'),
          })
        );
        const earInnerMat = makeSatinRibbonMat(PALETTE.pink, disposables);
        const hb = new THREE.Group();
        hb.position.set(0, 0.06, 0.02);
        const arch = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.325, 0.018, 10, 32, Math.PI)),
          earOuterMat
        );
        hb.add(arch);
        for (const side of [-1, 1]) {
          const ear = new THREE.Mesh(
            track(disposables, new THREE.ConeGeometry(0.095, 0.18, 4)),
            earOuterMat
          );
          ear.position.set(side * 0.21, 0.32, 0.0);
          ear.rotation.set(0, side * 0.3, -side * 0.38);
          ear.scale.set(1.0, 1.0, 0.42);
          ear.castShadow = true;
          hb.add(ear);

          const inner = new THREE.Mesh(
            track(disposables, new THREE.ConeGeometry(0.058, 0.12, 4)),
            earInnerMat
          );
          inner.position.set(side * 0.21, 0.31, 0.016);
          inner.rotation.set(0, side * 0.3, -side * 0.38);
          inner.scale.set(1.0, 1.0, 0.28);
          hb.add(inner);
        }
        headGroup.add(hb);
        break;
      }
      case 23: {
        // Սրտիկ ակնոց (Pink heart-shaped sunglasses)
        const lensMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: '#ff6ba9',
            transparent: true,
            opacity: 0.56,
            roughness: 0.05,
            clearcoat: 1.0,
            side: THREE.DoubleSide,
          })
        );
        const hShape = new THREE.Shape();
        hShape.moveTo(0, -0.058);
        hShape.bezierCurveTo(-0.09, -0.004, -0.088, 0.075, -0.02, 0.056);
        hShape.bezierCurveTo(0, 0.045, 0, 0.032, 0, 0.032);
        hShape.bezierCurveTo(0, 0.032, 0, 0.045, 0.02, 0.056);
        hShape.bezierCurveTo(0.088, 0.075, 0.09, -0.004, 0, -0.058);
        const hGeo = track(disposables, new THREE.ShapeGeometry(hShape, 18));
        const rimGeo = track(
          disposables,
          new THREE.ExtrudeGeometry(hShape, { depth: 0.008, bevelEnabled: false })
        );
        const rimMat = makeMetalMat(PALETTE.pink, disposables, 0.24, 0.45);
        const gGrp = new THREE.Group();
        gGrp.position.set(0, 0.002, 0.312);
        for (const side of [-1, 1]) {
          const lens = new THREE.Mesh(hGeo, lensMat);
          lens.position.set(side * 0.118, 0, 0.005);
          gGrp.add(lens);
          const frame = new THREE.Mesh(rimGeo, rimMat);
          frame.scale.set(1.12, 1.12, 0.8);
          frame.position.set(side * 0.118, 0, -0.002);
          gGrp.add(frame);
        }
        const bridge = new THREE.Mesh(
          track(disposables, new THREE.CylinderGeometry(0.008, 0.008, 0.072, 8)),
          rimMat
        );
        bridge.rotation.z = Math.PI / 2;
        bridge.position.y = 0.015;
        gGrp.add(bridge);
        headGroup.add(gGrp);
        break;
      }
      case 24: {
        // Մատանի (Diamond solitaire ring on right hand middle finger)
        const ring = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.012, 0.0038, 8, 16)),
          goldMat
        );
        ring.position.set(-0.679, 1.306, 0.036);
        ring.rotation.set(Math.PI / 2, 0, -0.42);
        armGroups.right.add(ring);
        const diamond = new THREE.Mesh(
          track(disposables, new THREE.OctahedronGeometry(0.016, 0)),
          makeGemMat('#e4f9ff', disposables)
        );
        diamond.position.set(-0.692, 1.308, 0.042);
        armGroups.right.add(diamond);
        break;
      }
      case 25: {
        // Մեծ ժապավեն (Oversized satin back bow accenting wavy hair)
        const bowMat = makeSatinRibbonMat(PALETTE.lilac, disposables);
        const bBow = new THREE.Group();
        bBow.position.set(0, 0.11, -0.36);
        for (const s of [-1, 1]) {
          const loop = new THREE.Mesh(
            track(disposables, new THREE.TorusGeometry(0.088, 0.032, 12, 22)),
            bowMat
          );
          loop.position.set(s * 0.095, 0.02, 0);
          loop.scale.set(1.25, 0.78, 0.56);
          loop.castShadow = true;
          bBow.add(loop);

          const tail = new THREE.Mesh(
            track(disposables, new THREE.BoxGeometry(0.056, 0.24, 0.018)),
            bowMat
          );
          tail.position.set(s * 0.068, -0.14, -0.012);
          tail.rotation.z = s * 0.22;
          bBow.add(tail);
        }
        const knot = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.044, 14, 12)),
          makeSatinRibbonMat(PALETTE.pink, disposables)
        );
        knot.scale.set(1, 0.85, 0.8);
        bBow.add(knot);
        headGroup.add(bBow);
        break;
      }
      case 26: {
        // Փափուկ արջուկ (Plush miniature teddy companion held near left hand)
        const furMat = track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#c4885e'),
            roughness: 0.92,
            sheen: 0.9,
            sheenColor: new THREE.Color('#f2cfb0'),
          })
        );
        const muzzleMat = makeFlatMat('#f3dac2', 0.9, disposables);
        const noseMat = makeFlatMat('#2a1a16', 0.5, disposables);
        const teddy = new THREE.Group();
        teddy.position.set(0.642, 1.30, 0.114);
        teddy.rotation.y = -0.35;

        const body = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.095, 16, 14)), furMat);
        body.scale.set(0.95, 1.15, 0.88);
        body.castShadow = true;
        teddy.add(body);

        const head = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.088, 16, 14)), furMat);
        head.position.set(0, 0.145, 0.01);
        head.castShadow = true;
        teddy.add(head);

        for (const s of [-1, 1]) {
          const ear = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.036, 12, 10)), furMat);
          ear.position.set(s * 0.072, 0.215, 0.0);
          teddy.add(ear);
          const eye = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.012, 8, 8)), noseMat);
          eye.position.set(s * 0.032, 0.16, 0.082);
          teddy.add(eye);
          const paw = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.036, 10, 8)), furMat);
          paw.position.set(s * 0.088, 0.02, 0.03);
          teddy.add(paw);
          const foot = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.038, 10, 8)), furMat);
          foot.position.set(s * 0.052, -0.098, 0.04);
          teddy.add(foot);
        }
        const muzzle = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.034, 12, 10)), muzzleMat);
        muzzle.position.set(0, 0.125, 0.082);
        muzzle.scale.set(1.15, 0.85, 0.8);
        teddy.add(muzzle);
        const nose = new THREE.Mesh(track(disposables, new THREE.SphereGeometry(0.012, 8, 8)), noseMat);
        nose.position.set(0, 0.135, 0.106);
        teddy.add(nose);
        const ribbon = new THREE.Mesh(
          track(disposables, new THREE.TorusGeometry(0.068, 0.012, 8, 20)),
          makeSatinRibbonMat(PALETTE.pink, disposables)
        );
        ribbon.rotation.x = Math.PI / 2;
        ribbon.position.y = 0.075;
        teddy.add(ribbon);
        armGroups.left.add(teddy);
        break;
      }
      case 27: {
        // Աստղային մազակալներ (Pair of gold star bang clips)
        const sShape = new THREE.Shape();
        for (let p = 0; p < 10; p++) {
          const r = p % 2 === 0 ? 0.036 : 0.016;
          const a = (Math.PI * p) / 5 - Math.PI / 2;
          if (p === 0) sShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else sShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        sShape.closePath();
        const starGeo = track(
          disposables,
          new THREE.ExtrudeGeometry(sShape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 })
        );
        for (const side of [-1, 1]) {
          const clip = new THREE.Mesh(starGeo, goldMat);
          clip.position.set(side * 0.21, 0.22, 0.245);
          clip.rotation.set(-0.28, side * 0.56, side * 0.18);
          headGroup.add(clip);
        }
        break;
      }
    }
  }

  return wingsGroup;
}

export function buildWardrobe3D(
  o: OutfitState,
  maxAnisotropy = 4
): Wardrobe3DResult {
  const disposables: { dispose: () => void }[] = [];
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftArmGroup = new THREE.Group();
  const rightArmGroup = new THREE.Group();
  const floorGroup = new THREE.Group();
  const armGroups: ArmGroups = { left: leftArmGroup, right: rightArmGroup };

  if (o.dress == null) {
    if (o.bottom != null) addBottom(bodyGroup, o.bottom, disposables, maxAnisotropy);
    if (o.top != null) addTop(bodyGroup, armGroups, o.top, disposables, maxAnisotropy);
  } else {
    addDress(bodyGroup, armGroups, o.dress, disposables, maxAnisotropy);
  }

  if (o.coat != null) addCoat(bodyGroup, armGroups, o.coat, disposables, maxAnisotropy);
  if (o.shoe != null) addShoes(floorGroup, o.shoe, disposables);
  if (o.bag != null) addBag(leftArmGroup, o.bag, disposables);

  const wingsGroup = addAccessories(bodyGroup, headGroup, armGroups, o.acc, disposables);

  return {
    bodyGroup,
    headGroup,
    leftArmGroup,
    rightArmGroup,
    floorGroup,
    wingsGroup,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
