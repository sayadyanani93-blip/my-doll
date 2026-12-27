import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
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
  WearableCategory,
  layerId,
} from '../data/dollCatalog';

export interface GlbBoneMap {
  [name: string]: THREE.Bone;
}

export interface GlbDollRig {
  root: THREE.Group;
  skeleton: THREE.Skeleton | null;
  bones: GlbBoneMap;
  headBone: THREE.Bone | null;
  chestBone: THREE.Bone | null;
  equippedGroup: THREE.Group;
  boneCount: number;
  missingRecommendedBones: string[];
  dispose: () => void;
}

export const RECOMMENDED_BONES = [
  'Root',
  'Hips',
  'Spine',
  'Spine2',
  'Neck',
  'Head',
  'Shoulder_L',
  'UpperArm_L',
  'ForeArm_L',
  'Hand_L',
  'Shoulder_R',
  'UpperArm_R',
  'ForeArm_R',
  'Hand_R',
  'UpLeg_L',
  'Leg_L',
  'Foot_L',
  'UpLeg_R',
  'Leg_R',
  'Foot_R',
] as const;

const RIGID_ACCESSORY_SOCKETS: Record<number, { bone: string; offset?: [number, number, number] }> = {
  0: { bone: 'Head' }, // Ժապավեն
  1: { bone: 'Head' }, // Թագ
  2: { bone: 'Head' }, // Ծաղիկ
  3: { bone: 'Head' }, // Ակնոց
  4: { bone: 'Spine2' }, // Վզնոց
  5: { bone: 'Head' }, // Ականջօղեր
  6: { bone: 'Hand_L' }, // Ապարանջան
  7: { bone: 'Head' }, // Գլխարկ
  8: { bone: 'Spine2' }, // Թևեր
  9: { bone: 'Hand_L' }, // Կախարդական փայտիկ
  10: { bone: 'Spine2' }, // Շարֆ
  11: { bone: 'Hips' }, // Գոտի
  12: { bone: 'Head' }, // Ականջակալ
  13: { bone: 'Hand_R' }, // Ժամացույց
  14: { bone: 'Head' }, // Մարգարտյա թագ
  15: { bone: 'Head' }, // Սրտիկ թագ
  16: { bone: 'Head' }, // Ծաղկեպսակ
  17: { bone: 'Head' }, // Աստղային թագ
};

const loader = new GLTFLoader();

export function parseGlbDataUrl(dataUrl: string): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    try {
      const base64Index = dataUrl.indexOf(',');
      const base64 = base64Index >= 0 ? dataUrl.slice(base64Index + 1) : dataUrl;
      const binary = atob(base64);
      const len = binary.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
      loader.parse(bytes.buffer, '', resolve, reject);
    } catch (err) {
      reject(err);
    }
  });
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        m.dispose();
      }
    }
  });
}

function configureMaterials(obj: THREE.Object3D, maxAnisotropy: number, castShadow = true) {
  obj.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = castShadow;
    child.receiveShadow = true;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
        if (m.map) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.anisotropy = maxAnisotropy;
        }
        if (m.normalMap) m.normalMap.anisotropy = maxAnisotropy;
        if (m.roughnessMap) m.roughnessMap.anisotropy = maxAnisotropy;
        m.needsUpdate = true;
      }
    }
  });
}

/**
 * Rebinds any SkinnedMesh inside a modular clothing GLB to the base doll skeleton
 * by matching bone names.
 */
