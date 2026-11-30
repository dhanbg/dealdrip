'use client';

import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Neutral studio reflections generated on the GPU (no HDR download) plus a key and rim light. */
export function StudioLights({
  env = 1,
  keyLight = 1.6,
  rim = 0.8,
  rimColor = '#ffffff',
}: {
  env?: number;
  keyLight?: number;
  rim?: number;
  rimColor?: string;
}) {
  const get = useThree((s) => s.get);

  useLayoutEffect(() => {
    const { gl, scene } = get();
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const texture = pmrem.fromScene(room, 0.04).texture;
    scene.environment = texture;
    pmrem.dispose();
    room.dispose();
    return () => {
      scene.environment = null;
      texture.dispose();
    };
  }, [get]);

  useLayoutEffect(() => {
    get().scene.environmentIntensity = env;
  }, [get, env]);

  return (
    <>
      <directionalLight position={[-2, 4, 3]} intensity={keyLight} />
      <directionalLight
        position={[3, 2, -3]}
        intensity={rim}
        color={rimColor}
      />
    </>
  );
}
