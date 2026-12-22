import { describe, it, expect } from 'vitest';
import {
  updateCompanySchema,
  updateContactSchema,
  updateLeadSchema,
  updateDealSchema,
  companySchema,
  contactSchema,
  leadSchema,
  dealSchema,
  dealTransitionSchema,
  taskSchema,
  userSchema,
  updateUserSchema,
  changePasswordSchema,
  forgotPasswordSchema,
} from '../backend/middleware/validation.js';

describe('Zod Request Body Validation', () => {
  describe('updateUserSchema', () => {
    it('accepts a user profile update containing the nullable avatar field from the user list', () => {
      const parsed = updateUserSchema.safeParse({
        id: 'user-1',
        name: 'Updated Name',
        email: 'user@example.com',
        role: 'Sales Rep',
        active: true,
        avatarUrl: null,
        timeZone: 'UTC',
        monthlyTarget: null,
      });

      expect(parsed.success).toBe(true);
    });
  });

  describe('companySchema', () => {
    it('accepts valid company payload and applies defaults', () => {
      const parsed = companySchema.safeParse({ name: 'Acme Logistics' });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.name).toBe('Acme Logistics');
        expect(parsed.data.industry).toBe('General');
      }
    });

    it('rejects company with empty or missing name', () => {
      const parsed = companySchema.safeParse({ industry: 'Manufacturing' });
      expect(parsed.success).toBe(false);
    });
  });

  describe('contactSchema', () => {
    it('accepts valid contact payload', () => {
      const parsed = contactSchema.safeParse({
        name: 'Jane Doe',
        email: 'jane@example.com',
        phone: '+1 555-0100',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects contact with missing name', () => {
      const parsed = contactSchema.safeParse({ email: 'test@example.com' });
      expect(parsed.success).toBe(false);
    });
  });

  describe('leadSchema', () => {
    it('accepts valid lead payload and defaults status to New', () => {
      const parsed = leadSchema.safeParse({
        title: 'Packaging Procurement Inquiry',
        companyName: 'Northern Retail',
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.status).toBe('New');
      }
    });

    it('rejects lead with empty title', () => {
      const parsed = leadSchema.safeParse({ title: '' });
      expect(parsed.success).toBe(false);
    });
  });

  describe('dealSchema', () => {
    it('accepts valid deal payload with number conversion', () => {
      const parsed = dealSchema.safeParse({
        title: 'Annual Packaging Contract',
        value: 75000,
        companyName: 'Acme Corp',
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.value).toBe(75000);
      }
    });

    it('rejects deal without a title', () => {
      const parsed = dealSchema.safeParse({ value: 10000 });
      expect(parsed.success).toBe(false);
    });
  });

  describe('dealTransitionSchema', () => {
    it('accepts valid stage transition with targetStageId', () => {
      const parsed = dealTransitionSchema.safeParse({
        targetStageId: 'stg-2',
        user: { id: 'u-1', name: 'Admin', role: 'Admin' },
        overrideReason: 'Fast-track pilot',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects transition missing targetStageId', () => {
      const parsed = dealTransitionSchema.safeParse({
        overrideReason: 'Fast-track pilot',
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('taskSchema', () => {
    it('accepts valid task with defaults', () => {
      const parsed = taskSchema.safeParse({
        title: 'Follow-up Call',
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.priority).toBe('Medium');
        expect(parsed.data.completed).toBe(false);
      }
    });

    it('rejects task with empty title', () => {
      const parsed = taskSchema.safeParse({ title: '' });
      expect(parsed.success).toBe(false);
    });
  });
});


describe('Partial update safety', () => {
  it('does not inject creation defaults into partial edits', () => {
    for (const schema of [updateLeadSchema, updateDealSchema]) expect(schema.parse({ title: 'Changed' })).toEqual({ title: 'Changed' });
    for (const schema of [updateCompanySchema, updateContactSchema]) expect(schema.parse({ name: 'Changed' })).toEqual({ name: 'Changed' });
  });

  it('validates optional non-negative monthlyTarget on userSchema', () => {
    expect(userSchema.safeParse({ name: 'Elena', email: 'elena@co.test', role: 'Sales Rep', monthlyTarget: 500000 }).success).toBe(true);
    expect(updateUserSchema.safeParse({ monthlyTarget: null }).success).toBe(true);
    expect(userSchema.safeParse({ name: 'Elena', email: 'elena@co.test', role: 'Sales Rep', monthlyTarget: -100 }).success).toBe(false);
  });

  it('enforces 6-char complexity password policy and validates reset/change schemas', () => {
    expect(userSchema.safeParse({ name: 'Elena', email: 'elena@co.test', role: 'Sales Rep', password: 'short' }).success).toBe(false);
    expect(userSchema.safeParse({ name: 'Elena', email: 'elena@co.test', role: 'Sales Rep', password: 'alllowercase1!' }).success).toBe(false);
    expect(userSchema.safeParse({ name: 'Elena', email: 'elena@co.test', role: 'Sales Rep', password: 'Aa1!xy' }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'weak' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'New!12' }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: 'not-an-email' }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: 'elena@co.test' }).success).toBe(true);
  });
});
