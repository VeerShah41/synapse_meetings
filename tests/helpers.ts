import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

export const app: Express = createApp();

/** Wipe all tables in FK-safe order. Call in beforeEach for isolation. */
export async function resetDb(): Promise<void> {
  await prisma.reminder.deleteMany();
  await prisma.actionItem.deleteMany();
  await prisma.analysis.deleteMany();
  await prisma.meeting.deleteMany();
  await prisma.user.deleteMany();
}

let counter = 0;

/** Register a fresh user and return a bearer token + user. */
export async function authUser(): Promise<{ token: string; userId: string; email: string }> {
  counter += 1;
  const email = `user${counter}_${Date.now()}@test.dev`;
  const res = await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'password123', name: 'Tester' });
  return { token: res.body.data.token, userId: res.body.data.user.id, email };
}

export const SAMPLE_TRANSCRIPT = [
  { timestamp: '00:10', speaker: 'John', text: 'We should launch next Friday.' },
  { timestamp: '00:20', speaker: 'Alice', text: 'I will prepare release notes.' },
  { timestamp: '00:35', speaker: 'Bob', text: 'We decided to ship the new dashboard.' },
];

export async function createSampleMeeting(token: string) {
  const res = await request(app)
    .post('/api/meetings')
    .set('authorization', `Bearer ${token}`)
    .send({
      title: 'Sprint Planning',
      participants: ['alice@example.com', 'bob@example.com'],
      meetingDate: '2026-05-20T10:00:00Z',
      transcript: SAMPLE_TRANSCRIPT,
    });
  return res.body.data;
}
