import { config } from './config';
import { createImageWorker } from './createWorker';

const worker = createImageWorker({
  apiBase: config.apiBase,
  connection: { host: config.redisHost, port: config.redisPort },
  internalApiSecret: config.internalApiSecret,
});

worker.on('ready', () => console.log('Worker READY (connected to Redis)'));
worker.on('error', (err) => console.error('Worker ERROR:', err));
worker.on('failed', (job, err) => console.error('Job FAILED:', job?.id, err));
worker.on('completed', (job) => console.log('Job COMPLETED:', job.id));

console.log('Worker running...');
