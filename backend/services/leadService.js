
import { randomUUID } from 'node:crypto';
import { actorContext } from '../auth/identity.js';
import { Prisma } from '@prisma/client';
import { validatedInput, leadSchema, updateLeadSchema } from '../middleware/validation.js';
import { prisma } from '../prisma.js';
import { getLocalDateString } from '../utils/dateUtils.js';
import { deleteUnlinkedCustomerRecord } from './deletionPolicy.js';
import { isTransactionConflict } from './transactionRetry.js';
import { syncRecurringLead } from './leadRecurrenceService.js';
import { createFollowUpForCycle } from './recurringFollowUpService.js';
import { recordRecurringLeadReassignment, recordRecurringLeadStatusChange } from './recurringFollowUpService.js';
import { resolveLeadFollowUpDate, syncAssignedLeadFollowUp } from './leadFollowUpService.js';

import {
  DEFAULT_LEAD_RECURRENCE_FREQUENCY,
  DEFAULT_LEAD_RECURRENCE_INTERVAL,
  getFirstPurchaseFollowUpDate,
  getDefaultLeadRecurrenceDate,
  getNextLeadRecurrenceDate,
  shiftDate,
} from '../../shared/leadRecurrence.js';

const LEAD_FIELDS = new Set([
  'id',
  'title',
  'contactName',
  'contactEmail',
  'contactPhone',
  'companyName',
  'alternatePhone',
  'category',
  'location',
  'notes',
  'source',
  'isOutbound',
  'status',
  'isRecurring',
  'recurrenceFrequency',
  'recurrenceDate',
  'recurrenceInterval',
  'recurrenceDays',
  'lastContactedDate',
  'nextFollowUpDate',
  'ownerId',
  'ownerName',
  'createdAt',
  'lastActivityDate',
  'pendingGateCheck',
  'customFields',
]);

const validateLeadFields = (lead) => {
  const unknown = Object.keys(lead).find(
    key => !LEAD_FIELDS.has(key)
  );

  if (unknown) {
    throw Object.assign(
      new Error(`Unknown lead field: ${unknown}`),
      { statusCode: 400 }
    );
  }
};

const optionalValue = value =>
  typeof value === 'string' && value.trim()
    ? value.trim()
    : null;

const normalizeAssignedOwner = value => optionalValue(value)
  ?.replace(/\s+sir\.?$/i, '')
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase('en');

const addOwnerAliases = (ownersByName, user) => {
  if (user.active === false) return;
  const fullName = normalizeAssignedOwner(user.name);
  if (!fullName) return;
  for (const alias of new Set([fullName, fullName.split(' ')[0]])) {
    if (!alias) continue;
    ownersByName.set(alias, [...(ownersByName.get(alias) || []), user]);
  }
};

const normalizeImportCustomFields = value => {
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > 50) return null;
  const fields = {};
  for (const [rawName, rawValue] of entries) {
    const name = rawName.trim();
    const fieldValue = typeof rawValue === 'string' ? rawValue.trim() : null;
    if (!name || name.length > 100 || ['__proto__', 'prototype', 'constructor'].includes(name.toLowerCase()) ||
        fieldValue == null || fieldValue.length > 2000) return null;
    fields[name] = fieldValue;
  }
  return fields;
};

const maxRecurringLeadImportRows = 10000;
export const getRecurringLeadTitle = row => row.contactName || row.companyName;

export function classifyRecurringLeadImport(rows, existingLeads = [], users = [], defaultOwner = null) {
  const existingNames = new Set();
  for (const lead of existingLeads) {
    for (const value of [lead.title, lead.companyName]) {
      if (typeof value === 'string' && value.trim()) {
        existingNames.add(value.trim().toLowerCase());
      }
    }
  }

  const ownersByName = new Map();
  for (const user of users) {
    addOwnerAliases(ownersByName, user);
  }

  const seen = new Set();
  const classifiedRows = rows.map((value, index) => {
    const companyName = typeof value?.companyName === 'string' ? value.companyName.trim() : '';
    const contactName = optionalValue(value?.contactName);
    const contactEmail = optionalValue(value?.contactEmail);
    const contactPhone = optionalValue(value?.contactPhone);
    const alternatePhone = optionalValue(value?.alternatePhone);
    const productName = optionalValue(value?.productName);
    const customFields = normalizeImportCustomFields(value?.customFields);
    const sourceOwnerName = optionalValue(value?.ownerName);
    const recurrenceDate = optionalValue(value?.recurrenceDate);
    const recurrenceFrequency = value?.recurrenceFrequency || null;
    const recurrenceInterval = value?.recurrenceInterval == null ? null : Number(value.recurrenceInterval);
    const ownerMatches = sourceOwnerName ? ownersByName.get(normalizeAssignedOwner(sourceOwnerName)) || [] : [];
    const owner = ownerMatches.length === 1 ? ownerMatches[0] : null;
    const rowDefaultOwner = sourceOwnerName ? null : defaultOwner;
    const row = {
      rowNumber: index + 1,
      companyName,
      contactName,
      contactEmail,
      contactPhone,
      alternatePhone,
      productName,
      customFields: customFields || {},
      recurrenceDate,
      recurrenceFrequency,
      recurrenceInterval,
      ownerId: owner?.id || rowDefaultOwner?.id || null,
      ownerName: owner?.name || sourceOwnerName || rowDefaultOwner?.name || null,
    };
    if (!companyName || companyName.length > 300 || companyName.includes('\0') ||
        (contactName && contactName.length > 400) ||
        (contactEmail && contactEmail.length > 320) ||
        (contactPhone && contactPhone.length > 100) ||
        (alternatePhone && alternatePhone.length > 100) ||
        (productName && productName.length > 300) ||
        customFields === null) {
      return { ...row, status: 'invalid' };
    }

    if (sourceOwnerName && !owner?.id) {
      return { ...row, status: 'invalid', validationIssue: 'owner-unmatched' };
    }
    if (!sourceOwnerName && !rowDefaultOwner?.id) {
      return { ...row, status: 'invalid', validationIssue: 'default-owner-unavailable' };
    }

    const key = companyName.toLowerCase();
    if (seen.has(key)) {
      return { ...row, status: 'duplicate-workbook' };
    }
    seen.add(key);

    if (existingNames.has(key)) {
      return { ...row, status: 'already-exists' };
    }

    return { ...row, status: 'ready' };
  });

  const duplicateEntriesInWorkbook = classifiedRows.filter(row => row.status === 'duplicate-workbook').length;
  const alreadyExisting = classifiedRows.filter(row => row.status === 'already-exists').length;
  const invalidRows = classifiedRows.filter(row => row.status === 'invalid').length;
  const unmatchedOwnerRows = classifiedRows.filter(row => row.validationIssue === 'owner-unmatched').length;
  const defaultOwnerUnavailableRows = classifiedRows.filter(row => row.validationIssue === 'default-owner-unavailable').length;
  const readyToImport = classifiedRows.filter(row => row.status === 'ready').length;

  return {
    rows: classifiedRows,
    stats: {
      totalRows: rows.length,
      readyToImport,
      successfullyImported: 0,
      skippedDuplicates: duplicateEntriesInWorkbook + alreadyExisting,
      duplicateEntriesInWorkbook,
      alreadyExisting,
      invalidRows,
      unmatchedOwnerRows,
      defaultOwnerUnavailableRows,
      failedRecords: 0,
    },
  };
}

