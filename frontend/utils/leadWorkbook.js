const MAX_WORKBOOK_SIZE = 10 * 1024 * 1024;
const MAX_CUSTOM_FIELDS = 50;
const MAX_CUSTOM_FIELD_NAME_LENGTH = 100;
const MAX_CUSTOM_FIELD_VALUE_LENGTH = 2000;
const ignoredColumns = new Set(['index', 'row', 'rownumber', 'serialno', 'serialnumber', 'sno']);

export const leadImportTemplateHeaders = [
  'Company Name',
  'Contact Name',
  'Email',
  'Phone',
  'Alternate Phone',
  'Product Name',
  'Assigned To',
];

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

const columnDefinitions = {
  recurring: {
    companyName: ['companyname', 'businessname', 'customername', 'name'],
    contactName: ['contactname', 'personname'],
    firstName: ['firstname'],
    lastName: ['lastname'],
    contactEmail: ['email', 'emailaddress', 'emailid', 'contactemail'],
    contactPhone: ['phone', 'telephone', 'phonenumber', 'contactphone'],
    alternatePhone: ['alternatephone', 'alternatephonenumber', 'mobilephone', 'mobile', 'cellphone', 'cell'],
    productName: ['productname', 'product'],
    ownerName: ['assignedto', 'ownername', 'personname', 'salesrep', 'salesperson', 'salespersonname', 'assignedowner'],
  },
  nonRecurring: {
    companyName: ['companyname', 'customername', 'businessname', 'name'],
    contactName: ['contactname', 'name'],
    firstName: ['firstname'],
    lastName: ['lastname'],
    contactEmail: ['email', 'emailid', 'emailaddress', 'contactemail'],
    contactPhone: ['phone', 'phonenumber', 'telephone', 'contactphone'],
    alternatePhone: ['alternatephone', 'alternatephonenumber', 'mobilephone', 'mobile', 'cellphone', 'cell'],
    productName: ['productname', 'product'],
    ownerName: ['assignedto', 'ownername', 'personname', 'salesrep'],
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
    const headers = rows[0];
    const columns = getColumns(headers, type);
    if (!columns) continue;

    const usedColumns = new Set(Object.values(columns).filter(index => index !== -1));
    const dataRows = rows.slice(1);
    while (dataRows.length && dataRows.at(-1).every(value => value == null || !String(value).trim())) {
      dataRows.pop();
    }

    return dataRows.map((row, index) => {
      const firstName = columns.firstName === -1 ? null : cleanCell(row[columns.firstName]);
      const lastName = columns.lastName === -1 ? null : cleanCell(row[columns.lastName]);
      const directContactName = columns.contactName === -1 ? null : cleanCell(row[columns.contactName]);
      const customFields = customFieldsForRow(headers, row, usedColumns, index + 2);
      return {
        companyName: cleanCell(row[columns.companyName]),
        contactName: directContactName || [firstName, lastName].filter(Boolean).join(' ') || null,
        contactEmail: columns.contactEmail === -1 ? null : cleanCell(row[columns.contactEmail]),
        contactPhone: columns.contactPhone === -1 ? null : cleanCell(row[columns.contactPhone]),
        alternatePhone: columns.alternatePhone === -1 ? null : cleanCell(row[columns.alternatePhone]),
        productName: columns.productName === -1 ? null : cleanCell(row[columns.productName]),
        ownerName: columns.ownerName === -1 ? null : cleanCell(row[columns.ownerName]),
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
  const dataSheet = XLSX.utils.aoa_to_sheet([leadImportTemplateHeaders]);
  dataSheet['!cols'] = leadImportTemplateHeaders.map(header => ({ wch: Math.max(header.length + 4, 18) }));
  dataSheet['!autofilter'] = { ref: `A1:${XLSX.utils.encode_col(leadImportTemplateHeaders.length - 1)}1` };
  XLSX.utils.book_append_sheet(workbook, dataSheet, 'Lead Import');

  const instructions = [
    ['CRM Lead Import Template'],
    ['Import type', type === 'recurring' ? 'Recurring leads' : 'Non-recurring leads'],
    ['Required field', 'Company Name'],
    ['Standard columns', 'Use the headers in the Lead Import worksheet; header capitalization does not matter.'],
    ['Extra information', 'Add optional columns to the right. Values in these columns are saved as custom lead fields.'],
    ['Unavailable values', 'Leave cells blank or enter “Not available”.'],
    ['Recurring owner', 'Blank assignees default to Apruv. Listed assignees must match an active CRM account.'],
    ['Non-recurring owner', 'Provide Assigned To, Owner Name, Person Name, or Sales Rep for every row. The name must match an active CRM account.'],
  ];
  const instructionsSheet = XLSX.utils.aoa_to_sheet(instructions);
  instructionsSheet['!cols'] = [{ wch: 22 }, { wch: 90 }];
  XLSX.utils.book_append_sheet(workbook, instructionsSheet, 'Instructions');
  XLSX.writeFile(workbook, `crm-${importType}-lead-import-template.xlsx`);
}
