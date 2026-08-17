import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function setupTestDatabase(): Promise<void> {
  await runMigrations();
}

export async function clearDatabase(): Promise<void> {
  await db.query('TRUNCATE TABLE mentions RESTART IDENTITY CASCADE;');
}

export function loadSeedData(): unknown[] {
  const seedPath = path.resolve(__dirname, '../../data/seed_mentions.json');
  const content = fs.readFileSync(seedPath, 'utf-8');
  return JSON.parse(content);
}
