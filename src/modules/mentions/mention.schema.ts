import { z } from 'zod';
import { parseToUtcDate } from '../../shared/utils/date.js';

export const searchMentionsQuerySchema = z.object({
  q: z.string().trim().max(255).optional(),
  source: z.string().trim().max(100).optional(),
  from: z
    .string()
    .optional()
    .transform((val, ctx) => {
      if (!val) return undefined;
      const parsed = parseToUtcDate(val);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid 'from' date format: "${val}"`,
        });
        return z.NEVER;
      }
      return parsed;
    }),
  to: z
    .string()
    .optional()
    .transform((val, ctx) => {
      if (!val) return undefined;
      const parsed = parseToUtcDate(val);
      if (!parsed) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid 'to' date format: "${val}"`,
        });
        return z.NEVER;
      }
      // If only date string is provided (e.g. 2026-08-31), include the whole day by setting to end of day if time was 00:00:00
      if (/^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
        return new Date(
          Date.UTC(
            parsed.getUTCFullYear(),
            parsed.getUTCMonth(),
            parsed.getUTCDate(),
            23,
            59,
            59,
            999,
          ),
        );
      }
      return parsed;
    }),
  page: z.coerce.number().int().min(1, 'Page must be greater than or equal to 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit cannot exceed 100')
    .default(20),
});

export const statsQuerySchema = z.object({
  group_by: z.enum(['source', 'day'], {
    errorMap: () => ({
      message: "Query parameter 'group_by' is required and must be 'source' or 'day'",
    }),
  }),
});

export type SearchMentionsQuery = z.infer<typeof searchMentionsQuerySchema>;
export type StatsQuery = z.infer<typeof statsQuerySchema>;
