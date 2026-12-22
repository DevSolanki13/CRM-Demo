import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import * as XLSX from '@e965/xlsx';
import { authorizeCRM } from '../backend/auth/permissions.js';
import { nonRecurringLeadImportSchema } from '../backend/middleware/validation.js';
import { classifyNonRecurringLeadImport, importNonRecurringLeads, previewNonRecurringLeadImport } from '../backend/services/leadService.js';
import { formatLeadImportError } from '../frontend/utils/leadWorkbook.js';
import { parseNonRecurringLeadWorkbook } from '../frontend/utils/nonRecurringLeadWorkbook.js';
import { prisma } from '../backend/prisma.js';

function workbookFile(rows) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), 'Customers');
  const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
  return {
    name: 'customers.xlsx',
    size: data.byteLength,
    arrayBuffer: async () => data,
  };
}

describe('non-recurring lead workbook import', () => {
  it('resolves a single-name account without duplicating its alias', () => {
    const preview = classifyNonRecurringLeadImport([
      { companyName: 'Acme Ltd', ownerName: 'Vijay' },
    ], [], [{ id: 'rep-vijay', name: 'Vijay', active: true }], [
      { id: 'stage', name: 'New Lead', order: 1, category: 'Open' },
    ]);

    expect(preview.rows[0]).toMatchObject({
      status: 'ready',
      ownerId: 'rep-vijay',
      ownerName: 'Vijay',
    });
  });

  it('recognizes short Company and Contact headers', async () => {
    const file = workbookFile([
      ['Contact', 'Company', 'Assigned To'],
      ['Ada Lovelace', 'Acme Ltd', 'Vijay'],
    ]);

    await expect(parseNonRecurringLeadWorkbook(file)).resolves.toEqual([{
      rowNumber: 1,
      companyName: 'Acme Ltd',
      contactName: 'Ada Lovelace',
      contactEmail: null,
      contactPhone: null,
      alternatePhone: null,
      productName: null,
      ownerName: 'Vijay',
      stageName: null,
      customFields: {},
    }]);
  });

  it('maps the pipeline Stage column separately from custom fields', async () => {
    const file = workbookFile([
      ['Company Name', 'Assigned To', 'Stage', 'Region'],
      ['Acme Ltd', 'Vijay', 'Proposal Sent', 'South'],
    ]);

    await expect(parseNonRecurringLeadWorkbook(file)).resolves.toEqual([{
      rowNumber: 1,
      companyName: 'Acme Ltd',
      contactName: null,
      contactEmail: null,
      contactPhone: null,
      alternatePhone: null,
      productName: null,
      ownerName: 'Vijay',
      stageName: 'Proposal Sent',
      customFields: { Region: 'South' },
    }]);
  });

  it('resolves valid stages and rejects unknown stages', () => {
    const stages = [
      { id: 'stg-1', name: 'New Lead', order: 1, category: 'Open' },
      { id: 'stg-4', name: 'Proposal Sent', order: 4, category: 'Pipeline' },
      { id: 'stg-6', name: 'Closed Won', order: 6, category: 'Won' },
      { id: 'stg-8', name: 'Closed Lost', order: 8, category: 'Lost' },
    ];
    const users = [{ id: 'rep-vijay', name: 'Vijay', active: true }];
    const preview = classifyNonRecurringLeadImport([
      { companyName: 'Acme Ltd', ownerName: 'Vijay', stageName: 'Proposal Sent' },
      { companyName: 'Won Ltd', ownerName: 'Vijay', stageName: 'Closed Won' },
      { companyName: 'Lost Ltd', ownerName: 'Vijay', stageName: 'Closed Lost' },
      { companyName: 'Beta Ltd', ownerName: 'Vijay', stageName: 'Unknown Stage' },
    ], [], users, stages);

    expect(preview.rows[0]).toMatchObject({
      status: 'ready',
      stageName: 'Proposal Sent',
      stageId: 'stg-4',
      stageCategory: 'Pipeline',
      createDeal: true,
    });
    expect(preview.rows[1]).toMatchObject({
      status: 'ready',
      stageName: 'Closed Won',
      stageId: 'stg-6',
      stageCategory: 'Won',
      createDeal: true,
    });
    expect(preview.rows[2]).toMatchObject({
      status: 'ready',
      stageName: 'Closed Lost',
      stageId: 'stg-8',
      stageCategory: 'Lost',
      createDeal: true,
    });
    expect(preview.rows[3]).toMatchObject({
      status: 'invalid',
      validationIssue: 'stage-unmatched',
    });
    expect(preview.stats.unmatchedStageRows).toBe(1);
  });
  it('includes server validation details in import errors', () => {
    expect(formatLeadImportError({
      message: 'Validation failed',
      details: [{ field: 'rows.0.customFields', message: 'Too many fields' }],
    }, 'Import failed')).toBe('Validation failed: rows.0.customFields: Too many fields');
  });

  it('maps customer workbook columns and treats Not available as missing data', async () => {
    const file = workbookFile([
      ['S.NO', 'CUSTOMER NAME', 'NAME', 'EMAIL ID', 'PHONE NUMBER', 'PRODUCT NAME', 'PERSON NAME', 'REGION'],
      [1, 'Acme Ltd', 'Ada Lovelace', 'ada@example.test', 5550101, 'Product A', 'vijay sir', 'South'],
      [2, 'Beta Ltd', 'Not available', 'Not available', 'Not available', '', 'ashutosh sir', 'Not available'],
    ]);

    await expect(parseNonRecurringLeadWorkbook(file)).resolves.toEqual([
      {
        rowNumber: 1,
        companyName: 'Acme Ltd',
        contactName: 'Ada Lovelace',
        contactEmail: 'ada@example.test',
        contactPhone: '5550101',
        alternatePhone: null,
        productName: 'Product A',
        ownerName: 'vijay sir',
        customFields: { REGION: 'South' },
      },
      {
        rowNumber: 2,
        companyName: 'Beta Ltd',
        contactName: null,
        contactEmail: null,
        contactPhone: null,
        alternatePhone: null,
        productName: null,
        ownerName: 'ashutosh sir',
        customFields: {},
      },
    ]);
  });

  it('uses explicit company headers before a generic Name contact column', async () => {
    const file = workbookFile([
      ['Name', 'Company Name', 'Assigned To'],
      ['Ada Lovelace', 'Acme Ltd', 'Vijay'],
    ]);

    await expect(parseNonRecurringLeadWorkbook(file)).resolves.toEqual([{
      rowNumber: 1,
      companyName: 'Acme Ltd',
      contactName: 'Ada Lovelace',
      contactEmail: null,
      contactPhone: null,
      alternatePhone: null,
      productName: null,
      ownerName: 'Vijay',
      customFields: {},
    }]);
  });

  it('requires a linked active CRM owner while flagging duplicates and invalid rows', () => {
    const preview = classifyNonRecurringLeadImport([
      { companyName: 'Acme Ltd', contactName: 'Ada', contactEmail: 'ada@example.test', ownerName: 'Vijay sir' },
      { companyName: 'Other Ltd', contactName: 'Ada', contactEmail: 'ada@example.test', ownerName: 'Vijay' },
      { companyName: 'Known Ltd', contactName: 'Grace', ownerName: 'Ashutosh' },
      { companyName: 'Unmatched Ltd', ownerName: 'Missing Rep' },
      { companyName: '', ownerName: 'Vishal' },
      { companyName: 'Broken Email Ltd', contactEmail: 'bad-email', ownerName: 'Vishal' },
      { companyName: 'No Owner Ltd', contactName: 'Unassigned Contact' },
    ], [
      { companyName: 'Known Ltd', contactName: 'Grace', contactEmail: null },
    ], [
      { id: 'rep-vijay', name: 'Vijay', active: true },
      { id: 'rep-ashutosh', name: 'Ashutosh', active: true },
      { id: 'rep-vishal', name: 'Vishal', active: true },
    ]);

    expect(preview.rows.map(row => row.status)).toEqual([
      'ready',
      'duplicate-workbook',
      'already-exists',
      'invalid',
      'invalid',
      'invalid',
      'invalid',
    ]);
    expect(preview.rows[0]).toMatchObject({ ownerId: 'rep-vijay', ownerName: 'Vijay' });
    expect(preview.rows[3]).toMatchObject({ status: 'invalid', ownerId: null, ownerName: 'Missing Rep', validationIssue: 'owner-unmatched' });
    expect(preview.rows[6]).toMatchObject({ status: 'invalid', validationIssue: 'owner-required' });
    expect(preview.stats).toMatchObject({
      readyToImport: 1,
      duplicateEntriesInWorkbook: 1,
      alreadyExisting: 1,
      invalidRows: 4,
      missingOwnerRows: 1,
      unmatchedOwnerRows: 1,
    });
  });

  it('allows supported roles to preview and import valid non-recurring rows', async () => {
    expect(nonRecurringLeadImportSchema.safeParse({ rows: [{
      companyName: 'Acme Ltd',
      contactName: 'Ada',
      contactEmail: null,
      contactPhone: null,
      productName: null,
      ownerName: 'Vijay',
      alternatePhone: null,
      customFields: {},
    }] }).success).toBe(true);

    const permission = role => new Promise(resolve => authorizeCRM({
      path: '/leads/non-recurring-import/preview',
      method: 'POST',
      user: { id: `${role}-1`, name: role, role },
      body: { rows: [] },
    }, {}, resolve));

    await expect(permission('Manager')).resolves.toBeUndefined();
    await expect(permission('Admin')).resolves.toBeUndefined();
    await expect(permission('Sales Rep')).resolves.toBeUndefined();
  });

  it('imports only non-recurring leads with a matched active owner', async () => {
    const suffix = randomUUID();
    const ownerId = `rep-import-${suffix}`;
    const companyName = `Workbook Import ${suffix}`;
    const unmatchedOwnerCompanyName = `Workbook Owner Import ${suffix}`;
    const missingOwnerCompanyName = `Workbook Missing Owner ${suffix}`;
    const email = `import-${suffix}@example.test`;
    const rows = [{
      companyName,
      contactName: 'Ada Lovelace',
      contactEmail: email,
      contactPhone: '555-0101',
      alternatePhone: '555-0102',
      productName: 'Product A',
      ownerName: 'Vijay sir',
      customFields: { Region: 'South' },
    }, {
      companyName: unmatchedOwnerCompanyName,
      contactName: 'Grace Hopper',
      ownerName: 'Workbook Owner',
    }, {
      companyName: missingOwnerCompanyName,
      contactName: 'Missing Owner Contact',
    }];
    try {
      await prisma.user.create({ data: {
        id: ownerId,
        name: 'Vijay',
        email: `${ownerId}@example.test`,
        role: 'Sales Rep',
        active: true,
      } });

      const preview = await previewNonRecurringLeadImport(rows);
      expect(preview.stats.readyToImport).toBe(1);
      expect(preview.stats.missingOwnerRows).toBe(1);
      expect(preview.stats.unmatchedOwnerRows).toBe(1);
      const result = await importNonRecurringLeads(rows, {
        id: `admin-${suffix}`,
        name: 'Import Test Admin',
        role: 'Admin',
      });
      expect(result.stats).toMatchObject({
        successfullyImported: 1,
        failedRecords: 0,
        followUpFailures: 0,
      });
      const saved = await prisma.lead.findFirst({ where: { companyName, contactEmail: email } });
      expect(saved).toMatchObject({
        title: 'Ada Lovelace',
        isRecurring: false,
        ownerId,
        ownerName: 'Vijay',
        alternatePhone: '555-0102',
        customFields: { 'Product Name': 'Product A', Region: 'South' },
      });
      const unmatchedOwnerLead = await prisma.lead.findFirst({ where: { companyName: unmatchedOwnerCompanyName } });
      expect(unmatchedOwnerLead).toBeNull();
      expect(result.rows[1]).toMatchObject({ status: 'invalid', validationIssue: 'owner-unmatched' });
      expect(result.rows[2]).toMatchObject({ status: 'invalid', validationIssue: 'owner-required' });
      await expect(prisma.lead.findFirst({ where: { companyName: missingOwnerCompanyName } })).resolves.toBeNull();
    } finally {
      const leads = await prisma.lead.findMany({ where: { companyName: { in: [companyName, unmatchedOwnerCompanyName, missingOwnerCompanyName] } }, select: { id: true } });
      const leadIds = leads.map(lead => lead.id);
      if (leadIds.length) {
        await prisma.task.deleteMany({ where: { linkedType: 'Lead', linkedId: { in: leadIds } } });
        await prisma.automationEvent.deleteMany({
          where: { id: { in: leadIds.map(id => `LEAD_CREATED:${id}:`) } },
        });
        await prisma.auditLog.deleteMany({ where: { entityId: { in: leadIds } } });
        await prisma.deal.deleteMany({ where: { leadId: { in: leadIds } } });
        await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
      }
      await prisma.contact.deleteMany({ where: { ownerId, email: { in: [email] } } });
      await prisma.company.deleteMany({ where: { ownerId, name: companyName } });
      await prisma.user.deleteMany({ where: { id: ownerId } });
    }
  });
});
