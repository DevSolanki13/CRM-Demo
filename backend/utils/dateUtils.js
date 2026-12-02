export const getLocalDateString = (date = new Date()) => {
  const value = date instanceof Date ? date : new Date(date);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getLocalDateStringAfterDays = (days) => {
  const value = new Date();
  value.setDate(value.getDate() + days);
  return getLocalDateString(value);
};

export const followUpOffsetDays = value => value == null ? 1 : Number(value);

export function localDateInTimeZone(value = new Date(), timeZone = 'UTC') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timeZone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(value);
    const part = type => parts.find(item => item.type === type)?.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch {
    return getLocalDateString(value);
  }
}
