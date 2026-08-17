import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import { buildApp } from '../../src/app.js';
import { db } from '../../src/db/client.js';
import { setupTestDatabase, clearDatabase, loadSeedData } from '../helpers/db-helper.js';

describe('POST /internal/mentions/bulk', () => {
  const app = buildApp();

  beforeAll(async () => {
    await setupTestDatabase();
    await app.ready();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  afterAll(async () => {
    await app.close();
    await db.close();
  });

  it('successfully ingests all records from seed_mentions.json', async () => {
    const seedData = loadSeedData();

    const response = await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: seedData,
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('success');
    expect(body.data.total_received).toBe(15);
    // 14 unique (source, external_id) pairs because record 0 & 1 share (The Star, str-99120)
    expect(body.data.inserted).toBe(14);
    expect(body.data.failed).toBe(0);

    // Verify row count in database
    const countRes = await db.query('SELECT COUNT(*)::int AS count FROM mentions');
    expect(countRes.rows[0].count).toBe(14);
  });

  it('is strictly idempotent: posting seed_mentions.json twice results in 0 duplicate rows', async () => {
    const seedData = loadSeedData();

    // First ingestion
    const firstRes = await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: seedData,
    });
    expect(firstRes.statusCode).toBe(201);

    // Second ingestion with identical payload
    const secondRes = await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: seedData,
    });
    expect(secondRes.statusCode).toBe(201);
    const secondBody = JSON.parse(secondRes.body);
    expect(secondBody.data.inserted).toBe(0);
    expect(secondBody.data.updated).toBe(14);

    // Row count must remain 14
    const countRes = await db.query('SELECT COUNT(*)::int AS count FROM mentions');
    expect(countRes.rows[0].count).toBe(14);
  });

  it('rejects non-array payloads with 400 Bad Request', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: { external_id: 'test' },
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('error');
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects items missing required fields with 400 Bad Request', async () => {
    const invalidBatch = [
      {
        source: 'The Star',
        content: 'Missing external_id and url',
      },
    ];

    const response = await app.inject({
      method: 'POST',
      url: '/internal/mentions/bulk',
      payload: invalidBatch,
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('error');
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
