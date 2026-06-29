import { Worker, type Job as BullJob } from 'bullmq';
import sharp from 'sharp';
import { makeStorage } from './storage';
import { config } from './config';
import { createApiClient } from './apiClient';

const connection = { host: config.redisHost, port: config.redisPort };
const api = createApiClient(config.apiBase, config.internalApiSecret);

type QueuePayload = { jobId: string };

const w = new Worker(
  'image-jobs',
  async (job: BullJob<QueuePayload>) => {
    console.log('Picked up job', job.id, job.data);

    const { jobId } = job.data as { jobId: string };

    const maxAttempts = job.opts.attempts ?? 1;
    const attemptNumber = job.attemptsMade + 1;

    try {
      await api.patchInternal(jobId, {
        status: 'RUNNING',
        retryCount: job.attemptsMade,
      });

      const jobRecord = await api.getJob(jobId);

      console.log('Picked up job', jobId);

      const storage = makeStorage();
      const inputKey = jobRecord.inputKey as string;
      const outputKey = `outputs/${jobId}-output.png`;

      const inputBuf = await storage.get(inputKey);

      if (jobRecord.params?.forceFail) {
        throw new Error('Forced failure for testing');
      }

      let img = sharp(inputBuf);

      img = img.resize(
        jobRecord.params?.width ? Number(jobRecord.params.width) : undefined,
        jobRecord.params?.height ? Number(jobRecord.params.height) : undefined,
        { fit: 'inside' }
      );

      const outputBuf = await img.png().toBuffer();

      await storage.put(outputKey, outputBuf, 'image/png');

      await api.patchInternal(jobId, {
        status: 'COMPLETED',
        outputKey,
        error: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Processing failed';

      const isLastAttempt = attemptNumber >= maxAttempts;

      try {
        await api.patchInternal(jobId, {
          status: isLastAttempt ? 'FAILED' : 'QUEUED',
          retryCount: attemptNumber,
          error: msg,
        });
      } catch (patchErr) {
        console.error('Failed to update job status after error:', patchErr);
      }

      throw err;
    }
  },
  { connection }
);

w.on('ready', () => console.log('Worker READY (connected to Redis)'));
w.on('error', (err) => console.error('Worker ERROR:', err));
w.on('failed', (job, err) => console.error('Job FAILED:', job?.id, err));
w.on('completed', (job) => console.log('Job COMPLETED:', job.id));

console.log('Worker running...');
