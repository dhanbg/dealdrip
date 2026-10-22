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

  // Dark studio enclosure (provides negative fill from bottom and dark surroundings)
  const roomGeo = new THREE.BoxGeometry(40, 40, 40);
  const roomMat = new THREE.MeshBasicMaterial({
    color: 0x08090d,
    side: THREE.BackSide,
  });
  const roomMesh = new THREE.Mesh(roomGeo, roomMat);
  studioScene.add(roomMesh);

  // 1. Main Overhead Softbox (Clean neutral white key diffuser)
  const keySoftboxGeo = new THREE.PlaneGeometry(16, 12);
  const keySoftboxMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const keySoftbox = new THREE.Mesh(keySoftboxGeo, keySoftboxMat);
  keySoftbox.position.set(1, 10, 3);
  keySoftbox.rotation.set(Math.PI / 2.3, 0, -0.1);
  studioScene.add(keySoftbox);

  // 2. Left Side Studio Strip (Neutral white fill reflector to reveal true color without tint)
  const leftStripGeo = new THREE.PlaneGeometry(4.5, 18);
  const leftStripMat = new THREE.MeshBasicMaterial({
    color: 0xf5f7fb,
    side: THREE.DoubleSide,
  });
  const leftStrip = new THREE.Mesh(leftStripGeo, leftStripMat);
  leftStrip.position.set(-11, 4, -2);
  leftStrip.rotation.set(0, Math.PI / 2.8, 0);
  studioScene.add(leftStrip);

  // 3. Right Rim Softbox Strip (Neutral white specular kicker for crisp edge contour)
  const rightStripGeo = new THREE.PlaneGeometry(4, 18);
  const rightStripMat = new THREE.MeshBasicMaterial({
    color: 0xedf1f7,
    side: THREE.DoubleSide,
  });
  const rightStrip = new THREE.Mesh(rightStripGeo, rightStripMat);
  rightStrip.position.set(11, 4, -3);
  rightStrip.rotation.set(0, -Math.PI / 2.8, 0);
  studioScene.add(rightStrip);

  // 4. Front Fill Reflector (Soft neutral bounce card to keep front controls & logos crisp and readable)
  const frontFillGeo = new THREE.PlaneGeometry(16, 7);
  const frontFillMat = new THREE.MeshBasicMaterial({
    color: 0x2e3340,
    side: THREE.DoubleSide,
  });
  const frontFill = new THREE.Mesh(frontFillGeo, frontFillMat);
  frontFill.position.set(0, 2, 12);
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
  // 1. Clean ambient fill with dark ground for dimensional contrast
  const hemi = new THREE.HemisphereLight(0xffffff, 0x181a22, isHero ? 0.48 : 0.52);
  scene.add(hemi);

  // 2. Key Light (High-CRI pure neutral daylight white at 45° angle)
  const keyLight = new THREE.DirectionalLight(0xffffff, isHero ? 1.55 : 1.65);
  keyLight.position.set(3.5, 5.5, 6.0);
  scene.add(keyLight);

  // 3. Fill Light (Pure neutral soft fill - reveals clean front details)
  const fillLight = new THREE.DirectionalLight(0xf8f9fb, isHero ? 0.65 : 0.70);
  fillLight.position.set(-3.8, 1.8, 4.0);
  scene.add(fillLight);

  // 4. Rim / Kicker Light (Clean neutral specular edge separation)
  const rimLight = new THREE.DirectionalLight(0xf0f3f6, isHero ? 0.65 : 0.70);
  rimLight.position.set(-4.0, 3.8, -3.5);
  scene.add(rimLight);

  // 5. Soft Top Light (Balanced fill for top bevels and charging surface texture)
  const topLight = new THREE.DirectionalLight(0xffffff, isHero ? 0.26 : 0.30);
  topLight.position.set(0.5, 6.0, 0.5);
  scene.add(topLight);

  return { hemi, keyLight, fillLight, rimLight, topLight };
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

      // Balanced environment reflection so materials don't wash out or distort base colors
      m.envMapIntensity = 0.85;

      // Ensure color maps have proper sRGB color space
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
      }

      m.needsUpdate = true;
    });
  });
}
