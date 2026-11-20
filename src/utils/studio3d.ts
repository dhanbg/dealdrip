import * as THREE from 'three';

let cachedStudioEnv: THREE.Texture | null = null;
let cachedShadowTexture: THREE.CanvasTexture | null = null;

/**
 * Generates an ultra-smooth procedural contact shadow texture using HTML Canvas.
 * Employs a dual-layer optical gradient:
 * 1. Inner core umbra (dense, sharp occlusion directly where feet/base meet surface)
 * 2. Outer ambient penumbra (wide, feathery diffuse shadow gradient)
 */
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTexture) return cachedShadowTexture;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    ctx.clearRect(0, 0, size, size);

    // Layer 1: Wide diffuse penumbra (soft outer ambient shadow)
    const outerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
    outerGrad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    outerGrad.addColorStop(0.25, 'rgba(0, 0, 0, 0.38)');
    outerGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.18)');
    outerGrad.addColorStop(0.80, 'rgba(0, 0, 0, 0.05)');
    outerGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Layer 2: Core contact occlusion umbra (dense grounding directly under base)
    const innerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.28);
    innerGrad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
    innerGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.85)');
    innerGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.45)');
    innerGrad.addColorStop(0.90, 'rgba(0, 0, 0, 0.10)');
    innerGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  cachedShadowTexture = texture;
  return texture;
}

/**
 * Creates a reusable contact shadow mesh for grounding 3D products on surfaces.
 */
export function createContactShadowMesh(
  width = 3.6,
  depth = 2.2,
  opacity = 0.85
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Builds a true-color, high-CRI photorealistic studio environment scene:
 * Uses neutral daylight white (5500K) softboxes to preserve 100% authentic
 * product colors without any unwanted orange or cyan color casts.
 *
 * Bakes via PMREMGenerator into an HDRI-grade cubemap texture.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (cachedStudioEnv) return cachedStudioEnv;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const studioScene = new THREE.Scene();

  // Balanced studio room enclosure (provides neutral ambient fill and prevents pitch-black reflections)
  const roomGeo = new THREE.BoxGeometry(40, 40, 40);
  const roomMat = new THREE.MeshBasicMaterial({
    color: 0x303542,
    side: THREE.BackSide,
  });
  const roomMesh = new THREE.Mesh(roomGeo, roomMat);
  studioScene.add(roomMesh);

  // 1. Main Overhead Softbox (Large neutral key diffuser)
  const keySoftboxGeo = new THREE.PlaneGeometry(24, 16);
  const keySoftboxMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const keySoftbox = new THREE.Mesh(keySoftboxGeo, keySoftboxMat);
  keySoftbox.position.set(2, 12, 4);
  keySoftbox.rotation.set(Math.PI / 2.3, 0, -0.1);
  studioScene.add(keySoftbox);

  // 2. Left Side Studio Strip (Neutral white fill reflector)
  const leftStripGeo = new THREE.PlaneGeometry(6, 20);
  const leftStripMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafd,
    side: THREE.DoubleSide,
  });
  const leftStrip = new THREE.Mesh(leftStripGeo, leftStripMat);
  leftStrip.position.set(-11, 4, -2);
  leftStrip.rotation.set(0, Math.PI / 2.8, 0);
  studioScene.add(leftStrip);

  // 3. Right Rim Softbox Strip (Neutral white specular kicker for crisp edge contour)
  const rightStripGeo = new THREE.PlaneGeometry(6, 20);
  const rightStripMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7fb,
    side: THREE.DoubleSide,
  });
  const rightStrip = new THREE.Mesh(rightStripGeo, rightStripMat);
  rightStrip.position.set(11, 4, -3);
  rightStrip.rotation.set(0, -Math.PI / 2.8, 0);
  studioScene.add(rightStrip);

  // 4. Front Fill Reflector (Bright neutral bounce card to reveal front dials, logos, keys)
  const frontFillGeo = new THREE.PlaneGeometry(20, 10);
  const frontFillMat = new THREE.MeshBasicMaterial({
    color: 0xdde2ea,
    side: THREE.DoubleSide,
  });
  const frontFill = new THREE.Mesh(frontFillGeo, frontFillMat);
  frontFill.position.set(2, 2, 12);
  frontFill.rotation.set(Math.PI, 0, 0);
  studioScene.add(frontFill);

  // Bake into PMREM
  const env = pmrem.fromScene(studioScene, 0.04);
  cachedStudioEnv = env.texture;

  // Cleanup temporary bake scene
  keySoftboxGeo.dispose();
  keySoftboxMat.dispose();
  leftStripGeo.dispose();
  leftStripMat.dispose();
  rightStripGeo.dispose();
  rightStripMat.dispose();
  frontFillGeo.dispose();
  frontFillMat.dispose();
  roomGeo.dispose();
  roomMat.dispose();
  pmrem.dispose();

  return cachedStudioEnv;
}

