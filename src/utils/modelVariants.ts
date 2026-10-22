import * as THREE from 'three';

// Node name prefixes for the inner top wireless charging surface (becomes white in white variant)
const TOP_SURFACE_PREFIXES = [
  'top-smooth-panel',
  'wireless-pad-outer-ring',
  'wireless-pad-raised-disc',
  'wireless-pad-embossed-bolt',
];

// Node name prefixes & hashes for the top border / outer trim (kept sleek black in both variants)
const TOP_BORDER_PREFIXES = [
  'top-outer-trim',
];

const TOP_BORDER_HASHES = [
  '0eedc6',
  '2039bf',
  '1d0ba4',
  '7308da',
];

// Node name suffixes for bottom base housing below fabric
const BOTTOM_BASE_HASHES = [
  '48d254',
  '64915a',
  '362058',
  '4d19e7',
  '60333a',
  '7610cc',
  '59fa7f',
];

// Node name prefixes for other bottom parts (vents, feet, rear capsule, mounting strip)
const BOTTOM_PREFIXES = [
  'Recessed bottom vent',
  'Vent molded edge',
  'bottom-foot-collar',
  'bottom-foot-seam',
  'bottom-foot-rubber-pad',
  'rear-io-molded-capsule',
  'Solid front control mounting strip',
];

let cachedSpeakerLedTexture: THREE.CanvasTexture | null = null;

function getSpeakerLedGradientTexture(): THREE.CanvasTexture {
  if (cachedSpeakerLedTexture) return cachedSpeakerLedTexture;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Vertical gradient matching og_product_images/speaker-black.png:
    // Bottom (y=256, v=0 at fabric interface) -> Top (y=0, v=1 under top bezel)
    const grad = ctx.createLinearGradient(0, 256, 0, 0);
    grad.addColorStop(0.00, '#001d73'); // Deep royal blue shadow seam at fabric
    grad.addColorStop(0.12, '#0047fa'); // Transition
    grad.addColorStop(0.40, '#0a84ff'); // Lighter electric cobalt blue core
    grad.addColorStop(0.65, '#006ef5'); // Luminous sapphire
    grad.addColorStop(0.85, '#0033b8'); // Translucent blue
    grad.addColorStop(1.00, '#040d28'); // Smoked acrylic upper edge

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedSpeakerLedTexture = tex;
  return tex;
}

/**
 * Traverses speaker model scene, deepens the fabric tone, configures
 * dual-variant (Black / White) materials on the inner top charging surface,
 * bottom base, and speaker fabric, keeps the top border black, and makes lighting parts invisible.
 */