async function getRecurringLeadImportPreview(rows, database = prisma, defaultOwnerId = null) {
  if (!Array.isArray(rows) || rows.length > maxRecurringLeadImportRows) {
    throw Object.assign(new Error(`Provide at most ${maxRecurringLeadImportRows} company rows.`), { statusCode: 400 });
  }
  const candidateNames = [...new Set(rows
    .map(value => value?.companyName)
    .filter(value => typeof value === 'string')
    .map(value => value.trim())
    .filter(value => value.length > 0 && value.length <= 300 && !value.includes('\0'))
    .map(value => value.toLowerCase()))];
  const existingLeads = candidateNames.length
    ? await database.$queryRaw(Prisma.sql`
        SELECT title, "companyName"
        FROM "Lead"
        WHERE "isRecurring" = TRUE
          AND (
            lower(btrim(COALESCE(title, ''))) = ANY(${candidateNames}::text[])
            OR lower(btrim(COALESCE("companyName", ''))) = ANY(${candidateNames}::text[])
          )
      `)
    : [];
  const users = await database.user.findMany({
    where: { active: true },
    select: { id: true, name: true, role: true, active: true },
  });
  const defaultOwner = defaultOwnerId
    ? users.find(user => user.id === defaultOwnerId)
    : users.find(user => user.role === 'Admin' && normalizeAssignedOwner(user.name) === 'apruv');
  if (defaultOwnerId && !defaultOwner) {
    throw Object.assign(new Error('The default recurring owner Apruv is no longer active.'), { statusCode: 400 });
  }
  return classifyRecurringLeadImport(rows, existingLeads, users, defaultOwner);
}

export const previewRecurringLeadImport = async rows =>
  getRecurringLeadImportPreview(rows);

export const importRecurringLeads = async (rows, actor, schedule) => {
  if (actor?.role !== 'Admin') {
    throw Object.assign(new Error('Administrator permission required.'), { statusCode: 403 });
  }
  if (!Array.isArray(rows) || rows.length > maxRecurringLeadImportRows) {
    throw Object.assign(new Error(`Provide at most ${maxRecurringLeadImportRows} company rows.`), { statusCode: 400 });
  }
  const recurringImportStartDate = schedule?.startDate || getDefaultLeadRecurrenceDate();
  const recurringImportFrequency = schedule?.frequency || 'monthly';
  const recurringImportInterval = schedule?.interval || 1;
  const recurrenceDays = schedule?.days || [];
  validateRecurrence(recurringImportFrequency, recurringImportInterval, recurrenceDays);
  const activeAdmins = await prisma.user.findMany({
    where: { active: true, role: 'Admin' },
    select: { id: true, name: true, role: true, active: true },
  });
  const defaultOwner = activeAdmins.find(user => normalizeAssignedOwner(user.name) === 'apruv');
  if (schedule?.ownerId && schedule.ownerId !== defaultOwner?.id) {
    throw Object.assign(new Error('Apruv must remain the default recurring owner.'), { statusCode: 400 });
  }
  const initialPreview = await getRecurringLeadImportPreview(rows, prisma, defaultOwner?.id || null);

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { importedResult, importedIds } = await prisma.$transaction(async tx => {
        const currentPreview = await getRecurringLeadImportPreview(rows, tx, defaultOwner?.id || null);
        const currentRowsToImport = currentPreview.rows.filter(row => row.status === 'ready');
        if (currentRowsToImport.some(row => !row.ownerId || !row.ownerName)) {
          throw Object.assign(new Error('Every recurring lead must have an active CRM owner.'), { statusCode: 400 });
        }
        if (currentRowsToImport.length === 0) return { importedResult: currentPreview, importedIds: [] };

        const now = getLocalDateString();
        const ids = currentRowsToImport.map(() => `ld-${randomUUID()}`);
        const effectiveSchedules = currentRowsToImport.map(row => {
          const startDate = row.recurrenceDate || recurringImportStartDate;
          const frequency = row.recurrenceFrequency || recurringImportFrequency;
          const interval = row.recurrenceInterval || recurringImportInterval;
          const days = recurrenceDays;
          validateRecurrence(frequency, interval, days);
          const nextRecurrenceDate = frequency === 'monthly_dates'
            ? getNextLeadRecurrenceDate(startDate, frequency, interval, shiftDate(startDate, -1), days)
            : startDate;
          if (!nextRecurrenceDate) throw Object.assign(new Error(`Invalid recurrence schedule for ${row.companyName}.`), { statusCode: 400 });
          return { startDate, frequency, interval, days, nextRecurrenceDate };
        });
        try {
          await tx.lead.createMany({
            data: currentRowsToImport.map((row, index) => {
              const scheduleForRow = effectiveSchedules[index];
              return ({
              id: ids[index],
              title: getRecurringLeadTitle(row),
              companyName: row.companyName,
              contactName: row.contactName,
              contactEmail: row.contactEmail,
              contactPhone: row.contactPhone,
              alternatePhone: row.alternatePhone,
              category: null,
              location: null,
              notes: null,
              source: null,
              isOutbound: null,
              status: null,
              isRecurring: true,
              recurrenceFrequency: scheduleForRow.frequency,
              recurrenceDate: scheduleForRow.startDate,
              recurrenceInterval: scheduleForRow.interval,
              recurrenceDays: scheduleForRow.days,
              nextRecurrenceDate: scheduleForRow.nextRecurrenceDate,
              lastContactedDate: null,
              nextFollowUpDate: getFirstPurchaseFollowUpDate(scheduleForRow.nextRecurrenceDate),
              ownerId: row.ownerId,
              ownerName: row.ownerName,
              createdAt: now,
              lastActivityDate: null,
              pendingGateCheck: Prisma.DbNull,
              customFields: Object.keys(row.customFields).length || row.productName
                ? { ...row.customFields, ...(row.productName ? { 'Product Name': row.productName } : {}) }
                : Prisma.DbNull,
              });
            }),
          });
          await tx.auditLog.createMany({
            data: currentRowsToImport.map((row, index) => ({
              id: `aud-${randomUUID()}`,
              timestamp: new Date().toISOString(),
              actorId: actor.id,
              actorName: actor.name,
              action: 'LEAD_CREATED',
              entityType: 'Lead',
              entityId: ids[index],
              entityTitle: getRecurringLeadTitle(row),
              reason: 'Recurring lead imported from company workbook',
              metadata: {
                importSource: 'recurring-company-workbook',
                recurrenceDate: effectiveSchedules[index].startDate,
                recurrenceFrequency: effectiveSchedules[index].frequency,
                recurrenceInterval: effectiveSchedules[index].interval,
                recurrenceDays: effectiveSchedules[index].days,
                assignedOwner: row.ownerName,
              },
            })),
          });
        } catch (error) {
          throw Object.assign(new Error('Import failed; no leads were saved.'), {
            statusCode: 500,
            cause: error,
            importStats: {
              ...currentPreview.stats,
              readyToImport: currentRowsToImport.length,
              successfullyImported: 0,
              failedRecords: currentRowsToImport.length,
            },
          });
        }

        const importedResult = {
          ...currentPreview,
          rows: currentPreview.rows.map(row => row.status === 'ready'
            ? { ...row, status: 'imported' }
            : row),
          stats: {
            ...currentPreview.stats,
            readyToImport: currentRowsToImport.length,
            successfullyImported: currentRowsToImport.length,
            failedRecords: 0,
          },
        };
        return {
          importedResult,
          importedIds: currentRowsToImport.flatMap((row, index) => row.ownerId ? [ids[index]] : []),
        };
      }, { isolationLevel: 'Serializable' });
      if (importedIds.length) {
        const importedLeads = await prisma.lead.findMany({ where: { id: { in: importedIds } } });
        for (const importedLead of importedLeads) {
          const cycle = await prisma.$transaction(tx => syncRecurringLead(tx, importedLead), { isolationLevel: 'Serializable', timeout: 15000 });
          if (cycle?.id) await createFollowUpForCycle(cycle.id);
        }
      }
      return importedResult;
    } catch (error) {
      if (isTransactionConflict(error) && attempt < 2) continue;
      const conflict = isTransactionConflict(error);
      const currentStats = error.importStats || {
        ...initialPreview.stats,
        successfullyImported: 0,
        failedRecords: initialPreview.stats.readyToImport,
      };
      console.error('[Recurring lead import]', error.cause?.message || error.message);
      throw Object.assign(new Error(conflict ? 'Another import ran at the same time. Refresh and retry.' : 'Import failed; no leads were saved.'), {
        statusCode: conflict ? 409 : error.statusCode || 500,
        cause: error.cause || error,
        importStats: currentStats,
      });
    }
  }
};

