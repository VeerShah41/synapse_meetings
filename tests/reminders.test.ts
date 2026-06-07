import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { app, authUser, resetDb } from './helpers';
import { runReminderPass } from '../src/jobs/reminderService';
import { prisma } from '../src/lib/prisma';

describe('reminder workflow (console integration)', () => {
  beforeEach(resetDb);

  it('sends a reminder for an overdue item and records history', async () => {
    const { token } = await authUser();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'Prepare release notes', assignee: 'Alice', dueDate: past });

    const summary = await runReminderPass();
    expect(summary.overdue).toBe(1);
    expect(summary.sent).toBe(1);
    expect(summary.failed).toBe(0);

    const reminders = await prisma.reminder.findMany();
    expect(reminders).toHaveLength(1);
    expect(reminders[0]!.status).toBe('SENT');
    expect(reminders[0]!.message).toContain('Prepare release notes');
    expect(reminders[0]!.message).toContain('Assigned To: Alice');
  });

  it('does not re-send within the cooldown window', async () => {
    const { token } = await authUser();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    await request(app)
      .post('/api/action-items')
      .set('authorization', `Bearer ${token}`)
      .send({ task: 'x', dueDate: past });

    await runReminderPass();
    const second = await runReminderPass();
    expect(second.skipped).toBe(1);
    expect(second.sent).toBe(0);
  });

  it('exposes reminder history via the API', async () => {
    const { token } = await authUser();
    const past = new Date(Date.now() - 86_400_000).toISOString();
    await request(app).post('/api/action-items').set('authorization', `Bearer ${token}`).send({ task: 'y', dueDate: past });
    await runReminderPass();

    const res = await request(app).get('/api/reminders').set('authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].status).toBe('SENT');
  });
});

describe('system endpoints', () => {
  it('GET /health returns status UP (raw body)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('UP');
  });

  it('GET /api/evaluation returns submission metadata', async () => {
    const res = await request(app).get('/api/evaluation');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('candidateName');
    expect(res.body).toHaveProperty('externalIntegration');
    expect(Array.isArray(res.body.features)).toBe(true);
  });

  it('serves OpenAPI JSON publicly', async () => {
    const res = await request(app).get('/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
  });

  it('returns a trace id even on malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('content-type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.traceId).toBeTruthy();
    expect(res.body.traceId).not.toBe('unknown');
  });
});
