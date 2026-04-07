// worker/src/createWorker.ts
import { Worker, type Job as BullJob } from 'bullmq';
import sharp from 'sharp';
import path from 'path';

type QueuePayload = { jobId: string };

export function createImageWorker(opts: { apiBase: string; connection: { host: string; port: number } }) {
  const { apiBase, connection } = opts;

  const REPO_ROOT = path.resolve(__dirname, '../..');
  const API_DIR = path.join(REPO_ROOT, 'api');

  const worker = new Worker<QueuePayload>(
    'image-jobs',
    async (job: BullJob<QueuePayload>) => {
      const { jobId } = job.data;

      // Fetch job record
      const res = await fetch(`${apiBase}/jobs/${jobId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`API job fetch failed (${res.status})`);
      const jobRecord = await res.json();

      await fetch(`${apiBase}/internal/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'RUNNING',
          retryCount: job.attemptsMade, // attemptsMade is 0 on first try
          error: null,
        }),
      });

      const inputKey = jobRecord.input_key as string;
      const outputKey = `outputs/${jobId}-output.png`;
      const inputPath = path.join(API_DIR, inputKey);
      const outputPath = path.join(API_DIR, outputKey);

      // Force fail for tests
      if (jobRecord.params?.forceFail) throw new Error('Forced failure for testing');

      await sharp(inputPath)
        .resize(
          jobRecord.params?.width ? Number(jobRecord.params.width) : undefined,
          jobRecord.params?.height ? Number(jobRecord.params.height) : undefined,
          { fit: 'inside' },
        )
        .toFile(outputPath);

      await fetch(`${apiBase}/internal/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'COMPLETED', outputKey, error: null }),
      });
    },
    { connection },
  );

  // update API when a job fails (including retries)
  worker.on('failed', async (job, err) => {
    if (!job) return;

    const attempts = job.opts.attempts ?? 1;
    const retryCount = job.attemptsMade; // after a failure, this increments
    const willRetry = retryCount < attempts;

    await fetch(`${apiBase}/internal/jobs/${job.data.jobId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: willRetry ? 'QUEUED' : 'FAILED', 
        retryCount,
        error: err?.message ?? String(err),
      }),
    });
  });
  
  return worker;
}