const nonRecurringLeadKey = row => row.contactEmail
  ? `email:${row.contactEmail.toLocaleLowerCase('en')}`
  : `company:${(row.companyName || '').toLocaleLowerCase('en')}|contact:${(row.contactName || '').toLocaleLowerCase('en')}`;

export function classifyNonRecurringLeadImport(rows, existingLeads = [], users = [], stages = []) {
  const existingKeys = new Set(existingLeads.map(nonRecurringLeadKey));
  const seen = new Set();
  const stagesByName = new Map();
  for (const stage of stages) {
    if (stage?.name) stagesByName.set(stage.name.trim().toLowerCase(), stage);
  }
  const initialStage = [...stages].sort((a, b) => (a.order || 0) - (b.order || 0))[0] || null;
  const ownersByName = new Map();
  for (const user of users) {
    addOwnerAliases(ownersByName, user);
  }

  const classifiedRows = rows.map((value, index) => {
    const companyName = optionalValue(value?.companyName) || '';
    const contactName = optionalValue(value?.contactName);
    const contactEmail = optionalValue(value?.contactEmail);
    const contactPhone = optionalValue(value?.contactPhone);
    const alternatePhone = optionalValue(value?.alternatePhone);
    const productName = optionalValue(value?.productName);
    const customFields = normalizeImportCustomFields(value?.customFields);
    const sourceOwnerName = optionalValue(value?.ownerName);
    const ownerName = normalizeAssignedOwner(sourceOwnerName);
    const ownerMatches = ownerName ? ownersByName.get(ownerName) || [] : [];
    const owner = ownerMatches.length === 1 ? ownerMatches[0] : null;
    const sourceStageName = optionalValue(value?.stageName);
    const stage = sourceStageName
      ? stagesByName.get(sourceStageName.trim().toLowerCase()) || null
      : initialStage;
    const stageName = stage?.name || sourceStageName || initialStage?.name || 'New Lead';
    const row = {
      rowNumber: index + 1,
      companyName,
      contactName,
      contactEmail,
      contactPhone,
      alternatePhone,
      productName,
      customFields: customFields || {},
      ownerName: owner?.name || sourceOwnerName,
      ownerId: owner?.id || null,
      stageName,
      stageId: stage?.id || null,
      stageCategory: stage?.category || null,
      createDeal: Boolean(stage),
    };

    if (!sourceOwnerName) {
      return { ...row, status: 'invalid', validationIssue: 'owner-required' };
    }

    if (!companyName || companyName.length > 300 || companyName.includes('\0') ||
        (contactEmail && (contactEmail.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))) ||
        (contactName && contactName.length > 300) ||
        (contactPhone && contactPhone.length > 100) ||
        (alternatePhone && alternatePhone.length > 100) ||
        (productName && productName.length > 300) ||
        (sourceOwnerName && sourceOwnerName.length > 120) ||
        customFields === null) {
      return { ...row, status: 'invalid' };
    }

    if (!owner) {
      return { ...row, status: 'invalid', validationIssue: 'owner-unmatched' };
    }
    if (sourceStageName && !stage) {
      return { ...row, status: 'invalid', validationIssue: 'stage-unmatched' };
    }

    const key = nonRecurringLeadKey(row);
    if (seen.has(key)) return { ...row, status: 'duplicate-workbook' };
    seen.add(key);
    if (existingKeys.has(key)) return { ...row, status: 'already-exists' };
    return { ...row, status: 'ready' };
  });

  const duplicateEntriesInWorkbook = classifiedRows.filter(row => row.status === 'duplicate-workbook').length;
  const alreadyExisting = classifiedRows.filter(row => row.status === 'already-exists').length;
  const invalidRows = classifiedRows.filter(row => row.status === 'invalid').length;
  const missingOwnerRows = classifiedRows.filter(row => row.validationIssue === 'owner-required').length;
  const unmatchedOwnerRows = classifiedRows.filter(row => row.validationIssue === 'owner-unmatched').length;
  const unmatchedStageRows = classifiedRows.filter(row => row.validationIssue === 'stage-unmatched').length;
  const readyToImport = classifiedRows.filter(row => row.status === 'ready').length;

  return {
    rows: classifiedRows,
    stats: {
      totalRows: rows.length,
      readyToImport,
      successfullyImported: 0,
      skippedDuplicates: duplicateEntriesInWorkbook + alreadyExisting,
      duplicateEntriesInWorkbook,
      alreadyExisting,
      invalidRows,
      missingOwnerRows,
      unmatchedOwnerRows,
      unmatchedStageRows,
      failedRecords: 0,
      followUpFailures: 0,
    },
  };
}

