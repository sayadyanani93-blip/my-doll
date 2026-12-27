# I AM A DOLL — Original 3D Fashion Doll Production Specification (Blender -> glTF/GLB -> Three.js)

This specification defines an original, collectible-quality 3D fashion doll character and modular clothing system ready for real-time browser rendering in Three.js.

## 1. Copyright & Design Direction
- Completely **original** character sculpture (do not copy Barbie, Silkstone, Bratz, Rainbow High, or any copyrighted mesh/texture).
- Aesthetic: Sophisticated boutique collectible fashion doll — soft oval face, calm friendly expression, satin vinyl/porcelain skin finish, expressive glossy eyes with realistic iris depth, graceful A-pose proportions without exaggerated anatomy.

## 2. Scene Units, Axis & Orientation (Blender 4.x)
- **Units:** Metric (`1.0 unit = 1 meter`)
- **Character Height:** `1.65 m` (standardized for clean sculpting & rigging; the Three.js loader scales automatically so total height is `3.25` scene units and feet touch `y = 0`).
- **Facing Direction:** Front faces **`-Y` in Blender** (exports to **`+Z` in glTF / Three.js**).
- **Origin / Pivot:** World origin `(0, 0, 0)` centered directly between the feet, flat on the floor plane.
- **Pose:** Neutral **A-pose** (arms angled downward ~`35°–40°` from torso, palms gently facing thighs, fingers slightly relaxed and separated, knees straight with slight natural bend, feet shoulder-width `~0.14 m` apart).
- **Apply Transforms:** `Ctrl+A -> All Transforms` (`Scale = 1,1,1`, `Rotation = 0,0,0`) before rigging and export.

## 3. Canonical Rig / Skeleton Hierarchy
All clothing `SkinnedMesh` garments MUST be weighted to this exact armature named `DollArmature` so Three.js can rebind any outfit `.glb` onto the base doll's skeleton without reloading the body.

```text
Root
└── Hips
    ├── Spine
    │   └── Spine1
    │       └── Spine2 (Chest)
    │           ├── Neck
    │           │   └── Head
    │           │       ├── Eye_L
    │           │       ├── Eye_R
    │           │       └── Jaw
    │           ├── Shoulder_L
    │           │   └── UpperArm_L
    │           │       └── ForeArm_L
    │           │           └── Hand_L
    │           │               ├── Thumb1_L -> Thumb2_L -> Thumb3_L
    │           │               ├── Index1_L -> Index2_L -> Index3_L
    │           │               ├── Middle1_L -> Middle2_L -> Middle3_L
    │           │               ├── Ring1_L -> Ring2_L -> Ring3_L
    │           │               └── Pinky1_L -> Pinky2_L -> Pinky3_L
    │           └── Shoulder_R
    │               └── UpperArm_R
    │                   └── ForeArm_R
    │                       └── Hand_R
    │                           ├── Thumb1_R -> Thumb2_R -> Thumb3_R
    │                           ├── Index1_R -> Index2_R -> Index3_R
    │                           ├── Middle1_R -> Middle2_R -> Middle3_R
    │                           ├── Ring1_R -> Ring2_R -> Ring3_R
    │                           └── Pinky1_R -> Pinky2_R -> Pinky3_R
    ├── UpLeg_L
    │   └── Leg_L
    │       └── Foot_L
    │           └── ToeBase_L
    └── UpLeg_R
        └── Leg_R
            └── Foot_R
                └── ToeBase_R
```

### Rigid Accessory Bone Sockets
Accessories exported as static meshes (or single-bone meshes) attach directly to:
| Accessory | Bone Socket |
|---|---|
| Hair, Crowns, Tiaras, Hats, Bows, Flowers, Earrings, Glasses, Headphones | `Head` |
| Necklaces, Scarves | `Spine2` (or `Neck`) |
| Wings | `Spine2` |
| Magic Wand | `Hand_L` |
| Watch | `Hand_R` (wrist offset) |
| Bracelet | `Hand_L` (wrist offset) |
| Handbag | `Hand_R` |

