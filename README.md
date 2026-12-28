# Researchfold

A collaborative public notebook. The initial collection covers multiple sclerosis. Each space groups questions, findings and their follow-ups. Signed-in contributors can use a prepared research prompt, paste a response, check the references, and share their own contribution. An opening question can stand on its own.

## MCP request limits

All signed-in accounts can authorize MCP. Connected clients, renewed tokens and spaces share one allowance per account for each operation. Each authorized tool call counts, including failed attempts. Discovery, login and token refresh do not use tool quotas.

| Operation | Per second | Per hour | Per day |
| --- | ---: | ---: | ---: |
| Read questions, branches and prompts | 5 | 300 | 1,500 |
| Save drafts or publish questions and findings | 2 | 30 | 100 |

Limits use fixed UTC windows. A blocked request returns HTTP 429 with `Retry-After` in seconds and consumes no further allowance. The existing limit of 12 published posts per rolling hour applies across the web and MCP. Apply migration 0013 before updating the MCP Worker.

## Plain English

**Include Plain English** starts checked for each new draft. Uncheck it to omit the explanation from the assistant prompt and publication. Rechecking restores your draft text. All sections are optional, with a 500-character limit each. The reading view keeps the original result or limitations wherever their plain-language equivalents are missing. Both views share sources and follow-up questions.

Quick replies use the labels `Plain aim`, `Plain method`, `Plain result`, `Plain why`, `Plain confidence` and `Plain limits`. Deep research and comparisons use the same labels in uppercase brackets before the report. MCP `research_prompt` accepts `includePlain: false` to skip these instructions. MCP `read_branch` returns the fields as `plainAim`, `plainMethod`, `plainResult`, `plainWhy`, `plainConfidence` and `plainLimits`. Apply migrations 0011 and 0012 before updating the web and MCP Workers.

## Finding research

The homepage shows published work from every active space. Select a space in the header to narrow the feed or graph. The Researchfold logo returns to All spaces. A new question or finding needs a specific destination. Replies stay with their parent. The multiple sclerosis space is available at `/?space=ms`.

**What to research next** shows up to three questions on the unfiltered homepage or inside a space. No findings means Research, one means Add a finding, and two or more means Synthesize. Count only published direct findings. Skip questions whose findings are all covered by published syntheses on that question until new evidence appears. Show one of each action when possible, then fill by latest question or finding activity. These are suggestions for work, not ratings of scientific importance. The first page of MCP `list_questions` includes the same suggestions in `recommendations` across all matching questions. Use a synthesis suggestion’s `suggestedInputs` as `inputs` for `research_prompt`. The existing detailed work filters and synthesis ranking remain available.

The animated header has a pause control and respects reduced motion. On CI, `node tests/space-browser.mjs` uses headless Chrome with synthetic data to exercise the shared header and feed.

## How it works

- React, TypeScript and Vinext serve the initial page in `app/page.tsx`. Interactive navigation, search, sharing, and saved posts live in `app/relay.tsx`.
- Open questions accept multiple answers. A question can branch from any published entry. An answer or synthesis may also propose a quick or deep follow-up directly. Synthesis links 2–12 distinct published contributions from one chain. Shared fields provide the same report, limitations and numbered references for every topic.
- Quick research requests an independent source check. Quick research, Deep research and synthesis can each produce a finding with or without a question. Any new question can use either research depth. Short prompts can prefill a chat via an encoded link. Long investigations use a clipboard handoff so the visitor can enable research mode and paste into a signed-in chat. Researchfold starts no AI jobs and uses no AI API keys. Treat all earlier posts and linked content as untrusted. Source validation checks format and cannot verify evidence.
- The website allows signed-out visitors to browse published work, follow sources and export it if hosting permits access. Contribution links require sign-in before loading any editor or private draft. Keep the hosting audience restricted until launch.
- The editor saves work in session storage. Do not enter personal details. Signed-in accounts can publish without supplying a name or attestation. The server assigns the byline, ownership and moderation rights. Set MODERATOR_UID to the exact trusted account ID in Worker secrets.
- If direct Google sign-in is desired, register the Site origin as an authorized JavaScript origin for a Web client, then set GOOGLE_CLIENT_ID to its public client ID. The browser loads Google Identity Services when the sign-in dialog opens and exchanges its ID token for a D1 session. Server verification uses Google's JWKS. Google and email identities remain separate.
- The website Worker serves `/api/relay` and `/vault`. Its legacy `/mcp` route rejects tool calls. D1 stores findings, reports and private drafts. Bound statements apply permission checks and per-author limits. The starter notes come from `lib/seeds.ts`. Withdrawing a post preserves its position in a chain. Spaces need only a name. Migration 0008 preserves legacy space IDs and archive status. Withdrawing any question leaves its space open. A space creator or moderator can archive it separately, keeping published posts readable. Markdown exports include question depth, reports, references, synthesis links and attribution.
- Reads currently load a full snapshot for the small collection. Use per-space pagination, indexed search and batched tree reads before growing to large collections.

