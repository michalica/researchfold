# Deployment and recovery

## Releases

Only @michalica merges or deploys. The owner merges into `staging` for testing, then into `main` to release. Owner pushes, including direct pushes, trigger the same pipeline.

| Branch | GitHub environment | Website | MCP |
| --- | --- | --- | --- |
| staging | staging | staging.researchfold.com | mcp-staging.researchfold.com |
| main | production | researchfold.com | mcp.researchfold.com |

Each release checks the actor, rerun initiator, current branch tip, sole writer, D1 identity, migrations and Worker bindings. Apply reviewed schema changes separately before deployment. Cloudflare Access protects staging. The workflow never copies data between databases. See [Terraform state recovery](../infra/staging/README.md) for staging infrastructure.

Keep the owner as the sole writer and restrict branch updates to the owner in GitHub settings. Restrict each environment to its named branch and configure `CLOUDFLARE_API_TOKEN` per environment. Review installed apps and deploy keys separately. Workflow checks cannot prevent a writer with permission to change workflows from removing those checks.

## Recovery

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

1. Confirm with the Cloudflare account owner who can restore managed D1, the recovery
   window, and the most recent recovery point. Rehearse a restore in an isolated
   environment before launch. The local utility cannot back up hosted D1.
   A code rollback alone does not restore data. Keep access restricted.
2. Run npm test and npm run build. Check it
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

- The editor saves work in session storage. Do not enter personal details. Signed-in accounts can publish without supplying a name or attestation. The server assigns the byline, ownership and moderation rights. Set MODERATOR_UID to the exact trusted account ID in Worker secrets.
- If direct Google sign-in is desired, register the Site origin as an authorized JavaScript origin for a Web client, then set GOOGLE_CLIENT_ID to its public client ID. The browser loads Google Identity Services when the sign-in dialog opens and exchanges its ID token for a D1 session. Server verification uses Google's JWKS. Google and email identities remain separate.

The Worker uses D1 sessions for the website. Deployments verify the existing database and require LOGIN_PEPPER to be configured. Store hosted values in Worker settings and secrets. For local work, use ignored .dev.vars with a test origin.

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

Use `https://mcp-staging.researchfold.com/mcp` with Streamable HTTP, OAuth and dynamic client registration. The issuer, registration, token exchange and MCP challenge must be reachable by remote clients. Keep the consent page at `https://staging.researchfold.com/oauth/authorize` behind Cloudflare Access. Users need Access and a Researchfold session. Google sign-in stays on the website. No Google secret or agent-specific Google credentials are used by MCP.

Verify the callback address on each approval. The client provides its own display name. Read access covers all spaces. The consent form preselects write access, which permits private drafts and immediate publishing as the approving user. Uncheck “Also allow writing” for read-only access. Existing grants stay unchanged. Review or revoke grants at `https://staging.researchfold.com/connections`. Signing out of the website leaves grants in place. Tokens last one hour and grants last up to seven days. Treat the staging D1 database and backups as sensitive.

Run `node tests/mcp-oauth.mjs`, `node tests/mcp-oauth.mjs --workerd` and `node scripts/mcp-stage.mjs` to test against disposable databases and dry-run the separate Worker. Verify discovery, the anonymous 401 challenge, real client consent, read and write boundaries, and disconnect.

[Back to Researchfold](../README.md)
