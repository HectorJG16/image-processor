import express from 'express';
import cors from 'cors';
import { randomUUID } from 'crypto';
import { Job } from './types';
import multer from 'multer';
import sharp from 'sharp';
import { resizeImage } from './imageProcessor';
import { jobsQueue } from './queue';
import { JobParams } from './types';
import { config } from './config';
import { makeStorage } from './storage';
import path from 'path';
import { Pool } from 'pg';

const upload = multer({ storage: multer.memoryStorage() });

const pool = new Pool({
  host: config.pgHost,
  port: config.pgPort,
  user: config.pgUser,
  password: config.pgPassword,
  database: config.pgDatabase,
});

export const app = express();
app.use(cors());
app.use(express.json());

// Create job
app.post('/jobs', upload.single('file'), async (req, res) => {
  const id = randomUUID();
  const now = new Date().toISOString();

  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  if (!req.file.mimetype.startsWith('image/')) {
    return res.status(400).json({ error: 'File must be an image' });
  }

  const { width: widthStr, height: heightStr, watermarkText } = req.body ?? {};

  const MAX_DIM = 4096;
  const parseDim = (v: unknown, name: string) => {
    if (v === undefined || v === null || v === '') return undefined;

    const n = Number(v);
    if (!Number.isFinite(n) || !Number.isInteger(n)) {
      throw new Error(`${name} must be an integer`);
    }
    if (n < 1 || n > MAX_DIM) {
      throw new Error(`${name} must be between 1 and ${MAX_DIM}`);
    }
    return n;
  };

  let width: number | undefined;
  let height: number | undefined;

  try {
    width = parseDim(widthStr, 'width');
    height = parseDim(heightStr, 'height');
  } catch (e) {
    return res.status(400).json({ error: e instanceof Error ? e.message : 'Invalid dimensions' });
  }

  //store images instead of file path

  const safeName = req.file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const storage = makeStorage();
  const inputKey = `uploads/${id}-${safeName}`;
  await storage.put(inputKey, req.file.buffer, req.file.mimetype);

  const forceFail = req.body?.forceFail === 'true';

  const params: JobParams = {};

  if (width !== undefined) params.width = width;
  if (height !== undefined) params.height = height;
  if (watermarkText !== undefined && watermarkText !== '') {
    params.watermarkText = watermarkText;
  }

  if (process.env.NODE_ENV !== 'production' && forceFail) {
  params.forceFail = true;
}

  const job: Job = {
    id,
    status: 'RUNNING',
    createdAt: now,
    updatedAt: now,
    retryCount: 0,
    inputKey: inputKey,//file is now saved
    outputKey: null,
    error: null,
    params,
  };

  //Postgres conversion below
  await pool.query(
    `
    INSERT INTO jobs (
      id, status, created_at, updated_at, retry_count,
      input_key, output_key, error, params)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `,
      [
        id,
        'QUEUED',
        now,
        now,
        0,
        inputKey,
        null,
        null,
        JSON.stringify(params),
      ]
  );

  job.status = 'QUEUED';
  job.updatedAt = new Date().toISOString();

  await jobsQueue.add(
    'process-image', 
    { jobId: id },
    { attempts: 2, backoff: { type: 'fixed', delay: 200 } }
  );
  console.log('Enqueued Job', id);
 
  //addition of return allows the function to stop immediately
  //always return after sending a response
  return res.status(201).json({ jobId: id });
});

app.get('/jobs/:id', async (req, res) => {
  const id = req.params.id;

  const result = await pool.query(
    `SELECT * FROM jobs WHERE id = $1`,
    [id]
  );

  const job = result.rows[0];

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  return res.json(job);
});

// Get job status
app.get('/jobs/:id/download', async (req, res) => {
  const id = req.params.id;

  const result = await pool.query(
    `SELECT * FROM jobs WHERE id = $1`,
    [id]
  );

  const job = result.rows[0];

  if (!job) return res.status(404).json({ error: 'Job not found' });

  if (job.status !== 'COMPLETED' || !job.output_key) {
    return res.status(409).json({ error: 'Job not completed' });
  }

  const storage = makeStorage();
  const buf = await storage.get(job.output_key);

  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="${job.id}.png"`);
  return res.send(buf);
});

// List jobs (good for debugging)
app.get('/jobs', async (req, res) => {
  const result = await pool.query(
    `SELECT * FROM jobs ORDER BY created_at DESC`
  );

  return res.json(result.rows);
});

app.patch('/internal/jobs/:id', async (req, res) => {
    const id = req.params.id;

    const { status, outputKey, error, retryCount } = req.body ?? {};

    const result = await pool.query(
      `
      UPDATE jobs
      SET
        status = COALESCE($1, status),
        output_key = COALESCE($2, output_key),
        error = COALESCE($3, error),
        retry_count = COALESCE($4, retry_count),
        updated_at = $5
      WHERE id = $6
      RETURNING *
      `,
      [
        status ?? null,
        outputKey ?? null,
        error ?? null,
        retryCount !== undefined ? Number(retryCount) : null,
        new Date().toISOString(),
        id,
      ]
    );

    const job = result.rows[0];

    if (!job) {
       return res.status(404).json({ error: 'Job not found' });
    }

    return res.json(job);
});

const port = process.env.PORT ? Number(process.env.PORT) : 8080;

if (process.env.NODE_ENV !== 'test') {
    app.listen(port, () => {
        console.log(`API listening on http://localhost:${port}`);
    });
}