async function getNonRecurringLeadImportPreview(rows, database = prisma) {
  if (!Array.isArray(rows) || rows.length > maxRecurringLeadImportRows) {
    throw Object.assign(new Error(`Provide at most ${maxRecurringLeadImportRows} lead rows.`), { statusCode: 400 });
  }

  const candidateNames = [...new Set(rows
    .map(value => value?.companyName)
    .filter(value => typeof value === 'string')
    .map(value => value.trim())
    .filter(value => value.length > 0 && value.length <= 300 && !value.includes('\0'))
    .map(value => value.toLocaleLowerCase('en')))];
  const candidateEmails = [...new Set(rows
    .map(value => value?.contactEmail)
    .filter(value => typeof value === 'string')
    .map(value => value.trim().toLocaleLowerCase('en'))
    .filter(value => value.length > 0 && value.length <= 320))];

  const existingLeads = candidateNames.length || candidateEmails.length
    ? await database.$queryRaw(Prisma.sql`
        SELECT title, "companyName", "contactName", "contactEmail"
        FROM "Lead"
        WHERE "isRecurring" = FALSE
          AND (
            lower(btrim(COALESCE("companyName", ''))) = ANY(${candidateNames}::text[])
            OR lower(btrim(COALESCE("contactEmail", ''))) = ANY(${candidateEmails}::text[])
          )
      `)
    : [];
  const users = await database.user.findMany({
    where: { active: true },
    select: { id: true, name: true, active: true },
  });
  const stages = await database.stage.findMany({
    where: { pipelineId: 'pipeline-sales' },
    select: { id: true, name: true, order: true, category: true },
    orderBy: { order: 'asc' },
  });
  return classifyNonRecurringLeadImport(rows, existingLeads, users, stages);
}

export const previewNonRecurringLeadImport = async rows =>
  getNonRecurringLeadImportPreview(rows);

