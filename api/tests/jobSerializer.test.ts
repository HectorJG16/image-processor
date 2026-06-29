import { toJobJson } from '../src/jobSerializer';

describe('toJobJson', () => {
  test('maps snake_case row to camelCase Job', () => {
    const job = toJobJson({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: 'QUEUED',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:01.000Z',
      retry_count: 0,
      input_key: 'uploads/test.jpg',
      output_key: null,
      error: null,
      params: { width: 200, height: 100 },
    });

    expect(job.createdAt).toBe('2026-01-01T00:00:00.000Z');
    expect(job.updatedAt).toBe('2026-01-01T00:00:01.000Z');
    expect(job.retryCount).toBe(0);
    expect(job.inputKey).toBe('uploads/test.jpg');
    expect(job.outputKey).toBeNull();
    expect(job.params).toEqual({ width: 200, height: 100 });
  });

  test('parses params when stored as JSON string', () => {
    const job = toJobJson({
      id: '550e8400-e29b-41d4-a716-446655440000',
      status: 'QUEUED',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:01.000Z',
      retry_count: 0,
      input_key: 'uploads/test.jpg',
      output_key: null,
      error: null,
      params: '{"width":400}',
    });

    expect(job.params).toEqual({ width: 400 });
  });
});
