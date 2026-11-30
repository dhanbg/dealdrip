'use client';

import {
  Component,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Canvas, type CanvasProps } from '@react-three/fiber';
import { useInView } from 'motion/react';
import { useShop } from '@/store/shop';
import { useCartStore } from '@/store/useCartStore';

class GLBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type Props = Omit<CanvasProps, 'children'> & {
  children: ReactNode;
  className?: string;
  /** Mount immediately instead of waiting until the stage nears the viewport. */
  eager?: boolean;
  /** Shown if WebGL is unavailable. */
  fallback?: ReactNode;
  /** Keep rendering even when an overlay covers the page (used by overlays themselves). */
  overlay?: boolean;
};

/**
 * A canvas that mounts when its section approaches the viewport and stops
 * rendering while off-screen or hidden behind an overlay.
 */
export function StageCanvas({
  children,
  className,
  eager,
  fallback = null,
  overlay,
  ...canvas
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: '40px 0px 40px 0px' });
  const hasPdp = useShop((s) => !!s.pdp);
  const cartOpen = useCartStore((s) => s.isDrawerOpen);
  const covered = !overlay && (hasPdp || cartOpen);
  const [mounted, setMounted] = useState(!!eager);

  useEffect(() => {
    if (mounted) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = requestAnimationFrame(() => setMounted(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setMounted(true);
          io.disconnect();
        }
      },
      { rootMargin: '400px 0px 400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [mounted]);

  return (
    <div ref={ref} className={className}>
      {mounted && (
        <GLBoundary fallback={fallback}>
          <Canvas
            frameloop={visible && !covered ? 'always' : 'never'}
            dpr={[1, 1.75]}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: 'high-performance',
            }}
            {...canvas}
          >
            <Suspense fallback={null}>{children}</Suspense>
          </Canvas>
        </GLBoundary>
      )}
    </div>
  );
}
