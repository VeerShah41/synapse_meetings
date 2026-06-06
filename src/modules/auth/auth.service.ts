import bcrypt from 'bcryptjs';
import { prisma } from '../../lib/prisma';
import { Conflict, Unauthorized } from '../../lib/errors';
import { signToken } from '../../lib/jwt';
import type { LoginInput, RegisterInput } from './auth.schemas';

const SALT_ROUNDS = 10;

interface AuthResult {
  token: string;
  user: { id: string; email: string; name: string | null };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw Conflict('An account with this email already exists');

  const hash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const user = await prisma.user.create({
    data: { email: input.email, password: hash, name: input.name ?? null },
  });

  return toResult(user);
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Constant-ish failure path: always run a compare to reduce user-enumeration timing signal.
  const hash = user?.password ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const ok = await bcrypt.compare(input.password, hash);
  if (!user || !ok) throw Unauthorized('Invalid email or password');

  return toResult(user);
}

function toResult(user: { id: string; email: string; name: string | null }): AuthResult {
  const token = signToken({ sub: user.id, email: user.email });
  return { token, user: { id: user.id, email: user.email, name: user.name } };
}
