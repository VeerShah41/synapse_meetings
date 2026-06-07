import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, authUser, createSampleMeeting, resetDb } from './helpers';

describe('action items', () => {
  beforeEach(resetDb);

  it('creates a standalone action item and updates its status', async () => {
    const { token } = await authUser();
    const created = await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'Write tests', assignee: 'Ada' });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe('PENDING');

    const patched = await request(app)
      .patch(`/api/action-items/${created.body.data.id}/status`)
      .set('authorization', `Bearer ${token}`)
      .send({ status: 'IN_PROGRESS' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.status).toBe('IN_PROGRESS');
  });

  it('rejects an invalid status value', async () => {
    const { token } = await authUser();
    const created = await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'x' });
    const res = await request(app)
      .patch(`/api/action-items/${created.body.data.id}/status`)
      .set('authorization', `Bearer ${token}`)
      .send({ status: 'DONE' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects citations that are not grounded in the linked meeting', async () => {
    const { token } = await authUser();
    const meeting = await createSampleMeeting(token);
    const res = await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'grounded?', meetingId: meeting.id, citations: [{ timestamp: '99:99' }] });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('UNPROCESSABLE');
  });

  it('accepts citations that ARE grounded', async () => {
    const { token } = await authUser();
    const meeting = await createSampleMeeting(token);
    const res = await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'grounded', meetingId: meeting.id, citations: [{ timestamp: '00:10' }] });
    expect(res.status).toBe(201);
    expect(res.body.data.citations).toEqual([{ timestamp: '00:10' }]);
  });

  it('filters by status and assignee', async () => {
    const { token } = await authUser();
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'a', assignee: 'Ada', status: 'COMPLETED' });
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'b', assignee: 'Bob', status: 'PENDING' });

    const byStatus = await request(app).get('/api/action-items?status=COMPLETED').set('authorization', `Bearer ${token}`);
    expect(byStatus.body.data).toHaveLength(1);
    expect(byStatus.body.data[0].task).toBe('a');

    const byAssignee = await request(app).get('/api/action-items?assignee=Bob').set('authorization', `Bearer ${token}`);
    expect(byAssignee.body.data).toHaveLength(1);
    expect(byAssignee.body.data[0].assignee).toBe('Bob');
  });

  it('detects overdue items (status != COMPLETED AND dueDate < now)', async () => {
    const { token } = await authUser();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'overdue', dueDate: past });
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'future', dueDate: future });
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'done-overdue', dueDate: past, status: 'COMPLETED' });

    const res = await request(app).get('/api/action-items/overdue').set('authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].task).toBe('overdue');
    expect(res.body.data[0].isOverdue).toBe(true);
  });
});
