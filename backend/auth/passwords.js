import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_POLICY_MESSAGE,
  isValidPassword,
} from '../../shared/passwordPolicy.js';

export { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH };

const scrypt = promisify(scryptCallback);
const options = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
  if (!isValidPassword(password)) {
    throw Object.assign(new Error(PASSWORD_POLICY_MESSAGE), { statusCode: 400 });
  }
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64, options);
  return `scrypt$${salt}$${key.toString('hex')}`;
}

export async function verifyPassword(password, hash) {
  if (typeof password !== 'string' || password.length > PASSWORD_MAX_LENGTH || !hash) return false;
  const [algorithm, salt, hex] = hash.split('$');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(salt) || !/^[a-f0-9]{128}$/.test(hex)) return false;
  const key = await scrypt(password, salt, 64, options);
  return timingSafeEqual(key, Buffer.from(hex, 'hex'));
}
