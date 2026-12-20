import { sqliteTable, text, integer, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const companies = sqliteTable('companies', {
 id: text('id').primaryKey(), ownerId: text('owner_id').notNull(), name: text('name').notNull(), taxId: text('tax_id').notNull(),
 state: text('state').notNull(), version: integer('version').notNull().default(0), createdAt: text('created_at').notNull(),
}, (t) => [uniqueIndex('owner_tax_unique').on(t.ownerId,t.taxId)]);
