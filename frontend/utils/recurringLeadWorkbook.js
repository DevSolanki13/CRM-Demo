import { parseLeadWorkbook } from './leadWorkbook.js';

export async function parseRecurringLeadWorkbook(file) {
  return parseLeadWorkbook(file, 'recurring');
}
