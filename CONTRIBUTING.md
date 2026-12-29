# Contributing to Researchfold

For changes to the software, open a pull request against `staging`. To contribute research, use the [website](https://researchfold.com) or [connect an assistant](docs/mcp.md). Report vulnerabilities through [the security policy](SECURITY.md).

## Get started

Fork the repository, clone your fork and create a topic branch from the latest upstream `staging`. From the repository root with Node.js 24, run

```sh
npm ci
npm run setup:local
npm run dev
```

Open [the local app](http://localhost:5173). The database runs locally. Use synthetic data and keep private drafts, credentials and database exports out of commits, screenshots and logs.

## Before opening a pull request

- Keep the change focused. Explain what users will notice and how reviewers can verify it.
- Add a regression test for a bug fix. For interface changes, check narrow screens and keyboard navigation. Include a screenshot when useful.
- Run `npm test` and `npm run stage:check`. The latter builds the site and performs a dry run. For documentation changes, check links and commands.
- For schema changes, generate and review a new migration with `npm run db:generate`. Preserve existing migrations and test against both fresh and populated local databases.
- Credit third-party assets and include their licenses. See [Third-party notices](THIRD_PARTY.md).

Pull request checks run without deployment secrets. The owner reviews and merges changes, tests them on staging and promotes them to production. See [development](docs/development.md) and [releases](docs/operations.md).
