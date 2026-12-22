export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_RULES = [
  { id: 'length', label: `${PASSWORD_MIN_LENGTH}+ characters`, test: (v) => v.length >= PASSWORD_MIN_LENGTH },
  { id: 'upper', label: '1 uppercase letter (A-Z)', test: (v) => /[A-Z]/.test(v) },
  { id: 'lower', label: '1 lowercase letter (a-z)', test: (v) => /[a-z]/.test(v) },
  { id: 'number', label: '1 number (0-9)', test: (v) => /\d/.test(v) },
  { id: 'symbol', label: '1 symbol (e.g. !@#$%)', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export function evaluatePasswordRules(password) {
  const value = typeof password === 'string' ? password : '';
  return PASSWORD_RULES.map((rule) => ({ ...rule, passed: rule.test(value) }));
}

export function isValidPassword(password) {
  return (
    typeof password === 'string' &&
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH &&
    PASSWORD_RULES.every((rule) => rule.test(password))
  );
}

export const PASSWORD_POLICY_MESSAGE =
  `Password must contain ${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters with uppercase, lowercase, a number, and a symbol.`;
