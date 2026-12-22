const MAX_WORKBOOK_SIZE = 10 * 1024 * 1024;
const MAX_CUSTOM_FIELDS = 50;
const MAX_CUSTOM_FIELD_NAME_LENGTH = 100;
const MAX_CUSTOM_FIELD_VALUE_LENGTH = 2000;
const ignoredColumns = new Set(['index', 'row', 'rownumber', 'serialno', 'serialnumber', 'sno']);

export const recurringLeadImportTemplateHeaders = [
  'Company Name',
  'Contact Name',
  'Email',
  'Phone',
  'Alternate Phone',
  'Product Name',
  'Assigned To',
  'Recurrence Start Date',
  'Recurrence Frequency',
  'Recurrence Interval',
];

export const nonRecurringLeadImportTemplateHeaders = [
  'Company Name',
  'Contact Name',
  'Email',
  'Phone',
  'Alternate Phone',
  'Product Name',
  'Assigned To',
  'Stage',
];

export const leadImportTemplateHeaders = recurringLeadImportTemplateHeaders;

export function formatLeadImportError(error, fallback) {
  const details = Array.isArray(error?.details)
    ? error.details
      .map(detail => [detail.field, detail.message].filter(Boolean).join(': '))
      .filter(Boolean)
    : [];
  const message = error?.message || fallback;
  return details.length ? `${message}: ${details.join('; ')}` : message;
}

const normalizeHeader = value =>
  typeof value === 'string' ? value.trim().toLowerCase().replace(/[^a-z0-9]/g, '') : '';

const cleanCell = value => {
  if (value == null) return null;
  const text = String(value).trim();
  return !text || text.toLowerCase() === 'not available' ? null : text;
};

const getColumn = (headers, aliases) => {
  for (const alias of aliases) {
    const index = headers.findIndex(header => normalizeHeader(header) === alias);
    if (index !== -1) return index;
  }
  return -1;
};

const normalizeRecurrenceFrequency = value => {
  const normalized = normalizeHeader(value);
  if (['everyyear', 'yearly'].includes(normalized)) return 'yearly';
  if (['selecteddateseachmonth', 'monthlydates', 'monthlydatesofthemonth'].includes(normalized)) return 'monthly_dates';
  if (['everynumberofweeks', 'weekly'].includes(normalized)) return 'weekly';
  if (['everynumberofdays', 'custom', 'daily'].includes(normalized)) return 'custom';
  if (['everynumberofmonths', 'monthly'].includes(normalized)) return 'monthly';
  return null;
};

