import { describe, it, expect } from 'vitest';
import {
  normalizeSource,
  normalizeEngagement,
  normalizeTitle,
  normalizeAuthor,
  normalizeMention,
} from '../../src/modules/mentions/mention.normalizer.js';
import { ValidationError } from '../../src/shared/errors/app-error.js';
import { RawMentionInput } from '../../src/modules/mentions/mention.types.js';

describe('Mention Normalizer', () => {
  describe('normalizeSource', () => {
    it('normalizes known aliases to canonical casing', () => {
      expect(normalizeSource('thestar')).toBe('The Star');
      expect(normalizeSource('The Star')).toBe('The Star');
      expect(normalizeSource('twitter')).toBe('Twitter');
      expect(normalizeSource('TWITTER')).toBe('Twitter');
      expect(normalizeSource('malaysiakini ')).toBe('Malaysiakini');
      expect(normalizeSource('nst')).toBe('New Straits Times');
      expect(normalizeSource('New Straits Times')).toBe('New Straits Times');
      expect(normalizeSource('facebook')).toBe('Facebook');
      expect(normalizeSource('instagram')).toBe('Instagram');
    });

    it('capitalizes words for unknown sources', () => {
      expect(normalizeSource('bloomberg news')).toBe('Bloomberg News');
    });

    it('throws ValidationError on empty or non-string source', () => {
      expect(() => normalizeSource('')).toThrow(ValidationError);
      expect(() => normalizeSource(null)).toThrow(ValidationError);
    });
  });

  describe('normalizeEngagement', () => {
    it('handles numeric inputs', () => {
      expect(normalizeEngagement(412)).toBe(412);
      expect(normalizeEngagement(0)).toBe(0);
      expect(normalizeEngagement(-5)).toBe(0);
    });

    it('handles comma-separated strings', () => {
      expect(normalizeEngagement('1,204')).toBe(1204);
      expect(normalizeEngagement('3,402')).toBe(3402);
      expect(normalizeEngagement('100,000,000')).toBe(100000000);
    });

    it('handles null / undefined / empty string safely', () => {
      expect(normalizeEngagement(null)).toBe(0);
      expect(normalizeEngagement(undefined)).toBe(0);
      expect(normalizeEngagement('')).toBe(0);
    });
  });

  describe('normalizeTitle and normalizeAuthor', () => {
    it('converts empty string or whitespace to null', () => {
      expect(normalizeTitle('')).toBeNull();
      expect(normalizeTitle('   ')).toBeNull();
      expect(normalizeTitle(null)).toBeNull();
      expect(normalizeAuthor('')).toBeNull();
      expect(normalizeAuthor(null)).toBeNull();
    });

    it('preserves valid strings and trims them', () => {
      expect(normalizeTitle('  Valid Title  ')).toBe('Valid Title');
      expect(normalizeAuthor(' @klcommuter ')).toBe('@klcommuter');
    });
  });

  describe('normalizeMention', () => {
    it('normalizes full seed item correctly', () => {
      const raw: RawMentionInput = {
        external_id: 'str-99120',
        source: 'thestar',
        title: 'Ringgit strengthens against US dollar in early trade',
        content:
          '<p>The ringgit opened higher against the greenback on Monday, buoyed by&nbsp;improved sentiment.</p>',
        url: 'https://www.thestar.com.my/business/2026/08/10/ringgit-strengthens',
        author: 'Aisyah Rahman',
        published_at: '2026-08-10T08:15:00Z',
        engagement: '1,204',
      };

      const result = normalizeMention(raw);
      expect(result.external_id).toBe('str-99120');
      expect(result.source).toBe('The Star');
      expect(result.content).toBe(
        'The ringgit opened higher against the greenback on Monday, buoyed by improved sentiment.',
      );
      expect(result.raw_content).toBe(raw.content);
      expect(result.engagement).toBe(1204);
      expect(result.published_at?.toISOString()).toBe('2026-08-10T08:15:00.000Z');
      expect(result.author).toBe('Aisyah Rahman');
    });

    it('throws on missing required fields', () => {
      expect(() => normalizeMention({} as unknown as RawMentionInput)).toThrow(ValidationError);
      expect(() =>
        normalizeMention({ external_id: '123' } as unknown as RawMentionInput),
      ).toThrow(ValidationError);
    });
  });
});
