import request from 'supertest';
import { app } from '../src/server';
import { createImageWorker } from '../../worker/src/createWorker';
import type { Worker as BullWorker } from 'bullmq';
import http from 'http';
import { jobsQueue } from '../src/queue';

jest.setTimeout(30000);

let worker: BullWorker;
let server: http.Server;
let apiBase: string;

const waitFor = async (fn: () => Promise<boolean>, ms = 10000) => {
  const start = Date.now();
  while (Date.now() - start < ms) {
    if (await fn()) return;
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('Timed out waiting for condition');
};

beforeAll(async () => {
    //remove waiting or delayed jobs
    await jobsQueue.drain(true);
    //must start a real http server so worker works
    server = app.listen(0);
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind server');
    apiBase = `http://127.0.0.1:${addr.port}`;

    console.log('TEST API listening at', apiBase);

    //an instance of a worker must be started for an integration test
    worker = createImageWorker({
        apiBase,
        connection: { host: '127.0.0.1', port: 6379 },
    });

    worker.on('ready', () => console.log('TEST worker ready'));
    worker.on('failed', (j, err) => console.log('TEST worker failed', j?.id, err?.message));
    worker.on('completed', j => console.log('TEST worker completed', j.id));

    await new Promise<void>(resolve => worker.on('ready', resolve));
});

afterAll(async () => {
    //teardown instance worker to prevent open handles
    await worker.close();

    await jobsQueue.close();
    
    //then teardown http server
    await new Promise<void>((resolve, reject) =>
      server.close(err => (err ? reject(err) : resolve()))
    );
});

test('retries once then fails', async () => {
  // submit job with forceFail
  console.log('about to send request');
  const res = await request(app)
    .post('/jobs')
    .attach('file', 'tests/fixtures/SpacePainting.jpg')
    .field('forceFail', 'true');

  console.log('got response', res.status);

  expect(res.status).toBe(201);
  const jobId = res.body.jobId;

  // wait until first failure happened (retryCount >= 1)
  await waitFor(async () => {
    const j = await request(app).get(`/jobs/${jobId}`);
    console.log('poll:', j.body.status, j.body.retryCount, j.body.error);
    return (j.body.retryCount ?? 0) >= 1;
  }, 20000);

  // wait until final failure
  await waitFor(async () => {
    const j = await request(app).get(`/jobs/${jobId}`);
    return j.body.status === 'FAILED';
  }, 20000);

  const final = await request(app).get(`/jobs/${jobId}`);
  expect(final.body.retryCount).toBeGreaterThanOrEqual(1);
  expect(final.body.error).toBeTruthy();
});
