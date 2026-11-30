'use client';

import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from 'react';
import { useThree } from '@react-three/fiber';
import type { Product } from '@/data/products';
import { StudioLights } from './StudioLights';
import {
  DropActor,
  LoadingRing,
  preloadModel,
  useActors,
  type SpinControl,
} from './Model';

export function CameraLook({
  target = [0, 0, 0] as [number, number, number],
}) {
  const camera = useThree((s) => s.camera);
  useLayoutEffect(() => {
    camera.lookAt(...target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);
  return null;
}

type Props = {
  products: Product[];
  index: number;
  spinRef: MutableRefObject<SpinControl>;
  onFirstReady?: () => void;
};

export function HeroScene({ products, index, spinRef, onFirstReady }: Props) {
  const viewport = useThree((s) => s.viewport);
  const product = products[index] ?? products[0];
  const { actors, markReady, remove } = useActors(product);
  const [warm, setWarm] = useState(false);
  const announced = useRef(false);

  // Once the first product is in, quietly fetch its neighbours.
  useEffect(() => {
    if (!warm || products.length === 0) return;
    const n = products.length;
    const save = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection?.saveData;
    if (save) return;
    preloadModel(products[(index + 1) % n]);
    const t = setTimeout(() => {
      preloadModel(products[(index - 1 + n) % n]);
      preloadModel(products[(index + 2) % n]);
    }, 900);
    return () => clearTimeout(t);
  }, [index, warm, products]);

  const portrait = viewport.aspect < 0.95;
  const size = portrait
    ? Math.min(viewport.width * 0.9, viewport.height * 0.46)
    : Math.min(viewport.width * 0.42, viewport.height * 0.74);
  const x = portrait ? 0 : viewport.width * 0.16;
  const y = portrait ? viewport.height * 0.03 : -viewport.height * 0.02;

  return (
    <>
      <CameraLook />
      <StudioLights env={product.theme.dark ? 1.15 : 1} />
      <group position={[x, y, 0]}>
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
              size={size * a.product.view.scale}
              phase={a.phase}
              spinRef={spinRef}
              shadowOpacity={a.product.theme.dark ? 0.9 : 0.55}
              dropHeight={viewport.height * 0.9}
              onReady={() => {
                markReady(a.key);
                if (!announced.current) {
                  announced.current = true;
                  setWarm(true);
                  onFirstReady?.();
                }
              }}
              onGone={() => remove(a.key)}
            />
          </Suspense>
        ))}
      </group>
    </>
  );
}

