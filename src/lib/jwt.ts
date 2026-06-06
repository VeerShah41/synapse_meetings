import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { Unauthorized } from './errors';

export interface JwtClaims {
  sub: string; // user id
  email: string;
}

export function signToken(claims: JwtClaims): string {
  const options: SignOptions = { expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'] };
  return jwt.sign(claims, env.jwt.secret, options);
}

export function verifyToken(token: string): JwtClaims {
  try {
    const decoded = jwt.verify(token, env.jwt.secret);
    if (typeof decoded === 'string' || !decoded.sub) {
      throw Unauthorized('Invalid token payload');
    }
    return { sub: String(decoded.sub), email: String((decoded as JwtClaims).email ?? '') };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) throw Unauthorized('Token expired');
    throw Unauthorized('Invalid or malformed token');
  }
}
