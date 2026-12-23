import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.schemas.js';

describe('auth schemas', () => {
  it('normalizes email to trimmed lowercase', () => {
    const result = loginSchema.parse({
      email: '  Demo@Local.Dev ',
      password: 'x',
    });
    expect(result.email).toBe('demo@local.dev');
  });

  it('rejects malformed email', () => {
    const result = loginSchema.safeParse({ email: 'nope', password: 'x' });
    expect(result.success).toBe(false);
  });

  it('requires a password of at least 8 characters on registration', () => {
    const result = registerSchema.safeParse({
      name: 'Demo',
      email: 'demo@local.dev',
      password: 'short',
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['password']);
  });

  it('accepts non-latin names', () => {
    const result = registerSchema.safeParse({
      name: 'Кирилл',
      email: 'k@local.dev',
      password: 'long-enough',
    });
    expect(result.success).toBe(true);
  });
});
