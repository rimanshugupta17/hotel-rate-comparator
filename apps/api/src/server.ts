import express from 'express';
import cors from 'cors';
import { Connection, Client, WorkflowHandle } from '@temporalio/client';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { Hotel, SearchInput } from './shared.js';

const app = express();
app.use(cors());
app.use(express.json());
const searchSchema = z.object({ city: z.string().trim().min(1).max(100), checkIn: z.string().date(), checkOut: z.string().date() })
  .refine(value => value.checkOut > value.checkIn, { message: 'Check-out must be after check-in', path: ['checkOut'] });

interface Behavior { delayMs: number; error: boolean; empty: boolean; remainingFailures: number }
const states: Record<string, Behavior> = {
  supplierA: { delayMs: 300, error: false, empty: false, remainingFailures: 0 },
  supplierB: { delayMs: 700, error: false, empty: false, remainingFailures: 0 },
};
const seed: Record<string, Hotel> = {
  supplierA: { hotelId: 'a-101', name: 'The Juniper House', price: 164, supplier: 'Supplier A' },
  supplierB: { hotelId: 'b-204', name: 'Harborlight Hotel', price: 149, supplier: 'Supplier B' },
};

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.post('/api/search-hotels', async (req, res) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid search' });
  let client: Client | undefined;
  let handle: WorkflowHandle | undefined;
  let requestClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      requestClosed = true;
      if (handle) void handle.cancel().catch(() => undefined);
    }
  });
  try {
    const connection = await Connection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
    client = new Client({ connection });
    handle = await client.workflow.start('compareHotelRates', { taskQueue: 'hotel-rates', workflowId: `hotel-search-${randomUUID()}`, args: [parsed.data as SearchInput] });
    if (requestClosed) {
      await handle.cancel();
      return;
    }
    return res.json(await handle.result());
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Search failed';
    return res.status(message.includes('No hotels found') ? 404 : 502).json({ error: message.includes('Activity task failed') ? 'Suppliers could not return a rate' : message });
  } finally { await client?.connection.close(); }
});

for (const key of ['supplierA', 'supplierB']) {
  app.post(`/${key}/hotels`, async (req, res) => {
    const config = states[key]!;
    await new Promise(resolve => setTimeout(resolve, config.delayMs));
    if (config.remainingFailures > 0) { config.remainingFailures--; return res.status(503).json({ error: 'Temporary supplier failure' }); }
    if (config.error) return res.status(503).json({ error: 'Supplier unavailable' });
    if (config.empty) return res.json([]);
    const hotel = seed[key]!;
    return res.json([{ ...hotel, hotelId: `${hotel.hotelId}-${String(req.body?.city ?? 'city').toLowerCase().replace(/[^a-z0-9]+/g, '-')}` }]);
  });
}

if (process.env.NODE_ENV !== 'production') app.post('/dev/suppliers/:supplier/config', (req, res) => {
  const key = req.params.supplier === 'A' ? 'supplierA' : req.params.supplier === 'B' ? 'supplierB' : undefined;
  if (!key) return res.status(404).json({ error: 'Unknown supplier' });
  const body = req.body as Partial<Behavior>;
  states[key] = { delayMs: Math.max(0, Math.min(30_000, Number(body.delayMs ?? 0))), error: Boolean(body.error), empty: Boolean(body.empty), remainingFailures: Math.max(0, Math.floor(body.remainingFailures ?? 0)) };
  return res.json(states[key]);
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`Hotel comparator API listening on http://localhost:${port}`));
