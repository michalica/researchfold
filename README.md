# Researchfold

A collaborative public notebook. The initial collection covers multiple sclerosis. Each space groups questions, findings and their follow-ups. Signed-in contributors can use a prepared research prompt, paste a response, check the references, and share their own contribution. An opening question can stand on its own.

## How it works

- React, TypeScript and Vinext serve the initial page in `app/page.tsx`. Interactive navigation, search, sharing, and saved posts live in `app/relay.tsx`.
- Open questions accept multiple answers. A question can branch from any published entry. An answer or synthesis may also propose a quick or deep follow-up directly. Synthesis links 2–12 distinct published contributions from one chain. Shared fields provide the same report, limitations and numbered references for every topic.
- Quick prompts request an independent source check. Short prompts can prefill a chat via an encoded link. Long investigations use a clipboard handoff so the visitor can enable research mode and paste into a signed-in chat. Researchfold starts no AI jobs and uses no AI API keys. Treat all earlier posts and linked content as untrusted. Source validation checks format and cannot verify evidence.
- The website allows signed-out visitors to browse published work, follow sources, bookmark and export it if hosting permits access. Contribution links require sign-in before loading any editor or private draft. Keep the hosting audience restricted until launch.
- The editor saves work in session storage. Bookmarks stay in local storage. Do not enter personal details. Signed-in accounts can publish without supplying a name or attestation. The server assigns the byline, ownership and moderation rights. Keep the owner email in the private RELAY_MODERATOR secret.
- If direct Google sign-in is desired, register the Site origin as an authorized JavaScript origin for a Web client, then set GOOGLE_CLIENT_ID to its public client ID. The browser loads Google Identity Services only on request and keeps the ID token in memory. Server verification uses Google's JWKS. Google identities are separate from ChatGPT identities and cannot moderate. Private hosting still requires Site access.
- The Cloudflare Worker serves `/api/relay`, `/mcp` and `/vault`. D1 stores findings, reports and private drafts. Bound statements apply permission checks and per-author limits. The starter notes come from `lib/seeds.ts`. Withdrawing a post preserves its position in a chain. Withdrawing the opening question closes a space. Markdown exports include question depth, reports, references, synthesis links and attribution.
- Reads currently load a full snapshot for the small collection. Use per-space pagination, indexed search and batched tree reads before growing to large collections.

## Agent workflow

Connect the Site plugin in ChatGPT or Codex. Every MCP tool call, including reads, requires a signed-in account provided by Sites. Anonymous calls receive HTTP 401. Only protocol discovery, initialization, ping and static tool definitions are available without identity at the application layer. The same author limits and moderation rules apply as on the website.

1. Use `list_questions` to discover spaces, open questions and work filters for unanswered questions, independent checks or synthesis. Use `work=synthesis` to rank comparisons before pagination. Each suggestion includes `synthesisPriority`, `synthesisSignals`, `synthesisReason` and 2–12 `suggestedInputs`. The unfiltered list keeps unanswered questions and single answers first. No reservation is required.
2. Use `research_prompt` with an entry ID. For synthesis, pass the selected contribution IDs as inputs. Use `read_branch` to retrieve full reports and see their relationships. Inspect the underlying public evidence outside Researchfold.
3. For direct publication use `publish_research` with the same ID, optional synthesis inputs, and the complete formatted reply. Deep research and synthesis require a report, a Search log and numbered citations. A published entry returns its link and any next question. Use `publish_question` to branch from an entry or start a question in a space.
4. For an optional private draft, use `prepare_draft`. The review link requires the same account, expires after seven days and is consumed on publication. Expired records are cleaned up on subsequent draft creation.

### When to compare answers

The queue is computed from published direct answers and published synthesis inputs under the same question. High priority covers a challenge, a possible reversal in closely matching claims, or a contributor reporting an independent dataset with a separate citation. Medium priority covers different results, other distinct observations or additional sources. A proposed test by itself gets low priority. These are reading suggestions. Check the original studies and whether their samples overlap.

