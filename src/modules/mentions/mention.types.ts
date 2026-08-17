export interface RawMentionInput {
  external_id?: unknown;
  source?: unknown;
  title?: unknown;
  content?: unknown;
  url?: unknown;
  author?: unknown;
  published_at?: unknown;
  engagement?: unknown;
}

export interface NormalizedMention {
  external_id: string;
  source: string;
  title: string | null;
  content: string;
  raw_content: string | null;
  url: string;
  author: string | null;
  published_at: Date | null;
  engagement: number;
}

export interface MentionEntity {
  id: string; // BIGINT serialized as string for precision safety in JSON
  external_id: string;
  source: string;
  title: string | null;
  content: string;
  raw_content: string | null;
  url: string;
  author: string | null;
  published_at: Date | null;
  engagement: number;
  created_at: Date;
  updated_at: Date;
}

export interface MentionFilterOptions {
  q?: string;
  source?: string;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
  };
}

export interface SourceStatItem {
  source: string;
  count: number;
}

export interface DayStatItem {
  day: string; // YYYY-MM-DD
  count: number;
}

export interface DayStatsResult {
  data: DayStatItem[];
  meta: {
    null_published_at_count: number;
  };
}

export interface BulkIngestResult {
  total_received: number;
  inserted: number;
  updated: number;
  failed: number;
}
