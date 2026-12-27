# Staging database

Terraform manages only the staging D1 database. Wrangler owns Worker releases and SQL migrations. DNS, Access, email and production are outside this module. The intended hostname is staging.researchfold.com. Keep routes disabled until DNS and an invite-only access policy are ready.

Use a protected persistent working directory for local state. Supply TF_VAR_account_id and CLOUDFLARE_API_TOKEN through the environment. Keep the token and state outside Git. Run from this directory.

```sh
terraform init
terraform validate
terraform plan -out=staging.tfplan
```

Review the plan for exactly one new database and no changes or deletions. If the database exists, import it before planning. After approval, run terraform apply staging.tfplan and set the GitHub staging variable RESEARCHFOLD_D1_ID from terraform output -raw researchfold_d1_id. Back up state privately and commit the generated provider lock file. Never apply from an ephemeral CI runner with local state.