## 4. Polycount & Optimization Budgets (Browser-Ready)
| Asset Type | Target Triangles | Max Texture Size |
|---|---|---|
| Base Doll Body (`doll_base.glb`, incl. face, eyes, lashes, teeth, nails) | 18,000 – 26,000 tris | 2048×2048 (Body/Face), 1024×1024 (Iris) |
| Hairstyle (per style) | 6,000 – 12,000 tris | 1024×1024 (Alpha-tested strand cards or sculpted clumps) |
| Dress / Gown | 5,000 – 11,000 tris | 1024×1024 (Color + Normal + ORM) |
| Top / Bottom | 2,500 – 5,000 tris | 1024×1024 |
| Coat / Jacket | 3,500 – 6,500 tris | 1024×1024 |
| Shoes (pair) | 2,000 – 4,000 tris | 1024×1024 |
| Bag / Accessories | 600 – 2,800 tris | 512×512 – 1024×1024 |

## 5. PBR Materials & Canonical Naming
Use **Principled BSDF** with glTF-compatible PBR maps (`BaseColor` sRGB, `Normal` Linear OpenGL, `ORM` packed Linear: R=AO, G=Roughness, B=Metalness). The Three.js loader detects these exact material names for live color customization:

| Material Name | Purpose | Suggested PBR Settings |
|---|---|---|
| `MAT_Skin` | Face, neck, torso, limbs | Satin-matte vinyl/porcelain (`Roughness 0.44–0.52`, `Metalness 0.0`, subtle warm `Sheen`) — tinted live by skin selector |
| `MAT_Sclera` | Eye whites | `Roughness 0.08`, soft white `#fcf8fb` with delicate upper-lid AO |
| `MAT_Iris` | Left & right eye irises | Detailed radial iris map (`Roughness 0.06`) — tinted live by eye selector |
| `MAT_Cornea` | Outer transparent glass cornea dome | `Transmission` or `Alpha 0.12`, `Roughness 0.03`, `IOR 1.45`, glossy specular reflections |
| `MAT_Eyelashes` | Separate lash cards/strands | `Alpha Clip` (`0.5`), matte dark brown/black (`Roughness 0.55`) |
| `MAT_Eyebrows` | Separate brow mesh or decal | Soft hair-colored stroke (`Roughness 0.65`) — tinted live by hair selector |
| `MAT_Lips` | Sculpted lip surface | Satin-gloss (`Roughness 0.22–0.28`, `Clearcoat 0.75`) — tinted live by lip selector |
| `MAT_Eyeshadow` | Optional eyelid overlay mesh | Hidden when `none`, `Alpha 0.65`, tinted live by eyeshadow selector |
| `MAT_Nails` | Fingernails & toenails | Gloss lacquer (`Roughness 0.15`, `Clearcoat 1.0`) — tinted live by nail selector |
| `MAT_Hair` | All interchangeable hairstyles | Hair strand anisotropic texture + normal map (`Roughness 0.34–0.44`) — tinted live by hair selector |
| `MAT_Socks` | Optional sock mesh (`sock_base`) | Ribbed cotton knit (`Roughness 0.85`), tinted live by sock selector |
| `MAT_Fabric_*` | Garments (silk, denim, lace, knit, tulle, sequin) | Real seams, stitching normal maps, folded cloth curvature |
| `MAT_Metal_Gold` / `MAT_Metal_Silver` | Crowns, buckles, jewelry | `Metalness 0.92–0.98`, `Roughness 0.16–0.24` |
| `MAT_Gem` | Crown & pendant stones | High gloss (`Roughness 0.06`, `Clearcoat 1.0`) |

