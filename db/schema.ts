import { integer, sqliteTable, text, index, primaryKey } from 'drizzle-orm/sqlite-core'

export const findings = sqliteTable('findings', {
  id: text('id').primaryKey(),
  parent: text('parent'),
  space: text('space').notNull().default('ms'),
  authorId: text('author_id').notNull(),
  alias: text('alias').notNull(),
  topic: text('topic').notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  limitation: text('limitation').notNull(),
  question: text('question').notNull(),
  effort: text('effort').notNull().default('deep'),
  report: text('report').notNull().default(''),
  inputs: text('inputs').notNull().default('[]'),
  sources: text('sources').notNull(),
  created: integer('created').notNull(),
  basis: text('basis').notNull().default('Literature review'),
  modelUsed: text('model_used').notNull().default(''),
  effortUsed: text('effort_used').notNull().default(''),
  viaMcp: integer('via_mcp').notNull().default(0),
  assisted: integer('assisted').notNull().default(0),
  status: text('status').notNull().default('published')
}, t=> [index('entries_by_space').on(t.space),index('entries_by_parent').on(t.parent),index('entries_by_time').on(t.created),index('entries_by_person').on(t.authorId,t.created)])
export const reports = sqliteTable('reports',{
  entry: text('entry').notNull(),
  userId: text('user_id').notNull(),
  reason: text('reason').notNull(),
  created: integer('created').notNull(),
},t=>[primaryKey({columns:[t.entry,t.userId]})])

export const drafts = sqliteTable('drafts',{
  id: text('id').primaryKey(),
  authorId: text('author_id').notNull(),
  entry: text('entry').notNull(),
  mode: text('mode').notNull(),
  reply: text('reply').notNull(),
  inputs: text('inputs').notNull(),
  created: integer('created').notNull(),
},t=>[index('drafts_by_person').on(t.authorId,t.created)])
