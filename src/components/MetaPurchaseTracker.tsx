'use client';

import { useEffect, useRef } from 'react';
import {
  trackMetaPurchase,
  type MetaPixelContentItem,
} from '@/lib/meta-pixel';

interface MetaPurchaseTrackerProps {
  orderReference: string;
  items: MetaPixelContentItem[];
  value: number;
  currency?: string;
}

export function MetaPurchaseTracker({
  orderReference,
  items,
  value,
  currency = 'NPR',
}: MetaPurchaseTrackerProps) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (firedRef.current) return;
    firedRef.current = true;
    trackMetaPurchase({
      orderReference,
      items,
      value,
      currency,
    });
  }, [orderReference, items, value, currency]);

  return null;
}
