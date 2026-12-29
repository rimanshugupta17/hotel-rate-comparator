import type { Hotel, SupplierRequest } from './shared.js';

const apiBase = process.env.API_BASE_URL ?? 'http://localhost:4000';
export async function fetchSupplierHotels(request: SupplierRequest): Promise<Hotel[]> {
  const endpoint = request.supplier === 'Supplier A' ? 'supplierA' : 'supplierB';
  const response = await fetch(`${apiBase}/${endpoint}/hotels`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request),
    signal: AbortSignal.timeout(4_500),
  });
  if (!response.ok) throw new Error(`${request.supplier} returned HTTP ${response.status}`);
  const data: unknown = await response.json();
  if (!Array.isArray(data)) throw new Error(`${request.supplier} returned an invalid response`);
  return data as Hotel[];
}
