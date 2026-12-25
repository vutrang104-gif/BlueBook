import { QueryClient, type QueryKey } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      gcTime: 5 * 60_000,
    },
  },
});

export const queryKeys = {
  books: ['books'] as const,
  reviews: ['reviews'] as const,
  categories: ['categories'] as const,
  promotions: ['promotions'] as const,
  account: ['account'] as const,
  vouchers: ['account', 'vouchers'] as const,
  recommendations: ['account', 'recommendations'] as const,
  membership: ['account', 'membership'] as const,
  orders: ['account', 'orders'] as const,
  dashboard: ['account', 'dashboard'] as const,
};

// Cancel reads started before a successful write, then refresh subscribed views.
export async function invalidateAfter<T>(request: Promise<T>, ...keys: QueryKey[]): Promise<T> {
  const result = await request;
  await Promise.all(keys.map(async queryKey => {
    await queryClient.cancelQueries({ queryKey });
    await queryClient.invalidateQueries({ queryKey });
  }));
  return result;
}

export function clearAccountQueries() {
  queryClient.removeQueries({ queryKey: queryKeys.account });
}
