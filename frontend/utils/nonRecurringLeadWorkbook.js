import { parseLeadWorkbook } from './leadWorkbook.js';

export async function parseNonRecurringLeadWorkbook(file) {
  return parseLeadWorkbook(file, 'nonRecurring');
}
