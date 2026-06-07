import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

/**
 * Seeds a demo account with a sample meeting and one overdue action item so the
 * dashboard and reminder workflow have something to show immediately.
 *   Run with: npm run db:seed
 *   Login:    demo@hintro.dev / password123
 */
const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash('password123', 10);
  const user = await prisma.user.upsert({
    where: { email: 'demo@hintro.dev' },
    update: {},
    create: { email: 'demo@hintro.dev', password, name: 'Demo User' },
  });

  const meeting = await prisma.meeting.create({
    data: {
      ownerId: user.id,
      title: 'Sprint Planning',
      participants: JSON.stringify(['alice@example.com', 'bob@example.com']),
      meetingDate: new Date('2026-05-20T10:00:00Z'),
      transcript: JSON.stringify([
        { timestamp: '00:05', speaker: 'Bob', text: 'Welcome everyone, let us plan the next sprint.' },
        { timestamp: '00:10', speaker: 'John', text: 'We should launch next Friday.' },
        { timestamp: '00:20', speaker: 'Alice', text: 'I will prepare the release notes.' },
        { timestamp: '00:35', speaker: 'Bob', text: 'We decided to ship the new dashboard in this release.' },
        { timestamp: '00:50', speaker: 'Alice', text: "I'll also follow up with design about the icons." },
        { timestamp: '01:05', speaker: 'John', text: 'Let us revisit the pricing page in next meeting.' },
      ]),
    },
  });

  await prisma.actionItem.create({
    data: {
      ownerId: user.id,
      meetingId: meeting.id,
      task: 'Prepare release notes',
      assignee: 'Alice',
      status: 'PENDING',
      dueDate: new Date('2026-05-25T00:00:00Z'), // in the past relative to "today" → overdue
      citations: JSON.stringify([{ timestamp: '00:20' }]),
      source: 'MANUAL',
    },
  });

  // eslint-disable-next-line no-console
  console.log('Seeded demo@hintro.dev / password123 with a sample meeting + overdue item.');
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