const normalizeRecurrenceDate = value => {
  const text = cleanCell(value);
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) {
    const [, first, second, year] = match;
    let month;
    let day;
    if (Number(first) > 12) {
      day = Number(first);
      month = Number(second);
    } else {
      month = Number(first);
      day = Number(second);
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return text;
};

const columnDefinitions = {
  recurring: {
    companyName: ['companyname', 'company', 'businessname', 'customername', 'name'],
    contactName: ['contactname', 'contact', 'personname'],
    firstName: ['firstname'],
    lastName: ['lastname'],
    contactEmail: ['email', 'emailaddress', 'emailid', 'contactemail'],
    contactPhone: ['phone', 'telephone', 'phonenumber', 'contactphone'],
    alternatePhone: ['alternatephone', 'alternatephonenumber', 'mobilephone', 'mobile', 'cellphone', 'cell'],
    productName: ['productname', 'product'],
    ownerName: ['assignedto', 'ownername', 'personname', 'salesrep', 'salesperson', 'salespersonname', 'assignedowner'],
    recurrenceDate: ['recurrencestartdate', 'startdate', 'firstpurchasedate', 'nextpurchasedate'],
    recurrenceFrequency: ['recurrencefrequency', 'frequency', 'repeat', 'recurringon'],
    recurrenceInterval: ['recurrenceinterval', 'repeatinterval', 'interval', 'repeatevery'],
  },
  nonRecurring: {
    companyName: ['companyname', 'company', 'customername', 'businessname', 'name'],
    contactName: ['contactname', 'contact', 'name'],
    firstName: ['firstname'],
    lastName: ['lastname'],
    contactEmail: ['email', 'emailid', 'emailaddress', 'contactemail'],
    contactPhone: ['phone', 'phonenumber', 'telephone', 'contactphone'],
    alternatePhone: ['alternatephone', 'alternatephonenumber', 'mobilephone', 'mobile', 'cellphone', 'cell'],
    productName: ['productname', 'product'],
    ownerName: ['assignedto', 'ownername', 'personname', 'salesrep'],
    stageName: ['stage', 'leadstage', 'salesstage', 'pipelinestage', 'dealstage', 'stagename'],
  },
};

function getColumns(headers, type) {
  if (!Array.isArray(headers)) return null;
  const columns = Object.fromEntries(
    Object.entries(columnDefinitions[type]).map(([field, aliases]) => [field, getColumn(headers, aliases)])
  );
  if (columns.companyName === -1) return null;
  if (columns.contactName === columns.companyName) columns.contactName = -1;
  return columns;
}

function customFieldsForRow(headers, row, usedColumns, rowNumber) {
  const fields = [];
  for (let index = 0; index < headers.length; index += 1) {
    if (usedColumns.has(index)) continue;
    const header = typeof headers[index] === 'string' ? headers[index].trim().replace(/\s+/g, ' ') : '';
    const normalizedHeader = normalizeHeader(header);
    if (!header || ignoredColumns.has(normalizedHeader)) continue;

    const value = cleanCell(row[index]);
    if (value == null) continue;
    if (header.length > MAX_CUSTOM_FIELD_NAME_LENGTH) {
      throw new Error(`Column "${header.slice(0, 40)}…" is too long to save as a custom field.`);
    }
    if (value.length > MAX_CUSTOM_FIELD_VALUE_LENGTH) {
      throw new Error(`A value in "${header}" on row ${rowNumber} exceeds the 2,000-character limit.`);
    }
    if (['__proto__', 'prototype', 'constructor'].includes(header.toLowerCase())) {
      throw new Error(`"${header}" is not a valid custom field name.`);
    }
    fields.push([header, value]);
    if (fields.length > MAX_CUSTOM_FIELDS) {
      throw new Error(`A row can contain at most ${MAX_CUSTOM_FIELDS} additional fields.`);
    }
  }
  return Object.fromEntries(fields);
}

export async function parseLeadWorkbook(file, type) {
  if (!file) throw new Error('Choose an Excel workbook to upload.');
  if (!/\.(xlsx|xls)$/i.test(file.name || '')) {
    throw new Error('Choose an .xlsx or .xls workbook.');
  }
  if (file.size > MAX_WORKBOOK_SIZE) {
    throw new Error('The workbook must be 10 MB or smaller.');
  }
  if (!columnDefinitions[type]) throw new Error('Choose a supported lead import type.');

  const XLSX = await import('@e965/xlsx');
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;

    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: null,
      blankrows: true,
    });
    let headerIndex = -1;
    let headers = null;
    let columns = null;
    for (let index = 0; index < rows.length; index += 1) {
      const candidateHeaders = rows[index];
      const candidateColumns = getColumns(candidateHeaders, type);
      if (candidateColumns) {
        headerIndex = index;
        headers = candidateHeaders;
        columns = candidateColumns;
        break;
      }
    }
    if (headerIndex === -1 || !headers || !columns) continue;

    const usedColumns = new Set(Object.values(columns).filter(index => index !== -1));
    const dataRows = rows.slice(headerIndex + 1);
    while (dataRows.length && dataRows.at(-1).every(value => value == null || !String(value).trim())) {
      dataRows.pop();
    }

    return dataRows.map((row, index) => {
      const firstName = columns.firstName === -1 ? null : cleanCell(row[columns.firstName]);
      const lastName = columns.lastName === -1 ? null : cleanCell(row[columns.lastName]);
      const directContactName = columns.contactName === -1 ? null : cleanCell(row[columns.contactName]);
      const rowNumber = index + 1;
      const customFields = customFieldsForRow(headers, row, usedColumns, rowNumber);
      const recurrenceDate = type === 'recurring' && columns.recurrenceDate !== -1
        ? normalizeRecurrenceDate(row[columns.recurrenceDate])
        : null;
      const recurrenceFrequencyValue = type === 'recurring' && columns.recurrenceFrequency !== -1
        ? cleanCell(row[columns.recurrenceFrequency])
        : null;
      const recurrenceIntervalValue = type === 'recurring' && columns.recurrenceInterval !== -1
        ? cleanCell(row[columns.recurrenceInterval])
        : null;
      const recurrenceColumnsPresent = type === 'recurring' && [
        columns.recurrenceDate,
        columns.recurrenceFrequency,
        columns.recurrenceInterval,
      ].some(index => index !== -1);
      return {
        rowNumber,
        companyName: cleanCell(row[columns.companyName]),
        contactName: directContactName || [firstName, lastName].filter(Boolean).join(' ') || null,
        contactEmail: columns.contactEmail === -1 ? null : cleanCell(row[columns.contactEmail]),
        contactPhone: columns.contactPhone === -1 ? null : cleanCell(row[columns.contactPhone]),
        alternatePhone: columns.alternatePhone === -1 ? null : cleanCell(row[columns.alternatePhone]),
        productName: columns.productName === -1 ? null : cleanCell(row[columns.productName]),
        ownerName: columns.ownerName === -1 ? null : cleanCell(row[columns.ownerName]),
        ...(recurrenceColumnsPresent ? {
          recurrenceDate,
          recurrenceFrequency: normalizeRecurrenceFrequency(recurrenceFrequencyValue),
          recurrenceInterval: recurrenceIntervalValue == null ? null : Number(recurrenceIntervalValue),
        } : {}),
        ...(type === 'nonRecurring' && columns.stageName !== -1 ? {
          stageName: columns.stageName === -1 ? null : cleanCell(row[columns.stageName]),
        } : {}),
        customFields,
      };
    });
  }

  throw new Error('Could not find a Company Name column in any worksheet.');
}

