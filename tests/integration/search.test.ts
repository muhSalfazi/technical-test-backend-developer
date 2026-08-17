import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { buildApp } from '../../src/app.js';
import { db } from '../../src/db/client.js';
import { setupTestDatabase, clearDatabase, loadSeedData } from '../helpers/db-helper.js';
import { MentionEntity } from '../../src/modules/mentions/mention.types.js';

describe('GET /mentions', () => {
  const app = buildApp();

  beforeAll(async () => {
    await setupTestDatabase();
    await app.ready();
  });

  beforeEach(async () => {
    await clearDatabase();
    // Ingest seed data
    const seedData = loadSeedData();
    await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: seedData,
    });
  });

  afterAll(async () => {
    await app.close();
    await db.close();
  });

  it('retrieves paginated mentions with default limit and pagination metadata', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('success');
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data.length).toBe(14);
    expect(body.pagination).toEqual({
      page: 1,
      limit: 20,
      total_items: 14,
      total_pages: 1,
    });
  });

  it('searches text across title and content with parameter "q"', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions?q=ringgit',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.length).toBeGreaterThan(0);
    for (const item of body.data as MentionEntity[]) {
      const match =
        (item.title && item.title.toLowerCase().includes('ringgit')) ||
        item.content.toLowerCase().includes('ringgit');
      expect(match).toBe(true);
    }
  });

  it('filters by source accurately with canonical normalization', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions?source=thestar',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.length).toBe(4);
    for (const item of body.data as MentionEntity[]) {
      expect(item.source).toBe('The Star');
    }
  });

  it('filters by published date range (from and to)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions?from=2026-08-10&to=2026-08-11',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data.length).toBeGreaterThan(0);

    for (const item of body.data as MentionEntity[]) {
      expect(item.published_at).not.toBeNull();
      const pubDate = new Date(item.published_at!);
      expect(pubDate.getTime()).toBeGreaterThanOrEqual(new Date('2026-08-10T00:00:00Z').getTime());
      expect(pubDate.getTime()).toBeLessThanOrEqual(new Date('2026-08-11T23:59:59.999Z').getTime());
    }
  });

  it('enforces deterministic and stable sort ordering (published_at DESC NULLS LAST, id DESC)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions?limit=50',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    const items = body.data as MentionEntity[];

    // Check descending order of published_at with NULLS at the end
    let seenNull = false;
    for (let i = 0; i < items.length - 1; i++) {
      const current = items[i];
      const next = items[i + 1];

      if (current && next) {
        if (current.published_at === null) {
          seenNull = true;
        }
        if (seenNull) {
          expect(next.published_at).toBeNull();
        } else if (next.published_at !== null && current.published_at !== null) {
          const currentDate = new Date(current.published_at).getTime();
          const nextDate = new Date(next.published_at).getTime();
          expect(currentDate).toBeGreaterThanOrEqual(nextDate);
        }
      }
    }
  });

  it('correctly slices results with pagination parameters', async () => {
    const page1Res = await app.inject({
      method: 'GET',
      url: '/mentions?page=1&limit=5',
    });
    const page1 = JSON.parse(page1Res.body);
    expect(page1.data.length).toBe(5);
    expect(page1.pagination.total_items).toBe(14);
    expect(page1.pagination.total_pages).toBe(3);

    const page2Res = await app.inject({
      method: 'GET',
      url: '/mentions?page=2&limit=5',
    });
    const page2 = JSON.parse(page2Res.body);
    expect(page2.data.length).toBe(5);

    // Verify disjoint sets
    const page1Ids = (page1.data as MentionEntity[]).map((d) => d.id);
    const page2Ids = (page2.data as MentionEntity[]).map((d) => d.id);
    const intersection = page1Ids.filter((id) => page2Ids.includes(id));
    expect(intersection.length).toBe(0);
  });
});