export function setupSpeakerModel(content: THREE.Object3D) {
  content.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const name = mesh.name || '';
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];

    // 1. Digital LED clock display (crisp pure white numerals glowing matching speaker-black.png)
    if (name.includes('clear-front-led-clock') || mesh.name === 'clear-front-led-clock') {
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial;
        if (m) {
          m.transparent = true;
          m.opacity = 1.0;
          m.color.setRGB(1.0, 1.0, 1.0);
          m.emissive = new THREE.Color(0xffffff);
          m.emissiveMap = m.map;
          m.emissiveIntensity = 1.6;
          m.roughness = 0.25;
          m.depthWrite = false;
          m.polygonOffset = true;
          m.polygonOffsetFactor = -2.0;
          m.polygonOffsetUnits = -2.0;
          m.needsUpdate = true;
        }
      });
      return;
    }

    // 2. Control button icons (pure white symbols matching speaker-black.png)
    if (name.includes('clear-front-button-symbol') || mesh.name.includes('clear-front-button-symbol')) {
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial;
        if (m && m.map) {
          m.transparent = true;
          m.opacity = 1.0;
          m.color.setRGB(1.0, 1.0, 1.0);
          m.emissive = new THREE.Color(0xffffff);
          m.emissiveMap = m.map;
          m.emissiveIntensity = 0.90;
          m.depthWrite = false;
          m.polygonOffset = true;
          m.polygonOffsetFactor = -2.0;
          m.polygonOffsetUnits = -2.0;
          m.needsUpdate = true;
        }
      });
      return;
    }

    // 3. Acoustic heather grey tweed fabric (matching og_product_images/speaker-black.png hex #82807f to #999797)
    mats.forEach((mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      if (
        m.name === 'Dark enlarged woven fabric' ||
        name.includes('92eb65')
      ) {
        if (m.color) m.color.setRGB(1.35, 1.35, 1.38);
        m.roughness = 0.78;
        m.metalness = 0.0;
        if (m.normalMap) m.normalScale.set(1.4, 1.4);
        m.needsUpdate = true;

        mesh.userData.isSpeakerFabric = true;
        mesh.userData.blackFabricMat = m.clone();
        const whiteFabricMat = m.clone();
        whiteFabricMat.color.setRGB(1.45, 1.48, 1.50);
        whiteFabricMat.roughness = 0.85;
        whiteFabricMat.needsUpdate = true;
        mesh.userData.whiteFabricMat = whiteFabricMat;
      }
    });

    // 4. Top inset light guide: sleek dark acrylic rim
    if (name.startsWith('top-inset-light-guide')) {
      mesh.scale.set(1.045, 1.045, 1.0);
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial;
        if (m) {
          m.color.setRGB(0.08, 0.085, 0.095);
          m.roughness = 0.18;
          m.metalness = 0.18;
          m.needsUpdate = true;
        }
      });
      return;
    }

    // 5. Cobalt Royal Blue LED glow chamber (matching og_product_images/speaker-black.png)
    if (name.includes('51381b')) {
      const geo = mesh.geometry;
      if (geo && geo.attributes.position && !geo.attributes.uv) {
        const pos = geo.attributes.position;
        const count = pos.count;
        const uvs = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const z = pos.getZ(i);
          uvs[i * 2] = (Math.atan2(z, x) / (Math.PI * 2)) + 0.5;
          uvs[i * 2 + 1] = Math.min(1, Math.max(0, (y - 0.413) / (0.489 - 0.413)));
        }
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      }

      const gradTex = getSpeakerLedGradientTexture();
      const ledMat = new THREE.MeshStandardMaterial({
        map: gradTex,
        emissiveMap: gradTex,
        color: new THREE.Color(0x004de6),
        emissive: new THREE.Color(0x006eff),
        emissiveIntensity: 1.25,
        roughness: 0.10, // Glass-smooth acrylic outer lens catching softbox highlight
        metalness: 0.08,
        envMapIntensity: 1.4,
      });
      mesh.material = ledMat;
      ledMat.needsUpdate = true;
      return;
    }

    if (name.includes('476999')) {
      // Upper sapphire acrylic margin of LED band
      const rimMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x05163a),
        emissive: new THREE.Color(0x020c22),
        emissiveIntensity: 0.35,
        roughness: 0.16,
        metalness: 0.12,
        envMapIntensity: 1.3,
      });
      mesh.material = rimMat;
      rimMat.needsUpdate = true;
      return;
    }

    // 6. Control panel button strip: Matte dark slate grey panel (#737272 / #363a42) matching og_product_images
    if (
      mats.some((m) => m?.name === 'Control panel black grey final') ||
      name.includes('Control panel') ||
      name.includes('7610cc')
    ) {
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial;
        if (m && m.color) {
          m.color.setRGB(0.42, 0.44, 0.48);
          m.roughness = 0.72;
          m.metalness = 0.04;
          m.needsUpdate = true;
        }
      });
    }

    // 7. Top border part: sleek deep charcoal-black rim catching softbox specular highlight
    const isTopBorder =
      TOP_BORDER_PREFIXES.some((p) => name.startsWith(p)) ||
      TOP_BORDER_HASHES.some((h) => name.includes(h));

    if (isTopBorder) {
      mats.forEach((mat) => {
        const m = mat as THREE.MeshStandardMaterial;
        if (m && m.color) {
          m.color.setRGB(0.075, 0.075, 0.082); // Balanced deep charcoal-black rim
          m.roughness = 0.20;
          m.metalness = 0.20;
          m.envMapIntensity = 1.4;
          m.needsUpdate = true;
        }
      });
      return;
    }

    // 3. Dual-variant parts: inner top surface & bottom base
    const nodeName = ((mesh.userData && mesh.userData.name) || '').toLowerCase();
    const lowerName = name.toLowerCase();

    const isRing =
      lowerName.includes('wireless-pad-outer-ring') ||
      lowerName === 'gltf_3' ||
      lowerName.includes('gltf_3') ||
      nodeName.includes('wireless-pad-outer-ring');

    const isDisc =
      lowerName.includes('wireless-pad-raised-disc') ||
      lowerName === 'gltf_4' ||
      lowerName.includes('gltf_4') ||
      nodeName.includes('wireless-pad-raised-disc');

    const isBolt =
      lowerName.includes('wireless-pad-embossed-bolt') ||
      lowerName === 'gltf_5' ||
      lowerName.includes('gltf_5') ||
      nodeName.includes('wireless-pad-embossed-bolt');

    const isPanel =
      lowerName.includes('top-smooth-panel') ||
      lowerName === 'gltf_2' ||
      lowerName.includes('gltf_2') ||
      nodeName.includes('top-smooth-panel');

    if (isPanel) {
      mesh.scale.set(1.045, 1.045, 1.0);
    }

    const isTopSurface = isRing || isDisc || isBolt || isPanel;
    const isBottom =
      BOTTOM_BASE_HASHES.some((h) => name.includes(h)) ||
      BOTTOM_PREFIXES.some((p) => name.startsWith(p));

    if (isTopSurface || isBottom) {
      mesh.userData.isSpeakerSurface = isTopSurface;
      mesh.userData.isSpeakerBottom = isBottom;

      // Cache a clone of original default (black) material
      const baseMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      const blackMat = baseMat.clone();
      if (isRing) {
        blackMat.color.setRGB(0.12, 0.13, 0.145);
        blackMat.roughness = 0.45;
        blackMat.metalness = 0.08;
      } else if (isBolt) {
        blackMat.color.setRGB(0.12, 0.13, 0.145);
        blackMat.roughness = 0.40;
        blackMat.metalness = 0.12;
      } else if (isDisc) {
        blackMat.color.setRGB(0.075, 0.078, 0.085);
        blackMat.roughness = 0.50;
        blackMat.metalness = 0.05;
      } else if (isPanel) {
        // Balanced sleek matte charcoal-black charging surface pad
        blackMat.color.setRGB(0.065, 0.065, 0.072);
        blackMat.roughness = 0.52;
        blackMat.metalness = 0.04;
      } else if (isBottom) {
        // Bottom base: sleek dark graphite housing
        blackMat.color.setRGB(0.14, 0.15, 0.165);
        blackMat.roughness = 0.60;
        blackMat.metalness = 0.04;
      }
      mesh.userData.blackMat = blackMat;
      mesh.material = blackMat;

      // Create and configure pristine white material
      const whiteMat = baseMat.clone();
      if (isRing) {
        // Lighting circle ring: defined metallic silver ring with crisp PBR specular highlight
        whiteMat.color.setRGB(0.42, 0.46, 0.52); // Refined metallic silver (#6b7280)
        if (whiteMat.emissive) whiteMat.emissive.setRGB(0, 0, 0);
        whiteMat.roughness = 0.24;
        whiteMat.metalness = 0.60;
        whiteMat.polygonOffset = true;
        whiteMat.polygonOffsetFactor = -6.0;
        whiteMat.polygonOffsetUnits = -6.0;
        mesh.renderOrder = 20;
        if (!mesh.userData.yOffsetApplied) {
          mesh.position.y += 0.003;
          mesh.userData.yOffsetApplied = true;
        }
      } else if (isBolt) {
        // Charging lightning bolt logo: embossed titanium gray showing crisp 3D beveled detail like the black variant
        whiteMat.color.setRGB(0.20, 0.24, 0.28); // Titanium / slate gray (#334155)
        if (whiteMat.emissive) whiteMat.emissive.setRGB(0, 0, 0);
        whiteMat.roughness = 0.26;
        whiteMat.metalness = 0.45;
        whiteMat.polygonOffset = true;
        whiteMat.polygonOffsetFactor = -8.0;
        whiteMat.polygonOffsetUnits = -8.0;
        mesh.renderOrder = 25;
        if (!mesh.userData.yOffsetApplied) {
          mesh.position.y += 0.005;
          mesh.userData.yOffsetApplied = true;
        }
      } else if (isDisc) {
        // Raised charging disc: clean soft-slate pearl silicone pad providing subtle recessed disc depth
        whiteMat.color.setRGB(0.84, 0.87, 0.90);
        if (whiteMat.emissive) whiteMat.emissive.setRGB(0, 0, 0);
        whiteMat.roughness = 0.45;
        whiteMat.metalness = 0.04;
        whiteMat.polygonOffset = true;
        whiteMat.polygonOffsetFactor = -3.0;
        whiteMat.polygonOffsetUnits = -3.0;
        mesh.renderOrder = 15;
        if (!mesh.userData.yOffsetApplied) {
          mesh.position.y += 0.001;
          mesh.userData.yOffsetApplied = true;
        }
      } else if (isPanel) {
        // Surrounding top panel: pristine satin white deck
        whiteMat.color.setRGB(0.95, 0.96, 0.97);
        if (whiteMat.emissive) whiteMat.emissive.setRGB(0, 0, 0);
        whiteMat.roughness = 0.45;
        whiteMat.metalness = 0.02;
      } else if (name.startsWith('Recessed bottom vent') || name.startsWith('Vent molded edge')) {
        // Subtle depth shading in vents
        whiteMat.color.setRGB(0.88, 0.90, 0.92);
        whiteMat.roughness = 0.52;
        whiteMat.metalness = 0.01;
      } else if (name.startsWith('bottom-foot-')) {
        // Foot collars & seams
        whiteMat.color.setRGB(0.90, 0.92, 0.94);
        whiteMat.roughness = 0.45;
        whiteMat.metalness = 0.02;
      } else if (name.startsWith('rear-io-molded-capsule')) {
        // Rear IO molded capsule
        whiteMat.color.setRGB(0.92, 0.94, 0.95);
        whiteMat.roughness = 0.42;
        whiteMat.metalness = 0.02;
      } else if (name.startsWith('Solid front control mounting strip')) {
        // Front control mounting strip behind clock control buttons
        whiteMat.color.setRGB(0.94, 0.95, 0.96);
        whiteMat.roughness = 0.40;
        whiteMat.metalness = 0.02;
      } else {
        // Bottom base housing
        whiteMat.color.setRGB(0.95, 0.96, 0.97);
        whiteMat.roughness = 0.38;
        whiteMat.metalness = 0.02;
      }
      whiteMat.needsUpdate = true;
      mesh.userData.whiteMat = whiteMat;
    }
  });
}

