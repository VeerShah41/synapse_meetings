import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, resetDb } from './helpers';

describe('auth', () => {
  beforeEach(resetDb);

  it('registers a user and returns a token + unified envelope', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@test.dev', password: 'password123', name: 'Ada' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.traceId).toBeTruthy();
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.email).toBe('a@test.dev');
  });

  it('rejects an invalid email with VALIDATION_ERROR', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: 'password123' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('rejects a short password', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'b@test.dev', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('prevents duplicate registration', async () => {
    await request(app).post('/api/auth/register').send({ email: 'dup@test.dev', password: 'password123' });
    const res = await request(app).post('/api/auth/register').send({ email: 'dup@test.dev', password: 'password123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('logs in with correct credentials and rejects wrong ones', async () => {
    await request(app).post('/api/auth/register').send({ email: 'c@test.dev', password: 'password123' });
    const ok = await request(app).post('/api/auth/login').send({ email: 'c@test.dev', password: 'password123' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    const bad = await request(app).post('/api/auth/login').send({ email: 'c@test.dev', password: 'wrongpass' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.code).toBe('UNAUTHORIZED');
  });

  it('protects routes without a token', async () => {
    const res = await request(app).get('/api/meetings');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('echoes an incoming trace id', async () => {
    const res = await request(app).get('/api/meetings').set('x-trace-id', 'trace-xyz');
    expect(res.body.traceId).toBe('trace-xyz');
    expect(res.headers['x-trace-id']).toBe('trace-xyz');
  });
});
