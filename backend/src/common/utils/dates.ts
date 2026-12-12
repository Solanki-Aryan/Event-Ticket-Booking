const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Parses ISO date-times or YYYY-MM-DD. For date-only end bounds, returns the end of that UTC day. */
export function parseDateInput(value: string, endOfDay = false): Date | null {
  if (DATE_ONLY.test(value)) {
    const date = new Date(`${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}Z`);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
