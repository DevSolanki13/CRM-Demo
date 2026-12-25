import { describe, it, expect } from 'vitest';
import { messagingSettingsSchema, brandingSchema } from '../backend/middleware/validation.js';
import {
  formatWhatsAppPhone,
  buildWhatsAppDraft,
  buildEmailDraft,
  formatSourceLabel,
  getOwnerInitials,
  getOwnerAvatarTone,
  formatRelativeDate,
  getLocalDateInputValue,
} from '../frontend/utils/crmHelpers.js';

function getActivityMessagingChannel(type, metadata) {
  const normalizedType = String(type || '').toLowerCase();
  const metadataChannel = String(metadata?.channel || '').toLowerCase();
  if (metadataChannel === 'whatsapp' || normalizedType.includes('whatsapp')) return 'whatsapp';
  if (metadataChannel === 'email' || normalizedType.includes('email')) return 'email';
  return null;
}

function allowsEncoding(acceptEncoding, token) {
  const match = String(acceptEncoding || '').match(new RegExp(`(?:^|,)\\s*${token}\\s*(?:;\\s*q\\s*=\\s*([0-9.]+))?`, 'i'));
  if (!match) return false;
  return match[1] === undefined ? true : Number(match[1]) > 0;
}

describe('Messaging toggles validation, helpers & security checks (unit)', () => {
  it('strictly validates messagingSettingsSchema and rejects bad types or extra fields', () => {
    expect(messagingSettingsSchema.safeParse({ whatsappEnabled: true, emailEnabled: false }).success).toBe(true);
    expect(messagingSettingsSchema.safeParse({ whatsappEnabled: 'yes', emailEnabled: true }).success).toBe(false);
    expect(messagingSettingsSchema.safeParse({ whatsappEnabled: true }).success).toBe(false);
    expect(messagingSettingsSchema.safeParse({ whatsappEnabled: true, emailEnabled: true, admin: true }).success).toBe(false);
  });

  it('allows valid messaging config inside brandingSchema.customFields', () => {
    expect(brandingSchema.safeParse({ customFields: { messaging: { whatsappEnabled: false, emailEnabled: true } } }).success).toBe(true);
    expect(brandingSchema.safeParse({ customFields: { messaging: { whatsappEnabled: 'off', emailEnabled: true } } }).success).toBe(false);
  });

  it('detects WhatsApp and Email activity channels without false positives on notes', () => {
    expect(getActivityMessagingChannel('WhatsApp Message', null)).toBe('whatsapp');
    expect(getActivityMessagingChannel('Custom Outreach', { channel: 'whatsapp' })).toBe('whatsapp');
    expect(getActivityMessagingChannel('Outbound Email', null)).toBe('email');
    expect(getActivityMessagingChannel('Follow-up', { channel: 'email' })).toBe('email');
    expect(getActivityMessagingChannel('Internal Note', null)).toBeNull();
    expect(getActivityMessagingChannel('Outbound Call', null)).toBeNull();
  });

  it('respects q=0 in Accept-Encoding for Brotli/gzip negotiation', () => {
    expect(allowsEncoding('gzip, deflate, br', 'br')).toBe(true);
    expect(allowsEncoding('br;q=0, gzip', 'br')).toBe(false);
    expect(allowsEncoding('br;q=0, gzip', 'gzip')).toBe(true);
    expect(allowsEncoding('br;q=0.5, gzip;q=0', 'br')).toBe(true);
    expect(allowsEncoding('br;q=0.5, gzip;q=0', 'gzip')).toBe(false);
  });

  it('formats WhatsApp phone numbers safely and rejects too-short inputs', () => {
    expect(formatWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(formatWhatsAppPhone('09876543210')).toBe('919876543210');
    expect(formatWhatsAppPhone('+91 98765 43210')).toBe('919876543210');
    expect(formatWhatsAppPhone('+1 (555) 123-4567')).toBe('15551234567');
    expect(formatWhatsAppPhone('12345')).toBe('');
    expect(formatWhatsAppPhone('')).toBe('');
    expect(formatWhatsAppPhone(null)).toBe('');
  });

  it('builds stage-aware WhatsApp and Email drafts with safe fallbacks', () => {
    const missingContact = buildWhatsAppDraft({
      lead: { title: 'Chitra Rubber', companyName: 'Chitra Rubber', contactName: 'Unassigned' },
      stageCode: 'NEW_LEAD',
      currentUser: { name: 'Vishal Singh' },
    });
    expect(missingContact).toContain('Hi team');
    expect(missingContact).not.toContain('Unassigned');
    expect(missingContact).toContain('Chitra Rubber');

    const stages = ['NEW_LEAD', 'CONTACTED', 'SAMPLE_SENT', 'PROPOSAL_SENT', 'NEGOTIATION', 'CLOSED_WON', 'RENEWAL', 'CLOSED_LOST'];
    for (const code of stages) {
      const wa = buildWhatsAppDraft({ lead: { title: 'Ravi', contactName: 'Ravi Kumar', companyName: 'Acme' }, stageCode: code, currentUser: { name: 'Dev' } });
      const em = buildEmailDraft({ lead: { title: 'Ravi', contactName: 'Ravi Kumar', companyName: 'Acme' }, stageCode: code, currentUser: { name: 'Dev' } });
      expect(wa.length).toBeGreaterThan(20);
      expect(em.subject.length).toBeGreaterThan(5);
      expect(em.body).toContain('Hi Ravi');
      expect(em.body).toContain('Dev');
    }
  });

  it('formats source labels, owner avatars (data-theme safe), and relative dates', () => {
    expect(formatSourceLabel('Customer workbook import')).toBe('Import');
    expect(formatSourceLabel('Website')).toBe('Website');
    expect(formatSourceLabel('', true)).toBe('Outbound');
    expect(formatSourceLabel('', false)).toBe('Inbound');
    expect(formatSourceLabel('', null)).toBe('—');
    expect(getOwnerInitials('Ashutosh Kumar')).toBe('AK');
    expect(getOwnerInitials('Vishal')).toBe('VI');
    expect(getOwnerInitials('Unassigned')).toBe('—');
    expect(getOwnerAvatarTone('Vishal')).toMatch(/^crm-avatar-tone-[0-5]$/);
    expect(getOwnerAvatarTone('Unassigned')).not.toContain('dark:');

    const today = getLocalDateInputValue();
    expect(formatRelativeDate(today)).toBe('Today');
  });
});
