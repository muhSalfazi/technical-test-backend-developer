import { sanitizeHtml } from '../../shared/utils/sanitize.js';
import { parseToUtcDate } from '../../shared/utils/date.js';
import { RawMentionInput, NormalizedMention } from './mention.types.js';
import { ValidationError } from '../../shared/errors/app-error.js';

// Canonical brand/source names mapping table
const CANONICAL_SOURCES: Record<string, string> = {
  thestar: 'The Star',
  'the star': 'The Star',
  'new straits times': 'New Straits Times',
  nst: 'New Straits Times',
  twitter: 'Twitter',
  malaysiakini: 'Malaysiakini',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

/**
 * Normalizes a raw source string to its canonical publisher name.
 */
export function normalizeSource(rawSource: unknown): string {
  if (typeof rawSource !== 'string') {
    throw new ValidationError('Field "source" must be a non-empty string');
  }

  const trimmed = rawSource.trim();
  if (!trimmed) {
    throw new ValidationError('Field "source" cannot be empty');
  }

  const lookupKey = trimmed.toLowerCase();
  if (CANONICAL_SOURCES[lookupKey]) {
    return CANONICAL_SOURCES[lookupKey];
  }

  // Fallback: capitalize each word
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * Normalizes engagement count (handles integers, numbers, and comma-separated strings like "1,204").
 */
export function normalizeEngagement(rawEngagement: unknown): number {
  if (rawEngagement === null || rawEngagement === undefined || rawEngagement === '') {
    return 0;
  }

  if (typeof rawEngagement === 'number') {
    return isNaN(rawEngagement) || rawEngagement < 0 ? 0 : Math.floor(rawEngagement);
  }

  if (typeof rawEngagement === 'string') {
    const cleaned = rawEngagement.replace(/,/g, '').trim();
    const parsed = parseInt(cleaned, 10);
    return isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }

  return 0;
}

/**
 * Normalizes title string (empty string or whitespace-only is normalized to null).
 */
export function normalizeTitle(rawTitle: unknown): string | null {
  if (typeof rawTitle !== 'string') {
    return null;
  }

  const trimmed = rawTitle.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes author string (empty string is normalized to null).
 */
export function normalizeAuthor(rawAuthor: unknown): string | null {
  if (typeof rawAuthor !== 'string') {
    return null;
  }

  const trimmed = rawAuthor.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalizes a single raw mention object into a clean, typed domain entity.
 */
export function normalizeMention(input: RawMentionInput): NormalizedMention {
  if (!input || typeof input !== 'object') {
    throw new ValidationError('Mention input must be a valid JSON object');
  }

  // Validate required external_id
  if (typeof input.external_id !== 'string' && typeof input.external_id !== 'number') {
    throw new ValidationError('Field "external_id" is required and must be a string or number');
  }
  const external_id = String(input.external_id).trim();
  if (!external_id) {
    throw new ValidationError('Field "external_id" cannot be empty');
  }

  // Validate & normalize source
  const source = normalizeSource(input.source);

  // Validate required url
  if (typeof input.url !== 'string' || !input.url.trim()) {
    throw new ValidationError('Field "url" is required and must be a non-empty string');
  }
  const url = input.url.trim();

  // Validate & normalize content
  if (typeof input.content !== 'string') {
    throw new ValidationError('Field "content" is required and must be a string');
  }
  const rawContentStr = input.content;
  const cleanedContent = sanitizeHtml(rawContentStr);

  // If content became empty after sanitization, fallback to trimmed raw text without tags
  const content = cleanedContent || rawContentStr.trim();
  const raw_content = /<[^>]+>/g.test(rawContentStr) ? rawContentStr : null;

  // Normalize title, author, published_at, engagement
  const title = normalizeTitle(input.title);
  const author = normalizeAuthor(input.author);
  const published_at = parseToUtcDate(input.published_at);
  const engagement = normalizeEngagement(input.engagement);

  return {
    external_id,
    source,
    title,
    content,
    raw_content,
    url,
    author,
    published_at,
    engagement,
  };
}
