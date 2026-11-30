'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import type { Product } from '@/data/products';
import {
  applyModelVariant,
  normalization,
  prepareModel,
  rotatedExtent,
  stepAliveFx,
  type Prepared,
} from './prepare';
import { BlobShadow } from './BlobShadow';

if (typeof window !== 'undefined') {
  useGLTF.setDecoderPath('/assets/draco/');
}

const MOUSE_MODEL_URL = '/assets/models/mouse-web.glb';

function CompanionMouse({ size }: { size: number }) {
  const gltf = useGLTF(MOUSE_MODEL_URL);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const mouseScale = size * 0.125;
  return (
    <group
      position={[size * 0.56, -size * 0.03, size * 0.08]}
      scale={mouseScale}
    >
      <primitive object={scene} />
    </group>
  );
}

export function usePrepared(product: Product) {
  const gltf = useGLTF(product.model);
  const prepared = useMemo(
    () => prepareModel(gltf.scene, product.dbId),
    [gltf.scene, product.dbId],
  );
  return { prepared, animations: gltf.animations };
}

/** The cloned model, centred on the origin and scaled so its bounding sphere has diameter `size`. */
export function ModelPrimitive({
  product,
  prepared,
  size,
}: {
  product: Product;
  prepared: Prepared;
  size: number;
}) {
  const { center, scale } = useMemo(
    () => normalization(product, size),
    [product, size],
  );
  return (
    <group>
      <group scale={scale}>
        <primitive
          object={prepared.root}
          position={[-center.x, -center.y, -center.z]}
        />
      </group>
      {product.dbId === 'keyboard' && <CompanionMouse size={size} />}
    </group>
  );
}

/** Breathing LEDs, halos and the keyboard underglow clock. */
export function useAliveFx(
  prepared: Prepared | null,
  levelRef: MutableRefObject<number> | null = null,
) {
  const preparedRef = useRef(prepared);
  useEffect(() => {
    preparedRef.current = prepared;
  }, [prepared]);

  useFrame(({ clock }) => {
    const p = preparedRef.current;
    if (!p) return;
    stepAliveFx(p, clock.elapsedTime, levelRef ? levelRef.current : 1);
  });
}

export function LoadingRing({
  color = '#0f0f10',
  radius = 0.3,
}: {
  color?: string;
  radius?: number;
}) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z -= dt * 4;
  });
  return (
    <mesh ref={ref}>
      <torusGeometry args={[radius, radius * 0.035, 8, 64, Math.PI * 1.35]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.55}
        toneMapped={false}
      />
    </mesh>
  );
}

export type SpinControl = { pending: number; active: boolean };