/**
 * Configures pure neutral high-CRI (Color Rendering Index) studio lights.
 * Eliminates artificial colored light pollution so all materials display their true real-world colors.
 */
export function setupStudioLighting(scene: THREE.Scene, isHero = true) {
  // 1. Clean ambient fill with neutral dark ground for dimensional contrast
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222632, isHero ? 0.75 : 0.70);
  scene.add(hemi);

  // 2. Key Light (High-CRI pure neutral daylight white at 45° angle)
  const keyLight = new THREE.DirectionalLight(0xffffff, isHero ? 2.2 : 2.0);
  keyLight.position.set(3.5, 6.0, 5.5);
  scene.add(keyLight);

  // 3. Front Product Key / Fill Light:
  // Products sit on the right side in hero view (X ~ +1.8 to +2.2). Illuminates front dials & details with balanced softness.
  const frontProductLight = new THREE.DirectionalLight(0xffffff, isHero ? 1.25 : 1.1);
  frontProductLight.position.set(2.0, 1.8, 6.5);
  scene.add(frontProductLight);

  // 4. Left Cross-Fill Light (Soft fill from opposite angle)
  const fillLight = new THREE.DirectionalLight(0xf0f4f9, isHero ? 0.85 : 0.75);
  fillLight.position.set(-3.2, 2.2, 4.0);
  scene.add(fillLight);

  // 5. Rim / Specular Kicker Light (Clean edge separation)
  const rimLight = new THREE.DirectionalLight(0xffffff, isHero ? 1.4 : 1.15);
  rimLight.position.set(-3.8, 4.2, -3.0);
  scene.add(rimLight);

  // 6. Right Edge Kicker Light (Crisp right silhouette against background)
  const rightRim = new THREE.DirectionalLight(0xffffff, isHero ? 1.1 : 0.9);
  rightRim.position.set(5.5, 3.5, -2.0);
  scene.add(rightRim);

  // 7. Top Soft Light (Balanced top fill for dials, keycaps, and bottle cap)
  const topLight = new THREE.DirectionalLight(0xffffff, isHero ? 0.65 : 0.5);
  topLight.position.set(1.5, 7.0, 1.0);
  scene.add(topLight);

  return { hemi, keyLight, frontProductLight, fillLight, rimLight, rightRim, topLight };
}

/**
 * Traverses any GLTF model to ensure PBR materials are calibrated for true color accuracy and realism.
 */
export function calibrateModelMaterials(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((mat) => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m) return;

      const name = m.name || '';

      // 1. Focusrite Scarlett Red Anodized Aluminium casing
      if (
        name.includes('Scarlett red anodized aluminium') ||
        name.includes('Red polished cut edge')
      ) {
        if (m.color) m.color.setRGB(0.72, 0.04, 0.07);
        m.metalness = 0.85;
        m.roughness = 0.28;
        m.envMapIntensity = 1.6;
      }

      // 2. Focusrite Scarlett Glossy Graphite front & rear panels
      else if (
        name.includes('Graphite front and rear panels') ||
        name.includes('Deep black rear faceplate')
      ) {
        if (m.color) m.color.setRGB(0.038, 0.042, 0.048);
        m.roughness = 0.22;
        m.metalness = 0.08;
        m.envMapIntensity = 1.5;
      }

      // 3. Machined Gain Knobs and Volume Dials
      else if (
        name.includes('gain knob') ||
        name.includes('monitor knob') ||
        name.includes('round switch') ||
        name.includes('socket rims')
      ) {
        m.metalness = 0.88;
        m.roughness = 0.22;
        m.envMapIntensity = 2.2;
      }

      // 4. Keyboard Keycap Sidewalls & Polymer Chassis
      else if (
        name.includes('Charcoal_keycap') ||
        name.includes('Textured_dark_polymer') ||
        name.includes('Chassis_lower_edge')
      ) {
        if (m.color) m.color.setRGB(0.045, 0.048, 0.055);
        m.roughness = 0.68;
        m.metalness = 0.02;
        m.envMapIntensity = 1.0;
      }

      // 5. Bottle silicone material
      else if (mesh.userData.isBottleMesh || name.includes('silicone') || name.includes('tripo')) {
        m.envMapIntensity = 1.25;
        m.roughness = 0.72;
      }

      // 6. General PBR balance
      else {
        m.envMapIntensity = 1.35;
      }

      // Ensure color maps have proper sRGB color space
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
      }

      m.needsUpdate = true;
    });
  });
}
