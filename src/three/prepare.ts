'use client';

import {
  Color,
  Euler,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
  Vector4,
  type Material,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { Hotspot, Product } from '@/data/products';
import {
  applyBasicCableVariant,
  applyBottleVariant,
  applyPremiumCableVariant,
  applySpeakerVariant,
  setupBasicCableModel,
  setupBottleModel,
  setupPremiumCableModel,
  setupSpeakerModel,
} from '@/utils/modelVariants';

export type Glow = {
  material: MeshStandardMaterial | MeshBasicMaterial;
  base: number;
  unlit: boolean;
};
export type Knob = {
  node: Object3D;
  axis: Vector3;
  base: Quaternion;
  group: string;
};
export type UnderglowUniforms = {
  uTime: { value: number };
  uMode: { value: number };
  uBoost: { value: number };
  uRipples: { value: Vector4[] };
};

export type Prepared = {
  root: Object3D;
  glows: Glow[];
  knobs: Knob[];
  underglow: {
    material: MeshBasicMaterial;
    uniforms: UnderglowUniforms;
    mesh: Mesh;
  } | null;
};

/** Bounding-sphere based normalisation so every product reads at a consistent size. */
export function normalization(product: Product, size: number) {
  const { min, max } = product.bounds;
  const center = new Vector3(
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  );
  const dims = new Vector3(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const radius = Math.max(0.0001, dims.length() / 2);
  return { center, dims, scale: size / 2 / radius };
}

/** Lowest / highest Y of the normalised model once its presentation rotation is applied. */
export function rotatedExtent(product: Product, size: number) {
  const { dims, scale } = normalization(product, size);
  const half = dims.clone().multiplyScalar(scale / 2);
  const e = new Euler(...product.view.rotation);
  let minY = Infinity;
  let maxY = -Infinity;
  let maxX = 0;
  const v = new Vector3();
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) {
        v.set(sx * half.x, sy * half.y, sz * half.z).applyEuler(e);
        minY = Math.min(minY, v.y);
        maxY = Math.max(maxY, v.y);
        maxX = Math.max(maxX, Math.abs(v.x));
      }
  return {
    minY,
    maxY,
    halfWidth: maxX,
    footprint: Math.max(half.x, half.z) * 2,
  };
}

/** Hotspot anchor in normalised model space (before presentation rotation). */
export function anchorPosition(
  product: Product,
  anchor: Hotspot['anchor'],
  size: number,
) {
  const { center, dims, scale } = normalization(product, size);
  const p =
    typeof anchor === 'string'
      ? new Vector3(
          ...((product.bounds.anchors[anchor] as [number, number, number]) ??
            center.toArray()),
        )
      : new Vector3(
          center.x + anchor[0] * dims.x,
          center.y + anchor[1] * dims.y,
          center.z + anchor[2] * dims.z,
        );
  return p.sub(center).multiplyScalar(scale);
}

function createUnderglow() {
  const uniforms: UnderglowUniforms = {
    uTime: { value: 0 },
    uMode: { value: 1 },
    uBoost: { value: 1 },
    uRipples: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 0, -100)) },
  };
  const material = new MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlowPos;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGlowPos = position;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGlowPos;
        uniform float uTime;
        uniform float uMode;
        uniform float uBoost;
        uniform vec4 uRipples[4];
        vec3 hueRgb(float h) {
          vec3 p = abs(fract(vec3(h) + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
          return clamp(p - 1.0, 0.0, 1.0);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 wave = hueRgb(fract(vGlowPos.x * 0.32 + vGlowPos.z * 0.12 - uTime * 0.16));
        vec3 col = mix(diffuseColor.rgb, wave * 0.95, clamp(uMode, 0.0, 1.0));
        float ring = 0.0;
        for (int i = 0; i < 4; i++) {
          float age = uTime - uRipples[i].w;
          float d = distance(vGlowPos.xz, uRipples[i].xz);
          ring += step(0.0, age) * exp(-pow((d - age * 2.4) * 7.0, 2.0)) * exp(-age * 1.8);
        }
        diffuseColor.rgb = col * uBoost + vec3(1.0, 0.98, 0.94) * ring * 1.6;`,
      );
  };
  return { material, uniforms };
}

const tmpQ = new Quaternion();

/**
 * Clone a loaded glTF scene for one placement and collect the bits we animate:
 * emissive glows, rotatable knobs, the keyboard underglow, and multi-color variants.
 */
export function prepareModel(source: Object3D, dbId?: string): Prepared {
  const root = source.clone(true);
  root.updateMatrixWorld(true);
  const glows: Glow[] = [];
  const knobs: Knob[] = [];
  let underglow: Prepared['underglow'] = null;
  const cloned = new Map<Material, Material>();

  const own = <T extends Material>(m: T): T => {
    if (!cloned.has(m)) cloned.set(m, m.clone());
    return cloned.get(m) as T;
  };

  root.traverse((o) => {
    if (/^(Rotatable_knob|Rotating_dial)/.test(o.name) && o.parent) {
      o.parent.getWorldQuaternion(tmpQ);
      knobs.push({
        node: o,
        axis: new Vector3(0, 0, 1).applyQuaternion(tmpQ.invert()).normalize(),
        base: o.quaternion.clone(),
        group: o.parent.name,
      });
    }
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as MeshStandardMaterial;
    if (!mat || Array.isArray(mat)) return;
    const name = mat.name || '';

    if (mat.transparent && name.startsWith('Print')) {
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -2;
    }

    if (name === 'RGB_Underglow') {
      const ug = createUnderglow();
      mesh.material = ug.material;
      underglow = { ...ug, mesh };
      return;
    }

    const unlit =
      (mat as unknown as MeshBasicMaterial).isMeshBasicMaterial === true;
    const isGlow =
      /halo|LED|fan illumination|display segments/i.test(name) ||
      (!name && mat.emissive && mat.emissive.g > 0.5 && mat.emissive.b > 0.6);
    if (isGlow) {
      const m = own(mat);
      mesh.material = m;
      if (!glows.some((g) => g.material === m)) {
        glows.push({
          material: m,
          base: unlit ? 1 : m.emissiveIntensity,
          unlit,
        });
      }
    }
  });

  if (dbId === 'speaker') setupSpeakerModel(root);
  else if (dbId === 'bottle') setupBottleModel(root);
  else if (dbId === 'premium') setupPremiumCableModel(root);
  else if (dbId === 'basic') setupBasicCableModel(root);

  return { root, glows, knobs, underglow };
}

export function applyModelVariant(
  root: Object3D,
  dbId: string,
  variantId?: string | null,
) {
  if (!variantId) return;
  if (dbId === 'speaker') {
    applySpeakerVariant(root, variantId === 'white' ? 'white' : 'black');
  } else if (dbId === 'bottle') {
    applyBottleVariant(root, variantId);
  } else if (dbId === 'premium') {
    applyPremiumCableVariant(root, variantId);
  } else if (dbId === 'basic') {
    applyBasicCableVariant(root, variantId);
  }
}

export const WHITE = new Color('#ffffff');

/** Imperatively update breathing LEDs / halos / underglow clock in useFrame. */
export function stepAliveFx(prepared: Prepared, t: number, level = 1) {
  const k = (0.82 + 0.18 * Math.sin(t * 2.4)) * level;
  for (const g of prepared.glows) {
    if (g.unlit) {
      (g.material as MeshBasicMaterial).color.setScalar(0.35 + k * 0.85);
    } else {
      (g.material as MeshStandardMaterial).emissiveIntensity = g.base * k;
    }
  }
  if (prepared.underglow) {
    prepared.underglow.uniforms.uTime.value = t;
  }
}

/** Imperatively update keyboard RGB underglow mode & pulse uniforms in useFrame. */
export function stepKeyboardUnderglow(
  prepared: Prepared,
  mode: 'wave' | 'spectrum' | 'pulse',
  elapsed: number,
  dt: number,
) {
  const u = prepared.underglow?.uniforms;
  if (!u) return;
  u.uMode.value +=
    ((mode === 'spectrum' ? 0 : 1) - u.uMode.value) * (1 - Math.exp(-dt * 4));
  const boost =
    mode === 'pulse'
      ? 0.25 + 0.95 * Math.pow(Math.sin(elapsed * 2.2), 2)
      : 1.05;
  u.uBoost.value += (boost - u.uBoost.value) * (1 - Math.exp(-dt * 8));
}

