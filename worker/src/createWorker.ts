// worker/src/createWorker.ts
import { Worker, type Job as BullJob } from 'bullmq';
import sharp from 'sharp';
import path from 'path';
import { createApiClient } from './apiClient';

type QueuePayload = { jobId: string };

export function createImageWorker(opts: {
  apiBase: string;
  connection: { host: string; port: number };
  internalApiSecret?: string;
}) {
  const { apiBase, connection } = opts;
  const internalApiSecret = opts.internalApiSecret ?? process.env.INTERNAL_API_SECRET ?? 'dev-internal-secret';
  const api = createApiClient(apiBase, internalApiSecret);

  const REPO_ROOT = path.resolve(__dirname, '../..');
  const API_DIR = path.join(REPO_ROOT, 'api');

  const worker = new Worker<QueuePayload>(
    'image-jobs',
    async (job: BullJob<QueuePayload>) => {
      const { jobId } = job.data;

      const jobRecord = await api.getJob(jobId);

      await api.patchInternal(jobId, {
        status: 'RUNNING',
        retryCount: job.attemptsMade,
        error: null,
      });

      const inputKey = jobRecord.inputKey as string;
      const outputKey = `outputs/${jobId}-output.png`;
      const inputPath = path.join(API_DIR, inputKey);
      const outputPath = path.join(API_DIR, outputKey);

      if (jobRecord.params?.forceFail) throw new Error('Forced failure for testing');

      await sharp(inputPath)
        .resize(
          jobRecord.params?.width ? Number(jobRecord.params.width) : undefined,
          jobRecord.params?.height ? Number(jobRecord.params.height) : undefined,
          { fit: 'inside' },
        )
        .toFile(outputPath);

      await api.patchInternal(jobId, {
        status: 'COMPLETED',
        outputKey,
        error: null,
      });
    },
    { connection },
  );

  worker.on('failed', async (job, err) => {
    if (!job) return;

    const attempts = job.opts.attempts ?? 1;
    const retryCount = job.attemptsMade;
    const willRetry = retryCount < attempts;

    try {
      await api.patchInternal(job.data.jobId, {
        status: willRetry ? 'QUEUED' : 'FAILED',
        retryCount,
        error: err?.message ?? String(err),
      });
    } catch (patchErr) {
      console.error('Failed to update job status after failure:', patchErr);
    }
  });

  return worker;
}
