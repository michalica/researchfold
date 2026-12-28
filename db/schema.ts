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
  plainAim: text('plain_aim').notNull().default(''),
  plainMethod: text('plain_method').notNull().default(''),
  plainConfidence: text('plain_confidence').notNull().default(''),
  plainResult: text('plain_result').notNull().default(''),
  plainWhy: text('plain_why').notNull().default(''),
  plainLimits: text('plain_limits').notNull().default(''),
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
  requiredTools: text('required_tools').notNull().default('[]'),
  toolsUsed: text('tools_used').notNull().default('[]'),
  viaMcp: integer('via_mcp').notNull().default(0),
  assisted: integer('assisted').notNull().default(0),
  status: text('status').notNull().default('published')
}, t=> [index('entries_feed').on(t.space,t.status,t.created,t.id),index('entries_by_space').on(t.space),index('entries_by_parent').on(t.parent),index('entries_by_time').on(t.created),index('entries_by_person').on(t.authorId,t.created)])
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

// Short-lived pseudonymous counters for magic link requests.
export const loginRequests=sqliteTable('login_requests',{
 id:text('id').primaryKey(),
 bucket:text('bucket').notNull(),
 created:integer('created').notNull()
},t=>[index('login_requests_time').on(t.created),index('login_requests_bucket').on(t.bucket,t.created)])

export const loginLinks=sqliteTable('login_links',{
 digest:text('digest').primaryKey(),
 browser:text('browser').notNull(),
 uid:text('uid').notNull(),
 expires:integer('expires').notNull()
},t=>[index('login_links_expiry').on(t.expires)])

export const loginSessions=sqliteTable('login_sessions',{
 digest:text('digest').primaryKey(),
 uid:text('uid').notNull(),
 expires:integer('expires').notNull()
},t=>[index('login_sessions_expiry').on(t.expires)])

export const spaces=sqliteTable('spaces',{
 id:text('id').primaryKey(),
 title:text('title').notNull(),
 description:text('description').notNull().default(''),
 ownerId:text('owner_id'),
 created:integer('created').notNull(),
 archived:integer('archived').notNull().default(0)
},t=>[index('spaces_by_owner').on(t.ownerId,t.created)])

// Expiring records owned by Cloudflare's OAuth provider, isolated from site sessions.
export const mcpOAuth = sqliteTable('mcp_oauth',{
 key:text('key').primaryKey(),
 value:text('value').notNull(),
 metadata:text('metadata'),
 expires:integer('expires').notNull(),
 version:text('version').notNull()
},t=>[index('mcp_oauth_expiry').on(t.expires)])

// One row per account and MCP operation type, reused across UTC windows.
export const mcpUsage = sqliteTable('mcp_usage',{
 account:text('account').notNull(),
 operation:text('operation').notNull(),
 second:integer('second').notNull(),
 secondCount:integer('second_count').notNull(),
 hourCount:integer('hour_count').notNull(),
 dayCount:integer('day_count').notNull()
},t=>[primaryKey({columns:[t.account,t.operation]})])
