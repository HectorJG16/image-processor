import request from 'supertest';
import { app } from '../src/server';

describe('POST /jobs validation', () => {

    test('rejects request with no file', async () => {
        const res = await request(app)
            .post('/jobs')
            .field('width', '200');
        
        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
    });

    test('reject request with non-image type', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/non-image.txt');

        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/image/i);
    });

    test('reject request with negative width', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/SpacePainting.jpg')
            .field('width', '-100');
        
        expect(res.status).toBe(400);
    });

    test('reject request with negative height', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/SpacePainting.jpg')
            .field('height', '-100');
        
        expect(res.status).toBe(400);
    });

     test('reject request with absurdly large width', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/SpacePainting.jpg')
            .field('width', '1000000');
        
        expect(res.status).toBe(400);
    });

     test('reject request with absurdly large height', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/SpacePainting.jpg')
            .field('height', '1000000');
        
        expect(res.status).toBe(400);
    });

    test('accepts valid image and valid parameters', async () => {
        const res = await request(app)
            .post('/jobs')
            .attach('file', 'tests/fixtures/SpacePainting.jpg')
            .field('width', '200')
            .field('height', '200');

        expect(res.status).toBe(201);
        expect(res.body.jobId).toBeDefined();
    });
});