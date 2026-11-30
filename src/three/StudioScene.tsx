'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Quaternion, Vector3, type Group } from 'three';
import type { MotionValue } from 'motion/react';
import type { Product } from '@/data/products';
import { anchorPosition } from './prepare';
import { ModelPrimitive, useAliveFx, usePrepared } from './Model';
import { StudioLights } from './StudioLights';
import { CameraLook } from './HeroScene';

type Key = {
  p: number;
  rx: number;
  ry: number;
  zoom: number;
  focus: 'none' | 'gain' | 'air' | 'output';
};

// Scroll choreography: the camera stays put while the interface turns and pushes in on each feature.
const KEYS: Key[] = [
  { p: 0, rx: 0.6, ry: -2.7, zoom: 0.78, focus: 'none' },
  { p: 0.13, rx: 0.42, ry: -0.5, zoom: 1, focus: 'none' },
  { p: 0.3, rx: 0.2, ry: 0.3, zoom: 2.05, focus: 'gain' },
  { p: 0.52, rx: 0.14, ry: 0.1, zoom: 2.35, focus: 'air' },
  { p: 0.74, rx: 0.2, ry: -0.32, zoom: 2.05, focus: 'output' },
  { p: 0.93, rx: 0.44, ry: -0.62, zoom: 1, focus: 'none' },
  { p: 1, rx: 0.44, ry: -0.62, zoom: 1, focus: 'none' },
];

const smooth = (a: number, b: number, x: number) => {
  const t = MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const tmpQ = new Quaternion();
const tmpV = new Vector3();

export function StudioScene({
  product,
  progress,
}: {
  product: Product;
  progress: MotionValue<number>;
}) {
  const { prepared } = usePrepared(product);
  const viewport = useThree((s) => s.viewport);
  const portrait = viewport.aspect < 0.95;
  const size = portrait
    ? Math.min(viewport.width * 0.9, viewport.height * 0.5)
    : Math.min(viewport.width * 0.4, viewport.height * 0.8);
  const screen = useMemo(
    () =>
      portrait
        ? new Vector3(0, viewport.height * 0.15, 0)
        : new Vector3(viewport.width * 0.17, 0.05, 0),
    [portrait, viewport],
  );

  const focusPoints = useMemo(() => {
    const a = (id: string) => anchorPosition(product, id, size);
    return {
      none: new Vector3(),
      gain: a('gain1').add(a('gain2')).multiplyScalar(0.5),
      air: a('air').add(a('phantom')).multiplyScalar(0.5),
      output: a('output'),
    };
  }, [product, size]);

  const group = useRef<Group>(null);
  const preparedRef = useRef(prepared);
  const state = useRef({
    rx: KEYS[0].rx,
    ry: KEYS[0].ry,
    zoom: KEYS[0].zoom,
    focus: new Vector3(),
  });
  const level = useRef(0.3);
  useAliveFx(prepared, level);

  useEffect(() => {
    preparedRef.current = prepared;
  }, [prepared]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20);
    const p = progress.get();
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smooth(a.p, b.p, p);
    const s = state.current;
    const k = 1 - Math.exp(-dt * 5);
    s.rx += (MathUtils.lerp(a.rx, b.rx, t) - s.rx) * k;
    s.ry += (MathUtils.lerp(a.ry, b.ry, t) - s.ry) * k;
    s.zoom += (MathUtils.lerp(a.zoom, b.zoom, t) - s.zoom) * k;
    tmpV.copy(focusPoints[a.focus]).lerp(focusPoints[b.focus], t);
    s.focus.lerp(tmpV, k);

    const g = group.current;
    if (g) {
      g.rotation.set(s.rx, s.ry, 0);
      g.scale.setScalar(s.zoom);
      tmpV.copy(s.focus).applyEuler(g.rotation).multiplyScalar(s.zoom);
      g.position.set(screen.x - tmpV.x, screen.y - tmpV.y, -tmpV.z);
    }

    // Hardware comes alive: gain knobs sweep up with the halos, then the monitor dial turns.
    const gain = smooth(0.17, 0.4, p);
    const out = smooth(0.6, 0.8, p);
    level.current = 0.25 + 1.35 * gain;
    for (const knob of preparedRef.current.knobs) {
      const angle = /Output/.test(knob.group)
        ? MathUtils.lerp(-2.3, 1.4, out)
        : /headphone/i.test(knob.group)
          ? MathUtils.lerp(-1.6, 0.6, out)
          : MathUtils.lerp(-2.4, 0.8, gain);
      knob.node.quaternion
        .copy(knob.base)
        .premultiply(tmpQ.setFromAxisAngle(knob.axis, -angle));
    }
  });

  return (
    <>
      <CameraLook />
      <StudioLights env={1.05} keyLight={1.7} rim={1} />
      <group ref={group}>
        <ModelPrimitive product={product} prepared={prepared} size={size} />
      </group>
    </>
  );
}