function rebindSkinnedMeshesToBaseSkeleton(
  garmentScene: THREE.Object3D,
  baseSkeleton: THREE.Skeleton,
  baseBones: GlbBoneMap
) {
  const newBonesCache = new Map<THREE.Bone, THREE.Bone>();

  garmentScene.traverse((child) => {
    if (!(child instanceof THREE.SkinnedMesh)) return;
    const oldSkel = child.skeleton;
    if (!oldSkel) return;

    const mappedBones: THREE.Bone[] = oldSkel.bones.map((oldBone) => {
      const existing = newBonesCache.get(oldBone);
      if (existing) return existing;
      const match = baseBones[oldBone.name];
      if (match) {
        newBonesCache.set(oldBone, match);
        return match;
      }
      return oldBone;
    });

    const reboundSkeleton = new THREE.Skeleton(mappedBones, oldSkel.boneInverses);
    child.bind(reboundSkeleton, child.bindMatrix);
    // Keep reference aligned with base skeleton transforms
    if (mappedBones.length === baseSkeleton.bones.length) {
      child.frustumCulled = false;
    }
  });
}

/**
 * Live-tints canonical PBR materials on the loaded base doll & hair GLBs
 * (MAT_Skin, MAT_Hair, MAT_Iris, MAT_Lips, MAT_Eyebrows, MAT_Eyeshadow, MAT_Nails, MAT_Socks).
 */
export function applyLookToGlbRig(rig: GlbDollRig, o: OutfitState) {
  const look = o.look || START_OUTFIT.look;
  const skinHex = SKINS[look[0] || 0]?.[0] ?? SKINS[0][0];
  const hairHex = HAIRS[look[1] || 0]?.[0] ?? HAIRS[0][0];
  const eyeHex = EYES[look[2] || 0] ?? EYES[0];
  const lipHex = LIPS[look[4] || 0] ?? LIPS[0];
  const shadowHex = SHADOWS[look[6] || 0] ?? 'none';
  const nailHex = NAILS[look[7] || 0] ?? 'none';
  const sockHex = SOCKS[look[8] || 0] ?? 'none';

  rig.root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const name = mat.name || '';
      if (name === 'MAT_Skin') mat.color.set(skinHex);
      else if (name === 'MAT_Hair' || name === 'MAT_Eyebrows') mat.color.set(hairHex);
      else if (name === 'MAT_Iris') mat.color.set(eyeHex);
      else if (name === 'MAT_Lips') mat.color.set(lipHex);
      else if (name === 'MAT_Eyeshadow') {
        child.visible = shadowHex !== 'none';
        if (shadowHex !== 'none') mat.color.set(shadowHex);
      } else if (name === 'MAT_Nails') {
        mat.color.set(nailHex === 'none' ? skinHex : nailHex);
      } else if (name === 'MAT_Socks') {
        child.visible = sockHex !== 'none';
        if (sockHex !== 'none') mat.color.set(sockHex);
      }
    }
  });
}

/**
 * Loads `doll_base.glb`, normalizes scale to 3.25 units tall grounded at y=0,
 * extracts the skeleton hierarchy, and validates canonical bones.
 */