/**
 * Switch the speaker between 'black' (default) and 'white' variants instantly.
 * In white variant, inner top charging surface and bottom base become white,
 * the lighting circle glows cyan on the charging pad, the top border remains
 * sleek black, and the RGB strip on the housing remains active.
 */
export function applySpeakerVariant(root: THREE.Object3D, variant: 'black' | 'white') {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.userData.isSpeakerSurface || mesh.userData.isSpeakerBottom) {
        if (variant === 'white' && mesh.userData.whiteMat) {
          mesh.material = mesh.userData.whiteMat;
        } else if (mesh.userData.blackMat) {
          mesh.material = mesh.userData.blackMat;
        }
      } else if (mesh.userData.isSpeakerFabric) {
        if (variant === 'white' && mesh.userData.whiteFabricMat) {
          mesh.material = mesh.userData.whiteFabricMat;
        } else if (mesh.userData.blackFabricMat) {
          mesh.material = mesh.userData.blackFabricMat;
        }
      }
    }
  });
}

export type BottleVariant = 'sage' | 'pink' | 'aqua' | 'grey';

export interface BottleVariantConfig {
  name: string;
  color: { r: number; g: number; b: number };
  roughness: number;
  metalness: number;
}

export const BOTTLE_VARIANT_CONFIGS: Record<BottleVariant, BottleVariantConfig> = {
  sage: {
    name: 'Sage green',
    // Mint / matcha green matching og_product_images/folding-silicone-water-bottle.jpg (#a8cfa9)
    color: { r: 0.66, g: 0.81, b: 0.66 },
    roughness: 0.85,
    metalness: 0.0,
  },
  pink: {
    name: 'Blush pink',
    // Soft pastel coral pink matching og_product_images/folding-silicone-water-bottle.jpg (#ebb0b5)
    color: { r: 0.92, g: 0.69, b: 0.71 },
    roughness: 0.85,
    metalness: 0.0,
  },
  aqua: {
    name: 'Aqua blue',
    // Turquoise sky aqua matching og_product_images/folding-silicone-water-bottle.jpg (#45c2d6)
    color: { r: 0.27, g: 0.76, b: 0.84 },
    roughness: 0.82,
    metalness: 0.0,
  },
  grey: {
    name: 'Slate grey',
    // Neutral silicone grey matching og_product_images/folding-silicone-water-bottle.jpg (#9ea3ab)
    color: { r: 0.62, g: 0.64, b: 0.67 },
    roughness: 0.85,
    metalness: 0.0,
  },
};

