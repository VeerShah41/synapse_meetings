import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string({ required_error: 'email is required' }).trim().toLowerCase().email('Invalid email address'),
  password: z
    .string({ required_error: 'password is required' })
    .min(8, 'password must be at least 8 characters')
    .max(128, 'password is too long'),
  name: z.string().trim().min(1).max(120).optional(),
});

export const loginSchema = z.object({
  email: z.string({ required_error: 'email is required' }).trim().toLowerCase().email('Invalid email address'),
  password: z.string({ required_error: 'password is required' }).min(1, 'password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
