import type { Job, JobParams } from './types';

export type JobRow = {
  id: string;
  status: string;
  created_at: string | Date;
  updated_at: string | Date;
  retry_count: number;
  input_key: string | null;
  output_key: string | null;
  error: string | null;
  params?: JobParams | string | null;
};

function parseParams(raw: JobParams | string | null | undefined): JobParams | undefined {
  if (raw == null) return undefined;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as JobParams;
    } catch {
      return undefined;
    }
  }
  return raw;
}

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

export function toJobJson(row: JobRow): Job {
  return {
    id: row.id,
    status: row.status as Job['status'],
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    retryCount: row.retry_count,
    inputKey: row.input_key,
    outputKey: row.output_key,
    error: row.error,
    params: parseParams(row.params),
  };
}