export const importNonRecurringLeads = async (rows, actor) => {
  if (!['Admin', 'Coordinator', 'Manager', 'Sales Rep'].includes(actor?.role)) {
    throw Object.assign(new Error('Non-recurring lead import permission required.'), { statusCode: 403 });
  }
  if (!Array.isArray(rows) || rows.length > maxRecurringLeadImportRows) {
    throw Object.assign(new Error(`Provide at most ${maxRecurringLeadImportRows} lead rows.`), { statusCode: 400 });
  }

  const initialPreview = await getNonRecurringLeadImportPreview(rows);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { result } = await prisma.$transaction(async tx => {
        const currentPreview = await getNonRecurringLeadImportPreview(rows, tx);
        const rowsToImport = currentPreview.rows.filter(row => row.status === 'ready');
        if (actor?.role === 'Sales Rep' && rowsToImport.some(row => row.ownerId !== actor.id)) {
          throw Object.assign(
            new Error('Sales representatives can only import leads assigned to their own account.'),
            { statusCode: 403 }
          );
        }
        if (rowsToImport.some(row => !row.ownerId || !row.ownerName)) {
          throw Object.assign(new Error('Every non-recurring lead must have an active CRM owner.'), { statusCode: 400 });
        }
        if (rowsToImport.length === 0) return { result: currentPreview };

        const today = getLocalDateString();
        const createdAt = new Date().toISOString();
        const companiesByName = new Map();
        const contactsByKey = new Map();
        const uniqueCompanyNames = [...new Set(rowsToImport.map(r => r.companyName?.trim()).filter(Boolean))];
        const uniqueContactEmails = [...new Set(rowsToImport.map(r => r.contactEmail?.trim()).filter(Boolean))];
        const uniqueContactNames = [...new Set(rowsToImport.map(r => r.contactName?.trim()).filter(Boolean))];
        if (uniqueCompanyNames.length > 0) {
          const existingCompanies = await tx.company.findMany({
            where: { name: { in: uniqueCompanyNames, mode: 'insensitive' } },
            select: { id: true, name: true },
          });
          for (const c of existingCompanies) {
            companiesByName.set(c.name.trim().toLocaleLowerCase('en'), c.id);
          }
        }
        if (uniqueContactEmails.length > 0 || uniqueContactNames.length > 0) {
          const orConds = [];
          if (uniqueContactEmails.length > 0) {
            orConds.push({ email: { in: uniqueContactEmails, mode: 'insensitive' } });
          }
          if (uniqueContactNames.length > 0) {
            orConds.push({ name: { in: uniqueContactNames, mode: 'insensitive' } });
          }
          const existingContacts = await tx.contact.findMany({
            where: { OR: orConds },
            select: { id: true, name: true, email: true, companyName: true },
          });
          for (const cnt of existingContacts) {
            if (cnt.email) {
              contactsByKey.set(`email:${cnt.email.trim().toLocaleLowerCase('en')}`, cnt.id);
            }
            contactsByKey.set(
              `company:${cnt.companyName?.trim().toLocaleLowerCase('en') || ''}|name:${cnt.name?.trim().toLocaleLowerCase('en') || ''}`,
              cnt.id
            );
          }
        }
        const customerLinks = [];
        for (const row of rowsToImport) {
          let companyId = null;
          let contactId = null;
          if (row.companyName) {
            const companyKey = row.companyName.trim().toLocaleLowerCase('en');
            if (companiesByName.has(companyKey)) {
              companyId = companiesByName.get(companyKey);
            } else {
              const company = await tx.company.create({
                data: {
                  id: `c-${randomUUID()}`,
                  name: row.companyName,
                  ownerId: row.ownerId,
                  industry: 'General',
                  website: '',
                  address: '',
                  notes: '',
                  createdAt: today,
                },
              });
              companyId = company.id;
              companiesByName.set(companyKey, companyId);
            }
          }
          if (row.contactName || row.contactEmail || row.contactPhone) {
            const contactKey = row.contactEmail
              ? `email:${row.contactEmail.toLocaleLowerCase('en')}`
              : `company:${row.companyName?.toLocaleLowerCase('en') || ''}|name:${row.contactName?.toLocaleLowerCase('en') || ''}`;
            if (contactsByKey.has(contactKey)) {
              contactId = contactsByKey.get(contactKey);
            } else {
              const contact = await tx.contact.create({
                data: {
                  id: `cnt-${randomUUID()}`,
                  name: row.contactName || row.companyName,
                  email: row.contactEmail || null,
                  phone: row.contactPhone || null,
                  jobTitle: '',
                  companyId,
                  companyName: row.companyName || '',
                  ownerId: row.ownerId,
                  ownerName: row.ownerName,
                  customFields: row.customFields || {},
                  createdAt: today,
                },
              });
              contactId = contact.id;
              contactsByKey.set(contactKey, contactId);
            }
          }
          customerLinks.push({ companyId, contactId });
        }
        const leads = rowsToImport.map(row => ({
          id: `ld-${randomUUID()}`,
          title: row.contactName || row.companyName,
          contactName: row.contactName || null,
          contactEmail: row.contactEmail || null,
          contactPhone: row.contactPhone || null,
          alternatePhone: row.alternatePhone || null,
          companyName: row.companyName,
          category: null,
          location: null,
          notes: null,
          source: 'Customer workbook import',
          isOutbound: false,
          status: row.stageCategory === 'Lost'
            ? 'Unqualified'
            : row.stageCategory === 'Won'
              ? 'Converted'
              : 'New',
          isRecurring: false,
          recurrenceFrequency: null,
          recurrenceDate: null,
          recurrenceInterval: null,
          recurrenceDays: [],
          nextFollowUpDate: resolveLeadFollowUpDate(null),
          ownerId: row.ownerId,
          ownerName: row.ownerName,
          createdAt: today,
          lastActivityDate: today,
          pendingGateCheck: Prisma.DbNull,
          customFields: Object.keys(row.customFields).length || row.productName
            ? { ...row.customFields, ...(row.productName ? { 'Product Name': row.productName } : {}) }
            : Prisma.DbNull,
        }));
        await tx.lead.createMany({ data: leads });
        await tx.deal.createMany({
          data: leads.map((lead, index) => {
            const row = rowsToImport[index];
            const stageId = row.createDeal ? row.stageId : null;
            return stageId ? {
              id: `dl-${randomUUID()}`,
              pipelineId: 'pipeline-sales',
              leadId: lead.id,
              title: lead.title,
              value: 0,
              currency: 'INR',
              stageId,
              stageName: row.stageName,
              expectedCloseDate: today,
              contactId: customerLinks[index]?.contactId || null,
              contactName: lead.contactName || '',
              companyId: customerLinks[index]?.companyId || null,
              companyName: lead.companyName || '',
              ownerId: lead.ownerId,
              ownerName: lead.ownerName,
              isRecurring: false,
              isRebuy: false,
              recurrenceDays: 60,
              status: row.stageCategory === 'Won'
                ? 'Won'
                : row.stageCategory === 'Lost'
                  ? 'Lost'
                  : 'Active',
              createdAt: today,
              updatedAt: today,
              lastActivityDate: today,
              daysInStage: 0,
              valueHistory: [{
                date: today,
                value: 0,
                stage: row.stageName,
                reason: 'Initial deal creation from lead workbook import',
              }],
              actualCloseDate: row.stageCategory === 'Won' ? today : null,
              lostReason: row.stageCategory === 'Lost' ? 'Imported Closed Lost stage' : null,
              lostStageId: row.stageCategory === 'Lost' ? stageId : null,
              lostStageName: row.stageCategory === 'Lost' ? row.stageName : null,
              pendingGateCheck: Prisma.DbNull,
            } : null;
          }).filter(Boolean),
        });
        await tx.auditLog.createMany({
          data: rowsToImport.map((row, index) => ({
            id: `aud-${randomUUID()}`,
            timestamp: createdAt,
            actorId: actor.id,
            actorName: actor.name,
            action: 'LEAD_CREATED',
            entityType: 'Lead',
            entityId: leads[index].id,
            entityTitle: leads[index].title,
            reason: 'Non-recurring lead imported from customer workbook',
            metadata: {
              importSource: 'non-recurring-customer-workbook',
              assignedOwner: row.ownerName,
              importedStageName: row.stageName,
              importedStageId: row.stageId,
              ...(row.productName ? { productName: row.productName } : {}),
            },
          })),
        });
        for (const lead of leads) {
          await syncAssignedLeadFollowUp(tx, lead, { dueDate: lead.nextFollowUpDate });
        }

        return {
          result: {
            ...currentPreview,
            rows: currentPreview.rows.map(row => row.status === 'ready'
              ? { ...row, status: 'imported' }
              : row),
            stats: {
              ...currentPreview.stats,
              readyToImport: rowsToImport.length,
              successfullyImported: rowsToImport.length,
              failedRecords: 0,
            },
          },
          importedLeads: leads,
        };
      }, { isolationLevel: 'Serializable', timeout: 30000 });

      return {
        ...result,
        stats: { ...result.stats, followUpFailures: 0 },
      };
    } catch (error) {
      if (isTransactionConflict(error) && attempt < 2) continue;
      const conflict = isTransactionConflict(error);
      const currentStats = error.importStats || {
        ...initialPreview.stats,
        successfullyImported: 0,
        failedRecords: initialPreview.stats.readyToImport,
      };
      console.error('[Non-recurring lead import]', error.cause?.message || error.message);
      throw Object.assign(new Error(conflict ? 'Another import ran at the same time. Refresh and retry.' : 'Import failed; no leads were saved.'), {
        statusCode: conflict ? 409 : error.statusCode || 500,
        cause: error.cause || error,
        importStats: currentStats,
      });
    }
  }
};

