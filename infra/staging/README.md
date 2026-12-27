# Staging database

Terraform manages only the researchfold-staging D1 database. Wrangler owns Worker releases and SQL migrations. DNS, Access, email and production are outside this module. Keep routes disabled until DNS and an invite-only policy are ready.

The first staging deployment used a one-time create-only plan. The runner's temporary state was not put in Git or uploaded as an artifact. This module has just one resource, which can be imported by its Cloudflare account ID and database UUID. Do not run apply from an empty state.

## Recover state before maintenance

From a clean protected checkout, supply CLOUDFLARE_API_TOKEN through the environment and run:

```sh
node infra/staging/recover.mjs
```

This reads the single visible account and exact staging database, initializes Terraform, imports that database and runs a plan. The script refuses an existing state file or ambiguous account. Import changes local state only. The first plan may add the database ID output. Stop if the plan includes any database replacement.

Keep state and backups protected outside Git. For ongoing management use the same persistent working directory or migrate to an encrypted remote backend with locking. Supply TF_VAR_account_id for subsequent Terraform commands. Review and retain the generated provider lock file.
