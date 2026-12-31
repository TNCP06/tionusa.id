import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`is_bot\` integer DEFAULT false;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`bot_name\` text;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`device\` text;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`source\` text;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`hits\` numeric DEFAULT 1;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` ADD \`visited_paths\` text;`)
  await db.run(sql`CREATE INDEX \`visitor_logs_is_bot_idx\` ON \`visitor_logs\` (\`is_bot\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`visitor_logs_is_bot_idx\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`is_bot\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`bot_name\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`device\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`source\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`hits\`;`)
  await db.run(sql`ALTER TABLE \`visitor_logs\` DROP COLUMN \`visited_paths\`;`)
}
