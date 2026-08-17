import { normalizeMention, normalizeSource } from './mention.normalizer.js';
import { MentionRepository, mentionRepository } from './mention.repository.js';
import {
  BulkIngestResult,
  MentionEntity,
  MentionFilterOptions,
  NormalizedMention,
  PaginatedResult,
  SourceStatItem,
  DayStatsResult,
  RawMentionInput,
} from './mention.types.js';
import { ValidationError } from '../../shared/errors/app-error.js';

export class MentionService {
  constructor(private readonly repo: MentionRepository = mentionRepository) {}

  /**
   * Bulk ingests mentions with validation, normalization, in-batch deduplication, and database idempotency.
   */
  async ingestBulk(rawMentions: unknown): Promise<BulkIngestResult> {
    if (!Array.isArray(rawMentions)) {
      throw new ValidationError('Payload must be a JSON array of mention objects');
    }

    if (rawMentions.length === 0) {
      return {
        total_received: 0,
        inserted: 0,
        updated: 0,
        failed: 0,
      };
    }

    // 1. Normalize each mention and deduplicate within the current batch payload
    // Note: PostgreSQL requires keys in a single ON CONFLICT statement to be distinct.
    const dedupMap = new Map<string, NormalizedMention>();

    for (let i = 0; i < rawMentions.length; i++) {
      const item = rawMentions[i] as RawMentionInput;
      try {
        const normalized = normalizeMention(item);
        const compositeKey = `${normalized.source}:::${normalized.external_id}`;
        // Preserve latest occurrence in the batch
        dedupMap.set(compositeKey, normalized);
      } catch (err) {
        if (err instanceof ValidationError) {
          throw new ValidationError(`Record at index ${i} is invalid: ${err.message}`, {
            index: i,
            item,
          });
        }
        throw err;
      }
    }

    const uniqueMentions = Array.from(dedupMap.values());

    // 2. Persist to PostgreSQL with atomic transaction & ON CONFLICT
    const { inserted, updated } = await this.repo.bulkUpsertMentions(uniqueMentions);

    return {
      total_received: rawMentions.length,
      inserted,
      updated,
      failed: 0,
    };
  }

  /**
   * Searches mentions with multi-parameter filtering, sorting, and pagination.
   */
  async searchMentions(options: {
    q?: string;
    source?: string;
    from?: Date;
    to?: Date;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<MentionEntity>> {
    const filters: MentionFilterOptions = {
      q: options.q,
      source: options.source ? normalizeSource(options.source) : undefined,
      from: options.from,
      to: options.to,
      page: Math.max(1, options.page),
      limit: Math.min(100, Math.max(1, options.limit)),
    };

    return this.repo.findMentions(filters);
  }

  /**
   * Generates aggregated statistics by source or by day.
   */
  async getStats(groupBy: 'source' | 'day'): Promise<{ data: SourceStatItem[] } | DayStatsResult> {
    if (groupBy === 'source') {
      const data = await this.repo.getStatsBySource();
      return { data };
    }

    if (groupBy === 'day') {
      return this.repo.getStatsByDay();
    }

    throw new ValidationError("Invalid 'group_by' parameter. Must be 'source' or 'day'");
  }
}

export const mentionService = new MentionService();
