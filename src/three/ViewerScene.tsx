'use client';

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Vector3, type Group } from 'three';
import type { Product } from '@/data/products';
import { anchorPosition } from './prepare';
import { DropActor, LoadingRing, useActors } from './Model';
import { StudioLights } from './StudioLights';

export type PinElements = MutableRefObject<Map<string, HTMLElement | null>>;

const world = new Vector3();
const toCam = new Vector3();
const normal = new Vector3();
const ndc = new Vector3();

/**
 * Invisible anchors inside the model that project each hotspot to screen space and move
 * the matching DOM pin, hiding pins that face away from the camera.
 */
function PinAnchors({
  product,
  size,
  pins,
}: {
  product: Product;
  size: number;
  pins: PinElements;
}) {
  const anchors = useRef<(Group | null)[]>([]);
  const camera = useThree((s) => s.camera);
  const viewport = useThree((s) => s.size);
  const positions = useMemo(
    () =>
      product.hotspots.map((h) => anchorPosition(product, h.anchor, size)),
    [product, size],
  );

  useEffect(() => {
    const els = pins.current;
    return () => {
      for (const h of product.hotspots) {
        const el = els.get(h.id);
        if (el) el.style.opacity = '0';
      }
    };
  }, [product, pins]);

  useFrame(() => {
    product.hotspots.forEach((h, i) => {
      const g = anchors.current[i];
      const el = pins.current.get(h.id);
      if (!g || !el) return;
      g.getWorldPosition(world);
      toCam.copy(camera.position).sub(world).normalize();
      const facing = normal.copy(world).normalize().dot(toCam);
      ndc.copy(world).project(camera);
      const x = (ndc.x * 0.5 + 0.5) * viewport.width;
      const y = (-ndc.y * 0.5 + 0.5) * viewport.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      const visible = facing > -0.1 && ndc.z < 1;
      el.style.opacity = visible ? '1' : '0';
      el.style.pointerEvents = visible ? 'auto' : 'none';
    });
  });

  return (
    <>
      {positions.map((p, i) => (
        <group
          key={product.hotspots[i].id}
          position={p}
          ref={(g) => {
            anchors.current[i] = g;
          }}
        />
      ))}
    </>
  );
}

type Props = {
  product: Product;
  variantId?: string | null;
  showPins: boolean;
  pins: PinElements;
};

export function ViewerScene({ product, variantId, showPins, pins }: Props) {
  const viewport = useThree((s) => s.viewport);
  const { actors, markReady, remove } = useActors(product);
  const [spinning, setSpinning] = useState(true);
  const size = Math.min(viewport.width * 0.8, viewport.height * 0.62);

  return (
    <>
      <StudioLights env={product.theme.dark ? 1.15 : 1} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={4.2}
        maxDistance={11}
        minPolarAngle={0.35}
        maxPolarAngle={Math.PI / 2 + 0.15}
        autoRotate={spinning}
        autoRotateSpeed={1.1}
        onStart={() => setSpinning(false)}
      />
      <group position-y={viewport.height * 0.04}>
        {actors.map((a) => (
          <Suspense
            key={a.key}
            fallback={
              a.phase === 'in' ? (
                <LoadingRing color={a.product.theme.fg} radius={size * 0.16} />
              ) : null
            }
          >
            <DropActor
              product={a.product}
              variantId={a.phase === 'in' ? variantId : undefined}
              size={size * a.product.view.scale}
              phase={a.phase}
              idle={false}
              dropHeight={viewport.height * 0.85}
              shadowOpacity={a.product.theme.dark ? 0.9 : 0.55}
              onReady={() => markReady(a.key)}
              onGone={() => remove(a.key)}
            >
              {() =>
                showPins && a.phase === 'in' ? (
                  <PinAnchors
                    product={a.product}
                    size={size * a.product.view.scale}
                    pins={pins}
                  />
                ) : null
              }
            </DropActor>
          </Suspense>
        ))}
      </group>
    </>
  );
}

