'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type MutableRefObject,
} from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  AnimationMixer,
  LoopOnce,
  MathUtils,
  Vector3,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
  type Object3D,
} from 'three';
import type { MotionValue } from 'motion/react';
import { productBySlug } from '@/data/products';
import { useShop } from '@/store/shop';
import { ModelPrimitive, useAliveFx, usePrepared } from './Model';
import { stepKeyboardUnderglow } from './prepare';
import { StudioLights } from './StudioLights';
import { CameraLook } from './HeroScene';

export type GlowMode = 'wave' | 'spectrum' | 'pulse';
export type KeyboardHandle = { press: (code: string) => boolean };

const smooth = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const tmp = new Vector3();

type Props = {
  progress: MotionValue<number>;
  modeRef: MutableRefObject<GlowMode>;
  handleRef: MutableRefObject<KeyboardHandle | null>;
  onTap: (code: string) => void;
};

export function KeyboardScene({ progress, modeRef, handleRef, onTap }: Props) {
  const products = useShop((s) => s.products);
  const product =
    products.find((p) => p.slug === 'tf200-rgb-keyboard') ??
    productBySlug['tf200-rgb-keyboard'];
  const { prepared, animations } = usePrepared(product);
  useAliveFx(prepared);
  const viewport = useThree((s) => s.viewport);
  const pointer = useThree((s) => s.pointer);
  const portrait = viewport.aspect < 0.95;
  // The keyboard + companion mouse combo spans ~1.12 * size horizontally; center & fit on desktop.
  const size = portrait
    ? (viewport.width * 2.05) / 0.87
    : Math.min((viewport.width * 0.62) / 0.87, viewport.height * 1.28);

  const mixer = useMemo(() => new AnimationMixer(prepared.root), [prepared]);
  const clips = useMemo(
    () => new Map(animations.map((c) => [c.name, c])),
    [animations],
  );
  const preparedRef = useRef(prepared);
  const mixerRef = useRef(mixer);
  const flashes = useRef(
    new Map<string, { mats: MeshStandardMaterial[]; t: number }>(),
  );
  const ripple = useRef(0);
  const group = useRef<Group>(null);
  const tilt = useRef<Group>(null);

  useEffect(() => {
    preparedRef.current = prepared;
    mixerRef.current = mixer;
  }, [prepared, mixer]);

  const press = useCallback(
    (code: string) => {
      const clip = clips.get(`Press_${code}`);
      const pModel = preparedRef.current;
      if (!clip || !pModel) return false;
      mixerRef.current.clipAction(clip).setLoop(LoopOnce, 1).reset().play();
      const key = pModel.root.getObjectByName(`Key_${code}`);
      if (key) {
        let f = flashes.current.get(code);
        if (!f) {
          const mats: MeshStandardMaterial[] = [];
          key.traverse((o) => {
            const m = o as Mesh;
            const mat = m.material as MeshStandardMaterial | undefined;
            if (m.isMesh && mat?.name?.startsWith('Keycaps')) {
              m.material = mat.clone();
              mats.push(m.material as MeshStandardMaterial);
            }
          });
          f = { mats, t: 0 };
          flashes.current.set(code, f);
        }
        f.t = 1;
        if (pModel.underglow) {
          key.getWorldPosition(tmp);
          pModel.underglow.mesh.worldToLocal(tmp);
          const u = pModel.underglow.uniforms;
          u.uRipples.value[ripple.current++ % 4].set(
            tmp.x,
            tmp.y,
            tmp.z,
            u.uTime.value,
          );
        }
      }
      return true;
    },
    [clips],
  );

  useEffect(() => {
    handleRef.current = { press };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, press]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    mixerRef.current.update(dt);

    for (const f of flashes.current.values()) {
      if (f.t <= 0) continue;
      f.t = Math.max(0, f.t - dt * 2.2);
      for (const m of f.mats) m.emissiveIntensity = 1.3 + f.t * f.t * 6;
    }

    if (preparedRef.current) {
      stepKeyboardUnderglow(
        preparedRef.current,
        modeRef.current,
        state.clock.elapsedTime,
        dt,
      );
    }

    const p = progress.get();
    const intro = smooth(0.0, 0.24, p);
    const g = group.current;
    const t = tilt.current;
    if (!g || !t) return;
    t.rotation.x =
      MathUtils.lerp(0.12, 0.86, intro) + (portrait ? 0 : pointer.y * 0.06);
    g.scale.setScalar(MathUtils.lerp(0.82, 1, intro));
    if (portrait) {
      const travel = Math.max(0, (size * 0.87 - viewport.width * 0.9) / 2);
      const pan = smooth(0.26, 0.9, p);
      g.position.x +=
        (MathUtils.lerp(travel, -travel, pan) - g.position.x) *
        (1 - Math.exp(-dt * 6));
    } else {
      g.rotation.y += (pointer.x * 0.14 - g.rotation.y) * (1 - Math.exp(-dt * 3));
    }
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 10) return;
    let o: Object3D | null = e.object;
    while (o && !o.name.startsWith('Key_')) o = o.parent;
    if (!o) return;
    e.stopPropagation();
    const code = o.name.slice(4);
    if (press(code)) onTap(code);
  };

  return (
    <>
      <CameraLook />
      <StudioLights env={0.45} keyLight={0.9} rim={2.2} rimColor="#a393ff" />
      <pointLight
        position={[0, -0.4, 1.6]}
        intensity={3}
        color="#4de1ff"
        distance={5}
      />
      <group
        ref={group}
        position-x={portrait ? 0 : -size * 0.12}
        position-y={portrait ? viewport.height * 0.07 : -0.05}
      >
        <group ref={tilt}>
          <group onClick={onClick}>
            <ModelPrimitive product={product} prepared={prepared} size={size} />
          </group>
        </group>
      </group>
    </>
  );
}
