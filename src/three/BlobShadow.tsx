'use client';

import { forwardRef, useMemo } from 'react';
import { CanvasTexture, type Mesh } from 'three';

let texture: CanvasTexture | null = null;
function shadowTexture() {
  if (texture) return texture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.6)');
  grd.addColorStop(0.42, 'rgba(0,0,0,0.26)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  texture = new CanvasTexture(c);
  return texture;
}

type Props = {
  y?: number;
  width?: number;
  depth?: number;
  opacity?: number;
  color?: string;
};

/** Cheap soft contact shadow: a radial gradient on a floor plane. */
export const BlobShadow = forwardRef<Mesh, Props>(function BlobShadow(
  { y = 0, width = 1, depth = 0.6, opacity = 1, color = '#000000' },
  ref,
) {
  const map = useMemo(shadowTexture, []);
  return (
    <mesh
      ref={ref}
      rotation-x={-Math.PI / 2}
      position-y={y}
      scale={[width, depth, 1]}
      renderOrder={-1}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        map={map}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
});

