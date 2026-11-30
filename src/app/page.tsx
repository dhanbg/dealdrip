import { getDbProducts } from '@/db/queries/catalog';
import { mergeDbProducts } from '@/data/products';
import { StorefrontApp } from '@/components/StorefrontApp';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const dbProducts = await getDbProducts();
  const initialProducts = mergeDbProducts(dbProducts);

  return <StorefrontApp initialProducts={initialProducts} />;
}