## 6. Anti-Clipping & Garment Layering Rules
1. **Base Clearance Offsets:**
   - Layer 0 — Skin / Underwear (`0 mm`)
   - Layer 1 — Socks (`+1.2 mm`)
   - Layer 2 — Tops / Bottoms / Dresses (`+2.0 – 3.0 mm` radial offset via Blender *Solidify/Displace*)
   - Layer 3 — Belts / Waist ribbons (`+3.5 mm`)
   - Layer 4 — Jackets / Coats (`+5.0 – 6.5 mm` so coats cleanly clear tops/dresses underneath)
   - Layer 5 — Shoes (`+2.0 mm` ankle collar clearance; sole flat on `z = 0` in Blender)
2. **Weight Transfer:** Copy vertex weights from `DollBody` to each garment using Blender's **Data Transfer** modifier (*Nearest Face Interpolated*, *Vertex Data -> Vertex Groups*), then smooth weights on skirts and shoulders. For long ballgowns, reduce thigh influence below mid-thigh and blend smoothly to prevent pinching.
3. **Separate Faces / Backface Safety:** Keep cuffs, collars, and skirt hems modeled with slight thickness (real rim edge, no razor-thin single planes).

## 7. Modular GLB File Naming Matrix (Matches `I AM A DOLL` Game IDs)
Upload these exact filenames inside the game's **«3D GLB մոդելներ»** panel (stored locally in IndexedDB):

### Core Base Model
- `doll_base.glb` (Required — switches the 3D stage to the real GLB rigged character!)

### Hairstyles (`hair-1`..`hair-7`)
- `hair-1.glb` — Երկար (Long)
- `hair-2.glb` — Կարճ (Bob)
- `hair-3.glb` — Փնջով (Bun)
- `hair-4.glb` — Պոչիկ (Ponytail)
- `hair-5.glb` — Երկու պոչ (Twin pigtails)
- `hair-6.glb` — Հյուսեր (Braids)
- `hair-7.glb` — Գանգուր (Curly)

### Dresses (`dress-1`..`dress-14`)
- `dress-1.glb` — Վարդագույն երազ
- `dress-2.glb` — Արքայադուստր
- `dress-3.glb` — Ամառային
- `dress-4.glb` — Անանուխ
- `dress-5.glb` — Երեկոյան
- `dress-6.glb` — Երկնագույն
- `dress-7.glb` — Հարսանեկան
- `dress-8.glb` — Պարահանդեսի
- `dress-9.glb` — Ծնունդի
- `dress-10.glb` — Բալետային
- `dress-11.glb` — Ջրահարս
- `dress-12.glb` — Ամանորյա
- `dress-13.glb` — Ոսկե փայլ
- `dress-14.glb` — Աստղալից գիշեր

### Tops (`top-1`..`top-5`), Bottoms (`bottom-1`..`bottom-5`), Coats (`coat-1`..`coat-3`)
- `top-1.glb` .. `top-5.glb`
- `bottom-1.glb` .. `bottom-5.glb`
- `coat-1.glb` .. `coat-3.glb`

### Shoes (`shoe-1`..`shoe-4`) & Bags (`bag-1`..`bag-3`)
- `shoe-1.glb` .. `shoe-4.glb`
- `bag-1.glb` .. `bag-3.glb`

### Accessories (`acc-1`..`acc-18`)
- `acc-1.glb` .. `acc-18.glb`

## 8. Blender glTF 2.0 Export Settings
1. Select **Format:** `glTF Binary (.glb)`
2. **Include:** `Selected Objects` (export base body + armature in `doll_base.glb`; export each garment mesh with the same armature for skinned garments, or solo for bone-socket accessories).
3. **Transform:** Enable `+Y Up`.
4. **Geometry:** Apply Modifiers (keep Armature unapplied!), include `UVs`, `Normals`, `Tangents` (for normal maps).
5. **Materials:** `Export`, Images `Automatic` (PNG/JPEG embedded inside `.glb`).
6. **Skinning:** Enable `Skinning` + `Include All Bone Influences` (`max 4` per vertex recommended for WebGL speed).
7. **Compression (optional):** Draco compression supported if `DRACOLoader` is enabled; standard uncompressed `.glb` works directly out of the box with zero external decoder requests.
