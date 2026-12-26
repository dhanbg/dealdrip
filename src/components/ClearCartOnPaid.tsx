'use client';

import { useEffect } from 'react';
import { useCartStore } from '@/store/useCartStore';

export function ClearCartOnPaid() {
  useEffect(() => {
    useCartStore.getState().clearCart();
  }, []);

  return null;
}