export async function loadGlbBaseDoll(
  dataUrl: string,
  maxAnisotropy = 4
): Promise<GlbDollRig> {
  const gltf = await parseGlbDataUrl(dataUrl);
  const root = new THREE.Group();
  const baseScene = gltf.scene;
  configureMaterials(baseScene, maxAnisotropy, true);

  // Normalize height to 3.25 units and ground feet flush at y = 0
  const box = new THREE.Box3().setFromObject(baseScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (size.y > 0.01) {
    const scale = 3.25 / size.y;
    baseScene.scale.setScalar(scale);
    baseScene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  }

  root.add(baseScene);

  const bones: GlbBoneMap = {};
  let firstSkeleton: THREE.Skeleton | null = null;
  baseScene.traverse((obj) => {
    if (obj instanceof THREE.Bone) {
      bones[obj.name] = obj;
    }
    if (!firstSkeleton && obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      firstSkeleton = obj.skeleton;
    }
  });

  const missingRecommendedBones = RECOMMENDED_BONES.filter((name) => !bones[name]);
  const equippedGroup = new THREE.Group();
  baseScene.add(equippedGroup);

  return {
    root,
    skeleton: firstSkeleton,
    bones,
    headBone: bones.Head ?? null,
    chestBone: bones.Spine2 ?? bones.Chest ?? null,
    equippedGroup,
    boneCount: Object.keys(bones).length,
    missingRecommendedBones,
    dispose: () => {
      disposeObject3D(root);
    },
  };
}

/**
 * Loads & attaches all matching modular GLB garments, hairstyle, shoes, bag, and accessories
 * onto the base doll skeleton / bone sockets.
 */
export async function syncGlbOutfit(
  rig: GlbDollRig,
  o: OutfitState,
  glbAssets: Record<string, string>,
  maxAnisotropy = 4
): Promise<string[]> {
  // Clear previously attached outfit pieces
  while (rig.equippedGroup.children.length > 0) {
    const ch = rig.equippedGroup.children[0];
    rig.equippedGroup.remove(ch);
    disposeObject3D(ch);
  }
  // Also clear any bone-attached accessory nodes flagged with userData.isGlbAcc
  Object.values(rig.bones).forEach((bone) => {
    const toRemove = bone.children.filter((c) => c.userData.isGlbAcc);
    for (const c of toRemove) {
      bone.remove(c);
      disposeObject3D(c);
    }
  });

  const look = o.look || START_OUTFIT.look;
  const hairKey = `hair-${(look[3] || 0) + 1}`;
  const desiredKeys: { key: string; socketBone?: string }[] = [];

  if (glbAssets[hairKey]) {
    desiredKeys.push({ key: hairKey, socketBone: 'Head' });
  }

  const pushCat = (cat: WearableCategory, idx: number | null, socketBone?: string) => {
    const id = layerId(cat, idx);
    if (id && glbAssets[id]) desiredKeys.push({ key: id, socketBone });
  };

  if (o.dress == null) {
    pushCat('bottom', o.bottom);
    pushCat('top', o.top);
  } else {
    pushCat('dress', o.dress);
  }
  pushCat('coat', o.coat);
  pushCat('shoe', o.shoe);
  pushCat('bag', o.bag, 'Hand_R');

  for (const accIdx of o.acc) {
    const socket = RIGID_ACCESSORY_SOCKETS[accIdx]?.bone;
    pushCat('acc', accIdx, socket);
  }

  const loaded: string[] = [];

  for (const entry of desiredKeys) {
    const dataUrl = glbAssets[entry.key];
    if (!dataUrl) continue;
    try {
      const gltf = await parseGlbDataUrl(dataUrl);
      const itemScene = gltf.scene;
      configureMaterials(itemScene, maxAnisotropy, true);

      let hasSkinned = false;
      itemScene.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh) hasSkinned = true;
      });

      if (hasSkinned && rig.skeleton) {
        rebindSkinnedMeshesToBaseSkeleton(itemScene, rig.skeleton, rig.bones);
        rig.equippedGroup.add(itemScene);
      } else if (entry.socketBone && rig.bones[entry.socketBone]) {
        itemScene.userData.isGlbAcc = true;
        rig.bones[entry.socketBone].add(itemScene);
      } else {
        rig.equippedGroup.add(itemScene);
      }
      loaded.push(entry.key);
    } catch {
      // skip invalid GLB asset cleanly
    }
  }

  applyLookToGlbRig(rig, o);
  return loaded;
}

export const ALL_GLB_ASSET_KEYS: string[] = [
  'doll_base',
  ...Array.from({ length: 7 }, (_, i) => `hair-${i + 1}`),
  ...Array.from({ length: 14 }, (_, i) => `dress-${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `top-${i + 1}`),
  ...Array.from({ length: 5 }, (_, i) => `bottom-${i + 1}`),
  ...Array.from({ length: 4 }, (_, i) => `shoe-${i + 1}`),
  ...Array.from({ length: 3 }, (_, i) => `bag-${i + 1}`),
  ...Array.from({ length: 3 }, (_, i) => `coat-${i + 1}`),
  ...Array.from({ length: 18 }, (_, i) => `acc-${i + 1}`),
];
