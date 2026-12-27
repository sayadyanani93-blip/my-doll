import * as THREE from 'three';
import {
  EYES,
  HAIRS,
  LIPS,
  NAILS,
  OutfitState,
  SHADOWS,
  SKINS,
  SOCKS,
  START_OUTFIT,
} from '../data/dollCatalog';
import { createFaceSkinTexture, createHairMaps, createIrisTexture } from './textures';

export interface DollBodyRig {
  root: THREE.Group;
  upperBody: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  upperLids: THREE.Mesh[];
  lashLines: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Exact canonical coordinates matching the attached 10-Year-Old Girl 3D Character Model Sheet
 * (~5.25 head lengths tall, soft natural youth torso, wide neutral ~32° A-pose, bare sculpted feet).
 */
export const DOLL_ANCHORS = {
  hipY: 1.50,
  waistY: 1.72,
  chestY: 2.02,
  shoulderY: 2.22,
  shoulderX: 0.245,
  neckBaseY: 2.28,
  headCenterY: 2.75,
  headTopY: 3.12,
  rightHand: new THREE.Vector3(-0.652, 1.40, 0.034),
  leftHand: new THREE.Vector3(0.652, 1.40, 0.034),
  ankleY: 0.13,
  legX: 0.135,
} as const;

export function getArmCurve(side: -1 | 1): THREE.CatmullRomCurve3 {
  // Wide open symmetrical neutral A-pose (~32°) matching reference turnaround sheet
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.235, 2.21, -0.01),
    new THREE.Vector3(side * 0.368, 2.00, -0.012),
    new THREE.Vector3(side * 0.480, 1.79, -0.008),
    new THREE.Vector3(side * 0.580, 1.58, 0.018),
    new THREE.Vector3(side * 0.652, 1.40, 0.034),
  ]);
}

function track<T extends { dispose: () => void }>(list: { dispose: () => void }[], item: T): T {
  list.push(item);
  return item;
}

function makeSkinMaterial(
  skinHex: string,
  disposables: { dispose: () => void }[],
  faceMap?: THREE.CanvasTexture
) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: faceMap ? new THREE.Color('#ffffff') : new THREE.Color(skinHex),
    map: faceMap ?? null,
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color('#ffd3c8'),
    clearcoat: 0.08,
    clearcoatRoughness: 0.54,
  });
  return track(disposables, mat);
}