/**
 * Configure 3D materials for the foldable silicone bottle model across all variants.
 * Uses calibrated PBR matte silicone materials that spread completely and evenly
 * across the entire bottle and lid, with zero splash or bleeding artifacts.
 */
export function setupBottleModel(content: THREE.Object3D) {
  content.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const baseMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    if (!baseMat) return;

    mesh.userData.isBottleMesh = true;
    mesh.userData.originalBottleMat = baseMat;

    // Clean up any vertex color attribute on geometry to ensure perfectly uniform shader coverage
    if (mesh.geometry && mesh.geometry.attributes.color) {
      mesh.geometry.deleteAttribute('color');
    }

    // Pre-create dedicated PBR materials for each variant
    const variantMats: Record<string, THREE.MeshStandardMaterial> = {};

    (Object.keys(BOTTLE_VARIANT_CONFIGS) as BottleVariant[]).forEach((vKey) => {
      const cfg = BOTTLE_VARIANT_CONFIGS[vKey];
      const vMat = baseMat.clone();
      vMat.vertexColors = false;
      vMat.color.setRGB(cfg.color.r, cfg.color.g, cfg.color.b);
      vMat.roughness = cfg.roughness;
      vMat.metalness = cfg.metalness;
      vMat.needsUpdate = true;
      variantMats[vKey] = vMat;
    });

    mesh.userData.bottleVariantMats = variantMats;

    // Apply default variant (sage)
    const defaultMat = variantMats['sage'];
    if (defaultMat) {
      mesh.material = defaultMat;
    }
  });
}

