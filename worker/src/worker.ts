import { Worker, type Job as BullJob } from 'bullmq';
import sharp from 'sharp';
import path from 'path';
import { makeStorage } from './storage';

const connection = { host: '127.0.0.1', port: 6379 };
const API_BASE = process.env.API_BASE ?? 'http://localhost:8080';
const REPO_ROOT = path.resolve(__dirname, '../..');
const API_DIR = path.join(REPO_ROOT, 'api');

type QueuePayload = { jobId: string };

const w = new Worker(
  'image-jobs',
  async (job: BullJob<QueuePayload>) => {
    console.log('Picked up job', job.id, job.data);

    const { jobId } = job.data as { jobId: string };

    const maxAttempts = job.opts.attempts ?? 1;
    const attemptNumber = job.attemptsMade + 1;

    try {
      // Tell API: running
      await fetch(`${API_BASE}/internal/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'RUNNING', retryCount: job.attemptsMade }),
      });

      // Fetch job details from API (since worker doesn't share memory)
      const res = await fetch(`${API_BASE}/jobs/${jobId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`API job fetch failed (${res.status})`);
      const jobRecord = await res.json();

      console.log('Picked up job', jobId);

      const storage = makeStorage();
      const inputKey = jobRecord.input_key as string;
      const outputKey = `outputs/${jobId}-output.png`;

      // read bytes from storage
      const inputBuf = await storage.get(inputKey);

      if (jobRecord.params?.forceFail) {
        throw new Error('Forced failure for testing');
      }

      // process in memory
      let img = sharp(inputBuf);

      img = img.resize(
        jobRecord.params?.width ? Number(jobRecord.params.width) : undefined,
        jobRecord.params?.height ? Number(jobRecord.params.height) : undefined,
        { fit: 'inside' }
      );
      
      //output PNG
      const outputBuf = await img.png().toBuffer();

      // write bytes to storage
      await storage.put(outputKey, outputBuf, 'image/png');

      await fetch(`${API_BASE}/internal/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'COMPLETED', outputKey, error: null }),
      });
    } catch (err) {

      const msg = err instanceof Error ? err.message : 'Processing failed';

      const isLastAttempt = attemptNumber >= maxAttempts;

      await fetch(`${API_BASE}/internal/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: isLastAttempt ? 'FAILED' : 'QUEUED',
          retryCount: attemptNumber,
          error: msg,
        }),
      });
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