import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, authUser, createSampleMeeting, resetDb } from './helpers';

describe('AI analysis (heuristic engine)', () => {
  beforeEach(resetDb);

  it('analyzes a meeting and returns grounded, cited insights', async () => {
    const { token } = await authUser();
    const meeting = await createSampleMeeting(token);

    const res = await request(app)
      .post(`/api/meetings/${meeting.id}/analyze`)
      .set('authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    const data = res.body.data;
    expect(data.provider).toBe('heuristic');
    expect(Array.isArray(data.summary)).toBe(true);

    const validTs = new Set(['00:10', '00:20', '00:35']);
    const everyInsightCited = [...data.summary, ...data.decisions, ...data.followUps, ...data.actionItems].every(
      (i: { citations: { timestamp: string }[] }) =>
        i.citations.length > 0 && i.citations.every((c) => validTs.has(c.timestamp)),
    );
    expect(everyInsightCited).toBe(true);

    // a decision about the dashboard should be grounded at 00:35
    expect(data.decisions.some((d: { text: string }) => /dashboard/i.test(d.text))).toBe(true);
  });

  it('persists analysis on the meeting and materialises AI action items', async () => {
    const { token } = await authUser();
    const meeting = await createSampleMeeting(token);
    await request(app).post(`/api/meetings/${meeting.id}/analyze`).set('authorization', `Bearer ${token}`);

    const get = await request(app).get(`/api/meetings/${meeting.id}`).set('authorization', `Bearer ${token}`);
    expect(get.body.data.analysis).not.toBeNull();
    expect(get.body.data.analysis.provider).toBe('heuristic');

    const items = await request(app)
      .get(`/api/action-items?meetingId=${meeting.id}`)
      .set('authorization', `Bearer ${token}`);
    const aiItems = items.body.data.filter((i: { source: string }) => i.source === 'AI');
    expect(aiItems.length).toBeGreaterThan(0);
    expect(aiItems.every((i: { citations: unknown[] }) => i.citations.length > 0)).toBe(true);
  });

  it('re-analyzing replaces AI items, not manual ones', async () => {
    const { token } = await authUser();
    const meeting = await createSampleMeeting(token);
    await request(app).post(`/api/meetings/${meeting.id}/analyze`).set('authorization', `Bearer ${token}`);
    await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'manual task', meetingId: meeting.id });

    await request(app).post(`/api/meetings/${meeting.id}/analyze`).set('authorization', `Bearer ${token}`);

    const items = await request(app)
      .get(`/api/action-items?meetingId=${meeting.id}&limit=100`)
      .set('authorization', `Bearer ${token}`);
    const manual = items.body.data.filter((i: { source: string }) => i.source === 'MANUAL');
    expect(manual).toHaveLength(1);
  });
});
