# Working on Researchfold

Use Node.js 24 and work from `staging`. Read [CONTRIBUTING.md](CONTRIBUTING.md) and check Git status before editing. Preserve existing work. For local setup and tests, see the [development guide](docs/development.md).

## Code map

- `app/relay.tsx` coordinates navigation and contributions. The graph lives in `app/graph.tsx`, `app/branch-tree.tsx` and `lib/graph.ts`.
- `lib/research.ts` builds prompts and parses replies. Keep website and MCP formats compatible.
- `lib/repository.ts` handles persistence and authorization. The website and dedicated MCP Worker share one D1 database per environment.
- `lib/mcp.ts` and `mcp/index.mjs` serve MCP tools. `lib/vault.ts` handles Markdown exports.

## Product and privacy

Keep browsing available without sign-in. Require sign-in for writes and OAuth for MCP tools. Enforce ownership and moderation on the server. Keep staging and production identities, secrets and databases separate.

Preserve citations, uncertainty, conflicting findings and links between questions and answers. Support optional follow-ups for quick and deep research. Keep the interface accessible on narrow screens. Use synthetic test data and never include private research, patient details or credentials in fixtures or logs.

## Verification and releases

Run `npm test` and `npm run stage:check` for application changes. For MCP changes also run `node tests/mcp-oauth.mjs --workerd`. Keep existing migrations intact. Report checks and any gaps.

Owner pushes to `staging` and `main` deploy to staging and production respectively. Get explicit release authorization before pushing either branch. Follow [operations](docs/operations.md) for deployment checks and recovery. Keep DNS, repository visibility and data changes separate.
