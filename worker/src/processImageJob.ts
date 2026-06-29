import sharp from 'sharp';
import type { createApiClient } from './apiClient';
import type { Storage } from './storage/storage';

type ApiClient = ReturnType<typeof createApiClient>;

export async function processImageJob(opts: {
  api: ApiClient;
  storage: Storage;
  jobId: string;
  attemptsMade: number;
  maxAttempts: number;
}): Promise<void> {
  const { api, storage, jobId, attemptsMade, maxAttempts } = opts;
  const attemptNumber = attemptsMade + 1;

  try {
    await api.patchInternal(jobId, {
      status: 'RUNNING',
      retryCount: attemptsMade,
    });

    const jobRecord = await api.getJob(jobId);
    const inputKey = jobRecord.inputKey;
    const outputKey = `outputs/${jobId}-output.png`;

    const inputBuf = await storage.get(inputKey);

    if (jobRecord.params?.forceFail) {
      throw new Error('Forced failure for testing');
    }

    const outputBuf = await sharp(inputBuf)
      .resize(
        jobRecord.params?.width ? Number(jobRecord.params.width) : undefined,
        jobRecord.params?.height ? Number(jobRecord.params.height) : undefined,
        { fit: 'inside' }
      )
      .png()
      .toBuffer();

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
}