/**
 * Apply the selected bottle variant to the 3D model with instant material switch.
 */
export function applyBottleVariant(root: THREE.Object3D, variantId: string) {
  const targetKey = (variantId in BOTTLE_VARIANT_CONFIGS ? variantId : 'sage') as BottleVariant;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.isBottleMesh && mesh.userData.bottleVariantMats) {
      const targetMat = mesh.userData.bottleVariantMats[targetKey];
      if (targetMat) {
        mesh.material = targetMat;
      }
    }
  });
}

export type PremiumCableVariant =
  | 'red'
  | 'navy'
  | 'green'
  | 'black'
  | 'white'
  | 'orange'
  | 'lavender';

export interface PremiumCableVariantConfig {
  name: string;
  color: string;
  textureUrl: string;
  roughness: number;
  metalness: number;
}

export const PREMIUM_CABLE_CONFIGS: Record<PremiumCableVariant, PremiumCableVariantConfig> = {
  red: {
    name: 'Crimson red',
    color: '#c52233',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-red.webp',
    roughness: 0.28,
    metalness: 0.05,
  },
  navy: {
    name: 'Navy blue',
    color: '#1a294a',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-navy.webp',
    roughness: 0.24,
    metalness: 0.08,
  },
  green: {
    name: 'Pine green',
    color: '#2d5a43',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-green.webp',
    roughness: 0.26,
    metalness: 0.06,
  },
  black: {
    name: 'Obsidian black',
    color: '#1f232b',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-black.webp',
    roughness: 0.20,
    metalness: 0.12,
  },
  white: {
    name: 'Pearl white',
    color: '#f5f6f8',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-white.webp',
    roughness: 0.35,
    metalness: 0.02,
  },
  orange: {
    name: 'Sunset orange',
    color: '#f26435',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-orange.webp',
    roughness: 0.28,
    metalness: 0.05,
  },
  lavender: {
    name: 'Soft lavender',
    color: '#c6bfd4',
    textureUrl: '/assets/textures/3-in-1-premium-basecolor-lavender.webp',
    roughness: 0.38,
    metalness: 0.02,
  },
};

const premiumTextureCache: Record<string, THREE.Texture> = {};

/**
 * Configure 3D materials for the 3-in-1 Premium cable across all 7 variants.
 */
