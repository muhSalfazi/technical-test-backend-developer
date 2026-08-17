import { db } from '../../db/client.js';
import {
  NormalizedMention,
  MentionEntity,
  MentionFilterOptions,
  PaginatedResult,
  SourceStatItem,
  DayStatItem,
  DayStatsResult,
} from './mention.types.js';

export class MentionRepository {
  /**
   * Bulk upserts mentions into PostgreSQL using ON CONFLICT.
   * Leverages PostgreSQL's `(xmax = 0)` to deterministically distinguish inserts from updates.
   */
  async bulkUpsertMentions(
    mentions: NormalizedMention[],
  ): Promise<{ inserted: number; updated: number }> {
    if (mentions.length === 0) {
      return { inserted: 0, updated: 0 };
    }

    return db.transaction(async (client) => {
      let inserted = 0;
      let updated = 0;

      // Construct parameterized multi-row INSERT statement
      const valuePlaceholders: string[] = [];
      const values: unknown[] = [];
      let paramIdx = 1;

      for (const m of mentions) {
        valuePlaceholders.push(
          `($${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++})`,
        );
        values.push(
          m.external_id,
          m.source,
          m.title,
          m.content,
          m.raw_content,
          m.url,
          m.author,
          m.published_at,
          m.engagement,
        );
      }

      const sql = `
        INSERT INTO mentions (
          external_id, source, title, content, raw_content, url, author, published_at, engagement
        )
        VALUES ${valuePlaceholders.join(', ')}
        ON CONFLICT (source, external_id) DO UPDATE SET
          title = EXCLUDED.title,
          content = EXCLUDED.content,
          raw_content = EXCLUDED.raw_content,
          url = EXCLUDED.url,
          author = EXCLUDED.author,
          published_at = EXCLUDED.published_at,
          engagement = EXCLUDED.engagement,
          updated_at = NOW()
        RETURNING (xmax = 0) AS is_inserted;
      `;

      const result = await client.query<{ is_inserted: boolean }>(sql, values);

      for (const row of result.rows) {
        if (row.is_inserted) {
          inserted++;
        } else {
          updated++;
        }
      }

      return { inserted, updated };
    });
  }

  /**
   * Finds mentions matching multi-criteria filter with stable sorting and offset pagination.
   */
  async findMentions(filters: MentionFilterOptions): Promise<PaginatedResult<MentionEntity>> {
    const whereConditions: string[] = [];
    const values: unknown[] = [];
    let paramIdx = 1;

    // 1. Text Search across title and content
    if (filters.q && filters.q.trim()) {
      const searchTerm = `%${filters.q.trim()}%`;
      whereConditions.push(`(title ILIKE $${paramIdx} OR content ILIKE $${paramIdx})`);
      values.push(searchTerm);
      paramIdx++;
    }

    // 2. Source filter
    if (filters.source && filters.source.trim()) {
      whereConditions.push(`source = $${paramIdx}`);
      values.push(filters.source.trim());
      paramIdx++;
    }

    // 3. Published Date Lower Bound (Inclusive)
    if (filters.from) {
      whereConditions.push(`published_at >= $${paramIdx}`);
      values.push(filters.from);
      paramIdx++;
    }

    // 4. Published Date Upper Bound (Inclusive)
    if (filters.to) {
      whereConditions.push(`published_at <= $${paramIdx}`);
      values.push(filters.to);
      paramIdx++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Query 1: Total Count
    const countSql = `SELECT COUNT(*)::int AS total FROM mentions ${whereClause};`;
    const countResult = await db.query(countSql, values);
    const totalItems = countResult.rows[0]?.total || 0;

    // Query 2: Paginated Items with Stable Ordering (published_at DESC NULLS LAST, id DESC)
    const offset = (filters.page - 1) * filters.limit;
    const itemsValues = [...values, filters.limit, offset];
    const limitIdx = paramIdx++;
    const offsetIdx = paramIdx++;

    const selectSql = `
      SELECT 
        id, external_id, source, title, content, raw_content, url, author, published_at, engagement, created_at, updated_at
      FROM mentions
      ${whereClause}
      ORDER BY published_at DESC NULLS LAST, id DESC
      LIMIT $${limitIdx} OFFSET $${offsetIdx};
    `;

    const itemsResult = await db.query(selectSql, itemsValues);
    const data: MentionEntity[] = itemsResult.rows.map((row) => ({
      id: String(row.id),
      external_id: row.external_id,
      source: row.source,
      title: row.title,
      content: row.content,
      raw_content: row.raw_content,
      url: row.url,
      author: row.author,
      published_at: row.published_at ? new Date(row.published_at) : null,
      engagement: Number(row.engagement),
      created_at: new Date(row.created_at),
      updated_at: new Date(row.updated_at),
    }));

    return {
      data,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total_items: totalItems,
        total_pages: Math.ceil(totalItems / filters.limit) || 1,
      },
    };
  }

  /**
   * Aggregates mention counts grouped by source.
   */
  async getStatsBySource(): Promise<SourceStatItem[]> {
    const sql = `
      SELECT source, COUNT(*)::int AS count
      FROM mentions
      GROUP BY source
      ORDER BY count DESC, source ASC;
    `;
    const result = await db.query(sql);
    return result.rows.map((r) => ({
      source: r.source,
      count: Number(r.count),
    }));
  }

  /**
   * Aggregates mention counts grouped by publication day (UTC).
   */
  async getStatsByDay(): Promise<DayStatsResult> {
    const dayStatsSql = `
      SELECT 
        TO_CHAR(published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day,
        COUNT(*)::int AS count
      FROM mentions
      WHERE published_at IS NOT NULL
      GROUP BY day
      ORDER BY day ASC;
    `;

    const nullCountSql = `
      SELECT COUNT(*)::int AS null_count
      FROM mentions
      WHERE published_at IS NULL;
    `;

    const [dayResult, nullResult] = await Promise.all([
      db.query(dayStatsSql),
      db.query(nullCountSql),
    ]);

    const data: DayStatItem[] = dayResult.rows.map((r) => ({
      day: r.day,
      count: Number(r.count),
    }));

    const nullCount = Number(nullResult.rows[0]?.null_count || 0);

    return {
      data,
      meta: {
        null_published_at_count: nullCount,
      },
    };
  }
}

export const mentionRepository = new MentionRepository();