type ActorProps = {
  product: Product;
  variantId?: string | null;
  size: number;
  phase: 'in' | 'out';
  onGone?: () => void;
  onReady?: () => void;
  spinRef?: MutableRefObject<SpinControl>;
  idle?: boolean;
  shadowOpacity?: number;
  dropHeight?: number;
  children?: (prepared: Prepared) => ReactNode;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * A product that drops into frame with gravity, bounces with a squash-and-stretch
 * landing, idles, follows drag input, and shrinks away when replaced.
 */
export function DropActor({
  product,
  variantId,
  size,
  phase,
  onGone,
  onReady,
  spinRef,
  idle = true,
  shadowOpacity = 0.85,
  dropHeight = 3.4,
  children,
}: ActorProps) {
  const { prepared } = usePrepared(product);
  useAliveFx(prepared);
  const extent = useMemo(() => rotatedExtent(product, size), [product, size]);

  useEffect(() => {
    applyModelVariant(
      prepared.root,
      product.dbId,
      variantId ?? product.defaultVariant ?? null,
    );
  }, [prepared, product.dbId, product.defaultVariant, variantId]);

  const lift = useRef<Group>(null);
  const squashG = useRef<Group>(null);
  const spinG = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const sim = useRef({
    y: dropHeight,
    v: 0,
    sq: 0,
    sqv: 0,
    out: 0,
    t: 0,
    offset: -1.1,
    vel: 0,
    landed: false,
    gone: false,
  });

  useEffect(() => {
    onReady?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 30);
    const s = sim.current;
    s.t += dt;

    if (phase === 'in') {
      if (!s.landed) {
        s.v -= 30 * dt;
        s.y += s.v * dt;
        if (s.y <= 0) {
          const impact = -s.v;
          s.y = 0;
          s.sqv -= impact * 0.09;
          s.v = impact * 0.3;
          if (impact < 2.4) {
            s.landed = true;
            s.v = 0;
          }
        }
      }
      s.offset += (0 - s.offset) * (1 - Math.exp(-dt * 3.2));
    } else {
      s.out = Math.min(1, s.out + dt / 0.42);
      s.vel += dt * 9;
      if (s.out >= 1 && !s.gone) {
        s.gone = true;
        onGone?.();
      }
    }

    // Squash spring (jelly landing).
    const a = -230 * s.sq - 13 * s.sqv;
    s.sqv += a * dt;
    s.sq += s.sqv * dt;

    // Drag + inertia, only for the active product.
    if (spinRef && phase === 'in') {
      const c = spinRef.current;
      if (c.pending) {
        const d = c.pending * 0.011;
        s.offset += d;
        s.vel = d / Math.max(dt, 1 / 120);
        c.pending = 0;
      } else if (!c.active) {
        s.offset += s.vel * dt;
        s.vel *= Math.exp(-dt * 3.5);
      } else {
        s.vel *= 0.5;
      }
    }

    const shrink =
      phase === 'out' ? 1 - s.out * s.out * (3 - 2 * s.out) : 1;
    const float = s.landed && idle ? Math.sin(s.t * 1.3) * 0.03 * size : 0;
    const idleRot = idle
      ? product.view.motion === 'spin'
        ? s.t * 0.45
        : Math.sin(s.t * 0.55) * 0.42
      : 0;

    if (lift.current) {
      lift.current.position.y =
        extent.minY +
        s.y +
        float -
        (phase === 'out' ? s.out * 0.25 * size : 0);
    }
    if (squashG.current) {
      const sq = Math.max(-0.35, Math.min(0.35, s.sq));
      squashG.current.scale.set(
        shrink * (1 - sq * 0.55),
        shrink * (1 + sq),
        shrink * (1 - sq * 0.55),
      );
    }
    if (spinG.current) {
      spinG.current.rotation.y =
        idleRot + s.offset + (phase === 'out' ? s.out * 2.2 : 0);
    }
    if (shadow.current) {
      const h = clamp01(1 - s.y / dropHeight);
      const k = h * h * shrink;
      const m = shadow.current.material as MeshBasicMaterial;
      m.opacity = shadowOpacity * k;
      const w = extent.footprint * (0.55 + 0.6 * k);
      shadow.current.scale.set(w * 1.15, w * 0.62, 1);
    }
  });

  return (
    <group>
      <group ref={lift}>
        <group ref={squashG}>
          <group position-y={-extent.minY}>
            <group ref={spinG}>
              <group rotation={product.view.rotation}>
                <ModelPrimitive
                  product={product}
                  prepared={prepared}
                  size={size}
                />
                {children?.(prepared)}
              </group>
            </group>
          </group>
        </group>
      </group>
      <BlobShadow ref={shadow} y={extent.minY - 0.02} opacity={0} />
    </group>
  );
}

export function preloadModel(product: Product) {
  useGLTF.preload(product.model);
  if (product.dbId === 'keyboard') {
    useGLTF.preload(MOUSE_MODEL_URL);
  }
}

export type Actor = {
  key: string;
  product: Product;
  phase: 'in' | 'out';
  ready: boolean;
};

/** Keeps the current product "in" and lets replaced products finish their exit animation. */
export function useActors(product: Product) {
  const [state, setState] = useState<{
    slug: string;
    seq: number;
    actors: Actor[];
  }>(() => ({
    slug: product.slug,
    seq: 0,
    actors: [{ key: `${product.slug}:0`, product, phase: 'in', ready: false }],
  }));

  if (state.slug !== product.slug) {
    const nextSeq = state.seq + 1;
    setState({
      slug: product.slug,
      seq: nextSeq,
      actors: [
        ...state.actors
          .filter((a) => a.ready)
          .map((a) => ({ ...a, phase: 'out' as const })),
        {
          key: `${product.slug}:${nextSeq}`,
          product,
          phase: 'in',
          ready: false,
        },
      ],
    });
  }

  const markReady = useCallback(
    (key: string) =>
      setState((prev) => ({
        ...prev,
        actors: prev.actors.map((x) =>
          x.key === key ? { ...x, ready: true } : x,
        ),
      })),
    [],
  );

  const remove = useCallback(
    (key: string) =>
      setState((prev) => ({
        ...prev,
        actors: prev.actors.filter((x) => x.key !== key),
      })),
    [],
  );

  return { actors: state.actors, markReady, remove };
}
