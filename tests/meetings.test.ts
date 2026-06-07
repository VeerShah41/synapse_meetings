import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, authUser, createSampleMeeting, resetDb } from './helpers';

describe('meetings', () => {
  beforeEach(resetDb);

  it('creates a meeting and reads it back', async () => {
    const { token } = await authUser();
    const created = await createSampleMeeting(token);
    expect(created.id).toBeTruthy();
    expect(created.participants).toEqual(['alice@example.com', 'bob@example.com']);
    expect(created.transcript).toHaveLength(3);

    const get = await request(app).get(`/api/meetings/${created.id}`).set('authorization', `Bearer ${token}`);
    expect(get.status).toBe(200);
    expect(get.body.data.title).toBe('Sprint Planning');
    expect(get.body.data.analysis).toBeNull();
  });

  it('validates participants are emails', async () => {
    const { token } = await authUser();
    const res = await request(app)
      .post('/api/meetings')
      .set('authorization', `Bearer ${token}`)
      .send({ title: 'X', participants: ['not-an-email'], meetingDate: '2026-05-20T10:00:00Z', transcript: [{ timestamp: '00:01', speaker: 'A', text: 'hi' }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an invalid meetingDate', async () => {
    const { token } = await authUser();
    const res = await request(app)
      .post('/api/meetings')
      .set('authorization', `Bearer ${token}`)
      .send({ title: 'X', participants: ['a@x.com'], meetingDate: 'not-a-date', transcript: [{ timestamp: '00:01', speaker: 'A', text: 'hi' }] });
    expect(res.status).toBe(400);
  });

  it('paginates the meeting list', async () => {
    const { token } = await authUser();
    for (let i = 0; i < 3; i++) await createSampleMeeting(token);
    const res = await request(app).get('/api/meetings?page=1&limit=2').set('authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.pagination.total).toBe(3);
    expect(res.body.meta.pagination.totalPages).toBe(2);
    expect(res.body.meta.pagination.hasNext).toBe(true);
  });

  it('isolates meetings per user (no cross-tenant access)', async () => {
    const a = await authUser();
    const b = await authUser();
    const meeting = await createSampleMeeting(a.token);
    const res = await request(app).get(`/api/meetings/${meeting.id}`).set('authorization', `Bearer ${b.token}`);
    expect(res.status).toBe(404);
  });

  it('returns 404 for a non-existent meeting and 400 for a bad id', async () => {
    const { token } = await authUser();
    const notFound = await request(app)
      .get('/api/meetings/11111111-1111-1111-1111-111111111111')
      .set('authorization', `Bearer ${token}`);
    expect(notFound.status).toBe(404);

    const badId = await request(app).get('/api/meetings/not-a-uuid').set('authorization', `Bearer ${token}`);
    expect(badId.status).toBe(400);
  });
});