function makeLegGeometry(disposables: { dispose: () => void }[]) {
  // Natural straight youth legs with soft knees & slender calves (matching model sheet)
  const pts = [
    new THREE.Vector2(0.0, 0.068),
    new THREE.Vector2(0.056, 0.085),
    new THREE.Vector2(0.054, 0.16),
    new THREE.Vector2(0.072, 0.34),
    new THREE.Vector2(0.088, 0.52), // gentle soft calf
    new THREE.Vector2(0.076, 0.68),
    new THREE.Vector2(0.082, 0.75), // soft knee
    new THREE.Vector2(0.098, 0.98),
    new THREE.Vector2(0.118, 1.24),
    new THREE.Vector2(0.116, 1.44),
    new THREE.Vector2(0.0, 1.50),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.scale(0.96, 1.0, 1.03);
  geo.computeVertexNormals();
  return track(disposables, geo);
}

export function makeTorsoGeometry(): THREE.BufferGeometry {
  // Clean, straight, soft neutral child/youth torso (no exaggerated adult hourglass or bust)
  const pts = [
    new THREE.Vector2(0.0, 1.32),
    new THREE.Vector2(0.178, 1.39),
    new THREE.Vector2(0.218, 1.50), // soft hip
    new THREE.Vector2(0.205, 1.63),
    new THREE.Vector2(0.184, 1.76), // gentle straight waist
    new THREE.Vector2(0.194, 1.92),
    new THREE.Vector2(0.214, 2.08),
    new THREE.Vector2(0.224, 2.20), // soft sloped shoulders
    new THREE.Vector2(0.155, 2.26),
    new THREE.Vector2(0.068, 2.29),
    new THREE.Vector2(0.0, 2.30),
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.scale(1.02, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function buildArm(
  side: -1 | 1,
  skinMat: THREE.MeshPhysicalMaterial,
  nailMat: THREE.MeshPhysicalMaterial | null,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const group = new THREE.Group();

  const shoulder = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.068, 20, 16)),
    skinMat
  );
  shoulder.position.set(side * 0.235, 2.21, -0.01);
  shoulder.scale.set(1.0, 0.92, 0.92);
  shoulder.castShadow = true;
  group.add(shoulder);

  const curve = getArmCurve(side);
  const segs = 28;
  const radSegs = 16;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r =
      t < 0.48
        ? THREE.MathUtils.lerp(0.058, 0.048, t / 0.48)
        : THREE.MathUtils.lerp(0.048, 0.036, (t - 0.48) / 0.52);

    for (let j = 0; j <= radSegs; j++) {
      const v = (j / radSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const nx = cos * N.x + sin * B.x;
      const ny = cos * N.y + sin * B.y;
      const nz = cos * N.z + sin * B.z;
      positions.push(pt.x + r * nx, pt.y + r * ny, pt.z + r * nz);
      normals.push(nx, ny, nz);
      uvs.push(t, j / radSegs);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + (j + 1);
      const d = i * (radSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const armGeo = new THREE.BufferGeometry();
  armGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  armGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  armGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  armGeo.setIndex(indices);
  track(disposables, armGeo);

  const armMesh = new THREE.Mesh(armGeo, skinMat);
  armMesh.castShadow = true;
  armMesh.receiveShadow = true;
  group.add(armMesh);

  // Open relaxed natural hand & 5 slightly splayed fingers matching model sheet
  const hand = new THREE.Group();
  hand.position.set(side * 0.652, 1.38, 0.034);
  hand.rotation.set(0.06, 0, side * 0.42);

  const palm = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.038, 14, 12)),
    skinMat
  );
  palm.scale.set(0.62, 1.18, 1.04);
  palm.castShadow = true;
  hand.add(palm);

  // Proportional, slender, straight fingers: [zBase, shaftLen, tiltX]
  // Note: rotating -Y around +X moves tip toward -Z; negative tilt moves tip toward +Z (thumb side)
  const fingerSpecs: [number, number, number][] = [
    [-0.025, 0.068, 0.045],   // Pinky
    [-0.008, 0.087, 0.015],   // Ring
    [0.009, 0.097, 0.0],      // Middle (longest)
    [0.025, 0.085, -0.025],   // Index
  ];
  for (const [fz, shaft, tilt] of fingerSpecs) {
    const cy = -0.028 - shaft * 0.5;
    const fg = new THREE.Mesh(
      track(disposables, new THREE.CapsuleGeometry(0.0078, shaft, 6, 8)),
      skinMat
    );
    fg.position.set(side * 0.003, cy, fz);
    fg.rotation.x = tilt;
    fg.castShadow = true;
    hand.add(fg);

    if (nailMat) {
      const tipDist = shaft * 0.5 + 0.004;
      const nail = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(0.0066, 8, 6)),
        nailMat
      );
      nail.scale.set(0.5, 1.1, 0.8);
      nail.position.set(
        side * 0.009,
        cy - tipDist * Math.cos(tilt),
        fz - tipDist * Math.sin(tilt)
      );
      hand.add(nail);
    }
  }

  // Straightened, proportional thumb opening cleanly forward (+Z)
  const thumbShaft = 0.054;
  const thumbTilt = -0.44;
  const thumbCy = -0.019;
  const thumbCz = 0.043;
  const thumb = new THREE.Mesh(
    track(disposables, new THREE.CapsuleGeometry(0.0086, thumbShaft, 6, 8)),
    skinMat
  );
  thumb.position.set(side * 0.005, thumbCy, thumbCz);
  thumb.rotation.x = thumbTilt;
  thumb.castShadow = true;
  hand.add(thumb);
  if (nailMat) {
    const tipDist = thumbShaft * 0.5 + 0.004;
    const tNail = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.007, 8, 6)),
      nailMat
    );
    tNail.scale.set(0.55, 1.0, 0.8);
    tNail.position.set(
      side * 0.012,
      thumbCy - tipDist * Math.cos(thumbTilt),
      thumbCz - tipDist * Math.sin(thumbTilt)
    );
    hand.add(tNail);
  }

  group.add(hand);
  return group;
}

function buildFoot(
  side: -1 | 1,
  skinMat: THREE.MeshPhysicalMaterial,
  nailMat: THREE.MeshPhysicalMaterial | null,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const foot = new THREE.Group();
  foot.position.set(side * DOLL_ANCHORS.legX, 0.04, 0.018);
  foot.rotation.y = side * 0.09; // gentle natural stance matching reference sheet

  const heel = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.052, 16, 14)),
    skinMat
  );
  heel.scale.set(0.90, 0.76, 1.42);
  heel.position.set(0, 0.01, 0.02);
  heel.castShadow = true;
  heel.receiveShadow = true;
  foot.add(heel);

  const sole = new THREE.Mesh(
    track(disposables, new THREE.CapsuleGeometry(0.045, 0.10, 8, 14)),
    skinMat
  );
  sole.rotation.x = Math.PI / 2;
  sole.scale.set(1.04, 1.0, 0.65);
  sole.position.set(0, -0.01, 0.072);
  sole.castShadow = true;
  sole.receiveShadow = true;
  foot.add(sole);

  const toeXs = [-0.034, -0.015, 0.002, 0.019, 0.034];
  const toeLens = [0.024, 0.022, 0.019, 0.016, 0.013];
  toeXs.forEach((tx, idx) => {
    const xPos = side === -1 ? -tx : tx;
    const toe = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.0135 - idx * 0.001, 10, 8)),
      skinMat
    );
    toe.position.set(xPos, -0.018, 0.14 + toeLens[idx] * 0.35);
    toe.scale.set(0.96, 0.72, 1.18);
    foot.add(toe);

    if (nailMat) {
      const tNail = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(0.0085 - idx * 0.0008, 8, 6)),
        nailMat
      );
      tNail.position.set(xPos, -0.01, 0.146 + toeLens[idx] * 0.45);
      tNail.scale.set(0.95, 0.35, 0.9);
      foot.add(tNail);
    }
  });

  return foot;
}