export const clearRecurringLeads = async (actor, database = prisma) => {
  if (actor?.role !== 'Admin') {
    throw Object.assign(new Error('Administrator permission required.'), { statusCode: 403 });
  }

  return database.$transaction(async tx => {
    const leads = await tx.$queryRaw`
      SELECT id, title
      FROM "Lead"
      WHERE "isRecurring" = TRUE
      ORDER BY id
      FOR UPDATE
    `;
    if (!leads.length) return { deletedCount: 0 };

    const leadIds = leads.map(lead => lead.id);
    const deals = await tx.deal.count({ where: { leadId: { in: leadIds } } });
    const tasks = await tx.task.count({ where: { linkedType: 'Lead', linkedId: { in: leadIds } } });
    const notes = await tx.note.count({ where: { linkedType: 'Lead', linkedId: { in: leadIds } } });
    const activities = await tx.activity.count({ where: { linkedType: 'Lead', linkedId: { in: leadIds } } });
    const attachments = await tx.attachment.count({
      where: { recordType: 'Lead', recordId: { in: leadIds }, deletedAt: null },
    });
    const cycles = await tx.leadRecurrenceCycle.count({ where: { leadId: { in: leadIds } } });
    const linkedRecordCounts = { deals, tasks, notes, activities, attachments, cycles };
    const linkedRecords = Object.entries(linkedRecordCounts)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => `${count} ${type}`)
      .join(', ');
    if (linkedRecords) {
      throw Object.assign(
        new Error(`Recurring leads have linked records (${linkedRecords}). No leads were deleted. Move or remove the linked records, then try again.`),
        { statusCode: 409 }
      );
    }

    const timestamp = new Date().toISOString();
    await tx.auditLog.createMany({
      data: leads.map(lead => ({
        id: `aud-delete-${randomUUID()}`,
        timestamp,
        actorId: actor.id,
        actorName: actor.name,
        action: 'RECORD_DELETED',
        entityType: 'Lead',
        entityId: lead.id,
        entityTitle: lead.title,
        reason: 'Recurring leads cleared in bulk.',
        metadata: { recordId: lead.id, bulkAction: 'clear-recurring-leads' },
      })),
    });

    const result = await tx.lead.deleteMany({
      where: { id: { in: leadIds }, isRecurring: true },
    });
    if (result.count !== leads.length) {
      throw Object.assign(new Error('Recurring lead list changed while clearing. No leads were deleted.'), {
        statusCode: 409,
      });
    }
    return { deletedCount: result.count };
  }, { isolationLevel: 'Serializable' });
};

const validateRecurrence = (frequency, interval, days = []) => {
  if (!['monthly', 'weekly', 'custom', 'yearly', 'monthly_dates'].includes(frequency)) {
    throw Object.assign(
      new Error('Choose a supported recurrence frequency.'),
      { statusCode: 400 }
    );
  }

  if (!Number.isInteger(interval) || interval < 1) {
    throw Object.assign(
      new Error('Recurrence interval must be at least 1.'),
      { statusCode: 400 }
    );
  }
  if (['yearly', 'monthly_dates'].includes(frequency) && interval !== 1) {
    throw Object.assign(new Error('Yearly and selected-date schedules use an interval of 1.'), { statusCode: 400 });
  }
  if (frequency === 'monthly_dates' && (!days.length || days.some(day => !Number.isInteger(day) || day < 1 || day > 31))) {
    throw Object.assign(new Error('Choose at least one day of the month (1–31).'), { statusCode: 400 });
  }
};

export const getLeads = async () => {
  return await prisma.lead.findMany({
    orderBy: {
      createdAt: 'desc',
    },
  });
};

export const createLead = async (lead) => {
  validateLeadFields(lead);

  const hasLeadType = Object.hasOwn(lead, 'isOutbound');
  const hasStatus = Object.hasOwn(lead, 'status');

  lead = validatedInput(leadSchema, lead);

  const isRecurring = lead.isRecurring === true;

  let title = (lead.title || 'New Lead Inquiry').trim();

  if (!isRecurring && (/^\d+$/.test(title) || !/\p{L}/u.test(title))) {
    title = `Lead #${title}`;
  }

  const todayStr = getLocalDateString();

  const recurrenceFrequency = isRecurring
    ? lead.recurrenceFrequency || DEFAULT_LEAD_RECURRENCE_FREQUENCY
    : null;

  const recurrenceDate = isRecurring
    ? optionalValue(lead.recurrenceDate) || getDefaultLeadRecurrenceDate()
    : null;

  const recurrenceInterval = isRecurring
    ? lead.recurrenceInterval ?? DEFAULT_LEAD_RECURRENCE_INTERVAL
    : null;
  const nextRecurrenceDate = isRecurring
    ? recurrenceFrequency === 'monthly_dates'
      ? getNextLeadRecurrenceDate(recurrenceDate, recurrenceFrequency, recurrenceInterval, shiftDate(recurrenceDate, -1), lead.recurrenceDays)
      : recurrenceDate
    : null;

  if (isRecurring) {
    if (recurrenceFrequency === 'custom' && lead.recurrenceInterval == null) {
      throw Object.assign(new Error('Enter the recurrence interval in days.'), { statusCode: 400 });
    }
    validateRecurrence(recurrenceFrequency, recurrenceInterval, lead.recurrenceDays);
  }

  const newLead = {
    id: lead.id || `ld-${randomUUID()}`,
    title,

    contactName: isRecurring
      ? optionalValue(lead.contactName)
      : lead.contactName || 'Unknown Prospect',

    contactEmail: isRecurring
      ? optionalValue(lead.contactEmail)
      : lead.contactEmail || '',

    contactPhone: isRecurring
      ? optionalValue(lead.contactPhone)
      : lead.contactPhone || '',

    alternatePhone: optionalValue(lead.alternatePhone),

    companyName: isRecurring
      ? optionalValue(lead.companyName)
      : lead.companyName || 'Unspecified Co',

    category: optionalValue(lead.category),
    location: optionalValue(lead.location),
    notes: optionalValue(lead.notes),

    source: isRecurring
      ? optionalValue(lead.source)
      : lead.source || 'Inbound Inquiry',

    isOutbound: isRecurring
      ? (hasLeadType ? lead.isOutbound ?? null : null)
      : lead.isOutbound ?? false,

    status: isRecurring
      ? (hasStatus ? optionalValue(lead.status) : null)
      : lead.status || 'New',

    isRecurring,
    recurrenceFrequency,
    recurrenceDate,
    recurrenceInterval,
    recurrenceDays: isRecurring ? lead.recurrenceDays || [] : [],

    nextRecurrenceDate,

    lastContactedDate: optionalValue(lead.lastContactedDate),
    nextFollowUpDate: isRecurring
      ? getFirstPurchaseFollowUpDate(nextRecurrenceDate)
      : resolveLeadFollowUpDate(lead.nextFollowUpDate),

    ownerId: isRecurring
      ? lead.ownerId || null
      : lead.ownerId || 'u-3',

    ownerName: isRecurring
      ? lead.ownerName || null
      : lead.ownerName || 'Marcus Vance',

    pendingGateCheck: lead.pendingGateCheck || null,
    customFields: lead.customFields ?? {},

    createdAt: lead.createdAt || todayStr,

    lastActivityDate: isRecurring
      ? lead.lastActivityDate || null
      : lead.lastActivityDate || todayStr,
  };

  if (isRecurring) {
    const created = await prisma.$transaction(async tx => {
      const saved = await tx.lead.create({ data: newLead });
      const cycle = await syncRecurringLead(tx, saved);
      await tx.auditLog.create({ data: {
        id: `aud-${randomUUID()}`, timestamp: new Date().toISOString(),
        actorId: actorContext.getStore()?.id || saved.ownerId || 'system',
        actorName: actorContext.getStore()?.name || saved.ownerName || 'System',
        action: 'LEAD_CREATED', entityType: 'Lead', entityId: saved.id, entityTitle: saved.title,
        reason: 'Recurring lead created with a purchase schedule.',
      } });
      return { record: await tx.lead.findUnique({ where: { id: saved.id } }), cycleId: cycle?.id };
    }, { isolationLevel: 'Serializable', timeout: 15000 });
    if (created.cycleId) await createFollowUpForCycle(created.cycleId);
    return created.record;
  }

  return prisma.$transaction(async tx => {
    const savedLead = await tx.lead.create({ data: newLead });
    await syncAssignedLeadFollowUp(tx, savedLead, { dueDate: savedLead.nextFollowUpDate });
    const actor = actorContext.getStore();
    await tx.auditLog.create({
      data: {
        id: `aud-${randomUUID()}`,
        timestamp: new Date().toISOString(),
        actorId: actor?.id || savedLead.ownerId || 'system',
        actorName: actor?.name || savedLead.ownerName || 'System',
        action: 'LEAD_CREATED',
        entityType: 'Lead',
        entityId: savedLead.id,
        entityTitle: savedLead.title,
        reason: `Lead created from source "${savedLead.source}"`,
        metadata: {
          source: savedLead.source,
        },
      },
    });
    return savedLead;
  }, { timeout: 15000 });
};

