import { CancellationScope, condition, proxyActivities } from '@temporalio/workflow';
import type * as activities from './activities.js';
import type { Hotel, SearchInput } from './shared.js';

const supplierActivities = proxyActivities<typeof activities>({
  startToCloseTimeout: '5 seconds',
  retry: { initialInterval: '500ms', backoffCoefficient: 2, maximumInterval: '2 seconds', maximumAttempts: 3 },
});

export async function compareHotelRates(input: SearchInput): Promise<Hotel> {
  const outcomes: Array<{ status: 'fulfilled'; hotels: Hotel[] } | { status: 'rejected'; error: unknown } | undefined> = [undefined, undefined];
  const scopes = [new CancellationScope(), new CancellationScope()];
  const suppliers: Array<'Supplier A' | 'Supplier B'> = ['Supplier A', 'Supplier B'];
  const calls = suppliers.map((supplier, index) => scopes[index]!.run(() => supplierActivities.fetchSupplierHotels({ ...input, supplier })).then(
    hotels => { outcomes[index] = { status: 'fulfilled', hotels }; },
    error => { outcomes[index] = { status: 'rejected', error }; },
  ));

  await condition(() => outcomes.every(Boolean), '5 seconds');
  if (!outcomes.every(Boolean)) scopes.forEach((scope, index) => { if (!outcomes[index]) scope.cancel(); });
  await Promise.all(calls);

  const hotels = outcomes.filter((item): item is { status: 'fulfilled'; hotels: Hotel[] } => item?.status === 'fulfilled').flatMap(item => item.hotels);
  if (!hotels.length) {
    const bothEmpty = outcomes.every(item => item?.status === 'fulfilled');
    throw new Error(bothEmpty ? 'No hotels found' : 'All suppliers failed');
  }
  return hotels.reduce((best, hotel) => hotel.price < best.price ? hotel : best);
}