export function buildHairLock(
  points: THREE.Vector3[],
  rStart: number,
  rEnd: number,
  hairMat: THREE.MeshPhysicalMaterial,
  disposables: { dispose: () => void }[],
  ribbonFlatten = 1.28
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 24;
  const radSegs = 10;
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const norm: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Plump soft taper matching stylized animated wavy hair clumps
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(t, 1.05)) * (t > 0.85 ? 1 - (t - 0.85) * 2.2 : 1);
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const nx = cos * N.x * ribbonFlatten + sin * B.x * 0.78;
      const ny = cos * N.y * ribbonFlatten + sin * B.y * 0.78;
      const nz = cos * N.z * ribbonFlatten + sin * B.z * 0.78;
      pos.push(pt.x + Math.max(0.008, r) * nx, pt.y + Math.max(0.008, r) * ny, pt.z + Math.max(0.008, r) * nz);
      const nl = Math.hypot(nx, ny, nz) || 1;
      norm.push(nx / nl, ny / nl, nz / nl);
      uvs.push(j / radSegs, t * 2.4);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + (j + 1);
      const d = i * (radSegs + 1) + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  track(disposables, geo);

  const mesh = new THREE.Mesh(geo, hairMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Signature side-parted wavy chestnut layered hairstyle matching all 5 views of the attached
 * model sheet (FRONT, 3/4 FRONT, SIDE, 3/4 BACK, BACK), plus 6 alternate styles scaled to fit.
 */
export function buildModelSheetHairstyle(
  styleIndex: number,
  hairMat: THREE.MeshPhysicalMaterial,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const hair = new THREE.Group();

  // Tight hidden root-shadow base tucked strictly beneath the thick sculpted locks (zero visible scalp or smooth dome)
  const cap = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.312, 36, 26, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    hairMat
  );
  cap.scale.set(1.045, 1.065, 1.005);
  cap.position.set(0, 0.008, -0.018);
  cap.rotation.x = -0.32;
  cap.castShadow = true;
  cap.receiveShadow = true;
  hair.add(cap);

  // Evenly dense sculpted crown locks radiating smoothly from the top part down over both sides
  const crownSideCount = 27;
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < crownSideCount; i++) {
      const t = i / (crownSideCount - 1); // 0 = front crown, 1 = rear crown
      const zRoot = THREE.MathUtils.lerp(0.165, -0.23, t);
      const lift = Math.sqrt(Math.max(0.28, 1 - Math.pow((zRoot + 0.02) / 0.345, 2)));
      const topY = 0.03 + 0.328 * lift;
      const zSweep = THREE.MathUtils.lerp(0.022, -0.065, t);

      hair.add(
        buildHairLock(
          [
            new THREE.Vector3(side * 0.003, topY + 0.022, zRoot),
            new THREE.Vector3(side * 0.172, topY - 0.032, zRoot + zSweep * 0.45),
            new THREE.Vector3(side * 0.314, topY - 0.148, zRoot + zSweep * 0.9 - 0.015),
            new THREE.Vector3(side * 0.354, topY - 0.315, zRoot + zSweep - 0.055),
          ],
          0.088,
          0.068,
          hairMat,
          disposables,
          1.68
        )
      );
    }
  }

  // Dense top-apex crown filler locks closing the very top crest evenly front-to-back
  const apexCount = 21;
  for (let i = 0; i < apexCount; i++) {
    const t = i / (apexCount - 1);
    const xOff = THREE.MathUtils.lerp(-0.21, 0.21, t);
    const drop = Math.pow((t - 0.5) * 2, 2) * 0.036;
    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(xOff * 0.74, 0.348 - drop, 0.165),
          new THREE.Vector3(xOff * 0.92, 0.378 - drop, 0.038),
          new THREE.Vector3(xOff * 0.94, 0.374 - drop, -0.095),
          new THREE.Vector3(xOff * 0.88, 0.322 - drop, -0.235),
        ],
        0.086,
        0.074,
        hairMat,
        disposables,
        1.65
      )
    );
  }

  // Dense rear-crown locks fanning seamlessly over the back vertex into the wavy cascade
  const crownBackCount = 33;
  for (let i = 0; i < crownBackCount; i++) {
    const t = i / (crownBackCount - 1);
    const ang = (t - 0.5) * 2.95;
    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(Math.sin(ang) * 0.036, 0.352, -0.068 - Math.cos(ang) * 0.03),
          new THREE.Vector3(Math.sin(ang) * 0.2, 0.296, -0.10 - Math.cos(ang) * 0.16),
          new THREE.Vector3(Math.sin(ang) * 0.344, 0.135, -0.08 - Math.cos(ang) * 0.265),
          new THREE.Vector3(Math.sin(ang) * 0.38, -0.12, -0.06 - Math.cos(ang) * 0.31),
        ],
        0.098,
        0.074,
        hairMat,
        disposables,
        1.7
      )
    );
  }

  // Short fluffy layered bangs (չոլկա) ending cleanly ABOVE the eyebrows (brow peak y=0.145)
  const bangCount = 11;
  for (let i = 0; i < bangCount; i++) {
    const t = i / (bangCount - 1); // 0..1 left to right across forehead
    const x = THREE.MathUtils.lerp(-0.24, 0.24, t);
    const edgeDrop = Math.pow(Math.abs(t - 0.5) * 2, 2) * 0.02;
    const tipY = 0.184 - edgeDrop + (i % 2 === 0 ? 0.006 : 0);
    const zCurve = Math.cos(((t - 0.5) * 2) * 0.85);
    const sideShift = (t - 0.5) * 0.055;

    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(x * 0.68, 0.358, 0.105 + zCurve * 0.058),
          new THREE.Vector3(x * 0.94 + sideShift * 0.2, 0.292, 0.22 + zCurve * 0.09),
          new THREE.Vector3(x + sideShift * 0.35, tipY, 0.215 + zCurve * 0.095),
        ],
        0.084,
        0.042,
        hairMat,
        disposables,
        1.48
      )
    );
  }

  // Overlapping side temple tufts closing the forehead/temple/ear area seamlessly
  for (const side of [-1, 1] as const) {
    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(side * 0.20, 0.325, 0.125),
          new THREE.Vector3(side * 0.322, 0.20, 0.16),
          new THREE.Vector3(side * 0.368, 0.02, 0.06),
          new THREE.Vector3(side * 0.362, -0.22, 0.02),
        ],
        0.114,
        0.058,
        hairMat,
        disposables,
        1.52
      )
    );
    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(side * 0.235, 0.30, 0.05),
          new THREE.Vector3(side * 0.345, 0.16, 0.055),
          new THREE.Vector3(side * 0.376, -0.02, -0.015),
          new THREE.Vector3(side * 0.368, -0.26, -0.045),
        ],
        0.112,
        0.062,
        hairMat,
        disposables,
        1.52
      )
    );
  }

  // Alternate short/tied styles (keep fitted occipital skull coverage only for tied-up styles)
  if (styleIndex >= 1 && styleIndex <= 5) {
    const tiedBack = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.314, 30, 22)),
      hairMat
    );
    tiedBack.scale.set(1.04, 1.02, 1.0);
    tiedBack.position.set(0, -0.02, -0.045);
    tiedBack.castShadow = true;
    hair.add(tiedBack);
  }

  if (styleIndex === 1) {
    for (let i = -9; i <= 9; i++) {
      const a = (i / 9) * 1.42;
      hair.add(
        buildHairLock(
          [
            new THREE.Vector3(Math.sin(a) * 0.25, 0.26, -Math.cos(a) * 0.21),
            new THREE.Vector3(Math.sin(a) * 0.365, 0.0, -Math.cos(a) * 0.305),
            new THREE.Vector3(Math.sin(a) * 0.325, -0.30, -Math.cos(a) * 0.285),
          ],
          0.125,
          0.068,
          hairMat,
          disposables,
          1.48
        )
      );
    }
    return hair;
  }

  if (styleIndex === 2) {
    const bun = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.225, 26, 20)),
      hairMat
    );
    bun.position.set(0, 0.45, -0.14);
    bun.scale.set(1.08, 0.92, 1.04);
    bun.castShadow = true;
    hair.add(bun);
    return hair;
  }

  if (styleIndex === 3) {
    for (const dx of [-0.075, -0.025, 0.025, 0.075]) {
      hair.add(
        buildHairLock(
          [
            new THREE.Vector3(dx, 0.25, -0.27),
            new THREE.Vector3(dx * 1.4, 0.11, -0.47),
            new THREE.Vector3(dx * 1.8, -0.22, -0.55),
            new THREE.Vector3(dx * 1.5, -0.60, -0.44),
          ],
          0.105,
          0.036,
          hairMat,
          disposables
        )
      );
    }
    return hair;
  }

  if (styleIndex === 4) {
    for (const side of [-1, 1] as const) {
      for (const dz of [-0.04, 0.03]) {
        hair.add(
          buildHairLock(
            [
              new THREE.Vector3(side * 0.31, 0.21, -0.05 + dz),
              new THREE.Vector3(side * 0.47, 0.08, -0.08 + dz),
              new THREE.Vector3(side * 0.50, -0.24, -0.06 + dz),
              new THREE.Vector3(side * 0.45, -0.58, -0.02 + dz),
            ],
            0.108,
            0.038,
            hairMat,
            disposables
          )
        );
      }
    }
    return hair;
  }

  if (styleIndex === 5) {
    for (const side of [-1, 1] as const) {
      for (let b = 0; b < 6; b++) {
        const bead = new THREE.Mesh(
          track(disposables, new THREE.SphereGeometry(0.080 - b * 0.005, 14, 12)),
          hairMat
        );
        bead.position.set(side * (0.315 + b * 0.008), -0.08 - b * 0.108, -0.04 + b * 0.024);
        bead.castShadow = true;
        hair.add(bead);
      }
    }
    return hair;
  }

  // Style 0 (Default) & Style 6 (Curly) — Single unified ultra-thick wavy chestnut cascade
  const isCurly = styleIndex === 6;
  const backCount = 41;

  for (let i = 0; i < backCount; i++) {
    const t = i / (backCount - 1);
    const ang = (t - 0.5) * 2.96; // extra-full seamless wrap around back & shoulders
    const centerFactor = 1 - Math.abs(t - 0.5) * 2;
    const endY = -0.68 - centerFactor * 0.24 - (i % 2) * 0.045;
    const waveDir = i % 2 === 0 ? 1 : -1;
    const amp = isCurly ? 0.078 : 0.038;

    hair.add(
      buildHairLock(
        [
          new THREE.Vector3(Math.sin(ang) * 0.255, 0.305, -Math.cos(ang) * 0.205),
          new THREE.Vector3(Math.sin(ang) * 0.386, -0.015, -Math.cos(ang) * 0.342 - 0.015),
          new THREE.Vector3(
            Math.sin(ang) * 0.422 + waveDir * amp * 0.65,
            -0.33,
            -Math.cos(ang) * 0.382 - 0.05
          ),
          new THREE.Vector3(
            Math.sin(ang) * 0.44 - waveDir * amp * 0.55,
            (endY - 0.33) * 0.55,
            -Math.cos(ang) * 0.356 - 0.088
          ),
          new THREE.Vector3(
            Math.sin(ang) * 0.38 + waveDir * amp * 0.4,
            endY,
            -Math.cos(ang) * 0.316 - 0.048
          ),
        ],
        0.146,
        0.064,
        hairMat,
        disposables,
        1.62
      )
    );
  }

  // Thick multi-layered front & side shoulder waves (6 lush clumps per side!)
  for (const side of [-1, 1] as const) {
    const frontConfigs: { pts: THREE.Vector3[]; r0: number; r1: number }[] = [
      {
        pts: [
          new THREE.Vector3(side * 0.30, 0.16, 0.075),
          new THREE.Vector3(side * 0.37, -0.08, 0.05),
          new THREE.Vector3(side * 0.402, -0.32, 0.075),
          new THREE.Vector3(side * 0.352, -0.56, 0.095),
          new THREE.Vector3(side * 0.372, -0.70, 0.07),
        ],
        r0: 0.105,
        r1: 0.045,
      },
      {
        pts: [
          new THREE.Vector3(side * 0.315, 0.08, -0.02),
          new THREE.Vector3(side * 0.412, -0.18, 0.0),
          new THREE.Vector3(side * 0.394, -0.44, 0.03),
          new THREE.Vector3(side * 0.432, -0.72, -0.015),
        ],
        r0: 0.102,
        r1: 0.043,
      },
      {
        pts: [
          new THREE.Vector3(side * 0.295, 0.18, -0.08),
          new THREE.Vector3(side * 0.398, -0.04, -0.12),
          new THREE.Vector3(side * 0.442, -0.32, -0.10),
          new THREE.Vector3(side * 0.408, -0.62, -0.06),
        ],
        r0: 0.108,
        r1: 0.047,
      },
      {
        pts: [
          new THREE.Vector3(side * 0.325, 0.02, 0.04),
          new THREE.Vector3(side * 0.428, -0.22, 0.02),
          new THREE.Vector3(side * 0.418, -0.46, 0.05),
        ],
        r0: 0.088,
        r1: 0.04,
      },
      {
        pts: [
          new THREE.Vector3(side * 0.31, 0.22, 0.02),
          new THREE.Vector3(side * 0.388, -0.02, -0.04),
          new THREE.Vector3(side * 0.415, -0.28, -0.03),
          new THREE.Vector3(side * 0.395, -0.56, 0.01),
        ],
        r0: 0.092,
        r1: 0.042,
      },
      {
        pts: [
          new THREE.Vector3(side * 0.305, 0.14, -0.14),
          new THREE.Vector3(side * 0.395, -0.12, -0.17),
          new THREE.Vector3(side * 0.43, -0.38, -0.15),
          new THREE.Vector3(side * 0.395, -0.66, -0.11),
        ],
        r0: 0.096,
        r1: 0.044,
      },
    ];
    for (const cfg of frontConfigs) {
      hair.add(buildHairLock(cfg.pts, cfg.r0, cfg.r1, hairMat, disposables, 1.42));
    }
  }

  return hair;
}

