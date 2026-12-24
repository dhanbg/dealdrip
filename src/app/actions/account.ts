'use server';

import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import { db } from '@/db';
import * as schema from '@/db/schema';
import { eq, sql } from 'drizzle-orm';

export async function getAccountSummaryAction(): Promise<{
  orderCount: number;
  addressCount: number;
}> {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      return { orderCount: 0, addressCount: 0 };
    }

    const userId = session.user.id;
    const [ordersRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.orders)
      .where(eq(schema.orders.userId, userId));

    const [addressesRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.addresses)
      .where(eq(schema.addresses.userId, userId));

    return {
      orderCount: ordersRow?.count ?? 0,
      addressCount: addressesRow?.count ?? 0,
    };
  } catch {
    return { orderCount: 0, addressCount: 0 };
  }
}
