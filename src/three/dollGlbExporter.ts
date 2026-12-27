import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EYES, HAIRS, LIPS, OutfitState, SKINS, START_OUTFIT } from '../data/dollCatalog';
import {
  DOLL_ANCHORS,
  buildModelSheetHairstyle,
  buildSculptedLips,
  buildTaperedStroke,
  getArmCurve,
  makeTorsoGeometry,
} from './dollBody';
import {
  createFaceSkinTexture,
  createHairMaps,
  createHeatherCottonTexture,
  createIrisTexture,
} from './textures';

export interface RiggedDollBaseResult {
  root: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  boneCount: number;
  headLengths: number;
  dispose: () => void;
}

interface BoneSegment {
  boneIndex: number;
  a: THREE.Vector3;
  b: THREE.Vector3;
  weightBoost?: number;
}

function prepGeoForMerge(raw: THREE.BufferGeometry, matrix?: THREE.Matrix4): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (matrix) g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal' && key !== 'uv') {
      g.deleteAttribute(key);
    }
  }
  raw.dispose();
  return g;
}

function distSqToSegment(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  ab: THREE.Vector3,
  ap: THREE.Vector3
): number {
  ab.subVectors(b, a);
  ap.subVectors(p, a);
  const lenSq = ab.lengthSq();
  const t = lenSq > 1e-8 ? THREE.MathUtils.clamp(ap.dot(ab) / lenSq, 0, 1) : 0;
  const dx = a.x + ab.x * t - p.x;
  const dy = a.y + ab.y * t - p.y;
  const dz = a.z + ab.z * t - p.z;
  return dx * dx + dy * dy + dz * dz;
}

