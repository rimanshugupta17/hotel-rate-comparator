import { NativeConnection, Worker } from '@temporalio/worker';
import { fileURLToPath } from 'node:url';
import * as activities from './activities.js';

const connection = await NativeConnection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
const workflowExtension = import.meta.url.endsWith('.ts') ? 'ts' : 'js';
const workflowsPath = fileURLToPath(new URL(`./workflows.${workflowExtension}`, import.meta.url));
const worker = await Worker.create({ connection, namespace: 'default', taskQueue: 'hotel-rates', workflowsPath, activities });
console.log('Temporal worker listening on hotel-rates');
await worker.run();