export function setupPremiumCableModel(content: THREE.Object3D) {
  const loader = new THREE.TextureLoader();

  content.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const baseMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    if (!baseMat) return;

    if (mesh.name === 'Original body and cables' || (baseMat.name && baseMat.name.includes('tripo_material'))) {
      mesh.userData.isPremiumCableMesh = true;
      mesh.userData.originalPremiumMat = baseMat;

      const variantMats: Record<string, THREE.MeshStandardMaterial> = {};

      (Object.keys(PREMIUM_CABLE_CONFIGS) as PremiumCableVariant[]).forEach((vKey) => {
        const cfg = PREMIUM_CABLE_CONFIGS[vKey];
        const vMat = baseMat.clone();
        vMat.roughness = cfg.roughness;
        vMat.metalness = cfg.metalness;

        if (vKey === 'lavender') {
          vMat.map = baseMat.map;
          vMat.needsUpdate = true;
        } else {
          if (premiumTextureCache[vKey]) {
            vMat.map = premiumTextureCache[vKey];
            vMat.needsUpdate = true;
          } else {
            loader.load(cfg.textureUrl, (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.flipY = false;
              tex.needsUpdate = true;
              premiumTextureCache[vKey] = tex;
              vMat.map = tex;
              vMat.needsUpdate = true;
            });
          }
        }
        variantMats[vKey] = vMat;
      });

      mesh.userData.premiumVariantMats = variantMats;
    }
  });
}

/**
 * Apply the selected premium cable variant to the 3D model.
 */
export function applyPremiumCableVariant(root: THREE.Object3D, variantId: string) {
  const targetKey = (variantId in PREMIUM_CABLE_CONFIGS ? variantId : 'lavender') as PremiumCableVariant;
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.isPremiumCableMesh && mesh.userData.premiumVariantMats) {
      const targetMat = mesh.userData.premiumVariantMats[targetKey];
      if (targetMat) {
        mesh.material = targetMat;
      }
    }
  });
}


export type BasicCableVariant = 'green' | 'red';

export interface BasicCableVariantConfig {
  name: string;
  colorHex: string;
  textureUrl: string;
}

export const BASIC_CABLE_VARIANT_CONFIGS: Record<BasicCableVariant, BasicCableVariantConfig> = {
  green: {
    name: 'Sage green',
    colorHex: '#8fa88e',
    textureUrl: '/assets/models/3-in-1-basic-green.webp',
  },
  red: {
    name: 'Coral red',
    colorHex: '#eb3d3e',
    textureUrl: '/assets/models/3-in-1-basic-red.webp',
  },
};

let cachedGreenCableTexture: THREE.Texture | null = null;
let cachedRedCableTexture: THREE.Texture | null = null;

function loadCableTexture(url: string): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (tex) => {
        tex.flipY = false;
        tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

export function getBasicCableTexture(variant: BasicCableVariant): Promise<THREE.Texture> {
  if (variant === 'green') {
    if (cachedGreenCableTexture) return Promise.resolve(cachedGreenCableTexture);
    return loadCableTexture('/assets/models/3-in-1-basic-green.webp').then((tex) => {
      cachedGreenCableTexture = tex;
      return tex;
    });
  } else {
    if (cachedRedCableTexture) return Promise.resolve(cachedRedCableTexture);
    return loadCableTexture('/assets/models/3-in-1-basic-red.webp').then((tex) => {
      cachedRedCableTexture = tex;
      return tex;
    });
  }
}

/**
 * Configure 3D materials for the 3-in-1 basic cable model across Green and Red variants.
 */
export function setupBasicCableModel(content: THREE.Object3D) {
  content.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const baseMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    if (!baseMat) return;

    // Mesh 0 is the body and cables with material name 'model'
    if (baseMat.name === 'model' || (mesh.name && mesh.name.toLowerCase().includes('body'))) {
      mesh.userData.isCableBody = true;
      mesh.userData.redCableMat = baseMat;

      const greenMat = baseMat.clone();
      mesh.userData.greenCableMat = greenMat;

      getBasicCableTexture('green').then((tex) => {
        greenMat.emissiveMap = tex;
        if (greenMat.map) greenMat.map = tex;
        greenMat.needsUpdate = true;
      });
    }
  });
}

/**
 * Apply the selected 3-in-1 basic cable variant to the 3D model.
 */
export function applyBasicCableVariant(root: THREE.Object3D, variantId: string) {
  const isGreen = variantId === 'green';
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.userData.isCableBody) {
      if (isGreen && mesh.userData.greenCableMat) {
        mesh.material = mesh.userData.greenCableMat;
      } else if (mesh.userData.redCableMat) {
        mesh.material = mesh.userData.redCableMat;
      }
    }
  });
}

