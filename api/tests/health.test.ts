import request from 'supertest';
import { app } from '../src/server';

describe('GET /health', () => {
  test('returns ok when postgres and redis are available', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.postgres).toBe('ok');
    expect(res.body.redis).toBe('ok');
  });
});
