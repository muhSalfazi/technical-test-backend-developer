import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { mentionService } from '../modules/mentions/mention.service.js';
import { runMigrations } from './migrate.js';
import { db } from './client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function seed(): Promise<void> {
  console.log('[Seed] Starting database seed process...');
  await runMigrations();

  const seedPath = path.resolve(__dirname, '../../data/seed_mentions.json');

  if (!fs.existsSync(seedPath)) {
    console.error(`[Seed] Error: seed file not found at ${seedPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(seedPath, 'utf-8');
  const items = JSON.parse(raw);

  console.log(`[Seed] Ingesting ${items.length} records from data/seed_mentions.json...`);
  const result = await mentionService.ingestBulk(items);

  console.log('[Seed] Completed successfully:');
  console.log(`  Total received: ${result.total_received}`);
  console.log(`  Inserted:       ${result.inserted}`);
  console.log(`  Updated:        ${result.updated}`);
  console.log(`  Failed:         ${result.failed}`);

  await db.close();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
