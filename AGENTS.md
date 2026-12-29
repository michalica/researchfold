# Researchfold local Codex handoff

The site owner wants to continue developing this project locally. The starting point is the private ChatGPT Sites v16 snapshot dated 26 December 2026, upstream commit 8035cb6f52aa045b1fd58d3a08277417e2c9fcbf. The portable checkout has a fresh history. Tag site-v16 in the bundle preserves the original 176-file tree. The second commit adds this handoff, local setup and test scripts. Read README.md for deeper details.

## Start here

Use Node 24, npm, and Git. From this folder run npm ci, then npm run setup:local and npm run dev. For the optional two additional entries, use npm run setup:local -- ../published.json in place of setup:local. It can be repeated without replacing existing entries. Local migrations use only the emulated DB. Starter content seeds on the first snapshot. Never commit the separate data file, local DB, secrets, or auth tokens. Do not copy production user identities into local fixtures.
Open the loopback URL printed by Vite, normally http://localhost:5173. Use /scenarios for isolated examples. Standalone Cloudflare staging ignores all Sites identity headers. Keep MCP tools closed until OAuth is tested. Never expose simulated identity over a public network. Local data and sign-in do not sync with the hosted site.
Run npm test for TypeScript, repository, MCP and scenario tests, then npm run build. After a schema change, generate a migration with npm run db:generate and inspect it before applying locally. Keep existing migrations intact.

## Product decisions

- A collaborative research notebook across subjects, initially multiple sclerosis. Let someone without technical training copy one prompt, research with their own assistant and share a sourced result. No automatic AI jobs, points, or credits. Use clear, compact mobile-first UI.
- Quick and deep questions branch from any contribution. Allow multiple answers. A synthesis compares 2–12 contributions in the same chain. Preserve conflicting evidence and limitations. Distinguish shared papers from independent evidence. Task estimates are S/M/L/XL. AI model and effort are optional.
- No per-article custom widgets. The six thumbnails are topic crops from public/topics.webp. Network and tree views use recorded parents for ancestry. Shared sources and synthesis inputs do not change origins.
- Keep sign-in required for writes and all MCP tool calls. Do not restore the public alias field, mandatory review checkbox or report-a-concern button. Retain author withdrawal and moderator removal. Use only public sources. No patient information, personal medical advice or fabricated references.
- Contributors should open a PR against staging. Only michalica may merge or deploy. Owner pushes to staging deploy staging and owner pushes to main deploy production. Never push either branch without release authorization. Keep DNS, visibility and data changes separate.

## Code map and next work

- app/relay.tsx orchestrates the site. app/editor.tsx, notebook.tsx, questions.tsx and spaces.tsx manage contributions. app/graph.tsx, branch-tree.tsx and lib/graph.ts render research relationships.
- lib/research.ts handles prompts and parsing. lib/repository.ts controls persistence and permissions. lib/mcp.ts exposes six tools. lib/vault.ts creates Obsidian exports. app/scenarios contains interactive fixtures.
- /legal is a private draft. Confirm operator identity, contact, retention and hosting safeguards. The CC BY 4.0 proposal is unapproved. AGPL-3.0-only covers the software separately from contributed research.
- Before launch verify sign-in with real accounts, anonymous read-only behavior, external MCP clients, backups and recovery, abuse controls and the accuracy of the starter notes. researchfold.com is the intended domain. Do not assume it is configured.
- The original ChatGPT conversation is not part of this package. This handoff records the decisions that matter to maintainers.

Staging MCP uses a dedicated Worker in mcp/index.mjs and D1 migration 0009. Keep website consent and connections behind Access. Never forward a browser identity header to the tool server. Verify with tests/mcp-oauth.mjs in Node and with --workerd. Publishing the MCP hostname requires separate approval. Keep production unchanged.
