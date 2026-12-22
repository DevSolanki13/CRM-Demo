import { Check, Circle } from 'lucide-react';
import { evaluatePasswordRules } from '../../shared/passwordPolicy.js';

export function PasswordChecklist({ password }) {
  const rules = evaluatePasswordRules(password);
  return (
    <ul className="mt-1.5 grid grid-cols-1 gap-1 text-[11px]" aria-label="Password requirements">
      {rules.map((rule) => (
        <li
          key={rule.id}
          className={`flex items-center gap-1.5 transition-colors duration-150 ${
            rule.passed ? 'text-[var(--success)] font-medium' : 'text-[var(--ink-muted)]'
          }`}
        >
          {rule.passed
            ? <Check size={12} strokeWidth={2.5} aria-hidden="true" />
            : <Circle size={10} strokeWidth={2} aria-hidden="true" />}
          <span>{rule.label}</span>
        </li>
      ))}
    </ul>
  );
}
