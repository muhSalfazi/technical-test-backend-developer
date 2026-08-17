import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { buildApp } from '../../src/app.js';
import { db } from '../../src/db/client.js';
import { setupTestDatabase, clearDatabase, loadSeedData } from '../helpers/db-helper.js';
import { SourceStatItem, DayStatItem } from '../../src/modules/mentions/mention.types.js';

describe('GET /mentions/stats', () => {
  const app = buildApp();

  beforeAll(async () => {
    await setupTestDatabase();
    await app.ready();
  });

  beforeEach(async () => {
    await clearDatabase();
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

  it('aggregates mentions grouped by source (group_by=source)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions/stats?group_by=source',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('success');
    expect(Array.isArray(body.data)).toBe(true);

    const sourceData = body.data as SourceStatItem[];

    // Verify source counts match the seed data
    const theStarStat = sourceData.find((s) => s.source === 'The Star');
    expect(theStarStat).toBeDefined();
    expect(theStarStat?.count).toBe(4);

    const nstStat = sourceData.find((s) => s.source === 'New Straits Times');
    expect(nstStat).toBeDefined();
    expect(nstStat?.count).toBe(3);

    const mknStat = sourceData.find((s) => s.source === 'Malaysiakini');
    expect(mknStat).toBeDefined();
    expect(mknStat?.count).toBe(3);
  });

  it('aggregates mentions grouped by publication day (group_by=day)', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions/stats?group_by=day',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('success');
    expect(Array.isArray(body.data)).toBe(true);

    // Check meta for items with null published_at
    expect(body.meta).toBeDefined();
    expect(body.meta.null_published_at_count).toBe(1);

    const dayData = body.data as DayStatItem[];

    // Check day format YYYY-MM-DD
    for (const item of dayData) {
      expect(item.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(typeof item.count).toBe('number');
      expect(item.count).toBeGreaterThan(0);
    }
  });

  it('rejects missing group_by query parameter with 400 Bad Request', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions/stats',
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('error');
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unsupported group_by value with 400 Bad Request', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/mentions/stats?group_by=author',
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('error');
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
