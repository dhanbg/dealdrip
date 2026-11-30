'use client';

import { useEffect } from 'react';
import { getProduct } from '@/data/catalog';
import { useShop } from '@/store/shop';
import { useStore } from '@/context/StoreContext';

const REVERSE_CAT: Record<string, 'Audio' | 'Gaming' | 'Everyday'> = {
  sound: 'Audio',
  play: 'Gaming',
  everyday: 'Everyday',
};

interface ModelContextTool<TInput = Record<string, unknown>, TOutput = unknown> {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: TInput) => TOutput;
}

interface ModelContextLike {
  registerTool?: <TInput, TOutput>(
    tool: ModelContextTool<TInput, TOutput>,
    opts?: { signal?: AbortSignal },
  ) => Promise<void> | void;
}

interface ListProductsInput {
  category?: 'All' | 'Audio' | 'Gaming' | 'Everyday';
}

interface AddProductsInput {
  items: Array<{ productId: string; quantity: number }>;
}

export function WebMCPBridge() {
  const { addToBag, openBag, bag, bagTotal } = useStore();
  const products = useShop((s) => s.products);

  useEffect(() => {
    const winCtx = (window as unknown as { modelContext?: ModelContextLike })
      .modelContext;
    const docCtx = (document as unknown as { modelContext?: ModelContextLike })
      .modelContext;
    const context = winCtx || docCtx;
    if (!context?.registerTool) return;

    const lifecycle = new AbortController();
    const register = <TInput, TOutput>(
      tool: ModelContextTool<TInput, TOutput>,
    ) => {
      try {
        Promise.resolve(
          context.registerTool?.(tool, { signal: lifecycle.signal }),
        ).catch(() => {});
      } catch {}
    };

    register<ListProductsInput, unknown>({
      name: 'list_products',
      title: 'Browse Deal Drip products',
      description:
        'Read the live product catalog and NPR prices for Deal Drip Nepal.',
      inputSchema: {
        type: 'object',
        properties: {
          category: {
            type: 'string',
            enum: ['All', 'Audio', 'Gaming', 'Everyday'],
          },
        },
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute(input) {
        if (
          input?.category &&
          !['All', 'Audio', 'Gaming', 'Everyday'].includes(input.category)
        ) {
          throw Error('Invalid category');
        }
        return products
          .filter((p) => {
            const mapped = REVERSE_CAT[p.category];
            return (
              !input?.category ||
              input.category === 'All' ||
              mapped === input.category
            );
          })
          .map((p) => ({
            id: p.dbId,
            slug: p.slug,
            name: `${p.name} · ${p.variant}`,
            category: REVERSE_CAT[p.category],
            price: p.price,
            stock: p.stock,
            currency: 'NPR',
          }));
      },
    });

    register<AddProductsInput, unknown>({
      name: 'add_products_to_bag',
      title: 'Add products to bag',
      description:
        'Add selected products and quantities to the visible shopping bag. Does not purchase or submit an order.',
      inputSchema: {
        type: 'object',
        properties: {
          items: {
            type: 'array',
            minItems: 1,
            maxItems: 20,
            items: {
              type: 'object',
              properties: {
                productId: { type: 'string' },
                quantity: { type: 'integer', minimum: 1, maximum: 99 },
              },
              required: ['productId', 'quantity'],
              additionalProperties: false,
            },
          },
        },
        required: ['items'],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false },
      execute(input) {
        if (
          !input ||
          !Array.isArray(input.items) ||
          !input.items.length ||
          input.items.length > 20 ||
          input.items.some(
            (x) =>
              !getProduct(x.productId) ||
              !Number.isInteger(x.quantity) ||
              x.quantity < 1 ||
              x.quantity > 99,
          )
        ) {
          throw Error('Invalid products or quantities');
        }

        input.items.forEach((x) => addToBag(x.productId, x.quantity));
        openBag();

        return {
          items: Object.entries(bag).map(([id, quantity]) => ({
            id,
            quantity,
          })),
          total: bagTotal,
          currency: 'NPR',
          orderSubmitted: false,
        };
      },
    });

    return () => {
      lifecycle.abort();
    };
  }, [addToBag, openBag, bag, bagTotal, products]);

  return null;
}
