import { describe, it, expect } from 'vitest';
import { parseToUtcDate } from '../../src/shared/utils/date.js';

describe('parseToUtcDate', () => {
  it('parses ISO 8601 UTC format correctly', () => {
    const input = '2026-08-10T08:15:00Z';
    const date = parseToUtcDate(input);
    expect(date).toBeInstanceOf(Date);
    expect(date?.toISOString()).toBe('2026-08-10T08:15:00.000Z');
  });

  it('parses ISO 8601 with timezone offset (+08:00) correctly to UTC', () => {
    const input = '2026-08-11T14:02:33+08:00';
    const date = parseToUtcDate(input);
    expect(date).toBeInstanceOf(Date);
    // 14:02:33 +08:00 is 06:02:33 UTC
    expect(date?.toISOString()).toBe('2026-08-11T06:02:33.000Z');
  });

  it('parses SQL timestamp format ("YYYY-MM-DD HH:mm:ss") correctly to UTC', () => {
    const input = '2026-08-10 08:20:00';
    const date = parseToUtcDate(input);
    expect(date).toBeInstanceOf(Date);
    expect(date?.toISOString()).toBe('2026-08-10T08:20:00.000Z');
  });

  it('parses Unix epoch timestamp in seconds (integer 1786435200) correctly', () => {
    const input = 1786435200;
    const date = parseToUtcDate(input);
    expect(date).toBeInstanceOf(Date);
    expect(date?.getTime()).toBe(1786435200 * 1000);
  });

  it('parses slash date format ("11/08/2026" as DD/MM/YYYY) correctly', () => {
    const input = '11/08/2026';
    const date = parseToUtcDate(input);
    expect(date).toBeInstanceOf(Date);
    expect(date?.toISOString()).toBe('2026-08-11T00:00:00.000Z');
  });

  it('returns null safely for null, undefined, or empty values', () => {
    expect(parseToUtcDate(null)).toBeNull();
    expect(parseToUtcDate(undefined)).toBeNull();
    expect(parseToUtcDate('')).toBeNull();
    expect(parseToUtcDate('   ')).toBeNull();
  });

  it('returns null for unparseable garbage strings', () => {
    expect(parseToUtcDate('not-a-date')).toBeNull();
  });
});