export const updateLead = async (id, lead) => {
  validateLeadFields(lead);

  lead = validatedInput(updateLeadSchema, lead);

  return prisma.$transaction(async tx => {
  await tx.$queryRaw`SELECT id FROM "Lead" WHERE id = ${id} FOR UPDATE`;
  const existing = await tx.lead.findUnique({
    where: { id },
  });

  if (!existing) return null;

  if (existing.isRecurring && 'nextFollowUpDate' in lead && optionalValue(lead.nextFollowUpDate) !== existing.nextFollowUpDate) {
    throw Object.assign(new Error('Use Update cycle to change a recurring follow-up date and record the reason.'), { statusCode: 409 });
  }

  let title = lead.title
    ? lead.title.trim()
    : existing.title;

  const isRecurring = lead.isRecurring ?? existing.isRecurring ?? false;

  if (!isRecurring && (/^\d+$/.test(title) || !/\p{L}/u.test(title))) {
    title = `Lead #${title}`;
  }

  const data = {
    ...existing,
    ...lead,
    title,
    id,
    lastActivityDate: getLocalDateString(),
  };

  if (isRecurring) {
    const recurrenceFrequency =
      lead.recurrenceFrequency ||
      existing.recurrenceFrequency ||
      DEFAULT_LEAD_RECURRENCE_FREQUENCY;

    const recurrenceDate = (
      'recurrenceDate' in lead
        ? optionalValue(lead.recurrenceDate)
        : existing.recurrenceDate
    ) || getDefaultLeadRecurrenceDate();

    const recurrenceInterval =
      (
        'recurrenceInterval' in lead
          ? lead.recurrenceInterval
          : existing.recurrenceInterval
      ) ?? DEFAULT_LEAD_RECURRENCE_INTERVAL;

    validateRecurrence(
      recurrenceFrequency,
      recurrenceInterval,
      lead.recurrenceDays || existing.recurrenceDays || []
    );

    data.isRecurring = true;
    data.recurrenceFrequency = recurrenceFrequency;
    data.recurrenceDate = recurrenceDate;
    data.recurrenceInterval = recurrenceInterval;
    data.recurrenceDays = lead.recurrenceDays || existing.recurrenceDays || [];

    const currentCycle = await tx.leadRecurrenceCycle.findFirst({ where: { leadId: id, status: { notIn: ['purchased', 'not_buying'] } } });
    const hasCycles = Boolean(currentCycle) || (await tx.leadRecurrenceCycle.count({ where: { leadId: id } })) > 0;
    data.nextRecurrenceDate = currentCycle ? currentCycle.expectedDate
      : existing.isRecurring && existing.nextRecurrenceDate ? existing.nextRecurrenceDate
      : recurrenceFrequency === 'monthly_dates'
        ? getNextLeadRecurrenceDate(recurrenceDate, recurrenceFrequency, recurrenceInterval, shiftDate(recurrenceDate, -1), data.recurrenceDays)
        : recurrenceDate;
    if (!hasCycles) {
      data.nextFollowUpDate = getFirstPurchaseFollowUpDate(data.nextRecurrenceDate);
    }
  } else {
    if (existing.isRecurring && await tx.leadRecurrenceCycle.count({ where: { leadId: id, status: { notIn: ['purchased', 'not_buying'] } } })) {
      throw Object.assign(new Error('This lead has an unresolved purchase cycle. Pause the schedule or record its outcome first.'), { statusCode: 409 });
    }
    data.isRecurring = false;
    data.recurrenceFrequency = null;
    data.recurrenceDate = null;
    data.recurrenceInterval = null;
    data.nextRecurrenceDate = null;
  }

  const optionalLeadFields = [
    'contactName',
    'contactEmail',
    'contactPhone',
    'alternatePhone',
    'companyName',
    'category',
    'location',
    'notes',
    'source',
    'status',
    'lastContactedDate',
    'nextFollowUpDate',
  ];

  for (const field of optionalLeadFields) {
    if (isRecurring && field in lead) {
      data[field] = optionalValue(lead[field]);
    }
  }

  const ownerChanged = !isRecurring && 'ownerId' in lead && lead.ownerId && lead.ownerId !== existing.ownerId;
  const followUpChanged = !isRecurring && 'nextFollowUpDate' in lead && optionalValue(lead.nextFollowUpDate) !== existing.nextFollowUpDate;
  if (!isRecurring) {
    if ('nextFollowUpDate' in lead && optionalValue(lead.nextFollowUpDate)) {
      data.nextFollowUpDate = optionalValue(lead.nextFollowUpDate);
    } else if (ownerChanged) {
      data.nextFollowUpDate = resolveLeadFollowUpDate(null);
    } else if ('nextFollowUpDate' in lead) {
      data.nextFollowUpDate = optionalValue(lead.nextFollowUpDate);
    }
  }

  const updated = await tx.lead.update({
    where: { id },
    data,
  });

  if (!isRecurring && (ownerChanged || followUpChanged)) {
    await syncAssignedLeadFollowUp(tx, updated, { dueDate: updated.nextFollowUpDate });
  }

  const actor = actorContext.getStore();
  await recordRecurringLeadStatusChange(tx, existing, updated, actor);
  await recordRecurringLeadReassignment(tx, existing, updated, actor);

  if (existing.isRecurring || isRecurring) {
    await tx.auditLog.create({ data: {
      id: `aud-${randomUUID()}`, timestamp: new Date().toISOString(),
      actorId: actorContext.getStore()?.id || updated.ownerId || 'system',
      actorName: actorContext.getStore()?.name || updated.ownerName || 'System',

      action:
        existing.isRecurring === isRecurring
          ? 'RECURRING_LEAD_UPDATED'
          : isRecurring
            ? 'LEAD_MOVED_TO_RECURRING'
            : 'LEAD_MOVED_TO_REGULAR',

      entityType: 'Lead',
      entityId: updated.id,
      entityTitle: updated.title,

      reason:
        existing.isRecurring === isRecurring
          ? 'Recurring lead details updated'
          : isRecurring
            ? 'Lead moved to recurring leads'
            : 'Recurring lead moved to regular leads',

      metadata: {
        changedFields: Object.keys(lead),
      },
    } });
  }

  if (isRecurring) {
    const cycle = await syncRecurringLead(tx, updated);
    return { record: await tx.lead.findUnique({ where: { id } }), cycleId: cycle?.id || null };
  }
  return { record: updated, cycleId: null };
  }, { isolationLevel: 'Serializable', timeout: 15000 }).then(async result => {
    if (result.cycleId) await createFollowUpForCycle(result.cycleId);
    return result.record;
  });
};