export async function downloadLeadImportTemplate(type) {
  if (!columnDefinitions[type]) throw new Error('Choose a supported lead import type.');
  const importType = type === 'recurring' ? 'recurring' : 'non-recurring';
  const XLSX = await import('@e965/xlsx');
  const workbook = XLSX.utils.book_new();
  const headers = type === 'recurring' ? recurringLeadImportTemplateHeaders : nonRecurringLeadImportTemplateHeaders;
  const dataSheet = XLSX.utils.aoa_to_sheet([headers]);
  dataSheet['!cols'] = headers.map(header => ({ wch: Math.max(header.length + 4, 18) }));
  dataSheet['!autofilter'] = { ref: `A1:${XLSX.utils.encode_col(headers.length - 1)}1` };
  XLSX.utils.book_append_sheet(workbook, dataSheet, 'Lead Import');

  const instructions = [
    ['CRM Lead Import Template'],
    ['Import type', type === 'recurring' ? 'Recurring leads' : 'Non-recurring leads'],
    ['Required field', 'Company Name'],
    ['Standard columns', 'Use the headers in the Lead Import worksheet; header capitalization does not matter.'],
    ['Extra information', 'Add optional columns to the right. Values in these columns are saved as custom lead fields.'],
    ['Unavailable values', 'Leave cells blank or enter “Not available”.'],
    ...(type === 'recurring' ? [
      ['Recurring defaults', 'Blank recurrence cells use the values selected above the workbook import dialog.'],
      ['Recurring Start Date', 'Enter a valid date such as 2026-12-15.'],
      ['Recurring Frequency', 'Use Monthly, Weekly, Custom (every number of days), Monthly Dates, or Yearly.'],
      ['Recurring Interval', 'Enter a positive number, such as 1 or 3. This is the repeat every value.'],
    ] : [
      ['Stage', 'Enter a stage name from the Sales pipeline. Blank Stage defaults to New Lead. Unknown stage names are rejected.'],
    ]),
    ['Recurring owner', 'Blank assignees default to Apruv. Use the active CRM account full name or a unique first name; unmatched or ambiguous names are rejected.'],
    ['Non-recurring owner', 'Provide Assigned To, Owner Name, Person Name, or Sales Rep for every row. Use the active CRM account full name or a unique first name.'],
  ];
  const instructionsSheet = XLSX.utils.aoa_to_sheet(instructions);
  instructionsSheet['!cols'] = [{ wch: 22 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Instructions');
  XLSX.writeFile(workbook, `crm-${importType}-lead-import-template.xlsx`);
}
