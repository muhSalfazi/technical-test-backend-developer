/**
 * Robust date parser supporting multiple incoming formats:
 * - ISO-8601 UTC: "2026-08-10T08:15:00Z"
 * - ISO-8601 with Offset: "2026-08-11T14:02:33+08:00"
 * - SQL Timestamp: "2026-08-10 08:20:00"
 * - Unix Epoch (seconds/ms): 1786435200
 * - Slash/Hyphen Date: "11/08/2026" (DD/MM/YYYY)
 * - Null / Undefined / Empty String -> null
 */

export function parseToUtcDate(input: unknown): Date | null {
  if (input === null || input === undefined || input === '') {
    return null;
  }

  // 1. If already a Date object
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? null : input;
  }

  // 2. If Unix epoch number (e.g. 1786435200)
  if (typeof input === 'number') {
    if (isNaN(input) || input <= 0) return null;
    // If seconds (< 1e11), multiply by 1000 to get milliseconds
    const ms = input < 1e11 ? input * 1000 : input;
    const date = new Date(ms);
    return isNaN(date.getTime()) ? null : date;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    // 2b. Numeric string epoch
    if (/^\d{9,13}$/.test(trimmed)) {
      const num = parseInt(trimmed, 10);
      const ms = num < 1e11 ? num * 1000 : num;
      const date = new Date(ms);
      return isNaN(date.getTime()) ? null : date;
    }

    // 3. Slash date format: DD/MM/YYYY or DD-MM-YYYY (e.g. "11/08/2026")
    const slashMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (slashMatch && slashMatch[1] && slashMatch[2] && slashMatch[3]) {
      const day = parseInt(slashMatch[1], 10);
      const month = parseInt(slashMatch[2], 10);
      const year = parseInt(slashMatch[3], 10);

      // Validate month and day bounds
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const utcDate = new Date(Date.UTC(year, month - 1, day));
        if (!isNaN(utcDate.getTime())) {
          return utcDate;
        }
      }
    }

    // 4. SQL Datetime format: "YYYY-MM-DD HH:mm:ss" -> convert space to 'T' and append 'Z' if no offset
    const sqlMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})$/);
    if (sqlMatch && sqlMatch[1] && sqlMatch[2]) {
      const date = new Date(`${sqlMatch[1]}T${sqlMatch[2]}Z`);
      if (!isNaN(date.getTime())) {
        return date;
      }
    }

    // 5. Standard ISO-8601 (handles "2026-08-10T08:15:00Z" and "2026-08-11T14:02:33+08:00")
    const date = new Date(trimmed);
    if (!isNaN(date.getTime())) {
      return date;
    }
  }

  return null;
}
