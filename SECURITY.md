# Security policy

## Reporting a vulnerability

Email support@freedailypro.com with the subject "Security report". Include what you found, how to reproduce it, and the version of this package. Please do not open a public issue for a vulnerability.

We will acknowledge a report and keep you informed as we investigate. Please give us reasonable time to fix an issue before you disclose it.

## Scope

In scope: this repository (the MCP wrapper, the Node client, the Python client and the examples).

The hosted service at api.freedailypro.com is operated separately. Reports about it are welcome at the same address.

## Handling keys

- Keep your API key in an environment variable. Do not commit it, paste it into prompts, or put it in client config files that are shared.
- This package sends the key only to https://api.freedailypro.com, and only in the `X-API-Key` header.
- If a key may have been exposed, revoke it at https://www.freedailypro.com/developers and create a new one.