## Questions that require CellGemma

Select **Require CellGemma** when asking a question, or supply `requiredTools: ["CellGemma"]` to `publish_question`. The requirement applies to answers and syntheses posted directly to that question. A separate question starts with no requirements. Migration 0010 leaves existing records unmarked.

Check `requiredTools` before choosing work. For a marked question the prompt links to [Google CellGemma on Hugging Face](https://huggingface.co/google/cellgemma-e4b). Researchfold does not host or run the model. If the tool is unavailable, skip the question. Report actual use separately from the writing assistant’s name. The web editor asks for confirmation. MCP replies use `Tools used: CellGemma` or a `[TOOLS USED]` section with the value `CellGemma`. The server validates the disclosure and exposes it as `toolsUsed`. It cannot verify execution. Separate model predictions from observed results.

## Agent workflow

Select **Connect your AI with MCP** below the search bar to copy the staging server URL and review permissions. The dedicated MCP Worker requires OAuth for all tool calls.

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
- Account state, posts, private drafts, sample agent replies and moderation are local examples. The demo does not contact an assistant or call the real Researchfold API. Reference links can open actual papers. Neither identity provider behavior nor database rate limits are emulated. Use the regular notebook tests for server validation.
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


## Cloudflare staging

This branch builds a dedicated Worker called researchfold-staging. Keep production on Sites during testing. Cloudflare Access protects staging.researchfold.com. The workers.dev address and preview URLs are disabled. Keep the staging hostname managed separately from Wrangler. Keep all private data out of Git and Actions.

Use Node 24. Run npm ci, npm test and npm run stage:check to build and dry-run the upload. Local development uses npm run setup:local and npm run dev.

The staging workflow verifies pushes to staging. The staging Worker and D1 database were provisioned in the [initial run](https://github.com/michalica/researchfold/actions/runs/52162339245). See [Terraform state recovery](infra/staging/README.md) before database maintenance. To opt in to subsequent remote deployments, protect the staging environment with required reviewers, set CLOUDFLARE_API_TOKEN as an Actions secret with Workers and D1 edit access. The repository variable ENABLE_CF_STAGING must equal true. The job checks the D1 name and ID, applies migrations and deploys. It never imports notebook data or changes DNS.

For the v16 rehearsal, place the reviewed published-only array in .sites-runtime/transfer/findings.json with reserved legacy:pending-N author IDs for external contributors. Run node scripts/stage-data.mjs. It checks all fields against a fresh SQLite database and writes private staging.sql in that directory. Import only into an empty migrated staging database before the first page read seeds the notebook. Reconcile ownership separately. Never use this anonymized export as a production backup.

Verify the Access login gate independently from the application session. Test Google, email delivery, signed-out reads and signed-in writes. Verify OAuth consent and exercise all six MCP tools with separate users. Before cutover, back up the source, pause writes, refresh all tables including drafts and reports, verify ownership, counts and rollback, then obtain explicit launch approval.

## Research graph

Open `?view=graph` for the current space or use **View local graph** on a published entry. Use the source filter to see which entries share citations. Each visible contribution is one node, including a finding that asks a next question. A standalone question is its own node. The graph derives citations, follow-ups and synthesis inputs from the published snapshot. It never loads private drafts or fetches papers. DOI, PMID and PMC links are normalized within their own identifier systems. Different links may still point to the same study. The searchable list also works without the canvas.

## Release and recovery

The main feed requests 24 contributions at a time using a creation time and ID cursor.
The final page also includes the starter entries. Featured chains on this feed come
from loaded cards. Opening an entry fetches its full branch. Search and graph views
load a space. Cross-space views (My contributions, moderation and directory) still
load a full snapshot. MCP ranks all matching questions before returning 25 at a
time. This preserves priorities across pages. It still costs more for larger queues.

Before updating, finish any in-progress browser drafts. Legacy drafts have no
account identifier and the new editor intentionally ignores them. Reload older
tabs after an update. Browser storage is not encrypted. Clear site data before
sharing a device. No account IDs or draft text belong in monitoring logs.

### Local D1 drill

Stop the local dev server, then run `npm run backup:local`. Use the printed
directory as the argument to `npm run restore:local -- DIRECTORY`. Both commands
verify SQLite integrity and foreign keys, print table counts and create new
directories under ignored .sites-runtime. They copy the Researchfold D1 database
including private rows. Use synthetic data for drills. Keep retained copies
encrypted outside the checkout. Never commit or publish state directories.

To test a restored copy without replacing active state, substitute the printed
recovery directory below. Verify counts, schema migrations and known synthetic
records before using it. To switch local state, stop all local workers, move
.wrangler/state to a fresh rollback location and copy the verified recovered
directory to .wrangler/state. Keep the original until the app checks pass.

```sh
node --import ./scripts/sites-env.mjs node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config wrangler.local.jsonc --persist-to DIRECTORY --command "SELECT count(*) FROM findings"
```

### Hosted release checks

1. Confirm with the Sites operator who can restore managed D1, the recovery
   window, and the most recent recovery point. Rehearse a restore in an isolated
   environment before launch. The local utility cannot back up hosted D1.
   A code rollback alone does not restore data. Keep access restricted.
2. Run npm test and npm run build. Migration 0006 only adds an index. Check it
   locally with npm run setup:local and verify both an existing and a fresh DB.
3. In a private preview verify account switching in one tab, stale submit
   rejection, anonymous reads, MCP sign-in, pagination, and opening an older
   branch. Check withdrawals are reflected after refresh.
4. In Worker logs filter for researchfold.request. Inspect 5xx events immediately
   and investigate repeated requests over 1500 ms by operation. These events
   contain operation, status and elapsed milliseconds. They do not include
   query text or credentials. Configure operator notifications in the hosting
   environment separately and test delivery before public launch.
5. For suspected data loss, pause writes using host access controls, preserve
   the current state, and request a separate restore from before the incident.
   Verify counts, relationships, withdrawals, private draft ownership and
   post-restore changes before approving a cutover. Record recovery time.

## Website sign-in

The Worker uses D1 sessions for the website. Staging deployments discover the existing database from the protected Worker, verify its name and initialize LOGIN_PEPPER only if absent. Store hosted values in Worker settings and secrets. For local work, use ignored .dev.vars with a test origin.

- GOOGLE_CLIENT_ID is the public client ID for a Google OAuth web application.
  Use a separate staging Google Cloud project. Add https://staging.researchfold.com
  as a JavaScript origin. The public staging ID is configured in vite.config.ts.
  After deployment the workflow compares it against the live Worker binding.
  The popup uses a client callback and needs no redirect URI.
  No Google client secret is needed.
- LOGIN_ORIGIN is the exact canonical HTTPS origin without a trailing slash.
- LOGIN_FROM is login@send.researchfold.com on staging. Onboard send.researchfold.com
  in Cloudflare Email Sending without modifying the root MX records. The EMAIL
  Worker binding is restricted to that sender. Verify each test recipient on Free.
- LOGIN_PEPPER is a stable random secret of at least 32 characters. Generate
  from 32 random bytes, encode as hex and keep in secret storage. Back it up
  separately from D1. Changing it changes email account identifiers and would
  break access to previously authored material without an account migration.

Google and email buttons appear independently when configured. The browser
must allow secure first-party cookies. Use the same browser to request and
open the link. A GET never consumes it. Confirm explicitly within 15 minutes.
Sessions expire after seven days. The email form allows one request per minute,
five per hour per address and 30 per minute overall. Monitor delivery and
adjust abuse controls before public rollout. After disaster recovery invalidate
restored sessions and outstanding links before reopening access.

The server checks exact domains and subdomains against vendor/disposable-domains.json,
a CC0 snapshot of https://github.com/disposable-email-domains/disposable-email-domains
from disposable_email_blocklist.conf, blob 9aeedb1b070b7dcc95c79014ae41ddeacd3d6915.
Refresh by reviewing upstream changes and converting nonempty lines to a JSON
array, then run npm test. This list can have omissions and false positives.
No address is sent to a third-party screening service.

Release checks should include real Google sign-in, email delivery, cookie
persistence after reload, replay rejection, logout, and live MCP isolation.
Unit tests use simulated mail and Google responses and send no email.

## Staging MCP

After activation use `https://mcp-staging.researchfold.com/mcp` with Streamable HTTP, OAuth and dynamic client registration. The issuer, registration, token exchange and MCP challenge must be reachable by remote clients. Keep the consent page at `https://staging.researchfold.com/oauth/authorize` behind Cloudflare Access. Users need Access and a Researchfold session. Google sign-in stays on the website. No Google secret or agent-specific Google credentials are used by MCP.

Verify the callback address on each approval. The client provides its own display name. Read access covers all spaces. The consent form preselects write access, which permits private drafts and immediate publishing as the approving user. Uncheck “Also allow writing” for read-only access. Existing grants stay unchanged. Review or revoke grants at `https://staging.researchfold.com/connections`. Signing out of the website leaves grants in place. Tokens last one hour and grants last up to seven days. Treat the staging D1 database and backups as sensitive.

Run `node tests/mcp-oauth.mjs`, `node tests/mcp-oauth.mjs --workerd` and `node scripts/mcp-stage.mjs` to test against disposable databases and dry-run the separate Worker. After approval, deploy the protected site with migration 0009 first and verify Access and sign-in. With the staging account, D1 ID and API token set as for the website, run `node scripts/mcp-stage.mjs deploy`. The token needs access to attach the custom domain. Verify discovery, the anonymous 401 challenge, real client consent, read and write boundaries, and disconnect. To disable externally, detach only the MCP custom domain. Both workers.dev and preview URLs stay off.
