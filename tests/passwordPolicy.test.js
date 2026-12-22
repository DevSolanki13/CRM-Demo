import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, PASSWORD_MIN_LENGTH } from '../backend/auth/passwords.js';
import { isValidPassword } from '../shared/passwordPolicy.js';

describe('password policy', () => {
  it('enforces 6+ chars with upper, lower, number, and symbol', async () => {
    expect(PASSWORD_MIN_LENGTH).toBe(6);
    expect(isValidPassword('Aa1!x')).toBe(false);       // too short
    expect(isValidPassword('aa1!xx')).toBe(false);      // no uppercase
    expect(isValidPassword('AA1!XX')).toBe(false);      // no lowercase
    expect(isValidPassword('Aa!xxx')).toBe(false);      // no number
    expect(isValidPassword('Aa1xxx')).toBe(false);      // no symbol
    expect(isValidPassword('Aa1!xx')).toBe(true);       // valid 6-char
    await expect(hashPassword('weakpass')).rejects.toThrow(/uppercase/i);
  });

  it('hashes and verifies compliant passwords', async () => {
    const hash = await hashPassword('Strong!1');
    expect(await verifyPassword('Strong!1', hash)).toBe(true);
    expect(await verifyPassword('Wrong!1', hash)).toBe(false);
  });
});