/**
 * Natural sculpted 3D lips (tapered upper lip with subtle Cupid's bow, softer fuller lower lip,
 * and recessed muted lip crease) seated flush against the lower face curvature.
 * Shared by live 3D rendering and rigged GLB export.
 */
export function buildSculptedLips(
  lipHex: string,
  disposables: { dispose: () => void }[]
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'SculptedLips';

  const makeLipPart = (
    halfW: number,
    yCenterFn: (u: number) => number,
    zCenterFn: (u: number) => number,
    halfHFn: (u: number) => number,
    halfDFn: (u: number) => number,
    mat: THREE.Material,
    name: string
  ) => {
    const segs = 28;
    const radSegs = 12;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const u = t * 2 - 1; // -1..1
      const x = u * halfW;
      const yc = yCenterFn(u);
      const zc = zCenterFn(u);
      const ry = Math.max(0.0005, halfHFn(u));
      const rz = Math.max(0.0005, halfDFn(u));

      for (let j = 0; j <= radSegs; j++) {
        const a = (j / radSegs) * Math.PI * 2;
        const y = yc + Math.sin(a) * ry;
        const z = zc + Math.cos(a) * rz;
        pos.push(x, y, z);
        uvs.push(t, j / radSegs);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * (radSegs + 1) + j;
        const b = (i + 1) * (radSegs + 1) + j;
        const c = (i + 1) * (radSegs + 1) + (j + 1);
        const d = i * (radSegs + 1) + (j + 1);
        idx.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    track(disposables, geo);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    return mesh;
  };

  // Blend chosen lip shade softly with natural warm peach-rose tones
  const upperColor = new THREE.Color(lipHex).lerp(new THREE.Color('#c97a72'), 0.58);
  const lowerColor = new THREE.Color(lipHex).lerp(new THREE.Color('#de9387'), 0.52);
  const creaseColor = new THREE.Color(lipHex).lerp(new THREE.Color('#6b3a3a'), 0.72);

  const upperMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      name: 'MAT_Lips',
      color: upperColor,
      roughness: 0.44,
      metalness: 0.0,
      clearcoat: 0.24,
      clearcoatRoughness: 0.36,
      sheen: 0.25,
      sheenColor: new THREE.Color('#ffd8d2'),
    })
  );
  const lowerMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      name: 'MAT_Lips_Lower',
      color: lowerColor,
      roughness: 0.38,
      metalness: 0.0,
      clearcoat: 0.32,
      clearcoatRoughness: 0.3,
      sheen: 0.3,
      sheenColor: new THREE.Color('#ffe4df'),
    })
  );
  const creaseMat = track(
    disposables,
    new THREE.MeshStandardMaterial({
      name: 'MAT_Lip_Crease',
      color: creaseColor,
      roughness: 0.72,
    })
  );

  // Smile seam curvature seated flush against the rounded lower face
  const seamY = (u: number) => -0.158 + u * u * 0.017;
  const faceZ = (u: number) => 0.273 - u * u * 0.014;
  const cornerFade = (u: number) => Math.pow(Math.max(0, 1 - u * u), 0.72);

  // Upper lip with gentle natural Cupid's bow and softly tapered corners
  const upperLip = makeLipPart(
    0.064,
    (u) => {
      const bow = 0.0042 * Math.exp(-Math.pow((Math.abs(u) - 0.26) / 0.22, 2)) - 0.0022 * Math.exp(-Math.pow(u / 0.14, 2));
      return seamY(u) + (0.0055 + bow) * cornerFade(u);
    },
    (u) => faceZ(u) + 0.0045 * cornerFade(u),
    (u) => {
      const bow = 0.0042 * Math.exp(-Math.pow((Math.abs(u) - 0.26) / 0.22, 2)) - 0.002 * Math.exp(-Math.pow(u / 0.14, 2));
      return (0.0078 + bow) * cornerFade(u);
    },
    (u) => 0.0095 * cornerFade(u) + 0.001,
    upperMat,
    'UpperLip'
  );
  grp.add(upperLip);

  // Softer, slightly fuller lower lip pillow catching a gentle natural satin highlight
  const lowerLip = makeLipPart(
    0.058,
    (u) => seamY(u) - 0.0072 * cornerFade(u),
    (u) => faceZ(u) + 0.005 * cornerFade(u),
    (u) => 0.0098 * Math.pow(Math.max(0, 1 - u * u), 0.65),
    (u) => 0.0112 * cornerFade(u) + 0.001,
    lowerMat,
    'LowerLip'
  );
  grp.add(lowerLip);

  // Delicate recessed shaded mouth crease tucked between upper & lower lip
  const crease = makeLipPart(
    0.063,
    (u) => seamY(u) + 0.0005,
    (u) => faceZ(u) + 0.0085 * cornerFade(u) + 0.001,
    (u) => 0.0022 * cornerFade(u) + 0.0006,
    (u) => 0.0038 * cornerFade(u) + 0.0008,
    creaseMat,
    'LipCrease'
  );
  grp.add(crease);

  return grp;
}