function applySkinWeights(
  geo: THREE.BufferGeometry,
  segments: BoneSegment[],
  rigidBoneIndex?: number
) {
  const count = geo.attributes.position.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  if (rigidBoneIndex != null) {
    for (let i = 0; i < count; i++) {
      skinIndices[i * 4] = rigidBoneIndex;
      skinWeights[i * 4] = 1.0;
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    return;
  }

  const p = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ap = new THREE.Vector3();
  const pos = geo.attributes.position;
  const topIdx = [0, 0, 0, 0];
  const topW = [0, 0, 0, 0];

  for (let i = 0; i < count; i++) {
    p.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    topIdx[0] = topIdx[1] = topIdx[2] = topIdx[3] = 0;
    topW[0] = topW[1] = topW[2] = topW[3] = 0;

    for (let s = 0; s < segments.length; s++) {
      const seg = segments[s];
      const dSq = distSqToSegment(p, seg.a, seg.b, ab, ap);
      const w = (seg.weightBoost ?? 1) / Math.pow(dSq + 0.0022, 2.2);
      if (w > topW[3]) {
        let k = 3;
        while (k > 0 && w > topW[k - 1]) {
          topW[k] = topW[k - 1];
          topIdx[k] = topIdx[k - 1];
          k--;
        }
        topW[k] = w;
        topIdx[k] = seg.boneIndex;
      }
    }

    const sum = topW[0] + topW[1] + topW[2] + topW[3] || 1;
    for (let k = 0; k < 4; k++) {
      skinIndices[i * 4 + k] = topIdx[k];
      skinWeights[i * 4 + k] = topW[k] / sum;
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

function makeBone(
  name: string,
  parent: THREE.Object3D,
  worldPos: [number, number, number],
  map: Record<string, THREE.Bone>,
  list: THREE.Bone[]
): THREE.Bone {
  const bone = new THREE.Bone();
  bone.name = name;
  const parentWorld = new THREE.Vector3();
  parent.updateMatrixWorld(true);
  parent.getWorldPosition(parentWorld);
  bone.position.set(
    worldPos[0] - parentWorld.x,
    worldPos[1] - parentWorld.y,
    worldPos[2] - parentWorld.z
  );
  parent.add(bone);
  bone.updateMatrixWorld(true);
  map[name] = bone;
  list.push(bone);
  return bone;
}

/**
 * Canonical 32-bone skeleton aligned to the 10-Year-Old Girl 3D Character Model Sheet
 * (~5.25H proportions, wide ~32° neutral A-pose).
 */
function buildCanonicalSkeleton(): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  boneMap: Record<string, THREE.Bone>;
} {
  const boneMap: Record<string, THREE.Bone> = {};
  const bones: THREE.Bone[] = [];

  const rootBone = new THREE.Bone();
  rootBone.name = 'Root';
  rootBone.position.set(0, 0, 0);
  boneMap.Root = rootBone;
  bones.push(rootBone);

  const hips = makeBone('Hips', rootBone, [0, 1.50, 0], boneMap, bones);
  const spine = makeBone('Spine', hips, [0, 1.72, 0], boneMap, bones);
  const spine2 = makeBone('Spine2', spine, [0, 2.02, 0], boneMap, bones);
  const neck = makeBone('Neck', spine2, [0, 2.28, 0], boneMap, bones);
  makeBone('Head', neck, [0, DOLL_ANCHORS.headCenterY, 0], boneMap, bones);

  for (const [side, suffix] of [[1, 'L'], [-1, 'R']] as const) {
    const shoulder = makeBone(`Shoulder_${suffix}`, spine2, [side * 0.11, 2.23, -0.01], boneMap, bones);
    const upperArm = makeBone(`UpperArm_${suffix}`, shoulder, [side * 0.235, 2.21, -0.01], boneMap, bones);
    const foreArm = makeBone(`ForeArm_${suffix}`, upperArm, [side * 0.480, 1.79, -0.008], boneMap, bones);
    const hand = makeBone(`Hand_${suffix}`, foreArm, [side * 0.652, 1.38, 0.034], boneMap, bones);

    makeBone(`Thumb_${suffix}`, hand, [side * 0.670, 1.338, 0.089], boneMap, bones);
    makeBone(`Pinky_${suffix}`, hand, [side * 0.681, 1.296, 0.009], boneMap, bones);
    makeBone(`Ring_${suffix}`, hand, [side * 0.687, 1.280, 0.026], boneMap, bones);
    makeBone(`Middle_${suffix}`, hand, [side * 0.691, 1.272, 0.043], boneMap, bones);
    makeBone(`Index_${suffix}`, hand, [side * 0.685, 1.282, 0.059], boneMap, bones);

    const upLeg = makeBone(`UpLeg_${suffix}`, hips, [side * DOLL_ANCHORS.legX, 1.50, 0], boneMap, bones);
    const leg = makeBone(`Leg_${suffix}`, upLeg, [side * DOLL_ANCHORS.legX, 0.75, 0], boneMap, bones);
    const foot = makeBone(`Foot_${suffix}`, leg, [side * DOLL_ANCHORS.legX, 0.07, 0.018], boneMap, bones);
    makeBone(`Toe_${suffix}`, foot, [side * DOLL_ANCHORS.legX, 0.024, 0.148], boneMap, bones);
  }

  rootBone.updateMatrixWorld(true);
  return { rootBone, bones, boneMap };
}

/**
 * Builds the rigged 32-bone 3D character model matching the attached
 * 10-Year-Old Girl turnaround sheet (light-gray cotton tank & shorts,
 * wavy chestnut layered hair, big warm eyes, gentle smile, wide A-pose).
 */
export function buildRiggedDollBase(
  o: OutfitState = START_OUTFIT,
  maxAnisotropy = 4
): RiggedDollBaseResult {
  const disposables: { dispose: () => void }[] = [];
  const root = new THREE.Group();
  root.name = 'I_AM_A_DOLL_BaseBody';

  const look = o.look || START_OUTFIT.look;
  const skinHex = SKINS[look[0] || 0]?.[0] ?? '#ffd8bf';
  const hairHex = HAIRS[look[1] || 0]?.[0] ?? '#7a4a35';
  const hairHlHex = HAIRS[look[1] || 0]?.[1] ?? '#c9906a';
  const eyeHex = EYES[look[2] ?? 1] ?? '#6b4226';
  const stIdx = look[3] || 0;
  const lipHex = LIPS[look[4] || 0] ?? '#e05580';

  const { rootBone, bones, boneMap } = buildCanonicalSkeleton();
  root.add(rootBone);

  const boneIdx = (name: string) => bones.indexOf(boneMap[name]);
  const worldPos = (name: string) => {
    const v = new THREE.Vector3();
    boneMap[name].getWorldPosition(v);
    return v;
  };

  // Canonical PBR Materials
  const skinMat = new THREE.MeshPhysicalMaterial({
    name: 'MAT_Skin',
    color: new THREE.Color(skinHex),
    roughness: 0.46,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color('#ffd3c8'),
    clearcoat: 0.08,
    clearcoatRoughness: 0.54,
  });
  const faceTex = createFaceSkinTexture(skinHex, maxAnisotropy);
  const faceMat = new THREE.MeshPhysicalMaterial({
    name: 'MAT_FaceSkin',
    color: new THREE.Color('#ffffff'),
    map: faceTex,
    roughness: 0.44,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#ffd3c8'),
    clearcoat: 0.09,
    clearcoatRoughness: 0.5,
  });
  const irisTex = createIrisTexture(eyeHex, maxAnisotropy);
  const irisMat = new THREE.MeshPhysicalMaterial({
    name: 'MAT_Iris',
    map: irisTex,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
  });
  const lashMat = new THREE.MeshStandardMaterial({
    name: 'MAT_Eyelashes',
    color: new THREE.Color('#2b1915'),
    roughness: 0.48,
  });
  const browMat = new THREE.MeshStandardMaterial({
    name: 'MAT_Eyebrows',
    color: new THREE.Color(hairHex).multiplyScalar(0.72),
    roughness: 0.62,
  });
  const hairMaps = createHairMaps(hairHex, hairHlHex, maxAnisotropy);
  const hairMat = new THREE.MeshPhysicalMaterial({
    name: 'MAT_Hair',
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
  });
  const cottonMaps = createHeatherCottonTexture('#dcdfe4', maxAnisotropy);
  const cottonMat = new THREE.MeshPhysicalMaterial({
    name: 'MAT_BaseCotton',
    map: cottonMaps.map,
    bumpMap: cottonMaps.bumpMap,
    bumpScale: 0.012,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.48,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color('#ffffff'),
    side: THREE.DoubleSide,
  });
  const cottonTrimMat = new THREE.MeshStandardMaterial({
    name: 'MAT_BaseCottonTrim',
    color: new THREE.Color('#cfd3da'),
    roughness: 0.9,
  });

  disposables.push(
    skinMat,
    faceTex,
    faceMat,
    irisTex,
    irisMat,
    lashMat,
    browMat,
    hairMaps.map,
    hairMaps.bumpMap,
    hairMat,
    cottonMaps.map,
    cottonMaps.bumpMap,
    cottonMat,
    cottonTrimMat
  );

  const bodyParts: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  const compose = (
    px: number,
    py: number,
    pz: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1
  ) => {
    euler.set(rx, ry, rz);
    quat.setFromEuler(euler);
    pos.set(px, py, pz);
    scl.set(sx, sy, sz);
    mat4.compose(pos, quat, scl);
    return mat4.clone();
  };

  // Straight natural youth torso
  bodyParts.push(prepGeoForMerge(makeTorsoGeometry()));

  // Soft slender neck
  const neckGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.072, 2.26),
      new THREE.Vector2(0.062, 2.34),
      new THREE.Vector2(0.064, 2.46),
      new THREE.Vector2(0.082, 2.52),
    ],
    24
  );
  neckGeo.computeVertexNormals();
  bodyParts.push(prepGeoForMerge(neckGeo));

  // Legs, bare feet & wide ~32° A-pose arms with splayed fingers
  const legPts = [
    new THREE.Vector2(0.0, 0.068),
    new THREE.Vector2(0.056, 0.085),
    new THREE.Vector2(0.054, 0.16),
    new THREE.Vector2(0.072, 0.34),
    new THREE.Vector2(0.088, 0.52),
    new THREE.Vector2(0.076, 0.68),
    new THREE.Vector2(0.082, 0.75),
    new THREE.Vector2(0.098, 0.98),
    new THREE.Vector2(0.118, 1.24),
    new THREE.Vector2(0.116, 1.44),
    new THREE.Vector2(0.0, 1.50),
  ];

  for (const side of [-1, 1] as const) {
    const lGeo = new THREE.LatheGeometry(legPts, 30);
    lGeo.scale(0.96, 1.0, 1.03);
    lGeo.computeVertexNormals();
    bodyParts.push(prepGeoForMerge(lGeo, compose(side * DOLL_ANCHORS.legX, 0, 0)));

    // Bare foot with subtle 6° natural outward angle
    const fx = side * DOLL_ANCHORS.legX;
    const fM = compose(fx, 0.04, 0.018, 0, side * 0.09, 0);
    bodyParts.push(
      prepGeoForMerge(
        new THREE.SphereGeometry(0.052, 16, 12),
        fM.clone().multiply(compose(0, 0.01, 0.02, 0, 0, 0, 0.9, 0.76, 1.42))
      )
    );
    bodyParts.push(
      prepGeoForMerge(
        new THREE.CapsuleGeometry(0.045, 0.1, 8, 12),
        fM.clone().multiply(compose(0, -0.01, 0.072, Math.PI / 2, 0, 0, 1.04, 1, 0.65))
      )
    );
    const toeXs = [-0.034, -0.015, 0.002, 0.019, 0.034];
    const toeLens = [0.024, 0.022, 0.019, 0.016, 0.013];
    toeXs.forEach((tx, idx) => {
      const xPos = side === -1 ? -tx : tx;
      bodyParts.push(
        prepGeoForMerge(
          new THREE.SphereGeometry(0.0135 - idx * 0.001, 10, 8),
          fM.clone().multiply(
            compose(xPos, -0.018, 0.14 + toeLens[idx] * 0.35, 0, 0, 0, 0.96, 0.72, 1.18)
          )
        )
      );
    });

    // Shoulder & wide A-pose arm
    bodyParts.push(
      prepGeoForMerge(
        new THREE.SphereGeometry(0.068, 18, 14),
        compose(side * 0.235, 2.21, -0.01, 0, 0, 0, 1, 0.92, 0.92)
      )
    );
    const armCurve = getArmCurve(side);
    const segs = 24;
    const radSegs = 14;
    const frames = armCurve.computeFrenetFrames(segs, false);
    const ap: number[] = [];
    const an: number[] = [];
    const au: number[] = [];
    const ai: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = armCurve.getPointAt(t);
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
        ap.push(pt.x + r * nx, pt.y + r * ny, pt.z + r * nz);
        an.push(nx, ny, nz);
        au.push(t, j / radSegs);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i * (radSegs + 1) + j;
        const b = (i + 1) * (radSegs + 1) + j;
        const c = (i + 1) * (radSegs + 1) + (j + 1);
        const d = i * (radSegs + 1) + (j + 1);
        ai.push(a, b, d, b, c, d);
      }
    }
    const armGeo = new THREE.BufferGeometry();
    armGeo.setAttribute('position', new THREE.Float32BufferAttribute(ap, 3));
    armGeo.setAttribute('normal', new THREE.Float32BufferAttribute(an, 3));
    armGeo.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2));
    armGeo.setIndex(ai);
    bodyParts.push(prepGeoForMerge(armGeo));

    // Open relaxed hand + 5 separated fingers
    const handM = compose(side * 0.652, 1.38, 0.034, 0.06, 0, side * 0.42);
    bodyParts.push(
      prepGeoForMerge(
        new THREE.SphereGeometry(0.038, 12, 10),
        handM.clone().multiply(compose(0, 0, 0, 0, 0, 0, 0.62, 1.18, 1.04))
      )
    );
    const fSpecs: [number, number, number][] = [
      [-0.025, 0.068, 0.045],   // Pinky
      [-0.008, 0.087, 0.015],   // Ring
      [0.009, 0.097, 0.0],      // Middle (longest)
      [0.025, 0.085, -0.025],   // Index
    ];
    for (const [fz, shaft, tilt] of fSpecs) {
      const cy = -0.028 - shaft * 0.5;
      bodyParts.push(
        prepGeoForMerge(
          new THREE.CapsuleGeometry(0.0078, shaft, 6, 8),
          handM.clone().multiply(compose(side * 0.003, cy, fz, tilt, 0, 0))
        )
      );
    }
    bodyParts.push(
      prepGeoForMerge(
        new THREE.CapsuleGeometry(0.0086, 0.054, 6, 8),
        handM.clone().multiply(compose(side * 0.005, -0.019, 0.043, -0.44, 0, 0))
      )
    );

    // Cute rounded ears peeking below side hair
    bodyParts.push(
      prepGeoForMerge(
        new THREE.SphereGeometry(0.056, 12, 10),
        compose(side * 0.318, DOLL_ANCHORS.headCenterY - 0.018, -0.022, 0, side * -0.22, 0, 0.45, 1.08, 0.78)
      )
    );
  }

  const mergedBodyGeo = mergeGeometries(bodyParts, false)!;
  bodyParts.forEach((g) => g.dispose());

  const segments: BoneSegment[] = [
    { boneIndex: boneIdx('Hips'), a: worldPos('Hips'), b: worldPos('Spine'), weightBoost: 1.3 },
    { boneIndex: boneIdx('Spine'), a: worldPos('Spine'), b: worldPos('Spine2'), weightBoost: 1.2 },
    { boneIndex: boneIdx('Spine2'), a: worldPos('Spine2'), b: worldPos('Neck'), weightBoost: 1.2 },
    { boneIndex: boneIdx('Neck'), a: worldPos('Neck'), b: worldPos('Head'), weightBoost: 1.4 },
    { boneIndex: boneIdx('Head'), a: worldPos('Head'), b: new THREE.Vector3(0, 3.05, 0), weightBoost: 1.6 },
  ];
  for (const suf of ['L', 'R'] as const) {
    segments.push(
      { boneIndex: boneIdx(`Shoulder_${suf}`), a: worldPos(`Shoulder_${suf}`), b: worldPos(`UpperArm_${suf}`) },
      { boneIndex: boneIdx(`UpperArm_${suf}`), a: worldPos(`UpperArm_${suf}`), b: worldPos(`ForeArm_${suf}`) },
      { boneIndex: boneIdx(`ForeArm_${suf}`), a: worldPos(`ForeArm_${suf}`), b: worldPos(`Hand_${suf}`) },
      { boneIndex: boneIdx(`Hand_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Middle_${suf}`), weightBoost: 1.2 },
      { boneIndex: boneIdx(`Thumb_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Thumb_${suf}`) },
      { boneIndex: boneIdx(`Index_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Index_${suf}`) },
      { boneIndex: boneIdx(`Middle_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Middle_${suf}`) },
      { boneIndex: boneIdx(`Ring_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Ring_${suf}`) },
      { boneIndex: boneIdx(`Pinky_${suf}`), a: worldPos(`Hand_${suf}`), b: worldPos(`Pinky_${suf}`) },
      { boneIndex: boneIdx(`UpLeg_${suf}`), a: worldPos(`UpLeg_${suf}`), b: worldPos(`Leg_${suf}`), weightBoost: 1.1 },
      { boneIndex: boneIdx(`Leg_${suf}`), a: worldPos(`Leg_${suf}`), b: worldPos(`Foot_${suf}`) },
      { boneIndex: boneIdx(`Foot_${suf}`), a: worldPos(`Foot_${suf}`), b: worldPos(`Toe_${suf}`), weightBoost: 1.2 },
      { boneIndex: boneIdx(`Toe_${suf}`), a: worldPos(`Toe_${suf}`), b: worldPos(`Toe_${suf}`).clone().add(new THREE.Vector3(0, 0, 0.06)) }
    );
  }

  applySkinWeights(mergedBodyGeo, segments);

  const skeleton = new THREE.Skeleton(bones);
  const bodySkinned = new THREE.SkinnedMesh(mergedBodyGeo, skinMat);
  bodySkinned.name = 'Doll_Base_Body';
  bodySkinned.castShadow = true;
  bodySkinned.receiveShadow = true;
  bodySkinned.bind(skeleton);
  root.add(bodySkinned);
  disposables.push(mergedBodyGeo);

  // Sweet Rounded Head Mesh with face texture
  const headGeo = new THREE.SphereGeometry(0.312, 48, 38);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i) * 1.04;
    let y = hp.getY(i) * 1.06;
    let z = hp.getZ(i) * 0.99;
    if (y < 0) {
      const t = Math.min(1, -y / 0.32);
      x *= 1 - t * 0.14;
      z *= 1 - t * 0.08;
    }
    if (y < 0.01 && y > -0.17 && z > 0.08) {
      x *= 1.03;
      z *= 1.03;
    }
    if (z > 0.16 && y > -0.07 && y < 0.09) {
      const dL = Math.hypot(x + 0.122, y - 0.005);
      const dR = Math.hypot(x - 0.122, y - 0.005);
      const dMin = Math.min(dL, dR);
      if (dMin < 0.115) {
        z -= Math.cos((dMin / 0.115) * (Math.PI / 2)) * 0.028;
      }
    }
    hp.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  headGeo.rotateY(-Math.PI / 2);
  headGeo.translate(0, DOLL_ANCHORS.headCenterY, 0);
  applySkinWeights(headGeo, segments, boneIdx('Head'));
  const headMesh = new THREE.SkinnedMesh(headGeo, faceMat);
  headMesh.name = 'Doll_Head';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headMesh.bind(skeleton);
  root.add(headMesh);
  disposables.push(headGeo);

  // Cute upturned button nose
  const noseGeos: THREE.BufferGeometry[] = [];
  noseGeos.push(
    prepGeoForMerge(
      new THREE.SphereGeometry(0.032, 16, 12),
      compose(0, DOLL_ANCHORS.headCenterY - 0.068, 0.312, 0, 0, 0, 1.02, 0.78, 1.08)
    )
  );
  noseGeos.push(
    prepGeoForMerge(
      new THREE.CapsuleGeometry(0.017, 0.048, 8, 10),
      compose(0, DOLL_ANCHORS.headCenterY - 0.038, 0.292, -0.45, 0, 0)
    )
  );
  const mergedNose = mergeGeometries(noseGeos, false)!;
  noseGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedNose, segments, boneIdx('Head'));
  const noseSkinned = new THREE.SkinnedMesh(mergedNose, skinMat);
  noseSkinned.name = 'Doll_Nose';
  noseSkinned.bind(skeleton);
  root.add(noseSkinned);
  disposables.push(mergedNose);

  // Symmetrical natural eyes gazing straight ahead with soft eyelids
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lidGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const browGeos: THREE.BufferGeometry[] = [];
  const eyeDisposables: { dispose: () => void }[] = [];

  for (const side of [-1, 1] as const) {
    const cx = side * 0.118;
    const cy = DOLL_ANCHORS.headCenterY + 0.004;
    const cz = 0.226;

    const eg = new THREE.SphereGeometry(0.084, 28, 22);
    eg.rotateY(-Math.PI / 2);
    eg.translate(cx, cy, cz);
    eyeGeos.push(prepGeoForMerge(eg));

    const eyeWrap = new THREE.Matrix4().compose(
      new THREE.Vector3(cx, cy, cz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * 0.12, 0)),
      new THREE.Vector3(1, 1, 1)
    );

    const upperLid = new THREE.SphereGeometry(0.0875, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.30);
    upperLid.rotateX(0.2);
    upperLid.applyMatrix4(eyeWrap);
    lidGeos.push(prepGeoForMerge(upperLid));

    const lowerLid = new THREE.SphereGeometry(0.0868, 20, 10, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28);
    lowerLid.rotateX(-0.2);
    lowerLid.applyMatrix4(eyeWrap);
    lidGeos.push(prepGeoForMerge(lowerLid));

    const lashGeo = buildTaperedStroke(
      [
        new THREE.Vector3(side * -0.064, 0.008, 0.056),
        new THREE.Vector3(side * -0.032, 0.032, 0.075),
        new THREE.Vector3(side * 0.014, 0.038, 0.079),
        new THREE.Vector3(side * 0.054, 0.025, 0.064),
        new THREE.Vector3(side * 0.076, 0.02, 0.048),
      ],
      (t) => 0.002 + Math.sin(Math.PI * Math.pow(t, 0.85)) * 0.009,
      eyeDisposables
    );
    lashGeo.applyMatrix4(eyeWrap);
    lashGeos.push(prepGeoForMerge(lashGeo));

    const browGeo = buildTaperedStroke(
      [
        new THREE.Vector3(side * 0.058, DOLL_ANCHORS.headCenterY + 0.108, 0.280),
        new THREE.Vector3(side * 0.105, DOLL_ANCHORS.headCenterY + 0.132, 0.275),
        new THREE.Vector3(side * 0.156, DOLL_ANCHORS.headCenterY + 0.130, 0.258),
        new THREE.Vector3(side * 0.194, DOLL_ANCHORS.headCenterY + 0.108, 0.228),
      ],
      (t) => 0.002 + Math.sin(Math.PI * Math.pow(t, 0.72)) * 0.0115 * (1 - t * 0.3),
      eyeDisposables,
      16,
      8
    );
    browGeos.push(prepGeoForMerge(browGeo));
  }
  eyeDisposables.forEach((d) => d.dispose());

  const mergedEyes = mergeGeometries(eyeGeos, false)!;
  eyeGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedEyes, segments, boneIdx('Head'));
  const eyeSkinned = new THREE.SkinnedMesh(mergedEyes, irisMat);
  eyeSkinned.name = 'Doll_Eyes';
  eyeSkinned.bind(skeleton);
  root.add(eyeSkinned);
  disposables.push(mergedEyes);

  const mergedLids = mergeGeometries(lidGeos, false)!;
  lidGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedLids, segments, boneIdx('Head'));
  const lidSkinned = new THREE.SkinnedMesh(mergedLids, skinMat);
  lidSkinned.name = 'Doll_Eyelids';
  lidSkinned.bind(skeleton);
  root.add(lidSkinned);
  disposables.push(mergedLids);

  const mergedLashes = mergeGeometries(lashGeos, false)!;
  lashGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedLashes, segments, boneIdx('Head'));
  const lashSkinned = new THREE.SkinnedMesh(mergedLashes, lashMat);
  lashSkinned.name = 'Doll_Eyelashes';
  lashSkinned.bind(skeleton);
  root.add(lashSkinned);
  disposables.push(mergedLashes);

  const mergedBrows = mergeGeometries(browGeos, false)!;
  browGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedBrows, segments, boneIdx('Head'));
  const browSkinned = new THREE.SkinnedMesh(mergedBrows, browMat);
  browSkinned.name = 'Doll_Eyebrows';
  browSkinned.bind(skeleton);
  root.add(browSkinned);
  disposables.push(mergedBrows);

  // Natural sculpted 3D lips matching live view, skinned rigidly to Head bone
  const lipsGrp = buildSculptedLips(lipHex, disposables);
  lipsGrp.children.forEach((child) => {
    if (child instanceof THREE.Mesh) {
      const lGeo = child.geometry.clone();
      lGeo.translate(0, DOLL_ANCHORS.headCenterY, 0);
      applySkinWeights(lGeo, segments, boneIdx('Head'));
      const lSkinned = new THREE.SkinnedMesh(lGeo, child.material);
      lSkinned.name = `Doll_${child.name}`;
      lSkinned.bind(skeleton);
      root.add(lSkinned);
      disposables.push(lGeo);
    }
  });

  // Signature wavy chestnut hair merged and skinned rigidly to Head bone
  const tempHairDisposables: { dispose: () => void }[] = [];
  const hairGroup = buildModelSheetHairstyle(stIdx, hairMat, tempHairDisposables);
  const hairGeos: THREE.BufferGeometry[] = [];
  hairGroup.updateMatrixWorld(true);
  hairGroup.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      g.translate(0, DOLL_ANCHORS.headCenterY, 0);
      hairGeos.push(prepGeoForMerge(g));
    }
  });
  tempHairDisposables.forEach((d) => d.dispose());
  const mergedHair = mergeGeometries(hairGeos, false)!;
  hairGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedHair, segments, boneIdx('Head'));
  const hairSkinned = new THREE.SkinnedMesh(mergedHair, hairMat);
  hairSkinned.name = 'Doll_Hair';
  hairSkinned.castShadow = true;
  hairSkinned.receiveShadow = true;
  hairSkinned.bind(skeleton);
  root.add(hairSkinned);
  disposables.push(mergedHair);

  // Light-gray ribbed cotton Base Tank Top + Fitted Shorts (exact match to model sheet!)
  const cottonGeos: THREE.BufferGeometry[] = [];
  const tankGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.214, 1.56),
      new THREE.Vector2(0.202, 1.72),
      new THREE.Vector2(0.212, 1.90),
      new THREE.Vector2(0.228, 2.08),
      new THREE.Vector2(0.184, 2.13),
    ],
    38
  );
  tankGeo.scale(1.03, 1.0, 0.745);
  cottonGeos.push(prepGeoForMerge(tankGeo));

  // Tank top shoulder straps
  for (const side of [-1, 1] as const) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.145, 2.09, 0.135),
      new THREE.Vector3(side * 0.142, 2.255, 0.0),
      new THREE.Vector3(side * 0.145, 2.09, -0.135),
    ]);
    const strapGeo = new THREE.TubeGeometry(strapCurve, 18, 0.032, 8, false);
    strapGeo.scale(1.0, 1.0, 0.75);
    cottonGeos.push(prepGeoForMerge(strapGeo));
  }

  // Fitted cotton shorts pelvis + short legs
  const shortsPelvis = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 1.32),
      new THREE.Vector2(0.198, 1.38),
      new THREE.Vector2(0.236, 1.50),
      new THREE.Vector2(0.226, 1.59),
    ],
    38
  );
  shortsPelvis.scale(1.03, 1.0, 0.75);
  cottonGeos.push(prepGeoForMerge(shortsPelvis));
  for (const side of [-1, 1] as const) {
    cottonGeos.push(
      prepGeoForMerge(
        new THREE.CylinderGeometry(0.128, 0.122, 0.24, 24),
        compose(side * DOLL_ANCHORS.legX, 1.38, 0, 0, 0, 0, 0.99, 1.0, 1.06)
      )
    );
  }

  const mergedCotton = mergeGeometries(cottonGeos, false)!;
  cottonGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedCotton, segments);
  const cottonSkinned = new THREE.SkinnedMesh(mergedCotton, cottonMat);
  cottonSkinned.name = 'Doll_Base_CottonSet';
  cottonSkinned.castShadow = true;
  cottonSkinned.receiveShadow = true;
  cottonSkinned.bind(skeleton);
  root.add(cottonSkinned);
  disposables.push(mergedCotton);

  // Subtle stitched hem ribs on tank top & shorts
  const trimGeos: THREE.BufferGeometry[] = [];
  trimGeos.push(
    prepGeoForMerge(
      new THREE.TorusGeometry(0.214, 0.008, 8, 38),
      compose(0, 1.565, 0, Math.PI / 2, 0, 0, 1.03, 0.745, 1.0)
    )
  );
  for (const side of [-1, 1] as const) {
    trimGeos.push(
      prepGeoForMerge(
        new THREE.TorusGeometry(0.123, 0.007, 8, 24),
        compose(side * DOLL_ANCHORS.legX, 1.265, 0, Math.PI / 2, 0, 0, 0.99, 1.06, 1.0)
      )
    );
  }
  const mergedTrim = mergeGeometries(trimGeos, false)!;
  trimGeos.forEach((g) => g.dispose());
  applySkinWeights(mergedTrim, segments);
  const trimSkinned = new THREE.SkinnedMesh(mergedTrim, cottonTrimMat);
  trimSkinned.name = 'Doll_Base_Trim';
  trimSkinned.bind(skeleton);
  root.add(trimSkinned);
  disposables.push(mergedTrim);

  return {
    root,
    skeleton,
    bones: boneMap,
    boneCount: bones.length,
    headLengths: 5.25,
    dispose: () => {
      skeleton.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}

export function exportDollBaseGlb(o: OutfitState = START_OUTFIT): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const rig = buildRiggedDollBase(o, 4);
    const exporter = new GLTFExporter();
    exporter.parse(
      rig.root,
      (result) => {
        rig.dispose();
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('GLTFExporter did not return binary GLB data.'));
        }
      },
      (err) => {
        rig.dispose();
        reject(err);
      },
      { binary: true }
    );
  });
}

export async function downloadDollBaseGlb(o: OutfitState = START_OUTFIT): Promise<number> {
  const buf = await exportDollBaseGlb(o);
  const blob = new Blob([buf], { type: 'model/gltf-binary' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'I_AM_A_DOLL_base_body.glb';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return buf.byteLength;
}
