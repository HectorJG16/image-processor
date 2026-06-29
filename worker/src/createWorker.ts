import { Worker, type Job as BullJob } from 'bullmq';
import { createApiClient } from './apiClient';
import { makeStorage } from './storage';
import { processImageJob } from './processImageJob';

type QueuePayload = { jobId: string };

export type CreateImageWorkerOptions = {
  apiBase: string;
  connection: { host: string; port: number };
  internalApiSecret?: string;
  queueName?: string;
};

export function createImageWorker(opts: CreateImageWorkerOptions) {
  const { apiBase, connection } = opts;
  const internalApiSecret =
    opts.internalApiSecret ?? process.env.INTERNAL_API_SECRET ?? 'dev-internal-secret';
  const queueName = opts.queueName ?? process.env.QUEUE_NAME ?? 'image-jobs';
  const api = createApiClient(apiBase, internalApiSecret);
  const storage = makeStorage();

  const worker = new Worker<QueuePayload>(
    queueName,
    async (job: BullJob<QueuePayload>) => {
      const { jobId } = job.data;
      const maxAttempts = job.opts.attempts ?? 1;

      await processImageJob({
        api,
        storage,
        jobId,
        attemptsMade: job.attemptsMade,
        maxAttempts,
      });
    },
    { connection }
  );

  return worker;
}