export const deleteLead = async (id, actor) => {
  return prisma.$transaction(async tx => {
    const existing = await tx.lead.findUnique({ where: { id } });
    if (!existing) return false;

    if (!existing.isRecurring && !existing.archivedAt) {
      const archivedAt = new Date();
      await tx.lead.update({ where: { id }, data: { archivedAt } });
      const actor = actorContext.getStore();
      await tx.auditLog.create({ data: {
        id: `aud-archive-${randomUUID()}`,
        timestamp: archivedAt.toISOString(),
        actorId: actor?.id || existing.ownerId || 'system',
        actorName: actor?.name || existing.ownerName || 'System',
        action: 'RECORD_ARCHIVED',
        entityType: 'Lead',
        entityId: id,
        entityTitle: existing.title,
        reason: 'Regular lead archived because it has related CRM history.',
        metadata: { recordId: id, archivedAs: 'regular-lead' },
      } });
      return true;
    }

    if (existing.archivedAt) {
      if (actor?.role !== 'Admin') {
        throw Object.assign(new Error('Administrator permission required to permanently delete an archived lead.'), { statusCode: 403 });
      }
      if (await tx.attachment.count({ where: { recordType: 'Lead', recordId: id } })) {
        throw Object.assign(new Error('Remove or purge this lead’s attachments before permanently deleting it.'), { statusCode: 409 });
      }

      const dealIds = (await tx.deal.findMany({ where: { leadId: id }, select: { id: true } })).map(deal => deal.id);
      const recordIds = [id, ...dealIds];
      const eventFilter = recordIds.flatMap(recordId => ['id', 'leadId', 'dealId'].map(field => ({
        context: { path: [field], equals: recordId },
      })));
      if (eventFilter.length && await tx.automationEvent.count({
        where: { OR: eventFilter, status: 'running', lockedUntil: { gt: new Date() } },
      })) {
        throw Object.assign(new Error('Automation is still running for this lead. Try again after it finishes.'), { statusCode: 409 });
      }

      await tx.$queryRaw`SELECT set_config('crm.admin_delete_archived_lead_id', ${id}, true)`;
      if (eventFilter.length) await tx.automationEvent.deleteMany({ where: { OR: eventFilter } });
      await tx.leadHistory.deleteMany({ where: { leadId: id } });
      await tx.recurringLeadFollowUp.deleteMany({ where: { leadId: id } });
      await tx.leadRecurrenceCycle.deleteMany({ where: { leadId: id } });
      const tasks = await tx.task.findMany({ where: { linkedType: 'Lead', linkedId: id }, select: { id: true } });
      await tx.orphanReference.deleteMany({ where: { OR: [
        { recordType: 'Lead', recordId: id },
        { recordType: 'Task', recordId: { in: tasks.map(task => task.id) } },
      ] } });
      await tx.task.deleteMany({ where: { id: { in: tasks.map(task => task.id) } } });
      await tx.note.deleteMany({ where: { linkedType: 'Lead', linkedId: id } });
      await tx.activity.deleteMany({ where: { linkedType: 'Lead', linkedId: id } });
      await tx.userNotification.deleteMany({ where: { href: { contains: id } } });
      await tx.deal.updateMany({ where: { leadId: id }, data: { leadId: null } });

      await tx.lead.delete({ where: { id } });
      await tx.auditLog.create({ data: {
        id: `aud-delete-${randomUUID()}`,
        timestamp: new Date().toISOString(),
        actorId: actor.id,
        actorName: actor.name,
        action: 'RECORD_DELETED',
        entityType: 'Lead',
        entityId: id,
        entityTitle: existing.title,
        reason: 'Archived lead permanently deleted by an administrator.',
        metadata: { recordId: id, linkedDealsDetached: dealIds.length },
      } });
      return true;
    }

    return deleteUnlinkedCustomerRecord(tx, 'Lead', id);
  }, { isolationLevel: 'Serializable', timeout: 20000 });
};