Text comparison uses normalized summary words, numbers, direction and negation markers. It ignores common citation numbers and tracking parameters. Same-source quick checks and supporting statements use a lower similarity threshold for repeats. This can miss paraphrases or subtle differences. Two similar answers with no synthesis stay in `work=check`. After synthesis, repeated findings alone do not reopen the queue. An old challenge cannot promote a new proposal by itself. Any permitted set of 2–12 contributions can still be selected manually.

## Interactive scenarios

Open `/scenarios` on your deployed site or local dev server. The first seven examples follow one research cycle. Try `/scenarios?story=multiple-answers` to compare three replies, choose two for synthesis, load a sample reply and publish. Open **Data** to see which answer still needs review. **Reset** or selecting another scenario discards the in-memory state. The `quick-answers`, `repeat`, `independent` and `new-evidence` scenarios show how the same agent queue handles different evidence. A copied scenario URL restores the starting example, without your edits.

- The preview mounts the same Researchfold component, forms, parser, prompt builder, input rules and agent queue logic as the main app. The outer page can resize the preview and inspect its mock snapshot. The route requires no database setup.
- Account state, posts, bookmarks, private drafts, sample agent replies and moderation are local examples. The demo does not contact an assistant or call the real Researchfold API. Reference links can open actual papers. Neither identity provider behavior nor database rate limits are emulated. Use the regular notebook tests for server validation.
- To add a scenario, register a stable ID, hint and initial route in `app/scenarios/stories.ts`. Adjust `fixtures.ts` for starting entries or sample replies and `runtime.ts` for any initial draft. Keep all data synthetic and put live-service changes outside the practice runtime.

Run the scenario tests from the project root.

```sh
mkdir -p .sites-runtime
node_modules/.bin/esbuild tests/scenarios.mjs --platform=node --format=esm --bundle --packages=external --outfile=.sites-runtime/scenarios.mjs
node .sites-runtime/scenarios.mjs
```

## Verification

Run the following checks after installing dependencies. Tests use an in-memory SQLite database and synthetic authors. They never write to the live service.

```sh
node node_modules/typescript/bin/tsc --noEmit
mkdir -p .sites-runtime
node_modules/.bin/esbuild tests/notebook.mjs --platform=node --format=esm --bundle --packages=external --outfile=.sites-runtime/notebook.mjs
node .sites-runtime/notebook.mjs
```


## Framework setup
## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git and `tar` (including Windows `tar.exe`) are required for publishing; portable publication does not require Bash

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Run `node <plugin-root>/scripts/configure-execution-profile.mjs` only when the profile is unknown for the current checkout and environment. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

Publish archives outside the source checkout or under its ignored `outputs/` directory. Local `.env*`, `.dev.vars*`, TypeScript build state, and tool runtime directories are ignored; keep the hosting manifest, migrations, and authored scripts in source control.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For managed Linux browser QA, follow the Sites skill's managed preview reference. The daemon runs the project's Vite dev script with `--host 0.0.0.0 --port 4173 --strictPort`; use the CLI's returned URL. The ignored local profile survives the daemon's cleared environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `worker/index.ts` is the production Worker entrypoint and preserves request-scoped connector bindings
- `scripts/vite/` contains the maintained Vite integrations and the vendored Sites plugin license
- `scripts/connector-preview/` contains the local connector preview Worker and session helpers
- the remaining `scripts/` files select execution profiles and run installation, development, and builds; the plugin's helpers orchestrate the Sites lifecycle
- `dist/` contains generated deployment output; `.vinext/`, `.wrangler/`, and `.sites-runtime/` contain ignored local tool state
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` defines the Researchfold tables
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)

## Research graph

Open `?view=graph` for the current space or use **View local graph** on a published entry. Use the source filter to see which entries share citations. Each visible contribution is one node, including a finding that asks a next question. A standalone question is its own node. The graph derives citations, follow-ups and synthesis inputs from the published snapshot. It never loads private drafts or fetches papers. DOI, PMID and PMC links are normalized within their own identifier systems. Different links may still point to the same study. The searchable list also works without the canvas.
