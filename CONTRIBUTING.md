# Contributing

Thanks for your interest. This repository is intentionally small: a thin MCP wrapper and two API clients.

## Ground rules

- The wrapper must stay thin. Tool logic belongs to the API, not to this package.
- The only host the code may contact is `https://api.freedailypro.com`.
- No secrets in code, tests, examples or issues. Use environment variables.
- Keep dependencies to a minimum. The clients must have no dependencies.
- Write plain, accurate documentation. Do not add claims about pricing, limits or privacy that the service does not publish.

## Workflow

1. Fork the repository and create a branch.
2. Run `npm install`, `npm test` and `npm run lint`. Tests use a local mock and need no network or key.
3. Add a test for any behavior you change.
4. Open a pull request that says what changed and why.

By contributing you agree that your contribution is licensed under the MIT license in this repository.

## Questions

support@freedailypro.com