/**
 * Smoothly tapered organic tube stroke along a curve (no blunt pipe ends) for natural lashes and brows.
 */
export function buildTaperedStroke(
  points: THREE.Vector3[],
  radiusFn: (t: number) => number,
  disposables: { dispose: () => void }[],
  segs = 20,
  radSegs = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segs, false);
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = Math.max(0.0006, radiusFn(t));
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      pos.push(
        pt.x + r * (cos * N.x + sin * B.x),
        pt.y + r * (cos * N.y + sin * B.y),
        pt.z + r * (cos * N.z + sin * B.z)
      );
      uvs.push(t, j / radSegs);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = (i + 1) * (radSegs + 1) + j;
      const c = (i + 1) * (radSegs + 1) + (j + 1);
      const d = i * (radSegs + 1) + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  track(disposables, geo);
  return geo;
}

export function buildDollBody(o: OutfitState, maxAnisotropy = 4): DollBodyRig {
  const disposables: { dispose: () => void }[] = [];
  const root = new THREE.Group();
  const upperBody = new THREE.Group();

  const look = o.look || START_OUTFIT.look;
  const skinHex = SKINS[look[0] || 0]?.[0] ?? '#ffd8bf';
  const hairHex = HAIRS[look[1] || 0]?.[0] ?? '#7a4a35';
  const hairHlHex = HAIRS[look[1] || 0]?.[1] ?? '#c9906a';
  const eyeHex = EYES[look[2] || 1] ?? '#6b4226';
  const stIdx = look[3] || 0;
  const lipHex = LIPS[look[4] || 0] ?? '#e05580';
  const shadowHex = SHADOWS[look[6] || 0] ?? 'none';
  const nailHex = NAILS[look[7] || 0] ?? 'none';
  const sockHex = SOCKS[look[8] || 0] ?? 'none';

  const skinMat = makeSkinMaterial(skinHex, disposables);
  const faceTex = track(disposables, createFaceSkinTexture(skinHex, maxAnisotropy));
  const faceMat = makeSkinMaterial(skinHex, disposables, faceTex);

  const nailMat =
    nailHex !== 'none'
      ? track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(nailHex),
            roughness: 0.14,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
          })
        )
      : null;

  const sockMat =
    sockHex !== 'none'
      ? track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(sockHex),
            roughness: 0.85,
            sheen: 0.6,
            sheenColor: new THREE.Color('#ffffff'),
          })
        )
      : null;

  // Grounded legs & bare sculpted feet (flush at y = 0)
  const legGeo = makeLegGeometry(disposables);
  for (const side of [-1, 1] as const) {
    const leg = new THREE.Mesh(legGeo, skinMat);
    leg.position.set(side * DOLL_ANCHORS.legX, 0, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    root.add(leg);

    root.add(buildFoot(side, skinMat, nailMat, disposables));

    if (sockMat) {
      const sock = new THREE.Mesh(
        track(disposables, new THREE.CylinderGeometry(0.064, 0.056, 0.28, 22)),
        sockMat
      );
      sock.position.set(side * DOLL_ANCHORS.legX, 0.21, 0);
      sock.castShadow = true;
      root.add(sock);
    }
  }

  // Straight natural youth torso
  const torsoGeo = track(disposables, makeTorsoGeometry());
  const torso = new THREE.Mesh(torsoGeo, skinMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  upperBody.add(torso);

  // Soft slender neck matching model sheet
  const neckPts = [
    new THREE.Vector2(0.072, 2.26),
    new THREE.Vector2(0.062, 2.34),
    new THREE.Vector2(0.064, 2.46),
    new THREE.Vector2(0.082, 2.52),
  ];
  const neckGeo = new THREE.LatheGeometry(neckPts, 24);
  neckGeo.computeVertexNormals();
  track(disposables, neckGeo);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.castShadow = true;
  neck.receiveShadow = true;
  upperBody.add(neck);

  // Wide neutral A-pose arms mounted on exact shoulder pivots for clip-free posing
  const armPivots: Record<-1 | 1, THREE.Group> = {
    [-1]: new THREE.Group(),
    [1]: new THREE.Group(),
  };
  for (const side of [-1, 1] as const) {
    const pivot = armPivots[side];
    pivot.position.set(side * 0.235, 2.21, -0.01);
    const arm = buildArm(side, skinMat, nailMat, disposables);
    arm.position.set(-side * 0.235, -2.21, 0.01);
    pivot.add(arm);
    upperBody.add(pivot);
  }

  // Sweet Rounded Pixar-Style Animated Head (~5.25H proportion)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, DOLL_ANCHORS.headCenterY, 0);

  const headGeo = track(disposables, new THREE.SphereGeometry(0.312, 48, 38));
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);

    // Soft slightly wide sweet cheeks & gentle chin
    x *= 1.04;
    y *= 1.06;
    z *= 0.99;

    if (y < 0) {
      const t = Math.min(1, -y / 0.32);
      x *= 1 - t * 0.14;
      z *= 1 - t * 0.08;
    }
    // Gentle soft cheek plumpness
    if (y < 0.01 && y > -0.17 && z > 0.08) {
      x *= 1.03;
      z *= 1.03;
    }
    // Soft shallow eye sockets so big glossy eyes nest naturally
    if (z > 0.16 && y > -0.07 && y < 0.09) {
      const dL = Math.hypot(x + 0.122, y - 0.005);
      const dR = Math.hypot(x - 0.122, y - 0.005);
      const dMin = Math.min(dL, dR);
      if (dMin < 0.115) {
        const push = Math.cos((dMin / 0.115) * (Math.PI / 2));
        z -= push * 0.028;
      }
    }
    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  headGeo.rotateY(-Math.PI / 2); // Align face textures to +Z

  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Cute rounded ears peeking naturally out beneath side hair
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.056, 16, 12)),
      skinMat
    );
    ear.scale.set(0.45, 1.08, 0.78);
    ear.position.set(side * 0.318, -0.018, -0.022);
    ear.rotation.y = side * -0.22;
    headGroup.add(ear);
  }

  // Cute rounded upturned button nose (matches SIDE (PROFILE) reference!)
  const noseTip = new THREE.Mesh(
    track(disposables, new THREE.SphereGeometry(0.032, 18, 14)),
    skinMat
  );
  noseTip.position.set(0, -0.068, 0.312);
  noseTip.scale.set(1.02, 0.78, 1.08);
  headGroup.add(noseTip);

  const noseBridge = new THREE.Mesh(
    track(disposables, new THREE.CapsuleGeometry(0.017, 0.048, 8, 10)),
    skinMat
  );
  noseBridge.position.set(0, -0.038, 0.292);
  noseBridge.rotation.x = -0.45;
  headGroup.add(noseBridge);

  // Big Expressive Glossy Animated Eyes
  const irisTex = track(disposables, createIrisTexture(eyeHex, maxAnisotropy));
  const eyeMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      map: irisTex,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0,
    })
  );

  const hairMaps = createHairMaps(hairHex, hairHlHex, maxAnisotropy);
  track(disposables, hairMaps.map);
  track(disposables, hairMaps.bumpMap);
  const hairMat = track(
    disposables,
    new THREE.MeshPhysicalMaterial({
      map: hairMaps.map,
      bumpMap: hairMaps.bumpMap,
      bumpScale: 0.016,
      roughness: 0.36,
      metalness: 0.08,
      sheen: 0.75,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(hairHlHex),
      clearcoat: 0.24,
      clearcoatRoughness: 0.34,
    })
  );

  const lashMat = track(
    disposables,
    new THREE.MeshStandardMaterial({ color: '#2b1915', roughness: 0.48 })
  );
  const browMat = track(
    disposables,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(hairHex).multiplyScalar(0.72),
      roughness: 0.62,
    })
  );

  const shadowMat =
    shadowHex !== 'none'
      ? track(
          disposables,
          new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(shadowHex),
            roughness: 0.32,
            metalness: 0.14,
            transparent: true,
            opacity: 0.62,
            depthWrite: false,
          })
        )
      : null;

  const lowerLashMat = track(
    disposables,
    new THREE.MeshStandardMaterial({ color: '#5c3c34', roughness: 0.65 })
  );

  const upperLids: THREE.Mesh[] = [];
  const lashLines: THREE.Mesh[] = [];

  for (const side of [-1, 1] as const) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.118, 0.004, 0.226);
    // Subtle socket wrap around the oval face while eyeball counter-rotates to gaze straight ahead
    eyeGrp.rotation.y = side * 0.12;

    const eyeball = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.084, 30, 24)),
      eyeMat
    );
    eyeball.rotation.y = -Math.PI / 2 - side * 0.12;
    eyeGrp.add(eyeball);

    // Relaxed natural upper eyelid framing the top ~20% of the iris (awake, warm, never sleepy)
    const upperLid = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.0875, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.30)),
      skinMat
    );
    upperLid.rotation.x = 0.2;
    eyeGrp.add(upperLid);
    upperLids.push(upperLid);

    // Gentle lower eyelid rim cradling the bottom of the eye seamlessly into the cheek
    const lowerLid = new THREE.Mesh(
      track(disposables, new THREE.SphereGeometry(0.0868, 22, 10, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28)),
      skinMat
    );
    lowerLid.rotation.x = -0.2;
    eyeGrp.add(lowerLid);

    // Symmetrical tapered upper eyelash line hugging the eyelid edge (fine inner corner -> soft outer tail)
    const lashPts = [
      new THREE.Vector3(side * -0.064, 0.008, 0.056),
      new THREE.Vector3(side * -0.032, 0.032, 0.075),
      new THREE.Vector3(side * 0.014, 0.038, 0.079),
      new THREE.Vector3(side * 0.054, 0.025, 0.064),
      new THREE.Vector3(side * 0.076, 0.02, 0.048),
    ];
    const lashGeo = buildTaperedStroke(
      lashPts,
      (t) => {
        const taper = Math.sin(Math.PI * Math.pow(t, 0.85));
        return 0.002 + taper * 0.009;
      },
      disposables
    );
    const lashMesh = new THREE.Mesh(lashGeo, lashMat);
    eyeGrp.add(lashMesh);
    lashLines.push(lashMesh);

    // Delicate subtle lower outer lash shadow contour
    const lowerLashPts = [
      new THREE.Vector3(side * -0.046, -0.032, 0.068),
      new THREE.Vector3(side * 0.006, -0.042, 0.076),
      new THREE.Vector3(side * 0.052, -0.030, 0.064),
    ];
    const lowerLashGeo = buildTaperedStroke(
      lowerLashPts,
      (t) => 0.001 + Math.sin(Math.PI * t) * 0.0026,
      disposables,
      14,
      6
    );
    eyeGrp.add(new THREE.Mesh(lowerLashGeo, lowerLashMat));

    if (shadowMat) {
      const ewMesh = new THREE.Mesh(
        track(disposables, new THREE.SphereGeometry(0.089, 18, 12, 0, Math.PI * 2, 0.2, 0.28)),
        shadowMat
      );
      ewMesh.rotation.x = 0.24;
      eyeGrp.add(ewMesh);
    }

    headGroup.add(eyeGrp);

    // Symmetrical, soft, naturally tapered eyebrows matching the rounded head curvature
    const browPts = [
      new THREE.Vector3(side * 0.058, 0.108, 0.280),
      new THREE.Vector3(side * 0.105, 0.132, 0.275),
      new THREE.Vector3(side * 0.156, 0.130, 0.258),
      new THREE.Vector3(side * 0.194, 0.108, 0.228),
    ];
    const browGeo = buildTaperedStroke(
      browPts,
      (t) => {
        // Slightly fuller soft inner head -> gently tapered outer tail
        const fade = Math.sin(Math.PI * Math.pow(t, 0.72));
        return 0.002 + fade * 0.0115 * (1 - t * 0.3);
      },
      disposables,
      16,
      8
    );
    headGroup.add(new THREE.Mesh(browGeo, browMat));
  }

  // Natural sculpted closed-smile lips (soft Cupid's bow, fuller lower lip, delicate crease)
  headGroup.add(buildSculptedLips(lipHex, disposables));

  // Signature volumetric wavy chestnut hair
  headGroup.add(buildModelSheetHairstyle(stIdx, hairMat, disposables));

  upperBody.add(headGroup);
  root.add(upperBody);

  return {
    root,
    upperBody,
    headGroup,
    leftArmPivot: armPivots[1],
    rightArmPivot: armPivots[-1],
    upperLids,
    lashLines,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
