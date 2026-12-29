import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Context } from '@temporalio/activity';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { fileURLToPath } from 'node:url';
const a = { hotelId: 'a-1', name: 'Juniper House', price: 180, supplier: 'Supplier A' };
const b = { hotelId: 'b-1', name: 'Harborlight', price: 150, supplier: 'Supplier B' };
const input = { city: 'Lisbon', checkIn: '2027-02-01', checkOut: '2027-02-04' };
let env;
let sequence = 0;
function waitForActivityCancellation(timeoutMs) {
    const signal = Context.current().cancellationSignal;
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(resolve, timeoutMs);
        const cancel = () => { clearTimeout(timeout); reject(new Error('Activity cancelled')); };
        if (signal.aborted)
            cancel();
        else
            signal.addEventListener('abort', cancel, { once: true });
    });
}
beforeAll(async () => { env = await TestWorkflowEnvironment.createTimeSkipping(); }, 120_000);
afterAll(async () => { await env?.teardown(); });
async function run(fetchSupplierHotels) {
    const taskQueue = `hotel-test-${++sequence}`;
    const worker = await Worker.create({ connection: env.nativeConnection, taskQueue, workflowsPath: fileURLToPath(new URL('./workflows.ts', import.meta.url)), activities: { fetchSupplierHotels } });
    return worker.runUntil(() => env.client.workflow.execute('compareHotelRates', { taskQueue, workflowId: `case-${sequence}`, args: [input] }));
}
describe('compareHotelRates', () => {
    it('returns supplier A when A has the lower price', async () => expect(await run(async ({ supplier }) => supplier === 'Supplier A' ? [a] : [{ ...b, price: 210 }])).toEqual(a));
    it('returns supplier B when B has the lower price', async () => expect(await run(async ({ supplier }) => supplier === 'Supplier A' ? [{ ...a, price: 210 }] : [b])).toEqual(b));
    it('breaks equal prices deterministically in favor of supplier A', async () => expect(await run(async ({ supplier }) => supplier === 'Supplier A' ? [{ ...a, price: 150 }] : [b])).toEqual({ ...a, price: 150 }));
    it('uses the successful supplier when the other fails', async () => expect(await run(async ({ supplier }) => { if (supplier === 'Supplier A')
        throw new Error('offline'); return [b]; })).toEqual(b));
    it('uses the non-empty supplier response', async () => expect(await run(async ({ supplier }) => supplier === 'Supplier A' ? [] : [b])).toEqual(b));
    it('reports no hotels when both suppliers return empty results', async () => await expect(run(async () => [])).rejects.toThrow('No hotels found'));
    it('reports an error when both suppliers fail', async () => await expect(run(async () => { throw new Error('offline'); })).rejects.toThrow());
    it('retries a supplier that fails twice before succeeding', async () => {
        let attempts = 0;
        const result = await run(async ({ supplier }) => { if (supplier === 'Supplier A' && attempts++ < 2)
            throw new Error('temporary'); return supplier === 'Supplier A' ? [a] : [b]; });
        expect(result).toEqual(b);
        expect(attempts).toBe(3);
    });
    it('cancels a supplier that is still running after five seconds and returns the available rate', async () => {
        let slowActivityCancelled = false;
        const result = await run(async ({ supplier }) => {
            if (supplier === 'Supplier A')
                return [a];
            try {
                await waitForActivityCancellation(6_000);
            }
            catch (error) {
                slowActivityCancelled = true;
                throw error;
            }
            return [b];
        });
        expect(result).toEqual(a);
        expect(slowActivityCancelled).toBe(true);
    });
    it('stops supplier activities when a client cancels the workflow', async () => {
        const taskQueue = `hotel-test-${++sequence}`;
        let notifyActivityStarted;
        let notifyActivityCancelled;
        const activityStarted = new Promise(resolve => { notifyActivityStarted = resolve; });
        const activityCancelled = new Promise(resolve => { notifyActivityCancelled = resolve; });
        const worker = await Worker.create({
            connection: env.nativeConnection,
            taskQueue,
            workflowsPath: fileURLToPath(new URL('./workflows.ts', import.meta.url)),
            activities: { fetchSupplierHotels: async () => {
                    notifyActivityStarted();
                    try {
                        await waitForActivityCancellation(10_000);
                    }
                    catch (error) {
                        notifyActivityCancelled();
                        throw error;
                    }
                    return [a];
                } },
        });
        await worker.runUntil(async () => {
            const handle = await env.client.workflow.start('compareHotelRates', { taskQueue, workflowId: `cancel-${sequence}`, args: [input] });
            await activityStarted;
            await handle.cancel();
            await expect(handle.result()).rejects.toThrow();
        });
        await expect(activityCancelled).resolves.toBeUndefined();
    });
});
